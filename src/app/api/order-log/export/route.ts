import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";
import { buildOrderLogWorkbook } from "@/lib/excel";
import { appendAuditLog } from "@/lib/pipeline";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const { supabase, auth } = ctx;

  const { data: rows, error } = await supabase
    .from("order_log_entries")
    .select("*")
    .order("approved_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const buffer = await buildOrderLogWorkbook(
    auth.companyName,
    (rows ?? []).map((r) => ({
      ...r,
      subtotal: Number(r.subtotal),
      tax: Number(r.tax),
      shipping: Number(r.shipping),
      total: Number(r.total),
      line_count: Number(r.line_count),
    }))
  );

  await appendAuditLog(supabase, auth.companyId, auth.userId, "order_log_exported", {
    row_count: rows?.length ?? 0,
  });

  const dateStamp = new Date().toISOString().slice(0, 10);
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="oakmere-order-log-${dateStamp}.xlsx"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
