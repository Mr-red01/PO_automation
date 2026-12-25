"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Database,
  ExternalLink,
  FolderArchive,
  Loader2,
  Mail,
  Plus,
  Save,
  Trash2,
  Users,
} from "lucide-react";
import type {
  CatalogPart,
  CRMCustomer,
  POAddress,
  POData,
  POLine,
  PurchaseOrderRow,
} from "@/lib/types";
import {
  round2,
  slugifyPathSegment,
  validatePOData,
} from "@/lib/validation";
import { formatCurrency } from "@/lib/pricing";
import { ValidationChips } from "./ValidationChips";

export function ReviewWorkbench({
  po,
  parts,
  customers,
  demoInbox,
}: {
  po: PurchaseOrderRow;
  parts: CatalogPart[];
  customers: Pick<CRMCustomer, "id" | "name" | "normalized_name">[];
  demoInbox: string | null;
}) {
  const router = useRouter();
  const initial: POData = po.reviewed_json ??
    po.ai_extracted_json ?? {
      po_number: "",
      po_date: "",
      customer_name: "",
      buyer: { name: "", email: "", phone: "" },
      bill_to: { name: "", address: "", city: "", state: "", postal_code: "", country: "USA" },
      ship_to: { name: "", address: "", city: "", state: "", postal_code: "", country: "USA" },
      lines: [],
      subtotal: 0,
      tax: 0,
      shipping: 0,
      total: 0,
      requested_ship_date: "",
      notes: "",
    };

  const [form, setForm] = useState<POData>(initial);
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const liveValidation = useMemo(
    () => validatePOData(form, parts, customers),
    [form, parts, customers]
  );

  const partLookup = useMemo(() => {
    const map = new Map<string, CatalogPart>();
    for (const p of parts) map.set(p.part_number.toUpperCase(), p);
    return map;
  }, [parts]);

  const locked = po.status === "approved" || po.status === "done";

  function updateLine(index: number, patch: Partial<POLine>) {
    setForm((prev) => {
      const lines = [...prev.lines];
      const next = { ...lines[index], ...patch };
      if (patch.qty !== undefined || patch.unit_price !== undefined) {
        next.line_total = round2(Number(next.qty) * Number(next.unit_price));
      }
      lines[index] = next;
      return { ...prev, lines };
    });
  }

  function applyCatalogPrice(index: number) {
    const line = form.lines[index];
    const match = partLookup.get(line.part_number.trim().toUpperCase());
    if (!match) return;
    updateLine(index, {
      description: match.description,
      unit: match.unit,
      unit_price: Number(match.unit_price),
      line_total: round2(Number(line.qty) * Number(match.unit_price)),
    });
  }

  function recalculateTotals() {
    setForm((prev) => {
      const lines = prev.lines.map((l) => ({
        ...l,
        line_total: round2(Number(l.qty) * Number(l.unit_price)),
      }));
      const subtotal = round2(lines.reduce((acc, l) => acc + l.line_total, 0));
      const total = round2(subtotal + Number(prev.tax) + Number(prev.shipping));
      return { ...prev, lines, subtotal, total };
    });
  }

  function addLine() {
    setForm((prev) => ({
      ...prev,
      lines: [
        ...prev.lines,
        { part_number: "", description: "", qty: 1, unit: "EA", unit_price: 0, line_total: 0 },
      ],
    }));
  }

  function removeLine(index: number) {
    setForm((prev) => ({
      ...prev,
      lines: prev.lines.filter((_, i) => i !== index),
    }));
  }

  function updateAddress(field: "bill_to" | "ship_to", patch: Partial<POAddress>) {
    setForm((prev) => ({
      ...prev,
      [field]: { ...prev[field], ...patch },
    }));
  }

  async function saveDraft() {
    setMessage(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/pos/${po.id}/draft`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save draft.");
      setMessage({
        kind: "ok",
        text: "Draft saved. Nothing has been written to ERP, CRM, folder, order log, or email.",
      });
    } catch (err) {
      setMessage({
        kind: "err",
        text: err instanceof Error ? err.message : "Failed to save draft.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function approveAndRun() {
    setMessage(null);
    if (!form.po_number.trim() || !form.customer_name.trim()) {
      setMessage({ kind: "err", text: "PO number and customer name are required to approve." });
      return;
    }
    setApproving(true);
    try {
      const res = await fetch(`/api/pos/${po.id}/draft`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not save edits before approving.");
      // Redirect straight to live pipeline view which streams the 5 destination writes
      router.push(`/pos/${po.id}?autoApprove=1`);
      router.refresh();
    } catch (err) {
      setMessage({
        kind: "err",
        text: err instanceof Error ? err.message : "Could not approve PO.",
      });
      setApproving(false);
    }
  }

  const custSlug = slugifyPathSegment(form.customer_name || "customer");
  const poSlug = slugifyPathSegment(form.po_number || "po");

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0f151e] px-5 py-3.5">
        <div className="flex items-center gap-3">
          <Link
            href={`/pos/${po.id}`}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-emerald-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Pipeline
          </Link>
          <span className="text-slate-700">/</span>
          <h1 className="text-sm font-semibold text-white">
            Review PO <span className="font-mono text-emerald-300">{form.po_number || po.original_filename}</span>
          </h1>
          <span className="hidden sm:inline rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] text-amber-300">
            Hold gate — nothing written yet
          </span>
        </div>
        <a
          href={`/api/pos/${po.id}/pdf`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200"
        >
          Open PDF in new tab
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {/* Live checks bar */}
      <div className="rounded-xl border border-slate-800 bg-[#0f151e] p-3.5">
        <ValidationChips checks={liveValidation.checks} showDetails />
      </div>

      {message && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs ${
            message.kind === "ok"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/40 bg-rose-500/10 text-rose-200"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Split View: PDF Left | Grouped Editable Fields Right */}
      <div className="grid gap-5 lg:grid-cols-[minmax(360px,46%)_1fr] items-start">
        {/* LEFT: PDF Viewer */}
        <div className="rounded-2xl border border-slate-800 bg-[#0f151e] overflow-hidden sticky top-20 h-[calc(100vh-140px)] min-h-[540px] flex flex-col">
          <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2 text-[11px] font-mono text-slate-400">
            <span className="truncate">{po.original_filename}</span>
            <span className="text-slate-500">Private vault proxy</span>
          </div>
          <iframe
            src={`/api/pos/${po.id}/pdf`}
            title="PO PDF Preview"
            className="flex-1 w-full bg-slate-950"
          />
        </div>

        {/* RIGHT: Editable Fields Grouped by Destination */}
        <div className="space-y-4 pb-24">
          {/* 1. ERP Sales Order */}
          <section className="rounded-2xl border border-slate-800 bg-[#0f151e] p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-white">1. ERP — Sales Order</h2>
              </div>
              {!locked && (
                <button
                  type="button"
                  onClick={recalculateTotals}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-emerald-300 hover:border-emerald-400/40 cursor-pointer"
                >
                  <Calculator className="h-3 w-3" />
                  Recalculate Totals
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Field
                label="PO Number"
                value={form.po_number}
                disabled={locked}
                mono
                onChange={(v) => setForm((p) => ({ ...p, po_number: v }))}
              />
              <Field
                label="PO Date"
                value={form.po_date}
                disabled={locked}
                placeholder="YYYY-MM-DD"
                mono
                onChange={(v) => setForm((p) => ({ ...p, po_date: v }))}
              />
              <Field
                label="Requested Ship Date"
                value={form.requested_ship_date}
                disabled={locked}
                placeholder="YYYY-MM-DD"
                mono
                onChange={(v) => setForm((p) => ({ ...p, requested_ship_date: v }))}
              />
            </div>

            <datalist id="oakmere-parts-list">
              {parts.map((p) => (
                <option key={p.id} value={p.part_number}>
                  {p.description} — {formatCurrency(p.unit_price)}
                </option>
              ))}
            </datalist>

            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-xs">
                <thead className="bg-slate-950/70 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-2.5 py-2 text-left">Part #</th>
                    <th className="px-2.5 py-2 text-left">Description</th>
                    <th className="px-2 py-2 text-right w-16">Qty</th>
                    <th className="px-2 py-2 text-left w-16">Unit</th>
                    <th className="px-2 py-2 text-right w-24">Price</th>
                    <th className="px-2 py-2 text-right w-24">Total</th>
                    {!locked && <th className="px-2 py-2 w-16" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {form.lines.map((line, i) => {
                    const catalog = partLookup.get(line.part_number.trim().toUpperCase());
                    const mismatch =
                      catalog && Math.abs(Number(line.unit_price) - Number(catalog.unit_price)) > 0.01;
                    return (
                      <tr key={i} className={mismatch ? "bg-amber-500/[0.04]" : ""}>
                        <td className="px-2 py-2 align-top">
                          <input
                            list="oakmere-parts-list"
                            disabled={locked}
                            value={line.part_number}
                            onChange={(e) => updateLine(i, { part_number: e.target.value })}
                            className="w-28 rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[11px] text-emerald-300"
                          />
                          {!catalog && line.part_number && (
                            <div className="mt-0.5 text-[10px] text-rose-300">Not in catalog</div>
                          )}
                          {mismatch && catalog && (
                            <button
                              type="button"
                              onClick={() => applyCatalogPrice(i)}
                              className="mt-0.5 text-[10px] text-amber-300 underline cursor-pointer"
                            >
                              Use {formatCurrency(catalog.unit_price)}
                            </button>
                          )}
                        </td>
                        <td className="px-2 py-2 align-top">
                          <input
                            disabled={locked}
                            value={line.description}
                            onChange={(e) => updateLine(i, { description: e.target.value })}
                            className="w-full min-w-[160px] rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-200"
                          />
                        </td>
                        <td className="px-2 py-2 align-top">
                          <input
                            type="number"
                            step="any"
                            disabled={locked}
                            value={line.qty}
                            onChange={(e) => updateLine(i, { qty: Number(e.target.value) })}
                            className="w-16 rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-right font-mono text-[11px] text-slate-100"
                          />
                        </td>
                        <td className="px-2 py-2 align-top">
                          <input
                            disabled={locked}
                            value={line.unit}
                            onChange={(e) => updateLine(i, { unit: e.target.value })}
                            className="w-14 rounded border border-slate-700 bg-slate-950 px-1.5 py-1 font-mono text-[11px] text-slate-200"
                          />
                        </td>
                        <td className="px-2 py-2 align-top">
                          <input
                            type="number"
                            step="0.01"
                            disabled={locked}
                            value={line.unit_price}
                            onChange={(e) => updateLine(i, { unit_price: Number(e.target.value) })}
                            className="w-22 rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-right font-mono text-[11px] text-slate-100"
                          />
                        </td>
                        <td className="px-2 py-2 align-top">
                          <input
                            type="number"
                            step="0.01"
                            disabled={locked}
                            value={line.line_total}
                            onChange={(e) => updateLine(i, { line_total: Number(e.target.value) })}
                            className="w-24 rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-right font-mono text-[11px] text-white"
                          />
                        </td>
                        {!locked && (
                          <td className="px-2 py-2 align-top text-right">
                            <button
                              type="button"
                              onClick={() => removeLine(i)}
                              className="rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                              title="Remove line"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {!locked && (
              <button
                type="button"
                onClick={addLine}
                className="inline-flex items-center gap-1.5 text-xs text-emerald-300 hover:text-emerald-200 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add line item
              </button>
            )}

            <div className="grid gap-3 sm:grid-cols-4 border-t border-slate-800/80 pt-3">
              <NumberField
                label="Subtotal"
                value={form.subtotal}
                disabled={locked}
                onChange={(v) => setForm((p) => ({ ...p, subtotal: v }))}
              />
              <NumberField
                label="Tax"
                value={form.tax}
                disabled={locked}
                onChange={(v) => setForm((p) => ({ ...p, tax: v }))}
              />
              <NumberField
                label="Shipping"
                value={form.shipping}
                disabled={locked}
                onChange={(v) => setForm((p) => ({ ...p, shipping: v }))}
              />
              <NumberField
                label="Total"
                value={form.total}
                disabled={locked}
                highlight
                onChange={(v) => setForm((p) => ({ ...p, total: v }))}
              />
            </div>

            <Field
              label="PO Notes (extracted verbatim as untrusted data)"
              value={form.notes}
              disabled={locked}
              onChange={(v) => setForm((p) => ({ ...p, notes: v }))}
            />
          </section>

          {/* 2. CRM Customer & Buyer */}
          <section className="rounded-2xl border border-slate-800 bg-[#0f151e] p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-white">2. CRM — Customer &amp; Buyer</h2>
              </div>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${
                  liveValidation.matched_customer_id
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-300"
                }`}
              >
                {liveValidation.matched_customer_id ? "Update existing" : "Create new account"}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="Customer Name"
                value={form.customer_name}
                disabled={locked}
                onChange={(v) => setForm((p) => ({ ...p, customer_name: v }))}
              />
              <Field
                label="Buyer Name"
                value={form.buyer.name}
                disabled={locked}
                onChange={(v) => setForm((p) => ({ ...p, buyer: { ...p.buyer, name: v } }))}
              />
              <Field
                label="Buyer Email (PO only — Demo email goes to test inbox)"
                value={form.buyer.email}
                disabled={locked}
                onChange={(v) => setForm((p) => ({ ...p, buyer: { ...p.buyer, email: v } }))}
              />
              <Field
                label="Buyer Phone"
                value={form.buyer.phone}
                disabled={locked}
                onChange={(v) => setForm((p) => ({ ...p, buyer: { ...p.buyer, phone: v } }))}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 pt-1">
              <AddressEditor
                title="Bill To"
                address={form.bill_to}
                disabled={locked}
                onChange={(patch) => updateAddress("bill_to", patch)}
              />
              <AddressEditor
                title="Ship To"
                address={form.ship_to}
                disabled={locked}
                onChange={(patch) => updateAddress("ship_to", patch)}
              />
            </div>
          </section>

          {/* 3. Customer Folder & Order Log preview */}
          <div className="grid gap-4 sm:grid-cols-2">
            <section className="rounded-2xl border border-slate-800 bg-[#0f151e] p-4 space-y-2">
              <div className="flex items-center gap-2">
                <FolderArchive className="h-4 w-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-white">3. Customer Folder</h2>
              </div>
              <p className="text-[11px] text-slate-400">Saves PDF + approved JSON privately under:</p>
              <div className="rounded-lg bg-slate-950 p-2.5 font-mono text-[11px] text-emerald-300 break-all">
                customers/{custSlug}/{poSlug}/{poSlug}.pdf
                <br />
                customers/{custSlug}/{poSlug}/{poSlug}-approved.json
              </div>
            </section>

            <section className="rounded-2xl border border-slate-800 bg-[#0f151e] p-4 space-y-2">
              <div className="flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-white">4. Order Log Row</h2>
              </div>
              <p className="text-[11px] text-slate-400">Appends row exportable to Excel (.xlsx):</p>
              <div className="rounded-lg bg-slate-950 p-2.5 font-mono text-[11px] text-slate-300 space-y-0.5">
                <div>PO: {form.po_number || "—"} · Lines: {form.lines.length}</div>
                <div>Customer: {form.customer_name || "—"}</div>
                <div className="text-emerald-300">Total: {formatCurrency(form.total)}</div>
              </div>
            </section>
          </div>

          {/* 4. Confirmation Email preview */}
          <section className="rounded-2xl border border-slate-800 bg-[#0f151e] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-white">5. Confirmation Email (Resend)</h2>
              </div>
              <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-0.5 font-mono text-[10px] text-emerald-300">
                Demo Mode Active
              </span>
            </div>
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs text-emerald-100 space-y-1">
              <div>
                <strong>Actual recipient (TEST_INBOX):</strong>{" "}
                <span className="font-mono text-emerald-300">
                  {demoInbox || "NOT CONFIGURED — email step will fail safely"}
                </span>
              </div>
              <div className="text-[11px] text-emerald-200/80">
                PO buyer email (<span className="font-mono">{form.buyer.email || "none"}</span>) is shown inside the message body only and will <strong>never</strong> be emailed.
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Sticky Bottom Action Bar */}
      {!locked && (
        <div className="sticky bottom-3 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700/80 bg-[#0b1018]/95 px-5 py-3 backdrop-blur-md shadow-2xl">
          <div className="text-xs text-slate-400">
            Total: <span className="font-mono font-semibold text-white">{formatCurrency(form.total)}</span>
            <span className="mx-2 text-slate-700">·</span>
            {form.lines.length} line(s)
            <span className="mx-2 text-slate-700">·</span>
            {liveValidation.all_passed ? (
              <span className="text-emerald-300">All checks pass</span>
            ) : (
              <span className="text-amber-300">Check warnings above</span>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={saving || approving}
              onClick={saveDraft}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 disabled:opacity-50 cursor-pointer"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Save Draft
            </button>
            <button
              type="button"
              disabled={approving || saving}
              onClick={approveAndRun}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-300 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {approving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              Approve &amp; Write to All 5
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  disabled,
  placeholder,
  mono,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  placeholder?: string;
  mono?: boolean;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] text-slate-400">{label}</span>
      <input
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-lg border border-slate-700/80 bg-slate-950/70 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-400/60 focus:outline-none disabled:opacity-60 ${
          mono ? "font-mono" : ""
        }`}
      />
    </label>
  );
}

function NumberField({
  label,
  value,
  onChange,
  disabled,
  highlight,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  highlight?: boolean;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] text-slate-400">{label}</span>
      <input
        type="number"
        step="0.01"
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`w-full rounded-lg border bg-slate-950/70 px-2.5 py-1.5 text-right font-mono text-xs focus:border-emerald-400/60 focus:outline-none disabled:opacity-60 ${
          highlight
            ? "border-emerald-500/40 font-semibold text-emerald-300"
            : "border-slate-700/80 text-slate-100"
        }`}
      />
    </label>
  );
}

function AddressEditor({
  title,
  address,
  disabled,
  onChange,
}: {
  title: string;
  address: POAddress;
  disabled?: boolean;
  onChange: (patch: Partial<POAddress>) => void;
}) {
  return (
    <div className="rounded-xl border border-slate-800/80 bg-slate-950/40 p-3 space-y-2">
      <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">{title}</div>
      <Field label="Name" value={address.name} disabled={disabled} onChange={(v) => onChange({ name: v })} />
      <Field label="Street" value={address.address} disabled={disabled} onChange={(v) => onChange({ address: v })} />
      <div className="grid grid-cols-3 gap-2">
        <Field label="City" value={address.city} disabled={disabled} onChange={(v) => onChange({ city: v })} />
        <Field label="State" value={address.state} disabled={disabled} onChange={(v) => onChange({ state: v })} />
        <Field label="Postal" value={address.postal_code} disabled={disabled} mono onChange={(v) => onChange({ postal_code: v })} />
      </div>
    </div>
  );
}
