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
    .select("storage_path, original_filename")
    .eq("id", id)
    .single();

  if (error || !po) {
    return NextResponse.json({ error: "Purchase order not found." }, { status: 404 });
  }

  const { data: blob, error: dlErr } = await supabase.storage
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
