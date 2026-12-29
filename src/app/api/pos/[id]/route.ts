import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";
import { getServerWriteClient } from "@/lib/supabase/admin";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const { supabase, auth } = ctx;
  const { client: db } = getServerWriteClient(supabase);
  const { id } = await context.params;

  const { data: po, error } = await db
    .from("purchase_orders")
    .select("*")
    .eq("id", id)
    .eq("company_id", auth.companyId)
    .maybeSingle();

  if (error) {
    console.error("[GET /api/pos/[id]] failed:", error.code, error.message);
    return NextResponse.json(
      { error: `Database error (${error.code || "DB_ERROR"}): ${error.message}` },
      { status: 500 }
    );
  }
  if (!po) {
    return NextResponse.json({ error: "Purchase order not found." }, { status: 404 });
  }

  const [stepsRes, logsRes, soRes, filesRes] = await Promise.all([
    db
      .from("po_step_runs")
      .select("*")
      .eq("po_id", id)
      .eq("company_id", auth.companyId),
    db
      .from("po_run_logs")
      .select("*")
      .eq("po_id", id)
      .eq("company_id", auth.companyId)
      .order("created_at", { ascending: true }),
    db
      .from("sales_orders")
      .select("id, so_number, po_number, status, total, customer_id, created_at")
      .eq("po_id", id)
      .eq("company_id", auth.companyId)
      .maybeSingle(),
    db
      .from("customer_files")
      .select("id, file_type, filename, size_bytes, created_at")
      .eq("po_id", id)
      .eq("company_id", auth.companyId),
  ]);

  return NextResponse.json({
    po,
    steps: stepsRes.data ?? [],
    logs: logsRes.data ?? [],
    salesOrder: soRes.data ?? null,
    files: filesRes.data ?? [],
    demoInboxConfigured: Boolean(process.env.TEST_INBOX?.trim()),
    demoInboxHint: process.env.TEST_INBOX?.trim() || null,
  });
}
