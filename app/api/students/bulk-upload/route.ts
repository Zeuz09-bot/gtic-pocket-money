export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext, getIp, writeAuditLog } from '@/lib/utils/api';
import { query, withTransaction } from '@/lib/db';

/* ─── Row shape coming from the file ──────────────────────────────────────── */
interface UploadRow {
  student_id: string;
  first_name: string;
  last_name:  string;
  class_name: string;   // e.g. "JSS1" — will be resolved to class_id
  session_id: string;   // numeric string — cast to number
  balance?:   string;   // optional initial wallet balance
  notes?:     string;
}

/* ─── CSV parser (handles quoted fields) ───────────────────────────────────── */
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { field += '"'; i++; }
      else { inQuotes = !inQuotes; }
    } else if (ch === ',' && !inQuotes) {
      result.push(field.trim());
      field = '';
    } else {
      field += ch;
    }
  }
  result.push(field.trim());
  return result;
}

function parseCsv(text: string): UploadRow[] {
  const lines   = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim().split('\n');
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map(h => h.toLowerCase().replace(/\s+/g, '_'));
  return lines.slice(1).filter(l => l.trim()).map(line => {
    const vals = parseCsvLine(line);
    return Object.fromEntries(headers.map((h, i) => [h, vals[i] ?? ''])) as unknown as UploadRow;
  });
}

/* ─── Excel parser — uses xlsx library if available ───────────────────────── */
async function parseExcel(buffer: ArrayBuffer): Promise<UploadRow[]> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const XLSX = require('xlsx') as typeof import('xlsx');
    const wb   = XLSX.read(new Uint8Array(buffer), { type: 'array' });
    const ws   = wb.Sheets[wb.SheetNames[0]];
    const raw: Record<string, unknown>[] = XLSX.utils.sheet_to_json(ws, { defval: '' });

    return raw.map((r) => {
      // Normalise header names (lowercase, underscores)
      const normalised: Record<string, string> = {};
      for (const [k, v] of Object.entries(r)) {
        normalised[k.toLowerCase().replace(/\s+/g, '_')] = String(v ?? '').trim();
      }
      return normalised as unknown as UploadRow;
    });
  } catch {
    throw new Error('Failed to parse Excel file. Make sure xlsx is installed: npm install xlsx');
  }
}

/* ─── Validate a single row ────────────────────────────────────────────────── */
function validateRow(row: UploadRow, _rowNum: number): string[] {
  const errors: string[] = [];
  if (!row.student_id?.trim())            errors.push('student_id is required');
  if (!row.first_name?.trim())            errors.push('first_name is required');
  if (!row.last_name?.trim())             errors.push('last_name is required');
  if (!row.class_name?.trim())            errors.push('class_name is required');
  if (!row.session_id || isNaN(parseInt(row.session_id, 10))) {
    errors.push('session_id must be a valid number');
  }
  const validClasses = ['JSS1', 'JSS2', 'JSS3', 'SS1', 'SS2', 'SS3'];
  if (row.class_name && !validClasses.includes(row.class_name.toUpperCase().replace(/\s+/g, ''))) {
    errors.push(`class_name "${row.class_name}" is invalid. Use: ${validClasses.join(', ')}`);
  }
  if (row.balance !== undefined && row.balance.trim() !== '') {
    const b = Number(row.balance);
    if (isNaN(b) || b < 0) errors.push('balance must be a valid positive number');
  }
  return errors;
}

/* ─── POST handler ─────────────────────────────────────────────────────────── */
export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);
  if (auth.role !== 'admin' && auth.role !== 'staff') return err('Forbidden', 'Admin role required', 403);

  const { userId } = auth;
  const ip         = getIp(req);
  const confirm    = req.nextUrl.searchParams.get('confirm') === 'true';

  const formData = await req.formData().catch(() => null);
  if (!formData) return err('BadRequest', 'Expected multipart form data', 400);

  const file = formData.get('file') as File | null;
  if (!file) return err('BadRequest', 'No file uploaded', 400);

  const filename = file.name.toLowerCase();

  /* ── Parse file ── */
  let rows: UploadRow[];
  try {
    if (filename.endsWith('.xlsx') || filename.endsWith('.xls')) {
      const buffer = await file.arrayBuffer();
      rows = await parseExcel(buffer);
    } else {
      // CSV fallback
      const text = await file.text();
      rows = parseCsv(text);
    }
  } catch (e: any) {
    return err('BadRequest', e.message || 'Failed to parse file', 400);
  }

  if (rows.length === 0) return err('BadRequest', 'File is empty or has no data rows', 400);

  /* ── Resolve class names → class IDs (batch fetch) ── */
  const { rows: classesList } = await query('SELECT id, name FROM classes');
  const classMap = new Map<string, number>(
    classesList.map((c: any) => [
      c.name.toUpperCase().replace(/\s+/g, ''),
      parseInt(c.id, 10),
    ])
  );

  /* ── Validate rows ── */
  const valid: Array<{
    student_id: string;
    first_name: string;
    last_name:  string;
    class_id:   number;
    session_id: number;
    initial_balance?: number;
    notes?:     string;
  }> = [];
  const invalid: { row: number; errors: string }[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row    = rows[i];
    const errors = validateRow(row, i + 2);

    const classKey = row.class_name?.toUpperCase().replace(/\s+/g, '');
    const classId  = classMap.get(classKey);
    if (!classId && row.class_name) {
      errors.push(`class_name "${row.class_name}" not found in DB`);
    }

    if (errors.length > 0) {
      invalid.push({ row: i + 2, errors: errors.join('; ') });
    } else {
      valid.push({
        student_id: row.student_id.trim(),
        first_name: row.first_name.trim(),
        last_name:  row.last_name.trim(),
        class_id:   classId!,
        session_id: parseInt(row.session_id, 10),
        initial_balance: row.balance && row.balance.trim() !== '' ? Number(row.balance) : undefined,
        notes:      row.notes?.trim() || undefined,
      });
    }
  }

  /* ── Preview mode (dry run) ── */
  if (!confirm) {
    return ok({
      preview:     true,
      valid_count: valid.length,
      invalid,
      rows:        valid.slice(0, 10), // Show first 10 for preview
    });
  }

  /* ── Confirm mode: commit inserts ── */
  if (invalid.length > 0) {
    return err('ValidationError', `${invalid.length} rows have errors. Fix them before committing.`, 422);
  }

  const inserted: unknown[] = [];
  const failed: { student_id: string; reason: string }[] = [];

  // Insert in batches of 20 to avoid overwhelming the DB
  const BATCH = 20;
  for (let b = 0; b < valid.length; b += BATCH) {
    const batch = valid.slice(b, b + BATCH);
    
    await Promise.all(batch.map(async (row) => {
      try {
        const student = await withTransaction(async (client) => {
          // Check for duplicate student_id first
          const { rows: existing } = await client.query(
            'SELECT id FROM students WHERE student_id = $1 LIMIT 1', 
            [row.student_id]
          );

          if (existing.length > 0) {
            throw new Error('Duplicate student_id — already exists');
          }

          // Insert student
          const { rows: studentRows } = await client.query(
            `INSERT INTO students (student_id, first_name, last_name, class_id, session_id, status, notes) 
             VALUES ($1, $2, $3, $4, $5, 'active', $6) RETURNING *`,
            [row.student_id, row.first_name, row.last_name, row.class_id, row.session_id, row.notes || null]
          );
          const newStudent = studentRows[0];

          // Auto-provision wallet
          const { rows: walletRows } = await client.query(
            `INSERT INTO wallets (student_id) VALUES ($1) RETURNING *`,
            [newStudent.id]
          );
          const newWallet = walletRows[0];

          const initialBal = row.initial_balance && row.initial_balance > 0 ? row.initial_balance : 0;
          if (initialBal > 0) {
            // Create initial credit transaction with PENDING status for approval
            await client.query(
              `INSERT INTO transactions 
               (wallet_id, session_id, type, amount, reference_note, performed_by, status) 
               VALUES ($1, $2, 'credit', $3, 'Initial balance from bulk upload', $4, 'PENDING')`,
              [newWallet.id, row.session_id, initialBal, userId]
            );
          }

          return newStudent;
        });

        inserted.push(student);
      } catch (e: any) {
        let reason = e.message;
        if (e.code === '23505') reason = 'Duplicate student_id';
        failed.push({ student_id: row.student_id, reason });
      }
    }));
  }

  await writeAuditLog({
    user_id:      userId,
    action:       'BULK_IMPORT',
    entity_table: 'students',
    entity_id:    0,
    new_value:    { inserted: inserted.length, failed: failed.length },
    ip_address:   ip,
  });

  return ok({ inserted_count: inserted.length, failed });
}
