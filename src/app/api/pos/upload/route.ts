import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";
import { appendAuditLog, appendRunLog, upsertStepRun } from "@/lib/pipeline";
import { slugifyPathSegment } from "@/lib/validation";
import type { StepKey } from "@/lib/types";

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_UPLOADS_PER_HOUR = 50;

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const { supabase, auth } = ctx;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form upload." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing PDF file field." }, { status: 400 });
  }

  if (file.size === 0) {
    return NextResponse.json({ error: "Uploaded file is empty." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "PDF exceeds the 10 MB limit." }, { status: 400 });
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // Verify %PDF- magic bytes (don't trust Content-Type alone)
  const magic = buffer.subarray(0, 5).toString("ascii");
  if (magic !== "%PDF-") {
    return NextResponse.json(
      { error: "File is not a valid PDF document." },
      { status: 400 }
    );
  }

  const poId = crypto.randomUUID();
  const safeBase = slugifyPathSegment(file.name.replace(/\.pdf$/i, ""));
  const cleanFilename = `${safeBase}.pdf`;
  const storagePath = `${auth.companyId}/pos/${poId}/${cleanFilename}`;

  // Upload to private bucket first; clean up if rate limit blocks the DB insert.
  const { error: uploadError } = await supabase.storage
    .from("po-files")
    .upload(storagePath, buffer, {
      contentType: "application/pdf",
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json(
      { error: `Storage upload failed: ${uploadError.message}` },
      { status: 500 }
    );
  }

  // Atomic rate-limit check + PO creation (50 POs / user / rolling hour)
  const { data: createdPo, error: rpcError } = await supabase.rpc(
    "create_po_if_under_limit",
    {
      p_po_id: poId,
      p_original_filename: file.name.slice(0, 200),
      p_storage_path: storagePath,
      p_file_size_bytes: buffer.length,
      p_max_per_hour: MAX_UPLOADS_PER_HOUR,
    }
  );

  if (rpcError) {
    await supabase.storage.from("po-files").remove([storagePath]);
    if (rpcError.message.includes("RATE_LIMIT_EXCEEDED")) {
      return NextResponse.json(
        { error: "Upload limit reached: max 50 POs per hour per user." },
        { status: 429, headers: { "Retry-After": "3600" } }
      );
    }
    return NextResponse.json(
      { error: `Could not create PO record: ${rpcError.message}` },
      { status: 500 }
    );
  }

  const now = new Date().toISOString();
  await upsertStepRun(supabase, auth.companyId, poId, "upload", {
    status: "done",
    status_message: `Saved ${file.name} (${Math.round(buffer.length / 1024)} KB)`,
    started_at: now,
    finished_at: now,
    result_json: { filename: file.name, size_bytes: buffer.length, storage_path: storagePath },
  });

  const pendingSteps: StepKey[] = ["ai_read", "review", "erp", "crm", "folder", "order_log", "email"];
  for (const stepKey of pendingSteps) {
    await upsertStepRun(supabase, auth.companyId, poId, stepKey, {
      status: "pending",
      status_message: null,
    });
  }

  await appendRunLog(
    supabase,
    auth.companyId,
    poId,
    "upload",
    `Received ${file.name} (${Math.round(buffer.length / 1024)} KB) — PDF header verified`,
    "success"
  );
  await appendAuditLog(
    supabase,
    auth.companyId,
    auth.userId,
    "po_uploaded",
    {
      filename: file.name,
      size_bytes: buffer.length,
      storage_path: storagePath,
    },
    poId
  );

  return NextResponse.json({ po: createdPo }, { status: 201 });
}
