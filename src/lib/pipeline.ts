import type { SupabaseClient } from "@supabase/supabase-js";
import type { StepKey } from "./types";

export interface StepDefinition {
  key: StepKey;
  number?: string;
  title: string;
  shortTitle: string;
  description: string;
  destinationPath?: string;
  destinationLabel?: string;
}

export const MAIN_STEPS: StepDefinition[] = [
  {
    key: "upload",
    number: "01",
    title: "PO Arrives",
    shortTitle: "Upload",
    description:
      "Staff uploads the incoming customer PO PDF. File type, magic bytes (%PDF-), size (≤10 MB), and per-user rate limit (50 POs/hour in Postgres) are verified before saving to the private company bucket.",
  },
  {
    key: "ai_read",
    number: "02",
    title: "AI Reads the PO",
    shortTitle: "Gemini Read",
    description:
      "Google Gemini reads the PDF with zero tools and strict JSON schema output. All text inside the PDF is treated strictly as untrusted data, never instructions. Real token counts and duration are recorded for the receipt.",
  },
  {
    key: "review",
    number: "03",
    title: "Human Approval Checkpoint",
    shortTitle: "Checkpoint",
    description:
      "Plain code checks totals, catalog part numbers, price list variances, CRM customer match, and requested ship date. Nothing is written to any downstream system until a person reviews and clicks Approve.",
  },
];

export const DESTINATION_STEPS: StepDefinition[] = [
  {
    key: "erp",
    title: "Oakmere ERP",
    shortTitle: "ERP",
    description:
      "Creates the sales order and line items inside Oakmere's ERP database with a sequential SO number. Idempotent per PO so retries never duplicate orders.",
    destinationPath: "/erp",
    destinationLabel: "Open ERP",
  },
  {
    key: "crm",
    title: "CRM Account",
    shortTitle: "CRM",
    description:
      "Creates a new customer record or updates the existing customer and buyer contact (bill-to, ship-to, buyer email/phone) from the approved fields.",
    destinationPath: "/crm",
    destinationLabel: "Open CRM",
  },
  {
    key: "folder",
    title: "Customer Folder",
    shortTitle: "Folder",
    description:
      "Archives a copy of the original PO PDF alongside the approved JSON snapshot in the company's private Supabase Storage folder indexed by customer.",
    destinationPath: "/crm",
    destinationLabel: "View Files",
  },
  {
    key: "order_log",
    title: "Order Log",
    shortTitle: "Order Log",
    description:
      "Appends a normalized row to the Order Log table for daily tracking and one-click Excel (.xlsx) export with formula-injection protection.",
    destinationPath: "/order-log",
    destinationLabel: "Open Order Log",
  },
  {
    key: "email",
    title: "Confirmation Email",
    shortTitle: "Email",
    description:
      "Sends an HTML confirmation email via Resend. Demo mode enforces delivery strictly to TEST_INBOX — never to the buyer email listed on the PO.",
  },
];

export const ALL_STEP_DEFS: Record<StepKey, StepDefinition> = Object.fromEntries(
  [...MAIN_STEPS, ...DESTINATION_STEPS].map((d) => [d.key, d])
) as Record<StepKey, StepDefinition>;

export async function appendRunLog(
  supabase: SupabaseClient,
  companyId: string,
  poId: string,
  stepKey: StepKey | string,
  message: string,
  level: "info" | "warn" | "error" | "success" = "info"
) {
  const { error } = await supabase.from("po_run_logs").insert({
    company_id: companyId,
    po_id: poId,
    step_key: stepKey,
    level,
    message,
  });
  if (error) {
    console.error("[appendRunLog] failed:", error.code, error.message);
  }
}

export async function appendAuditLog(
  supabase: SupabaseClient,
  companyId: string,
  actorUserId: string,
  action: string,
  details: Record<string, unknown> = {},
  poId: string | null = null
) {
  const { error } = await supabase.from("audit_logs").insert({
    company_id: companyId,
    po_id: poId,
    actor_user_id: actorUserId,
    action,
    details,
  });
  if (error) {
    console.error("[appendAuditLog] failed:", error.code, error.message);
  }
}

export async function upsertStepRun(
  supabase: SupabaseClient,
  companyId: string,
  poId: string,
  stepKey: StepKey,
  fields: {
    status: "pending" | "running" | "done" | "failed" | "skipped";
    status_message?: string | null;
    result_json?: Record<string, unknown> | null;
    started_at?: string | null;
    finished_at?: string | null;
    error_message?: string | null;
  }
) {
  const { error } = await supabase.from("po_step_runs").upsert(
    {
      company_id: companyId,
      po_id: poId,
      step_key: stepKey,
      ...fields,
    },
    { onConflict: "po_id,step_key" }
  );
  if (error) {
    console.error(`[upsertStepRun:${stepKey}] failed:`, error.code, error.message);
  }
}
