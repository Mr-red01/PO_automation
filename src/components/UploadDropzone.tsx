"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, FileText, Loader2, Play, UploadCloud } from "lucide-react";

const SAMPLES = [
  {
    file: "PO-2026-1041_Midwest-Logistics.pdf",
    label: "Midwest Logistics",
    note: "Classic grid · all checks pass",
  },
  {
    file: "PO-2026-1042_Harborline-Supply.pdf",
    label: "Harborline Supply",
    note: "Sidebar layout · 1 price variance",
  },
  {
    file: "PO-2026-1043_Summit-Fabricators.pdf",
    label: "Summit Fabricators",
    note: "Plain fax · new customer + injection test",
  },
];

export function UploadDropzone({ compact = false }: { compact?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function uploadFile(file: File, label: string) {
    setError(null);
    setBusy(label);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/pos/upload", {
        method: "POST",
        body: form,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Upload failed.");
      }
      router.push(`/pos/${json.po.id}?autoExtract=1`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
      setBusy(null);
    }
  }

  async function runSample(filename: string) {
    setError(null);
    setBusy(filename);
    try {
      const sampleRes = await fetch(`/api/samples/${encodeURIComponent(filename)}`);
      if (!sampleRes.ok) {
        throw new Error("Could not load sample PDF. Run npm run samples:generate if missing.");
      }
      const blob = await sampleRes.blob();
      const file = new File([blob], filename, { type: "application/pdf" });
      await uploadFile(file, filename);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sample run failed.");
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) void uploadFile(file, file.name);
        }}
        onClick={() => !busy && inputRef.current?.click()}
        className={`relative rounded-2xl border-2 border-dashed transition-all cursor-pointer ${
          compact ? "p-5" : "p-10"
        } ${
          dragging
            ? "border-emerald-400 bg-emerald-400/10"
            : "border-slate-700/80 bg-[#0f151e]/80 hover:border-emerald-400/50 hover:bg-[#111924]"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void uploadFile(file, file.name);
          }}
        />
        <div className="flex flex-col items-center text-center gap-2.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-400/10 text-emerald-300">
            {busy ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : (
              <UploadCloud className="h-6 w-6" />
            )}
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-100">
              {busy ? `Uploading ${busy}…` : "Drop a customer PO PDF here, or click to browse"}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              PDF only · max 10 MB · rate limit 50 POs/hour per user · AI reads with zero tools
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}

      {!compact && (
        <div className="rounded-xl border border-slate-800 bg-[#0f151e]/90 p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Sample Fake POs (3 layouts)
            </span>
            <span className="text-[11px] text-slate-500">Click Run to feed straight into pipeline</span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {SAMPLES.map((s) => (
              <div
                key={s.file}
                className="flex flex-col justify-between gap-3 rounded-lg border border-slate-800/90 bg-slate-950/50 p-3"
              >
                <div className="flex items-start gap-2">
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400/80" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-200">{s.label}</div>
                    <div className="text-[11px] text-slate-500">{s.note}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    disabled={Boolean(busy)}
                    onClick={() => runSample(s.file)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-emerald-400/15 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300 ring-1 ring-inset ring-emerald-400/30 hover:bg-emerald-400/25 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {busy === s.file ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Play className="h-3 w-3" />
                    )}
                    Run PO
                  </button>
                  <a
                    href={`/api/samples/${encodeURIComponent(s.file)}`}
                    className="inline-flex items-center justify-center rounded-md border border-slate-800 bg-slate-900 px-2 py-1.5 text-[11px] text-slate-400 hover:border-slate-700 hover:text-slate-200 transition-colors"
                    title="Download PDF"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
