import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";
import { getServerWriteClient } from "@/lib/supabase/admin";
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
  const { client: db, isServiceRole } = getServerWriteClient(supabase);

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

  // Upload to private company-scoped storage path
  const { error: uploadError } = await db.storage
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

  // Enforce 50 POs / hour / user rate limit & insert PO row
  let createdPo: Record<string, unknown> | null = null;

  if (isServiceRole) {
    // Explicit company- and user-scoped rate limit check when using service-role client
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count, error: countErr } = await db
      .from("purchase_orders")
      .select("id", { count: "exact", head: true })
      .eq("company_id", auth.companyId)
      .eq("uploaded_by", auth.userId)
      .gte("uploaded_at", oneHourAgo);

    if (countErr) {
      await db.storage.from("po-files").remove([storagePath]);
      return NextResponse.json(
        { error: `Could not check upload rate limit: ${countErr.message}` },
        { status: 500 }
      );
    }

    if ((count ?? 0) >= MAX_UPLOADS_PER_HOUR) {
      await db.storage.from("po-files").remove([storagePath]);
      return NextResponse.json(
        { error: "Upload limit reached: max 50 POs per hour per user." },
        { status: 429, headers: { "Retry-After": "3600" } }
      );
    }

    const { data: inserted, error: insertErr } = await db
      .from("purchase_orders")
      .insert({
        id: poId,
        company_id: auth.companyId,
        uploaded_by: auth.userId,
        status: "reading",
        original_filename: file.name.slice(0, 200),
        storage_path: storagePath,
        file_size_bytes: buffer.length,
      })
      .select("*")
      .single();

    if (insertErr || !inserted) {
      await db.storage.from("po-files").remove([storagePath]);
      return NextResponse.json(
        { error: `Could not create PO record: ${insertErr?.message ?? "Unknown error"}` },
        { status: 500 }
      );
    }
    createdPo = inserted;
  } else {
    // Authenticated RLS client path: atomic RPC checks auth.uid() & rate limit
    const { data: rpcRow, error: rpcError } = await supabase.rpc(
      "create_po_if_under_limit",
      {
        p_po_id: poId,
        p_original_filename: file.name.slice(0, 200),
        p_storage_path: storagePath,
        p_file_size_bytes: buffer.length,
        p_max_per_hour: MAX_UPLOADS_PER_HOUR,
      }
    );

    if (rpcError || !rpcRow) {
      await db.storage.from("po-files").remove([storagePath]);
      if (rpcError?.message.includes("RATE_LIMIT_EXCEEDED")) {
        return NextResponse.json(
          { error: "Upload limit reached: max 50 POs per hour per user." },
          { status: 429, headers: { "Retry-After": "3600" } }
        );
      }
      return NextResponse.json(
        {
          error: `Could not create PO record (${rpcError?.code || "DB_ERROR"}): ${rpcError?.message ?? "No row returned"}. Apply supabase/migrations/0002_grants_and_rls_fix.sql or set SUPABASE_SERVICE_ROLE_KEY.`,
        },
        { status: 500 }
      );
    }
    createdPo = rpcRow as Record<string, unknown>;
  }

  const now = new Date().toISOString();
  await upsertStepRun(db, auth.companyId, poId, "upload", {
    status: "done",
    status_message: `Saved ${file.name} (${Math.round(buffer.length / 1024)} KB)`,
    started_at: now,
    finished_at: now,
    result_json: {
      filename: file.name,
      size_bytes: buffer.length,
      storage_path: storagePath,
    },
  });

  const pendingSteps: StepKey[] = [
    "ai_read",
    "review",
    "erp",
    "crm",
    "folder",
    "order_log",
    "email",
  ];
  for (const stepKey of pendingSteps) {
    await upsertStepRun(db, auth.companyId, poId, stepKey, {
      status: "pending",
      status_message: null,
    });
  }

  await appendRunLog(
    db,
    auth.companyId,
    poId,
    "upload",
    `Received ${file.name} (${Math.round(buffer.length / 1024)} KB) — PDF header verified`,
    "success"
  );
  await appendAuditLog(
    db,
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
