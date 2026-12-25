import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";
import { poDataSchema } from "@/lib/schemas";
import {
  normalizeCustomerName,
  normalizeIsoDate,
  slugifyPathSegment,
  validatePOData,
} from "@/lib/validation";
import { appendAuditLog, appendRunLog, upsertStepRun } from "@/lib/pipeline";
import { sendPOConfirmationEmail } from "@/lib/email";
import type { POData } from "@/lib/types";

export const maxDuration = 60;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const { supabase, auth } = ctx;
  const { id } = await context.params;

  const { data: po, error } = await supabase
    .from("purchase_orders")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !po) {
    return NextResponse.json({ error: "Purchase order not found." }, { status: 404 });
  }

  // Optional body allows approving directly from the Review screen with unsaved edits
  let incomingData: POData | null = null;
  try {
    const raw = await request.text();
    if (raw.trim()) {
      const parsed = poDataSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid PO field data." }, { status: 400 });
      }
      incomingData = parsed.data;
    }
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const approvedDataRaw = incomingData ?? po.reviewed_json ?? po.ai_extracted_json;
  if (!approvedDataRaw) {
    return NextResponse.json(
      { error: "PO has no extracted data to approve yet." },
      { status: 400 }
    );
  }
  const approvedData = poDataSchema.parse(approvedDataRaw);
  const effectiveCustomerName =
    approvedData.customer_name.trim() || approvedData.bill_to.name.trim();
  if (!effectiveCustomerName) {
    return NextResponse.json(
      { error: "Customer name is required before approving." },
      { status: 400 }
    );
  }
  if (!approvedData.po_number.trim()) {
    return NextResponse.json(
      { error: "PO number is required before approving." },
      { status: 400 }
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const emit = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
      };

      const nowIso = () => new Date().toISOString();
      let anyFailed = false;

      try {
        // Re-run deterministic checks authoritatively on server
        const [partsRes, customersRes] = await Promise.all([
          supabase.from("parts").select("part_number, description, unit, unit_price").eq("active", true),
          supabase.from("customers").select("id, name, normalized_name"),
        ]);
        const validation = validatePOData(
          approvedData,
          (partsRes.data ?? []).map((p) => ({ ...p, unit_price: Number(p.unit_price) })),
          customersRes.data ?? []
        );

        const approvedAt = po.approved_at || nowIso();

        // Mark checkpoint complete & PO approved
        await supabase
          .from("purchase_orders")
          .update({
            status: "approved",
            reviewed_json: approvedData,
            validation_json: validation,
            approved_by: po.approved_by || auth.userId,
            approved_at: approvedAt,
          })
          .eq("id", id);

        await upsertStepRun(supabase, auth.companyId, id, "review", {
          status: "done",
          status_message: `Approved by ${auth.fullName}`,
          finished_at: approvedAt,
          result_json: { approved_by: auth.fullName, approved_at: approvedAt },
        });
        emit({ step: "review", status: "done", message: `Approved by ${auth.fullName}` });

        if (!po.approved_at) {
          await appendRunLog(
            supabase,
            auth.companyId,
            id,
            "review",
            `Approved by ${auth.fullName} — dispatching to 5 destinations`,
            "success"
          );
          await appendAuditLog(
            supabase,
            auth.companyId,
            auth.userId,
            "po_approved",
            {
              po_number: approvedData.po_number,
              customer_name: effectiveCustomerName,
              total: approvedData.total,
              checks_all_passed: validation.all_passed,
            },
            id
          );
        }

        // Load existing step runs for idempotency
        const { data: existingSteps } = await supabase
          .from("po_step_runs")
          .select("step_key, status, status_message, result_json")
          .eq("po_id", id);
        const stepMap = new Map(
          (existingSteps ?? []).map((s) => [s.step_key, s])
        );

        // ---------------------------------------------------------
        // STEP: CRM (Create or update customer & buyer)
        // ---------------------------------------------------------
        let customerId: string | null = null;
        let crmAction = "updated";
        const crmExisting = stepMap.get("crm");
        if (crmExisting?.status === "done" && (crmExisting.result_json as Record<string, unknown>)?.customer_id) {
          customerId = String((crmExisting.result_json as Record<string, unknown>).customer_id);
          emit({ step: "crm", status: "done", message: "Already synced to CRM" });
        } else {
          const started = nowIso();
          await upsertStepRun(supabase, auth.companyId, id, "crm", {
            status: "running",
            status_message: "Matching customer & buyer in CRM…",
            started_at: started,
            error_message: null,
          });
          emit({ step: "crm", status: "running", message: "Updating CRM account…" });

          try {
            const normalized = normalizeCustomerName(effectiveCustomerName);
            const { data: existingCust } = await supabase
              .from("customers")
              .select("id")
              .eq("company_id", auth.companyId)
              .eq("normalized_name", normalized)
              .maybeSingle();

            if (existingCust) {
              customerId = existingCust.id;
              crmAction = "updated";
              const { error: uErr } = await supabase
                .from("customers")
                .update({
                  bill_to: approvedData.bill_to,
                  ship_to: approvedData.ship_to,
                  updated_at: nowIso(),
                })
                .eq("id", customerId);
              if (uErr) throw new Error(uErr.message);
            } else {
              crmAction = "created";
              const accountCode = `${effectiveCustomerName
                .replace(/[^A-Za-z]/g, "")
                .slice(0, 3)
                .toUpperCase() || "NEW"}-${Math.floor(1000 + Math.random() * 9000)}`;
              const { data: newCust, error: iErr } = await supabase
                .from("customers")
                .insert({
                  company_id: auth.companyId,
                  name: effectiveCustomerName,
                  normalized_name: normalized,
                  account_code: accountCode,
                  bill_to: approvedData.bill_to,
                  ship_to: approvedData.ship_to,
                })
                .select("id")
                .single();
              if (iErr || !newCust) throw new Error(iErr?.message || "Failed to create customer");
              customerId = newCust.id;
            }

            // Upsert buyer contact if name or email provided
            if (approvedData.buyer.name.trim() || approvedData.buyer.email.trim()) {
              const buyerEmail = approvedData.buyer.email.trim();
              const buyerName = approvedData.buyer.name.trim() || "Primary Buyer";
              let buyerId: string | null = null;
              if (buyerEmail) {
                const { data: existingBuyer } = await supabase
                  .from("buyers")
                  .select("id")
                  .eq("company_id", auth.companyId)
                  .eq("customer_id", customerId)
                  .ilike("email", buyerEmail)
                  .maybeSingle();
                buyerId = existingBuyer?.id ?? null;
              }
              if (buyerId) {
                await supabase
                  .from("buyers")
                  .update({
                    name: buyerName,
                    phone: approvedData.buyer.phone.trim() || null,
                    updated_at: nowIso(),
                  })
                  .eq("id", buyerId);
              } else {
                await supabase.from("buyers").insert({
                  company_id: auth.companyId,
                  customer_id: customerId,
                  name: buyerName,
                  email: buyerEmail || null,
                  phone: approvedData.buyer.phone.trim() || null,
                });
              }
            }

            const finished = nowIso();
            const msg = `${crmAction === "created" ? "Created" : "Updated"} ${effectiveCustomerName}`;
            await upsertStepRun(supabase, auth.companyId, id, "crm", {
              status: "done",
              status_message: msg,
              started_at: started,
              finished_at: finished,
              result_json: { customer_id: customerId, action: crmAction, customer_name: effectiveCustomerName },
            });
            await appendRunLog(supabase, auth.companyId, id, "crm", msg, "success");
            await appendAuditLog(
              supabase,
              auth.companyId,
              auth.userId,
              "step_crm_completed",
              { customer_id: customerId, customer_name: effectiveCustomerName, action: crmAction },
              id
            );
            emit({ step: "crm", status: "done", message: msg });
          } catch (err) {
            anyFailed = true;
            const msg = err instanceof Error ? err.message : "CRM update failed";
            await upsertStepRun(supabase, auth.companyId, id, "crm", {
              status: "failed",
              status_message: "CRM update failed",
              started_at: started,
              finished_at: nowIso(),
              error_message: msg,
            });
            await appendRunLog(supabase, auth.companyId, id, "crm", msg, "error");
            await appendAuditLog(supabase, auth.companyId, auth.userId, "step_failed", { step: "crm", error: msg }, id);
            emit({ step: "crm", status: "failed", message: msg });
          }
        }

        // ---------------------------------------------------------
        // STEP: ERP (Create sales order + lines)
        // ---------------------------------------------------------
        let soNumber: string | null = null;
        let salesOrderId: string | null = null;
        const { data: existingSO } = await supabase
          .from("sales_orders")
          .select("id, so_number")
          .eq("po_id", id)
          .maybeSingle();

        if (existingSO) {
          salesOrderId = existingSO.id;
          soNumber = existingSO.so_number;
          emit({ step: "erp", status: "done", message: `Sales Order ${soNumber} exists` });
        } else if (!customerId) {
          anyFailed = true;
          const msg = "Skipped ERP because CRM customer step failed.";
          await upsertStepRun(supabase, auth.companyId, id, "erp", {
            status: "failed",
            status_message: msg,
            finished_at: nowIso(),
            error_message: msg,
          });
          emit({ step: "erp", status: "failed", message: msg });
        } else {
          const started = nowIso();
          await upsertStepRun(supabase, auth.companyId, id, "erp", {
            status: "running",
            status_message: "Creating Sales Order in Oakmere ERP…",
            started_at: started,
            error_message: null,
          });
          emit({ step: "erp", status: "running", message: "Creating ERP Sales Order…" });

          try {
            const { data: generatedSo, error: soNumErr } = await supabase.rpc("next_so_number");
            if (soNumErr || !generatedSo) {
              throw new Error(soNumErr?.message || "Failed to generate SO number.");
            }
            soNumber = String(generatedSo);

            const { data: newSo, error: soErr } = await supabase
              .from("sales_orders")
              .insert({
                company_id: auth.companyId,
                po_id: id,
                customer_id: customerId,
                so_number: soNumber,
                po_number: approvedData.po_number.trim(),
                po_date: normalizeIsoDate(approvedData.po_date),
                requested_ship_date: normalizeIsoDate(approvedData.requested_ship_date),
                customer_name: effectiveCustomerName,
                buyer_name: approvedData.buyer.name.trim() || null,
                buyer_email: approvedData.buyer.email.trim() || null,
                bill_to: approvedData.bill_to,
                ship_to: approvedData.ship_to,
                subtotal: approvedData.subtotal,
                tax: approvedData.tax,
                shipping: approvedData.shipping,
                total: approvedData.total,
                status: "open",
                created_by: auth.userId,
              })
              .select("id")
              .single();
            if (soErr || !newSo) throw new Error(soErr?.message || "Failed to create sales order");
            salesOrderId = newSo.id;

            if (approvedData.lines.length > 0) {
              const lineRows = approvedData.lines.map((l, idx) => ({
                company_id: auth.companyId,
                sales_order_id: salesOrderId!,
                line_number: idx + 1,
                part_number: l.part_number.trim(),
                description: l.description.trim(),
                qty: l.qty,
                unit: l.unit.trim() || "EA",
                unit_price: l.unit_price,
                line_total: l.line_total,
              }));
              const { error: lineErr } = await supabase
                .from("sales_order_lines")
                .insert(lineRows);
              if (lineErr) throw new Error(lineErr.message);
            }

            const msg = `Created ${soNumber} (${approvedData.lines.length} line(s))`;
            await upsertStepRun(supabase, auth.companyId, id, "erp", {
              status: "done",
              status_message: msg,
              started_at: started,
              finished_at: nowIso(),
              result_json: { sales_order_id: salesOrderId, so_number: soNumber },
            });
            await appendRunLog(supabase, auth.companyId, id, "erp", msg, "success");
            await appendAuditLog(
              supabase,
              auth.companyId,
              auth.userId,
              "step_erp_completed",
              { sales_order_id: salesOrderId, so_number: soNumber, total: approvedData.total },
              id
            );
            emit({ step: "erp", status: "done", message: msg });
          } catch (err) {
            anyFailed = true;
            const msg = err instanceof Error ? err.message : "ERP creation failed";
            await upsertStepRun(supabase, auth.companyId, id, "erp", {
              status: "failed",
              status_message: "ERP write failed",
              started_at: started,
              finished_at: nowIso(),
              error_message: msg,
            });
            await appendRunLog(supabase, auth.companyId, id, "erp", msg, "error");
            await appendAuditLog(supabase, auth.companyId, auth.userId, "step_failed", { step: "erp", error: msg }, id);
            emit({ step: "erp", status: "failed", message: msg });
          }
        }

        // ---------------------------------------------------------
        // STEP: CUSTOMER FOLDER (Save PDF + approved JSON)
        // ---------------------------------------------------------
        const folderExisting = stepMap.get("folder");
        if (folderExisting?.status === "done") {
          emit({ step: "folder", status: "done", message: folderExisting.status_message || "Already archived" });
        } else if (!customerId) {
          anyFailed = true;
          const msg = "Skipped Customer Folder because CRM customer step failed.";
          await upsertStepRun(supabase, auth.companyId, id, "folder", {
            status: "failed",
            status_message: msg,
            finished_at: nowIso(),
            error_message: msg,
          });
          emit({ step: "folder", status: "failed", message: msg });
        } else {
          const started = nowIso();
          await upsertStepRun(supabase, auth.companyId, id, "folder", {
            status: "running",
            status_message: "Saving PDF & approved JSON to customer folder…",
            started_at: started,
            error_message: null,
          });
          emit({ step: "folder", status: "running", message: "Saving to customer folder…" });

          try {
            const custSlug = slugifyPathSegment(effectiveCustomerName);
            const poSlug = slugifyPathSegment(approvedData.po_number);
            const baseFolder = `${auth.companyId}/customers/${custSlug}/${poSlug}`;
            const pdfDestPath = `${baseFolder}/${poSlug}.pdf`;
            const jsonDestPath = `${baseFolder}/${poSlug}-approved.json`;

            const { data: pdfBlob, error: dlErr } = await supabase.storage
              .from("po-files")
              .download(po.storage_path);
            if (dlErr || !pdfBlob) throw new Error(dlErr?.message || "Failed to read original PDF");
            const pdfBuf = Buffer.from(await pdfBlob.arrayBuffer());

            const jsonBuf = Buffer.from(
              JSON.stringify(
                {
                  po_id: id,
                  so_number: soNumber,
                  approved_by: auth.fullName,
                  approved_at: approvedAt,
                  fields: approvedData,
                  validation,
                },
                null,
                2
              ),
              "utf8"
            );

            const { error: upPdfErr } = await supabase.storage
              .from("po-files")
              .upload(pdfDestPath, pdfBuf, { contentType: "application/pdf", upsert: true });
            if (upPdfErr) throw new Error(upPdfErr.message);

            const { error: upJsonErr } = await supabase.storage
              .from("po-files")
              .upload(jsonDestPath, jsonBuf, { contentType: "application/json", upsert: true });
            if (upJsonErr) throw new Error(upJsonErr.message);

            await supabase.from("customer_files").upsert(
              [
                {
                  company_id: auth.companyId,
                  customer_id: customerId,
                  po_id: id,
                  file_type: "po_pdf",
                  storage_path: pdfDestPath,
                  filename: `${poSlug}.pdf`,
                  size_bytes: pdfBuf.length,
                },
                {
                  company_id: auth.companyId,
                  customer_id: customerId,
                  po_id: id,
                  file_type: "approved_json",
                  storage_path: jsonDestPath,
                  filename: `${poSlug}-approved.json`,
                  size_bytes: jsonBuf.length,
                },
              ],
              { onConflict: "po_id,file_type" }
            );

            const msg = `Saved ${poSlug}.pdf & JSON`;
            await upsertStepRun(supabase, auth.companyId, id, "folder", {
              status: "done",
              status_message: msg,
              started_at: started,
              finished_at: nowIso(),
              result_json: { folder: baseFolder, files: [`${poSlug}.pdf`, `${poSlug}-approved.json`] },
            });
            await appendRunLog(supabase, auth.companyId, id, "folder", `Archived to ${custSlug}/${poSlug}/`, "success");
            await appendAuditLog(
              supabase,
              auth.companyId,
              auth.userId,
              "step_folder_completed",
              { folder: baseFolder, customer_id: customerId },
              id
            );
            emit({ step: "folder", status: "done", message: msg });
          } catch (err) {
            anyFailed = true;
            const msg = err instanceof Error ? err.message : "Folder save failed";
            await upsertStepRun(supabase, auth.companyId, id, "folder", {
              status: "failed",
              status_message: "Folder write failed",
              started_at: started,
              finished_at: nowIso(),
              error_message: msg,
            });
            await appendRunLog(supabase, auth.companyId, id, "folder", msg, "error");
            await appendAuditLog(supabase, auth.companyId, auth.userId, "step_failed", { step: "folder", error: msg }, id);
            emit({ step: "folder", status: "failed", message: msg });
          }
        }

        // ---------------------------------------------------------
        // STEP: ORDER LOG (Row for Excel export)
        // ---------------------------------------------------------
        const { data: existingLog } = await supabase
          .from("order_log_entries")
          .select("id")
          .eq("po_id", id)
          .maybeSingle();

        if (existingLog) {
          emit({ step: "order_log", status: "done", message: "Row already in Order Log" });
        } else {
          const started = nowIso();
          await upsertStepRun(supabase, auth.companyId, id, "order_log", {
            status: "running",
            status_message: "Appending row to Order Log…",
            started_at: started,
            error_message: null,
          });
          emit({ step: "order_log", status: "running", message: "Adding Order Log row…" });

          try {
            const { error: logErr } = await supabase.from("order_log_entries").insert({
              company_id: auth.companyId,
              po_id: id,
              so_number: soNumber || "PENDING",
              po_number: approvedData.po_number.trim(),
              customer_name: effectiveCustomerName,
              buyer_name: approvedData.buyer.name.trim() || null,
              buyer_email: approvedData.buyer.email.trim() || null,
              po_date: normalizeIsoDate(approvedData.po_date),
              requested_ship_date: normalizeIsoDate(approvedData.requested_ship_date),
              line_count: approvedData.lines.length,
              subtotal: approvedData.subtotal,
              tax: approvedData.tax,
              shipping: approvedData.shipping,
              total: approvedData.total,
              status: "approved",
              approved_by_name: auth.fullName,
              approved_at: approvedAt,
            });
            if (logErr) throw new Error(logErr.message);

            const msg = `Logged ${approvedData.po_number} (${soNumber || "SO"})`;
            await upsertStepRun(supabase, auth.companyId, id, "order_log", {
              status: "done",
              status_message: msg,
              started_at: started,
              finished_at: nowIso(),
              result_json: { so_number: soNumber, po_number: approvedData.po_number },
            });
            await appendRunLog(supabase, auth.companyId, id, "order_log", msg, "success");
            await appendAuditLog(
              supabase,
              auth.companyId,
              auth.userId,
              "step_order_log_completed",
              { so_number: soNumber, po_number: approvedData.po_number },
              id
            );
            emit({ step: "order_log", status: "done", message: msg });
          } catch (err) {
            anyFailed = true;
            const msg = err instanceof Error ? err.message : "Order log insert failed";
            await upsertStepRun(supabase, auth.companyId, id, "order_log", {
              status: "failed",
              status_message: "Order log write failed",
              started_at: started,
              finished_at: nowIso(),
              error_message: msg,
            });
            await appendRunLog(supabase, auth.companyId, id, "order_log", msg, "error");
            await appendAuditLog(supabase, auth.companyId, auth.userId, "step_failed", { step: "order_log", error: msg }, id);
            emit({ step: "order_log", status: "failed", message: msg });
          }
        }

        // ---------------------------------------------------------
        // STEP: EMAIL (Demo Mode -> ALWAYS TEST_INBOX via Resend)
        // ---------------------------------------------------------
        const emailExisting = stepMap.get("email");
        if (emailExisting?.status === "done") {
          emit({ step: "email", status: "done", message: emailExisting.status_message || "Confirmation already sent" });
        } else {
          const started = nowIso();
          await upsertStepRun(supabase, auth.companyId, id, "email", {
            status: "running",
            status_message: "Sending confirmation email (Demo Mode)…",
            started_at: started,
            error_message: null,
          });
          emit({ step: "email", status: "running", message: "Sending via Resend (Demo Mode)…" });

          try {
            const mail = await sendPOConfirmationEmail({
              po: approvedData,
              soNumber: soNumber || "PENDING",
              approvedByName: auth.fullName,
            });
            const msg = `Sent to ${mail.sentTo} (demo)`;
            await upsertStepRun(supabase, auth.companyId, id, "email", {
              status: "done",
              status_message: msg,
              started_at: started,
              finished_at: nowIso(),
              result_json: {
                message_id: mail.messageId,
                sent_to: mail.sentTo,
                intended_recipient: mail.intendedRecipient,
                demo_mode: true,
              },
            });
            await appendRunLog(
              supabase,
              auth.companyId,
              id,
              "email",
              `Confirmation sent to test inbox ${mail.sentTo} (intended: ${mail.intendedRecipient})`,
              "success"
            );
            await appendAuditLog(
              supabase,
              auth.companyId,
              auth.userId,
              "step_email_sent",
              {
                message_id: mail.messageId,
                sent_to: mail.sentTo,
                intended_recipient: mail.intendedRecipient,
                demo_mode: true,
              },
              id
            );
            emit({ step: "email", status: "done", message: msg });
          } catch (err) {
            anyFailed = true;
            const msg = err instanceof Error ? err.message : "Email send failed";
            await upsertStepRun(supabase, auth.companyId, id, "email", {
              status: "failed",
              status_message: "Email send failed",
              started_at: started,
              finished_at: nowIso(),
              error_message: msg,
            });
            await appendRunLog(supabase, auth.companyId, id, "email", msg, "error");
            await appendAuditLog(supabase, auth.companyId, auth.userId, "step_failed", { step: "email", error: msg }, id);
            emit({ step: "email", status: "failed", message: msg });
          }
        }

        // Finalize PO status
        if (!anyFailed) {
          const completedAt = nowIso();
          await supabase
            .from("purchase_orders")
            .update({ status: "done", completed_at: completedAt, error_message: null })
            .eq("id", id);
          emit({ done: true, status: "done", completed_at: completedAt });
        } else {
          await supabase
            .from("purchase_orders")
            .update({
              status: "approved",
              error_message: "One or more destination steps failed. Review step logs and retry.",
            })
            .eq("id", id);
          emit({ done: true, status: "approved", partialFailure: true });
        }
      } catch (outerErr) {
        const msg = outerErr instanceof Error ? outerErr.message : "Approval failed.";
        emit({ done: true, error: msg });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
