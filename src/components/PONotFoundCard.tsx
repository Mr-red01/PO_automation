import Link from "next/link";
import { AlertCircle, ArrowLeft, Upload } from "lucide-react";

export function PONotFoundCard({
  poId,
  companyName,
  errorMessage,
}: {
  poId: string;
  companyName: string;
  errorMessage?: string | null;
}) {
  return (
    <div className="mx-auto max-w-xl py-12">
      <div className="rounded-2xl border border-slate-800 bg-[#0f151e] p-6 space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-300">
          <AlertCircle className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-lg font-semibold text-white">
            {errorMessage ? "Could not load purchase order" : "Purchase order not found"}
          </h1>
          <p className="text-xs leading-relaxed text-slate-400">
            {errorMessage ? (
              <>
                Database returned an error while loading this PO for{" "}
                <span className="font-medium text-slate-200">{companyName}</span>.
              </>
            ) : (
              <>
                No purchase order with this ID exists for{" "}
                <span className="font-medium text-slate-200">{companyName}</span>. It may
                have been uploaded under a different company, or the upload did not finish
                saving.
              </>
            )}
          </p>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 font-mono text-[11px] text-slate-400 break-all">
          PO ID: {poId}
        </div>

        {errorMessage && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-left font-mono text-[11px] text-rose-200 break-words">
            {errorMessage}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <Link
            href="/queue"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Queue
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-300"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload New PO
          </Link>
        </div>
      </div>
    </div>
  );
}
