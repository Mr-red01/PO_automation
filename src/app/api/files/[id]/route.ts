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

  const { data: fileRow, error } = await supabase
    .from("customer_files")
    .select("storage_path, filename, file_type")
    .eq("id", id)
    .single();

  if (error || !fileRow) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  const { data: blob, error: dlErr } = await supabase.storage
    .from("po-files")
    .download(fileRow.storage_path);

  if (dlErr || !blob) {
    return NextResponse.json({ error: "Stored file unavailable." }, { status: 404 });
  }

  const bytes = Buffer.from(await blob.arrayBuffer());
  const safeName = fileRow.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const contentType =
    fileRow.file_type === "approved_json" ? "application/json" : "application/pdf";

  return new Response(bytes, {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${safeName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
