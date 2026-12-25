export interface POAddress {
  name: string;
  address: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
}

export interface POBuyer {
  name: string;
  email: string;
  phone: string;
}

export interface POLine {
  part_number: string;
  description: string;
  qty: number;
  unit: string;
  unit_price: number;
  line_total: number;
}

export interface POData {
  po_number: string;
  po_date: string;
  customer_name: string;
  buyer: POBuyer;
  bill_to: POAddress;
  ship_to: POAddress;
  lines: POLine[];
  subtotal: number;
  tax: number;
  shipping: number;
  total: number;
  requested_ship_date: string;
  notes: string;
}

export type ValidationStatus = "pass" | "warn" | "fail";

export interface ValidationCheck {
  key:
    | "totals_add_up"
    | "parts_exist"
    | "prices_match"
    | "customer_status"
    | "ship_date_present";
  label: string;
  status: ValidationStatus;
  summary: string;
  details?: string[];
}

export interface ValidationResult {
  checks: ValidationCheck[];
  all_passed: boolean;
  matched_customer_id: string | null;
  matched_customer_name: string | null;
  checked_at: string;
}

export type POStatus = "reading" | "needs_review" | "approved" | "done" | "failed";

export type StepKey =
  | "upload"
  | "ai_read"
  | "review"
  | "erp"
  | "crm"
  | "folder"
  | "order_log"
  | "email";

export type StepStatus = "pending" | "running" | "done" | "failed" | "skipped";

export interface POStepRun {
  id: string;
  po_id: string;
  step_key: StepKey;
  status: StepStatus;
  status_message: string | null;
  result_json: Record<string, unknown> | null;
  started_at: string | null;
  finished_at: string | null;
  error_message: string | null;
}

export interface PORunLog {
  id: string;
  po_id: string;
  step_key: string;
  level: "info" | "warn" | "error" | "success";
  message: string;
  created_at: string;
}

export interface PurchaseOrderRow {
  id: string;
  company_id: string;
  uploaded_by: string;
  status: POStatus;
  original_filename: string;
  storage_path: string;
  file_size_bytes: number;
  ai_extracted_json: POData | null;
  reviewed_json: POData | null;
  validation_json: ValidationResult | null;
  ai_model: string | null;
  ai_duration_ms: number | null;
  prompt_tokens: number | null;
  candidate_tokens: number | null;
  total_tokens: number | null;
  estimated_cost_usd: number | null;
  uploaded_at: string;
  ai_completed_at: string | null;
  approved_by: string | null;
  approved_at: string | null;
  completed_at: string | null;
  error_message: string | null;
}

export interface CatalogPart {
  id: string;
  part_number: string;
  description: string;
  category: string;
  unit: string;
  unit_price: number;
  active: boolean;
}

export interface CRMCustomer {
  id: string;
  name: string;
  normalized_name: string;
  account_code: string | null;
  bill_to: POAddress;
  ship_to: POAddress;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuthContextInfo {
  userId: string;
  email: string;
  fullName: string;
  role: "admin" | "staff";
  companyId: string;
  companyName: string;
  companySlug: string;
}
