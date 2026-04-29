import { z } from 'zod';

// ---- Primitive schemas ----
export const amountSchema = z.number().positive().max(9999999.99);
export const studentIdStringSchema = z.string().min(1).max(50);
export const classNameSchema = z.enum(['JSS1', 'JSS2', 'JSS3', 'SS1', 'SS2', 'SS3']);
export const sessionNameSchema = z.string().regex(/^\d{4}\/\d{4}$/, 'Session must be in YYYY/YYYY format');
export const quantitySchema = z.number().int().min(1).max(999);

// ---- Student schemas ----
export const createStudentSchema = z.object({
  student_id: studentIdStringSchema,
  first_name: z.string().min(1).max(100),
  last_name:  z.string().min(1).max(100),
  class_id:   z.number().int().positive(),
  session_id: z.number().int().positive(),
  notes:      z.string().max(1000).optional(),
  status:     z.enum(['active', 'graduated', 'archived']).optional(),
});

export const updateStudentSchema = z.object({
  first_name: z.string().min(1).max(100).optional(),
  last_name:  z.string().min(1).max(100).optional(),
  class_id:   z.number().int().positive().optional(),
  session_id: z.number().int().positive().optional(),
  notes:      z.string().max(1000).optional(),
  status:     z.enum(['active', 'graduated', 'archived']).optional(),
});

export const graduateStudentSchema = z.object({
  student_id: z.number().int().positive(),
});

// ---- Wallet schemas ----
export const walletCreditSchema = z.object({
  amount:         amountSchema,
  reference_note: z.string().max(500).optional(),
  reason:         z.string().max(500).optional(),
});

export const walletDebitSchema = z.object({
  amount:         amountSchema,
  reference_note: z.string().max(500).optional(),
  reason:         z.string().max(500).optional(),
});

// ---- Item schemas ----
export const createItemSchema = z.object({
  name:           z.string().min(1).max(200),
  price:          z.number().positive(),
  stock_quantity: z.number().int().min(0),
  status:         z.enum(['active', 'inactive']).optional(),
});

export const updateItemSchema = z.object({
  name:           z.string().min(1).max(200).optional(),
  price:          z.number().positive().optional(),
  stock_quantity: z.number().int().min(0).optional(),
  status:         z.enum(['active', 'inactive']).optional(),
});

// ---- Order schemas ----
export const queueOrderSchema = z.object({
  student_id: z.coerce.number().int().positive(),
  item_id:    z.coerce.number().int().positive(),
  qty:        z.coerce.number().int().min(1).max(999),
  unit_price: z.coerce.number().positive(),
});

export const processQueueSchema = z.array(queueOrderSchema).min(1).max(100);

// ---- Session schema ----
// Accepts any non-empty name (e.g. "2025/2026", "2025/2026 First Term", "Trial Session")
// The rollover endpoint validates the YYYY/YYYY format separately.
export const createSessionSchema = z.object({
  name:      sessionNameSchema,
  is_active: z.boolean().optional().default(false),
});

// ---- Auth schema ----
export const loginSchema = z.object({
  email:    z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});
