import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";
import { getServerWriteClient } from "@/lib/supabase/admin";
import { extractPOFromPdf } from "@/lib/gemini";
import { validatePOData } from "@/lib/validation";
import { appendAuditLog, appendRunLog, upsertStepRun } from "@/lib/pipeline";

export const maxDuration = 60;

export async function POST(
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
    return NextResponse.json(
      { error: `Could not load PO (${error.code || "DB_ERROR"}): ${error.message}` },
      { status: 500 }
    );
  }
  if (!po) {
    return NextResponse.json({ error: "Purchase order not found." }, { status: 404 });
  }
  if (!String(po.storage_path).startsWith(`${auth.companyId}/`)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  if (po.status === "done" || po.status === "approved") {
    return NextResponse.json(
      { error: "Cannot re-extract a PO that has already been approved." },
      { status: 409 }
    );
  }

  const startedAt = new Date().toISOString();
  await db
    .from("purchase_orders")
    .update({ status: "reading", error_message: null })
    .eq("id", id)
    .eq("company_id", auth.companyId);

  await upsertStepRun(db, auth.companyId, id, "ai_read", {
    status: "running",
    status_message: "Downloading PDF from private storage…",
    started_at: startedAt,
    finished_at: null,
    error_message: null,
  });
  await appendRunLog(db, auth.companyId, id, "ai_read", "Opening PDF from private vault…");
  await appendAuditLog(db, auth.companyId, auth.userId, "ai_read_started", {}, id);

  try {
    const { data: pdfBlob, error: dlError } = await db.storage
      .from("po-files")
      .download(po.storage_path);

    if (dlError || !pdfBlob) {
      throw new Error(dlError?.message || "Failed to download PDF from storage.");
    }

    const pdfBuffer = Buffer.from(await pdfBlob.arrayBuffer());

    await upsertStepRun(db, auth.companyId, id, "ai_read", {
      status: "running",
      status_message: "Reading fields with Gemini (no tools, data-only)…",
      started_at: startedAt,
    });
    await appendRunLog(
      db,
      auth.companyId,
      id,
      "ai_read",
      "Sending PDF to Gemini (zero tools, strict JSON schema)…"
    );

    const extraction = await extractPOFromPdf(pdfBuffer);

    await appendRunLog(
      db,
      auth.companyId,
      id,
      "ai_read",
      `Extracted PO #${extraction.data.po_number || "unknown"} · ${extraction.data.lines.length} line item(s) in ${(extraction.durationMs / 1000).toFixed(1)}s`,
      "success"
    );

    await appendRunLog(
      db,
      auth.companyId,
      id,
      "review",
      "Running plain-code checks (totals, catalog, prices, customer, ship date)…"
    );

    // Fetch company catalog and customers strictly scoped to auth.companyId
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

    if (partsRes.error) {
      throw new Error(`Failed to read parts catalog: ${partsRes.error.message}`);
    }
    if (customersRes.error) {
      throw new Error(`Failed to read customers: ${customersRes.error.message}`);
    }

    const validation = validatePOData(
      extraction.data,
      (partsRes.data ?? []).map((p) => ({ ...p, unit_price: Number(p.unit_price) })),
      customersRes.data ?? []
    );

    const finishedAt = new Date().toISOString();
    const { error: updateErr } = await db
      .from("purchase_orders")
      .update({
        status: "needs_review",
        ai_extracted_json: extraction.data,
        reviewed_json: extraction.data,
        validation_json: validation,
        ai_model: extraction.model,
        ai_duration_ms: extraction.durationMs,
        prompt_tokens: extraction.promptTokens,
        candidate_tokens: extraction.candidateTokens,
        total_tokens: extraction.totalTokens,
        estimated_cost_usd: extraction.estimatedCostUsd,
        ai_completed_at: finishedAt,
        error_message: null,
      })
      .eq("id", id)
      .eq("company_id", auth.companyId);

    if (updateErr) {
      throw new Error(`Failed to save extraction results: ${updateErr.message}`);
    }

    await upsertStepRun(db, auth.companyId, id, "ai_read", {
      status: "done",
      status_message: `Read ${extraction.data.lines.length} line(s) · ${extraction.totalTokens ?? "n/a"} tokens`,
      started_at: startedAt,
      finished_at: finishedAt,
      result_json: {
        model: extraction.model,
        duration_ms: extraction.durationMs,
        prompt_tokens: extraction.promptTokens,
        candidate_tokens: extraction.candidateTokens,
        total_tokens: extraction.totalTokens,
        estimated_cost_usd: extraction.estimatedCostUsd,
      },
    });

    await upsertStepRun(db, auth.companyId, id, "review", {
      status: "running",
      status_message: validation.all_passed
        ? "All checks passed — waiting for human approval"
        : "Needs attention — waiting for human review",
      started_at: finishedAt,
    });

    const passCount = validation.checks.filter((c) => c.status === "pass").length;
    await appendRunLog(
      db,
      auth.companyId,
      id,
      "review",
      `Checks complete: ${passCount}/${validation.checks.length} passed. Nothing written yet — awaiting approval.`,
      validation.all_passed ? "success" : "warn"
    );

    await appendAuditLog(
      db,
      auth.companyId,
      auth.userId,
      "ai_read_completed",
      {
        model: extraction.model,
        duration_ms: extraction.durationMs,
        prompt_tokens: extraction.promptTokens,
        candidate_tokens: extraction.candidateTokens,
        total_tokens: extraction.totalTokens,
        estimated_cost_usd: extraction.estimatedCostUsd,
        po_number: extraction.data.po_number,
        line_count: extraction.data.lines.length,
        ai_extracted: extraction.data,
      },
      id
    );

    return NextResponse.json({
      ok: true,
      data: extraction.data,
      validation,
      metrics: {
        model: extraction.model,
        duration_ms: extraction.durationMs,
        prompt_tokens: extraction.promptTokens,
        candidate_tokens: extraction.candidateTokens,
        total_tokens: extraction.totalTokens,
        estimated_cost_usd: extraction.estimatedCostUsd,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "AI extraction failed.";
    const failedAt = new Date().toISOString();

    await db
      .from("purchase_orders")
      .update({ status: "failed", error_message: message })
      .eq("id", id)
      .eq("company_id", auth.companyId);

    await upsertStepRun(db, auth.companyId, id, "ai_read", {
      status: "failed",
      status_message: "AI read failed",
      started_at: startedAt,
      finished_at: failedAt,
      error_message: message,
    });

    await appendRunLog(db, auth.companyId, id, "ai_read", message, "error");
    await appendAuditLog(
      db,
      auth.companyId,
      auth.userId,
      "ai_read_failed",
      { error: message },
      id
    );

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
