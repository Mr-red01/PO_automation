import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, Sparkles, ShieldCheck } from "lucide-react";
import { getAuthContext } from "@/lib/supabase/server";
import { UploadDropzone } from "@/components/UploadDropzone";
import { DESTINATION_STEPS } from "@/lib/pipeline";
import { formatCurrency, formatDateTime } from "@/lib/pricing";
import type { POData } from "@/lib/types";

export default async function HomePage() {
  const ctx = await getAuthContext();
  if (!ctx) return null;
  const { supabase, auth } = ctx;

  const [recentPosRes, countsRes] = await Promise.all([
    supabase
      .from("purchase_orders")
      .select("id, status, original_filename, reviewed_json, ai_extracted_json, uploaded_at")
      .order("uploaded_at", { ascending: false })
      .limit(6),
    supabase.from("purchase_orders").select("status"),
  ]);

  const recentPos = recentPosRes.data ?? [];
  const allPos = countsRes.data ?? [];
  const countBy = (s: string) => allPos.filter((p) => p.status === s).length;

  return (
    <div className="space-y-8">
      {/* Hero Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-emerald-300">
            Live Order Pipeline · {auth.companyName}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Turn incoming PO PDFs into verified orders
          </h1>
          <p className="max-w-2xl text-sm text-slate-400">
            Gemini reads the PDF with zero tools, plain code verifies totals and catalog pricing,
            and nothing is written to ERP, CRM, folder, order log, or email until you click Approve.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <StatPill label="Reading" value={countBy("reading")} tone="sky" />
          <StatPill label="Review" value={countBy("needs_review")} tone="amber" />
          <StatPill label="Done" value={countBy("done")} tone="emerald" />
        </div>
      </div>

      {/* Upload Dropzone + 3 Sample POs */}
      <UploadDropzone />

      {/* Pipeline Overview Blueprint */}
      <div className="rounded-2xl border border-slate-800 bg-[#0f151e]/80 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
            How every order flows
          </span>
          <Link
            href="/queue"
            className="inline-flex items-center gap-1 text-xs text-emerald-300 hover:text-emerald-200"
          >
            View full Queue
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid gap-3 md:grid-cols-4 items-center">
          <MiniStage num="01" icon={Clock} title="PO Arrives" sub="PDF verified & stored privately" />
          <MiniStage num="02" icon={Sparkles} title="AI Reads PO" sub="Gemini JSON · no tools · data only" />
          <MiniStage num="03" icon={ShieldCheck} title="Human Checkpoint" sub="5 plain-code checks + editable review" />
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              On Approve → All 5
            </div>
            <div className="flex flex-wrap gap-1">
              {DESTINATION_STEPS.map((d) => (
                <span
                  key={d.key}
                  className="rounded border border-emerald-400/25 bg-slate-950/60 px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
                >
                  {d.shortTitle}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Recent POs */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Recent Purchase Orders</h2>
          {recentPos.length > 0 && (
            <Link href="/queue" className="text-xs text-emerald-300 hover:text-emerald-200">
              Open Queue Board →
            </Link>
          )}
        </div>
        {recentPos.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#0f151e]/60 p-6 text-center text-xs text-slate-400">
            No purchase orders uploaded yet. Drop a PDF above or click <strong className="text-emerald-300">Run PO</strong> on one of the 3 sample PDFs.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recentPos.map((po) => {
              const fields = (po.reviewed_json ?? po.ai_extracted_json) as POData | null;
              return (
                <Link
                  key={po.id}
                  href={`/pos/${po.id}`}
                  className="group rounded-xl border border-slate-800 bg-[#0f151e] p-4 hover:border-emerald-400/40 transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-white group-hover:text-emerald-300 truncate">
                      {fields?.po_number || po.original_filename}
                    </span>
                    <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-mono uppercase text-slate-300">
                      {po.status.replace("_", " ")}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 truncate">
                    {fields?.customer_name || "Extracting…"}
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 pt-1">
                    <span>{fields ? formatCurrency(fields.total) : "—"}</span>
                    <span>{formatDateTime(po.uploaded_at)}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function StatPill({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "sky" | "amber" | "emerald";
}) {
  const cls =
    tone === "sky"
      ? "border-sky-500/30 bg-sky-500/10 text-sky-300"
      : tone === "amber"
        ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
        : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
  return (
    <div className={`rounded-lg border px-2.5 py-1.5 flex items-center gap-2 ${cls}`}>
      <span className="text-[10px] uppercase tracking-wider opacity-80">{label}</span>
      <span className="font-semibold tabular-nums">{value}</span>
    </div>
  );
}

function MiniStage({
  num,
  icon: Icon,
  title,
  sub,
}: {
  num: string;
  icon: typeof Clock;
  title: string;
  sub: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 space-y-1">
      <div className="flex items-center gap-2">
        <span className="font-mono text-[10px] font-bold text-emerald-300">{num}</span>
        <Icon className="h-3.5 w-3.5 text-slate-400" />
        <span className="text-xs font-semibold text-white">{title}</span>
      </div>
      <div className="text-[11px] text-slate-500">{sub}</div>
    </div>
  );
}
