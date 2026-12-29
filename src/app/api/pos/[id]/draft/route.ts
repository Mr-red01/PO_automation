import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";
import { getServerWriteClient } from "@/lib/supabase/admin";
import { poDataSchema } from "@/lib/schemas";
import { validatePOData } from "@/lib/validation";
import { appendAuditLog, appendRunLog } from "@/lib/pipeline";

export async function PATCH(
  request: Request,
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
    .select("id, status")
    .eq("id", id)
    .eq("company_id", auth.companyId)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: `Could not load PO (${error.code || "DB_ERROR"}): ${error.message}` },
      { status: 500 }
    );
  }
  if (!po) {
    return NextResponse.json({ error: "Purchase order not found." }, { status: 404 });
  }
  if (po.status === "approved" || po.status === "done") {
    return NextResponse.json(
      { error: "Cannot edit a PO after it has been approved." },
      { status: 409 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = poDataSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error in PO draft fields.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const [partsRes, customersRes] = await Promise.all([
    db
      .from("parts")
      .select("part_number, description, unit, unit_price")
      .eq("company_id", auth.companyId)
      .eq("active", true),
    db
      .from("customers")
      .select("id, name, normalized_name")
      .eq("company_id", auth.companyId),
  ]);

  const validation = validatePOData(
    parsed.data,
    (partsRes.data ?? []).map((p) => ({ ...p, unit_price: Number(p.unit_price) })),
    customersRes.data ?? []
  );

  const { error: updateError } = await db
    .from("purchase_orders")
    .update({
      reviewed_json: parsed.data,
      validation_json: validation,
    })
    .eq("id", id)
    .eq("company_id", auth.companyId);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  await appendRunLog(
    db,
    auth.companyId,
    id,
    "review",
    `Draft saved by ${auth.fullName} — nothing written to downstream systems yet.`
  );
  await appendAuditLog(
    db,
    auth.companyId,
    auth.userId,
    "draft_edited",
    {
      po_number: parsed.data.po_number,
      line_count: parsed.data.lines.length,
      total: parsed.data.total,
    },
    id
  );

  return NextResponse.json({ ok: true, reviewed: parsed.data, validation });
}
