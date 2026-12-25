"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Coins,
  Database,
  FileSearch,
  FolderArchive,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
  XCircle,
} from "lucide-react";
import {
  ALL_STEP_DEFS,
  DESTINATION_STEPS,
  MAIN_STEPS,
} from "@/lib/pipeline";
import {
  formatCostUsd,
  formatCurrency,
  formatDurationMs,
  formatTime,
} from "@/lib/pricing";
import type {
  PORunLog,
  POStepRun,
  PurchaseOrderRow,
  StepKey,
  StepStatus,
} from "@/lib/types";
import { ValidationChips } from "./ValidationChips";

interface PipelinePayload {
  po: PurchaseOrderRow;
  steps: POStepRun[];
  logs: PORunLog[];
  salesOrder: { id: string; so_number: string; total: number; status: string } | null;
  files: { id: string; file_type: string; filename: string }[];
  demoInboxHint: string | null;
}

const STEP_ICON: Record<StepKey, typeof Upload> = {
  upload: Upload,
  ai_read: Sparkles,
  review: ShieldCheck,
  erp: Database,
  crm: Users,
  folder: FolderArchive,
  order_log: ClipboardList,
  email: Mail,
};

function stepBorderAndBg(status: StepStatus, selected: boolean) {
  const ring = selected ? "ring-2 ring-emerald-400/60" : "";
  switch (status) {
    case "done":
      return `border-emerald-500/45 bg-emerald-500/[0.06] ${ring}`;
    case "running":
      return `border-emerald-400/60 bg-emerald-400/[0.08] shadow-[0_0_24px_rgba(52,211,153,0.12)] ${ring}`;
    case "failed":
      return `border-rose-500/50 bg-rose-500/[0.07] ${ring}`;
    case "skipped":
      return `border-amber-500/40 bg-amber-500/[0.05] ${ring}`;
    default:
      return `border-slate-800 bg-[#0f151e] hover:border-slate-700 ${ring}`;
  }
}

function StepStatusIcon({ status }: { status: StepStatus }) {
  if (status === "running") {
    return <Loader2 className="h-4.5 w-4.5 animate-spin text-emerald-300" />;
  }
  if (status === "done") {
    return <CheckCircle2 className="h-4.5 w-4.5 text-emerald-400" />;
  }
  if (status === "failed") {
    return <XCircle className="h-4.5 w-4.5 text-rose-400" />;
  }
  if (status === "skipped") {
    return <AlertTriangle className="h-4.5 w-4.5 text-amber-400" />;
  }
  return <Clock className="h-4 w-4 text-slate-600" />;
}

export function PipelineView({ initialData }: { initialData: PipelinePayload }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const autoExtractParam = searchParams.get("autoExtract") === "1";
  const autoApproveParam = searchParams.get("autoApprove") === "1";

  const [data, setData] = useState<PipelinePayload>(initialData);
  const [selectedStep, setSelectedStep] = useState<StepKey>(() => {
    if (initialData.po.status === "reading") return "ai_read";
    if (initialData.po.status === "needs_review") return "review";
    if (initialData.po.status === "done") return "erp";
    return "ai_read";
  });
  const [showAllLogs, setShowAllLogs] = useState(true);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const triggeredRef = useRef(false);

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/pos/${initialData.po.id}`, { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as PipelinePayload;
      setData(json);
    }
  }, [initialData.po.id]);

  const runExtract = useCallback(async () => {
    setActionError(null);
    setIsExtracting(true);
    setSelectedStep("ai_read");
    setData((prev) => ({
      ...prev,
      po: { ...prev.po, status: "reading", error_message: null },
      steps: prev.steps.map((s) =>
        s.step_key === "ai_read"
          ? { ...s, status: "running", status_message: "Reading PDF with Gemini…" }
          : s
      ),
    }));

    try {
      const res = await fetch(`/api/pos/${initialData.po.id}/extract`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        setActionError(json.error || "AI extraction failed.");
      } else {
        setSelectedStep("review");
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "AI extraction failed.");
    } finally {
      setIsExtracting(false);
      await refresh();
    }
  }, [initialData.po.id, refresh]);

  const runApprove = useCallback(async () => {
    setActionError(null);
    setIsApproving(true);
    try {
      const res = await fetch(`/api/pos/${initialData.po.id}/approve`, {
        method: "POST",
      });
      if (!res.ok || !res.body) {
        const txt = await res.text();
        throw new Error(txt || "Approval request failed.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const evt = JSON.parse(line) as {
              step?: StepKey;
              status?: StepStatus;
              message?: string;
              error?: string;
            };
            if (evt.error) setActionError(evt.error);
            if (evt.step && evt.status) {
              setSelectedStep(evt.step);
              setData((prev) => ({
                ...prev,
                steps: prev.steps.map((s) =>
                  s.step_key === evt.step
                    ? {
                        ...s,
                        status: evt.status!,
                        status_message: evt.message ?? s.status_message,
                      }
                    : s
                ),
              }));
            }
          } catch {
            // ignore malformed stream line
          }
        }
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Approval failed.");
    } finally {
      setIsApproving(false);
      await refresh();
    }
  }, [initialData.po.id, refresh]);

  // Auto-trigger extract or approve when redirected with query flag
  useEffect(() => {
    if (triggeredRef.current) return;
    if (autoExtractParam && !data.po.ai_extracted_json && data.po.status === "reading") {
      triggeredRef.current = true;
      router.replace(`/pos/${data.po.id}`, { scroll: false });
      void runExtract();
    } else if (autoApproveParam && (data.po.status === "needs_review" || data.po.status === "approved")) {
      triggeredRef.current = true;
      router.replace(`/pos/${data.po.id}`, { scroll: false });
      void runApprove();
    }
  }, [autoExtractParam, autoApproveParam, data.po.ai_extracted_json, data.po.status, data.po.id, router, runExtract, runApprove]);

  // Poll gently while reading or approving so live status lines update smoothly
  useEffect(() => {
    if (!isExtracting && !isApproving && data.po.status !== "reading") return;
    const timer = setInterval(() => {
      void refresh();
    }, 1000);
    return () => clearInterval(timer);
  }, [isExtracting, isApproving, data.po.status, refresh]);

  const stepMap = new Map<StepKey, POStepRun>();
  for (const s of data.steps) {
    stepMap.set(s.step_key, s);
  }

  const poFields = data.po.reviewed_json ?? data.po.ai_extracted_json;
  const activeDef = ALL_STEP_DEFS[selectedStep];
  const activeRun = stepMap.get(selectedStep);

  const visibleLogs = showAllLogs
    ? data.logs
    : data.logs.filter((l) => l.step_key === selectedStep);

  const uploadToApprovedMs =
    data.po.uploaded_at && data.po.approved_at
      ? new Date(data.po.approved_at).getTime() - new Date(data.po.uploaded_at).getTime()
      : null;

  const hasFailedDestination = DESTINATION_STEPS.some(
    (d) => stepMap.get(d.key)?.status === "failed"
  );

  const aiLogs = data.logs.filter((l) => l.step_key === "ai_read").slice(-3);

  return (
    <div className="space-y-6">
      {/* Top Order Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0f151e]/95 px-5 py-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/queue"
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-emerald-300 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Queue
            </Link>
            <span className="text-slate-700">/</span>
            <h1 className="font-mono text-base font-semibold text-white">
              {poFields?.po_number || data.po.original_filename}
            </h1>
            <StatusBadge status={data.po.status} />
            {data.salesOrder && (
              <Link
                href="/erp"
                className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
              >
                {data.salesOrder.so_number}
              </Link>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
            <span>{poFields?.customer_name || "Awaiting extraction"}</span>
            {poFields?.total != null && (
              <span className="font-mono text-slate-200 tabular-nums">
                {formatCurrency(poFields.total)}
              </span>
            )}
            <span className="truncate font-mono text-[11px] text-slate-500">
              {data.po.original_filename}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(data.po.status === "failed" || (!data.po.ai_extracted_json && data.po.status !== "reading")) && (
            <button
              onClick={runExtract}
              disabled={isExtracting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-400/15 px-3 py-2 text-xs font-medium text-emerald-300 hover:bg-emerald-400/25 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isExtracting ? "animate-spin" : ""}`} />
              {data.po.status === "failed" ? "Retry AI Read" : "Run AI Read"}
            </button>
          )}
          {hasFailedDestination && !isApproving && (
            <button
              onClick={runApprove}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/15 px-3 py-2 text-xs font-medium text-amber-300 hover:bg-amber-400/25 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Failed Steps
            </button>
          )}
          <a
            href={`/api/pos/${data.po.id}/pdf`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:border-slate-600"
          >
            <FileSearch className="h-3.5 w-3.5" />
            View PDF
          </a>
          {data.po.status === "needs_review" && (
            <Link
              href={`/pos/${data.po.id}/review`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-300 transition-colors"
            >
              Review &amp; Approve
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>

      {actionError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {actionError}
        </div>
      )}

      {/* Main Split: Pipeline + Side Panel */}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px] items-start">
        {/* LEFT: Vertical Pipeline -> 5-way Fan-out */}
        <div className="flex flex-col items-center">
          {/* Vertical steps 01 -> 02 -> 03 */}
          {MAIN_STEPS.map((step, idx) => {
            const run = stepMap.get(step.key);
            const status: StepStatus =
              step.key === "ai_read" && isExtracting
                ? "running"
                : run?.status ?? "pending";
            const Icon = STEP_ICON[step.key];
            const isSelected = selectedStep === step.key;

            return (
              <div key={step.key} className="w-full max-w-2xl flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => setSelectedStep(step.key)}
                  className={`w-full text-left rounded-2xl border p-4 transition-all cursor-pointer ${stepBorderAndBg(
                    status,
                    isSelected
                  )}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/70">
                        <span className="font-mono text-xs font-bold text-emerald-300">
                          {step.number}
                        </span>
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <Icon className="h-3.5 w-3.5 text-slate-400" />
                          <span className="text-sm font-semibold text-white">
                            {step.title}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">
                          {run?.status_message || step.description.split(".")[0]}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {run?.finished_at && (
                        <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                          {formatTime(run.finished_at)}
                        </span>
                      )}
                      <StepStatusIcon status={status} />
                    </div>
                  </div>

                  {/* Short live status lines inside AI Read step */}
                  {step.key === "ai_read" && (aiLogs.length > 0 || isExtracting) && (
                    <div className="mt-3 rounded-lg border border-slate-800/80 bg-slate-950/70 px-3 py-2 font-mono text-[11px] space-y-1">
                      {isExtracting && aiLogs.length === 0 && (
                        <div className="text-emerald-300 flex items-center gap-2">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          Reading PDF with Gemini…
                        </div>
                      )}
                      {aiLogs.map((l) => (
                        <div
                          key={l.id}
                          className={`truncate ${
                            l.level === "error"
                              ? "text-rose-300"
                              : l.level === "success"
                                ? "text-emerald-300"
                                : "text-slate-400"
                          }`}
                        >
                          <span className="text-slate-600 mr-2">{formatTime(l.created_at)}</span>
                          {l.message}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Validation chips & Review button inside Checkpoint step */}
                  {step.key === "review" && data.po.validation_json && (
                    <div className="mt-3 space-y-3 border-t border-slate-800/80 pt-3">
                      <ValidationChips checks={data.po.validation_json.checks} />
                      {data.po.status === "needs_review" && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] text-amber-300/90">
                            Nothing written anywhere until you click Approve.
                          </span>
                          <Link
                            href={`/pos/${data.po.id}/review`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-300"
                          >
                            Open Review Screen
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        </div>
                      )}
                    </div>
                  )}
                </button>

                {/* Vertical connector */}
                {idx < MAIN_STEPS.length - 1 && (
                  <div
                    className={`h-7 w-0.5 ${
                      status === "done" ? "bg-emerald-400/60" : "bg-slate-800"
                    }`}
                  />
                )}
              </div>
            );
          })}

          {/* 5-Way Branching Split Connector */}
          <div className="w-full flex flex-col items-center">
            <div
              className={`h-5 w-0.5 ${
                data.po.approved_at ? "bg-emerald-400/60" : "bg-slate-800"
              }`}
            />
            {/* Horizontal bus bar visible on md+ */}
            <div className="hidden md:block relative w-[82%] h-4">
              <div
                className={`absolute top-0 left-0 right-0 h-0.5 ${
                  data.po.approved_at ? "bg-emerald-400/60" : "bg-slate-800"
                }`}
              />
              <div className="grid grid-cols-5 h-full">
                {DESTINATION_STEPS.map((d) => {
                  const st = stepMap.get(d.key)?.status;
                  return (
                    <div key={d.key} className="flex justify-center">
                      <div
                        className={`w-0.5 h-full ${
                          st === "done" || st === "running"
                            ? "bg-emerald-400/60"
                            : st === "failed"
                              ? "bg-rose-400/60"
                              : "bg-slate-800"
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="md:hidden h-3" />
          </div>

          {/* 5 Side-by-Side Destination Cards */}
          <div className="w-full grid gap-3 grid-cols-1 sm:grid-cols-2 md:grid-cols-5">
            {DESTINATION_STEPS.map((dest) => {
              const run = stepMap.get(dest.key);
              const status: StepStatus = run?.status ?? "pending";
              const Icon = STEP_ICON[dest.key];
              const isSelected = selectedStep === dest.key;

              return (
                <button
                  key={dest.key}
                  type="button"
                  onClick={() => setSelectedStep(dest.key)}
                  className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer min-h-[126px] ${stepBorderAndBg(
                    status,
                    isSelected
                  )}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-950/70 text-emerald-300/90">
                      <Icon className="h-4 w-4" />
                    </div>
                    <StepStatusIcon status={status} />
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-white">{dest.shortTitle}</div>
                    <div className="line-clamp-2 text-[11px] text-slate-400">
                      {run?.status_message ||
                        (dest.key === "email" ? "Demo → test inbox" : "Waiting for approval")}
                    </div>
                  </div>
                  <div className="font-mono text-[10px] text-slate-500 tabular-nums">
                    {run?.finished_at ? formatTime(run.finished_at) : status.toUpperCase()}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Receipt Card (shown when Done) */}
          {data.po.status === "done" && (
            <div className="mt-6 w-full rounded-2xl border border-emerald-500/35 bg-gradient-to-br from-emerald-500/[0.08] via-[#0f151e] to-[#0f151e] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4.5 w-4.5 text-emerald-400" />
                  <span className="text-sm font-semibold text-white">Order Receipt</span>
                  <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                    All 5 complete
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-500">
                  {data.po.ai_model || "Gemini"}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <ReceiptMetric
                  icon={Clock}
                  label="Upload → Approved"
                  value={formatDurationMs(uploadToApprovedMs)}
                  sub="Includes human review"
                />
                <ReceiptMetric
                  icon={Sparkles}
                  label="AI Read Duration"
                  value={formatDurationMs(data.po.ai_duration_ms)}
                  sub={
                    data.po.total_tokens != null
                      ? `${data.po.total_tokens.toLocaleString()} total tokens`
                      : "Token count: n/a"
                  }
                />
                <ReceiptMetric
                  icon={Coins}
                  label="AI Cost (real tokens)"
                  value={
                    data.po.total_tokens != null
                      ? formatCostUsd(data.po.estimated_cost_usd)
                      : "n/a"
                  }
                  sub={
                    data.po.prompt_tokens != null && data.po.candidate_tokens != null
                      ? `${data.po.prompt_tokens.toLocaleString()} in · ${data.po.candidate_tokens.toLocaleString()} out`
                      : "No usage metadata returned"
                  }
                />
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: Inspector & Run Log Side Panel */}
        <aside className="rounded-2xl border border-slate-800 bg-[#0f151e]/95 overflow-hidden sticky top-20">
          <div className="border-b border-slate-800 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                Step Inspector
              </span>
              <StepStatusIcon status={activeRun?.status ?? "pending"} />
            </div>
            <h2 className="text-sm font-semibold text-white">{activeDef.title}</h2>
            <p className="text-xs leading-relaxed text-slate-400">{activeDef.description}</p>

            {activeRun?.error_message && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 text-[11px] font-mono text-rose-200 break-words">
                {activeRun.error_message}
              </div>
            )}

            {activeDef.key === "email" && data.demoInboxHint && (
              <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-200">
                Demo inbox: <span className="font-mono">{data.demoInboxHint}</span>
              </div>
            )}

            {activeDef.destinationPath && activeRun?.status === "done" && (
              <Link
                href={activeDef.destinationPath}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:border-emerald-400/40"
              >
                {activeDef.destinationLabel}
                <ArrowRight className="h-3 w-3" />
              </Link>
            )}

            {activeRun?.result_json && (
              <details className="pt-1">
                <summary className="cursor-pointer text-[11px] text-slate-500 hover:text-slate-300">
                  View step result JSON
                </summary>
                <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-slate-950 p-2.5 font-mono text-[10px] text-slate-300">
                  {JSON.stringify(activeRun.result_json, null, 2)}
                </pre>
              </details>
            )}
          </div>

          {/* Timestamped Run Log */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Run Log
              </span>
              <button
                type="button"
                onClick={() => setShowAllLogs((v) => !v)}
                className="text-[11px] text-emerald-300 hover:text-emerald-200 cursor-pointer"
              >
                {showAllLogs ? "Filter to step" : "Show all"}
              </button>
            </div>
            <div className="max-h-[400px] overflow-y-auto space-y-2 pr-1">
              {visibleLogs.length === 0 ? (
                <p className="text-xs text-slate-500">No log entries yet for this view.</p>
              ) : (
                visibleLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-lg border border-slate-800/80 bg-slate-950/60 px-2.5 py-2 text-[11px] space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="uppercase text-slate-500">{log.step_key}</span>
                      <span className="text-slate-600 tabular-nums">
                        {formatTime(log.created_at)}
                      </span>
                    </div>
                    <div
                      className={
                        log.level === "error"
                          ? "text-rose-300"
                          : log.level === "warn"
                            ? "text-amber-300"
                            : log.level === "success"
                              ? "text-emerald-300"
                              : "text-slate-300"
                      }
                    >
                      {log.message}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: PurchaseOrderRow["status"] }) {
  const map: Record<PurchaseOrderRow["status"], { label: string; cls: string }> = {
    reading: { label: "Reading", cls: "border-sky-500/30 bg-sky-500/10 text-sky-300" },
    needs_review: {
      label: "Needs Review",
      cls: "border-amber-500/30 bg-amber-500/10 text-amber-300",
    },
    approved: {
      label: "Approved",
      cls: "border-indigo-500/30 bg-indigo-500/10 text-indigo-300",
    },
    done: {
      label: "Done",
      cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    },
    failed: { label: "Failed", cls: "border-rose-500/30 bg-rose-500/10 text-rose-300" },
  };
  const item = map[status];
  return (
    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${item.cls}`}>
      {item.label}
    </span>
  );
}

function ReceiptMetric({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: typeof Clock;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5 space-y-1">
      <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
        <Icon className="h-3.5 w-3.5 text-emerald-400" />
        {label}
      </div>
      <div className="font-mono text-lg font-semibold text-white tabular-nums">{value}</div>
      <div className="text-[11px] text-slate-500">{sub}</div>
    </div>
  );
}
