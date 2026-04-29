'use client';

import * as React from 'react';
import { Button } from '@/components/ui/Button';
import { Upload, FileSpreadsheet, CheckCircle2, XCircle, AlertTriangle, Loader2, X } from 'lucide-react';

interface BulkUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

interface PreviewRow {
  student_id: string;
  first_name: string;
  last_name: string;
  class_name: string;
  initial_balance?: number | string;
}

interface PreviewResult {
  valid_count: number;
  invalid: { row: number; errors: string }[];
  rows: PreviewRow[];
}

export function BulkUploadModal({ isOpen, onClose, onSuccess }: BulkUploadModalProps) {
  const [step, setStep]         = React.useState<'upload' | 'preview' | 'done'>('upload');
  const [file, setFile]         = React.useState<File | null>(null);
  const [loading, setLoading]   = React.useState(false);
  const [error, setError]       = React.useState<string | null>(null);
  const [preview, setPreview]   = React.useState<PreviewResult | null>(null);
  const [result, setResult]     = React.useState<{ inserted_count: number; failed: any[] } | null>(null);
  const fileInputRef            = React.useRef<HTMLInputElement>(null);

  // Reset on close/open
  React.useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      setStep('upload');
      setFile(null);
      setError(null);
      setPreview(null);
      setResult(null);
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    setError(null);
    setPreview(null);
  };

  // Step 1: Preview (validate without inserting)
  const handlePreview = async () => {
    if (!file) { setError('Please select a file first.'); return; }
    setLoading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const res  = await fetch('/api/students/bulk-upload?confirm=false', {
        method: 'POST',
        body: form,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Preview failed');
      setPreview(json.data);
      setStep('preview');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Confirm (commit inserts)
  const handleConfirm = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const res  = await fetch('/api/students/bulk-upload?confirm=true', {
        method: 'POST',
        body: form,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Import failed');
      setResult(json.data);
      setStep('done');
      onSuccess?.();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={!loading ? onClose : undefined} />

      {/* Dialog */}
      <div className="relative w-full max-w-2xl bg-[#151A23] border border-[#2D3748] rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#2D3748]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Bulk Student Upload</h2>
              <p className="text-xs text-[#A0AEC0]">Upload Excel (.xlsx) or CSV file</p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={loading}
            className="p-1.5 rounded-md text-[#A0AEC0] hover:text-white hover:bg-[#1F2937] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">

          {/* ── Step: Upload ── */}
          {step === 'upload' && (
            <div className="space-y-6">
              {/* Template instructions */}
              <div className="bg-[#0E1217] border border-[#2D3748] rounded-lg p-4 space-y-2">
                <p className="text-xs font-semibold text-[#A0AEC0] uppercase tracking-wider">Required Columns</p>
                <div className="flex flex-wrap gap-2">
                  {['student_id', 'first_name', 'last_name', 'class_name', 'session_id'].map(col => (
                    <code
                      key={col}
                      className="text-xs px-2 py-1 rounded bg-[#1F2937] border border-[#2D3748] text-[#C0392B]"
                    >
                      {col}
                    </code>
                  ))}
                  <code className="text-xs px-2 py-1 rounded bg-[#1F2937] border border-[#2D3748] text-[#A0AEC0]">
                    balance (optional)
                  </code>
                </div>
                <p className="text-xs text-[#555555] mt-2">
                  <strong className="text-[#A0AEC0]">class_name</strong> must be one of: JSS1, JSS2, JSS3, SS1, SS2, SS3
                  <br />
                  <strong className="text-[#A0AEC0]">session_id</strong> is the numeric ID of the academic session.
                  <br />
                  <strong className="text-[#A0AEC0]">balance</strong> (optional) automatically tops up the student&apos;s wallet upon upload.
                </p>
              </div>

              {/* Drag-drop / file picker */}
              <div
                className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                  file
                    ? 'border-[#38A169]/50 bg-[#38A169]/5'
                    : 'border-[#2D3748] hover:border-[#4A5568] bg-[#0E1217]'
                }`}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                />
                {file ? (
                  <div className="flex flex-col items-center gap-2">
                    <FileSpreadsheet className="w-8 h-8 text-[#38A169]" />
                    <p className="text-white font-medium text-sm">{file.name}</p>
                    <p className="text-xs text-[#A0AEC0]">
                      {(file.size / 1024).toFixed(1)} KB — click to change
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <Upload className="w-8 h-8 text-[#555555]" />
                    <p className="text-[#A0AEC0] text-sm font-medium">
                      Click to browse or drag & drop
                    </p>
                    <p className="text-xs text-[#555555]">Supports .xlsx, .xls, and .csv</p>
                  </div>
                )}
              </div>

              {error && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-400">
                  {error}
                </div>
              )}
            </div>
          )}

          {/* ── Step: Preview ── */}
          {step === 'preview' && preview && (
            <div className="space-y-4">
              {/* Summary */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-[#38A169]/10 border border-[#38A169]/20 rounded-lg p-4 text-center">
                  <p className="text-2xl font-bold text-[#38A169]">{preview.valid_count}</p>
                  <p className="text-xs text-[#A0AEC0] mt-1">Valid rows</p>
                </div>
                <div className={`${preview.invalid.length > 0 ? 'bg-red-500/10 border-red-500/20' : 'bg-[#1F2937] border-[#2D3748]'} border rounded-lg p-4 text-center`}>
                  <p className={`text-2xl font-bold ${preview.invalid.length > 0 ? 'text-red-400' : 'text-[#A0AEC0]'}`}>
                    {preview.invalid.length}
                  </p>
                  <p className="text-xs text-[#A0AEC0] mt-1">Invalid rows</p>
                </div>
              </div>

              {/* Invalid row errors */}
              {preview.invalid.length > 0 && (
                <div className="bg-[#0E1217] border border-red-500/20 rounded-lg p-4 space-y-2 max-h-32 overflow-y-auto">
                  <p className="text-xs font-semibold text-red-400 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Validation Errors (will be skipped)
                  </p>
                  {preview.invalid.map(inv => (
                    <p key={inv.row} className="text-xs text-[#A0AEC0]">
                      Row {inv.row}: {inv.errors}
                    </p>
                  ))}
                </div>
              )}

              {/* Preview table */}
              {preview.rows.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-[#2D3748]">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-[#0E1217] border-b border-[#2D3748]">
                        {['Student ID', 'First Name', 'Last Name', 'Class', 'Session ID', 'Bal (₦)'].map(h => (
                          <th key={h} className="px-3 py-2 text-left text-[#A0AEC0] font-semibold">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {preview.rows.map((row, i) => (
                        <tr key={i} className="border-b border-[#2D3748]/50">
                          <td className="px-3 py-2 text-white">{row.student_id}</td>
                          <td className="px-3 py-2 text-white">{row.first_name}</td>
                          <td className="px-3 py-2 text-white">{row.last_name}</td>
                          <td className="px-3 py-2 text-[#A0AEC0]">{row.class_name}</td>
                          <td className="px-3 py-2 text-[#A0AEC0]">{(row as any).session_id}</td>
                          <td className="px-3 py-2 text-[#38A169] font-medium">{row.initial_balance ? `₦${row.initial_balance}` : '—'}</td>
                        </tr>
                      ))}
                      {preview.valid_count > preview.rows.length && (
                        <tr>
                          <td colSpan={6} className="px-3 py-2 text-center text-[#555555] text-xs">
                            ...and {preview.valid_count - preview.rows.length} more rows
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {error && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-400">
                  {error}
                </div>
              )}
            </div>
          )}

          {/* ── Step: Done ── */}
          {step === 'done' && result && (
            <div className="text-center space-y-4 py-4">
              <div className="w-16 h-16 rounded-full bg-[#38A169]/10 border border-[#38A169]/20 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8 text-[#38A169]" />
              </div>
              <h3 className="text-xl font-semibold text-white">Import Complete!</h3>
              <p className="text-[#A0AEC0] text-sm">
                <strong className="text-[#38A169]">{result.inserted_count}</strong> students inserted successfully.
              </p>
              {result.failed.length > 0 && (
                <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-left">
                  <p className="text-xs text-red-400 font-semibold mb-2 flex items-center gap-1">
                    <XCircle className="w-3.5 h-3.5" /> {result.failed.length} rows failed
                  </p>
                  {result.failed.slice(0, 5).map((f, i) => (
                    <p key={i} className="text-xs text-[#A0AEC0]">
                      {f.student_id}: {f.reason}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#0E1217] border-t border-[#2D3748] flex gap-3">
          {step === 'upload' && (
            <>
              <Button type="button" variant="outline" className="flex-1" onClick={onClose} disabled={loading}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                className="flex-1 gap-2"
                onClick={handlePreview}
                disabled={!file || loading}
              >
                {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Validating...</> : 'Preview & Validate'}
              </Button>
            </>
          )}
          {step === 'preview' && (
            <>
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => { setStep('upload'); setPreview(null); setError(null); }}
                disabled={loading}
              >
                Back
              </Button>
              <Button
                type="button"
                variant="primary"
                className="flex-1 gap-2"
                onClick={handleConfirm}
                disabled={loading || (preview?.valid_count ?? 0) === 0}
              >
                {loading
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> Importing...</>
                  : `Import ${preview?.valid_count ?? 0} Students`}
              </Button>
            </>
          )}
          {step === 'done' && (
            <Button type="button" variant="primary" className="flex-1" onClick={onClose}>
              Close
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
