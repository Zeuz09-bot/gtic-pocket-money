export type UserRole = 'staff' | 'admin';
export type StudentStatus = 'active' | 'graduated' | 'archived';
export type EntryType = 'credit' | 'debit';
export type TransactionType = 'credit' | 'debit' | 'purchase' | 'adjustment';
export type ItemStatus = 'active' | 'inactive';
export type ClassName = 'JSS1' | 'JSS2' | 'JSS3' | 'SS1' | 'SS2' | 'SS3';

export interface User {
  id: string; // UUID from Supabase Auth
  email: string;
  role: UserRole;
}

export interface Student {
  id: number;
  student_id: string;
  first_name: string;
  last_name: string;
  class_id: number;
  session_id: number;
  status: StudentStatus;
  notes: string | null;
  created_at: string;
}

export interface Wallet {
  id: number;
  student_id: number;
  is_frozen: boolean;
  created_at: string;
}

export interface LedgerEntry {
  id: number;
  wallet_id: number;
  entry_type: EntryType;
  amount: number;
  transaction_id: number;
  created_at: string;
}

export interface Transaction {
  id: number;
  wallet_id: number;
  type: TransactionType;
  amount: number;
  reference_note: string | null;
  reason: string | null;
  order_id: number | null;
  session_id: number | null; // NEW FIELD
  performed_by: string; // UUID of User
  created_at: string;
}

export interface Item {
  id: number;
  name: string;
  price: number;
  stock_quantity: number;
  status: ItemStatus;
  created_at: string;
}

export interface Order {
  id: number;
  student_id: number;
  session_id: number;
  total_amount: number;
  performed_by: string; // UUID of User
  created_at: string;
}

export interface OrderItem {
  id: number;
  order_id: number;
  item_id: number;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface AuditLog {
  id: number;
  user_id: string; // UUID of User
  action: string;
  entity_table: string;
  entity_id: number;
  previous_value: any | null;
  new_value: any;
  ip_address: string | null;
  created_at: string;
}

export interface AcademicSession {
  id: number;
  name: string;
  is_active: boolean;
  created_at: string;
}

export interface ClassLevel {
  id: number;
  name: ClassName;
  order: number;
}

export interface StudentClassHistory {
  id: number;
  student_id: number;
  previous_class_id: number;
  new_class_id: number;
  session_id: number;
  performed_by: string; // UUID of User
  created_at: string;
}
