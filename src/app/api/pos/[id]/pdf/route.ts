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
    .select("storage_path, original_filename")
    .eq("id", id)
    .eq("company_id", auth.companyId)
    .maybeSingle();

  if (error || !po) {
    return NextResponse.json({ error: "Purchase order not found." }, { status: 404 });
  }
  if (!po.storage_path.startsWith(`${auth.companyId}/`)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  const { data: blob, error: dlErr } = await db.storage
    .from("po-files")
    .download(po.storage_path);

  if (dlErr || !blob) {
    return NextResponse.json({ error: "PDF file unavailable." }, { status: 404 });
  }

  const bytes = Buffer.from(await blob.arrayBuffer());
  const safeName = po.original_filename.replace(/[^a-zA-Z0-9._-]/g, "_");

  return new Response(bytes, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${safeName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
