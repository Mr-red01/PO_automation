import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const { supabase } = ctx;
  const { id } = await context.params;

  const { data: po, error } = await supabase
    .from("purchase_orders")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !po) {
    return NextResponse.json({ error: "Purchase order not found." }, { status: 404 });
  }

  const [stepsRes, logsRes, soRes, filesRes] = await Promise.all([
    supabase
      .from("po_step_runs")
      .select("*")
      .eq("po_id", id),
    supabase
      .from("po_run_logs")
      .select("*")
      .eq("po_id", id)
      .order("created_at", { ascending: true }),
    supabase
      .from("sales_orders")
      .select("id, so_number, po_number, status, total, customer_id, created_at")
      .eq("po_id", id)
      .maybeSingle(),
    supabase
      .from("customer_files")
      .select("id, file_type, filename, size_bytes, created_at")
      .eq("po_id", id),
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
