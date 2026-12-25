import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, Loader2, Plus, XCircle } from "lucide-react";
import { getAuthContext } from "@/lib/supabase/server";
import { formatCurrency, formatDateTime, formatDurationMs } from "@/lib/pricing";
import type { POData, POStatus, ValidationResult } from "@/lib/types";

const COLUMNS: { key: POStatus; title: string; accent: string; desc: string }[] = [
  { key: "reading", title: "Reading", accent: "text-sky-300 border-sky-500/30 bg-sky-500/10", desc: "Gemini extracting PDF fields" },
  { key: "needs_review", title: "Needs Review", accent: "text-amber-300 border-amber-500/30 bg-amber-500/10", desc: "Awaiting human approval" },
  { key: "approved", title: "Approved", accent: "text-indigo-300 border-indigo-500/30 bg-indigo-500/10", desc: "Writing to 5 destinations" },
  { key: "done", title: "Done", accent: "text-emerald-300 border-emerald-500/30 bg-emerald-500/10", desc: "All 5 systems updated" },
];

export default async function QueuePage() {
  const ctx = await getAuthContext();
  if (!ctx) return null;
  const { supabase } = ctx;

  const { data: pos } = await supabase
    .from("purchase_orders")
    .select("*")
    .order("uploaded_at", { ascending: false });

  const list = pos ?? [];
  const failedList = list.filter((p) => p.status === "failed");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white">PO Queue</h1>
          <p className="text-xs text-slate-400">
            Track the whole day of purchase orders from PDF arrival through all 5 writes.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-300 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          Upload PO
        </Link>
      </div>

      {/* 4-column board */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 items-start">
        {COLUMNS.map((col) => {
          const items = list.filter((p) => p.status === col.key);
          return (
            <section
              key={col.key}
              className="rounded-2xl border border-slate-800 bg-[#0f151e]/85 overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
                <div>
                  <div className="text-xs font-semibold text-white">{col.title}</div>
                  <div className="text-[11px] text-slate-500">{col.desc}</div>
                </div>
                <span className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold ${col.accent}`}>
                  {items.length}
                </span>
              </div>
              <div className="p-3 space-y-2.5 min-h-[220px]">
                {items.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-800 px-3 py-6 text-center text-[11px] text-slate-600">
                    Empty
                  </div>
                ) : (
                  items.map((po) => {
                    const fields = (po.reviewed_json ?? po.ai_extracted_json) as POData | null;
                    const val = po.validation_json as ValidationResult | null;
                    const passCount = val?.checks.filter((c) => c.status === "pass").length ?? 0;
                    const totalChecks = val?.checks.length ?? 0;
                    const targetHref =
                      po.status === "needs_review" ? `/pos/${po.id}/review` : `/pos/${po.id}`;

                    return (
                      <Link
                        key={po.id}
                        href={targetHref}
                        className="block rounded-xl border border-slate-800 bg-slate-950/70 p-3 hover:border-emerald-400/40 transition-colors space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-mono text-xs font-semibold text-white truncate">
                              {fields?.po_number || po.original_filename}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {fields?.customer_name || "Reading PDF…"}
                            </div>
                          </div>
                          {po.status === "reading" ? (
                            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-sky-400" />
                          ) : po.status === "done" ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          ) : (
                            <Clock className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                          )}
                        </div>

                        <div className="flex items-center justify-between text-[11px] font-mono">
                          <span className="text-slate-200 tabular-nums">
                            {fields ? formatCurrency(fields.total) : "—"}
                          </span>
                          {totalChecks > 0 && (
                            <span
                              className={
                                val?.all_passed ? "text-emerald-300" : "text-amber-300"
                              }
                            >
                              {passCount}/{totalChecks} checks
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 border-t border-slate-800/80 pt-1.5">
                          <span>{formatDateTime(po.uploaded_at)}</span>
                          {po.ai_duration_ms != null && (
                            <span>AI {formatDurationMs(po.ai_duration_ms)}</span>
                          )}
                        </div>
                      </Link>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Failed extractions (if any) */}
      {failedList.length > 0 && (
        <section className="rounded-2xl border border-rose-500/35 bg-rose-500/[0.05] p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-rose-300">
            <XCircle className="h-4 w-4" />
            Failed Reads ({failedList.length})
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {failedList.map((po) => (
              <Link
                key={po.id}
                href={`/pos/${po.id}`}
                className="rounded-xl border border-rose-500/30 bg-slate-950/70 p-3 hover:border-rose-400/60 space-y-1"
              >
                <div className="flex items-center gap-1.5 text-xs font-mono text-white truncate">
                  <AlertTriangle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                  {po.original_filename}
                </div>
                <div className="text-[11px] text-rose-200/80 line-clamp-2">
                  {po.error_message || "Extraction error — open to retry."}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
