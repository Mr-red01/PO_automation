import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import type { ValidationCheck } from "@/lib/types";

export function ValidationChips({
  checks,
  showDetails = false,
}: {
  checks: ValidationCheck[];
  showDetails?: boolean;
}) {
  if (!checks || checks.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {checks.map((c) => {
          const styles =
            c.status === "pass"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : c.status === "warn"
                ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                : "border-rose-500/30 bg-rose-500/10 text-rose-300";
          const Icon =
            c.status === "pass"
              ? CheckCircle2
              : c.status === "warn"
                ? AlertTriangle
                : XCircle;
          return (
            <span
              key={c.key}
              title={c.summary}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${styles}`}
            >
              <Icon className="h-3 w-3 shrink-0" />
              <span>{c.label}</span>
            </span>
          );
        })}
      </div>

      {showDetails &&
        checks.some((c) => c.status !== "pass" && (c.details?.length || c.summary)) && (
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 space-y-1.5 text-xs">
            {checks
              .filter((c) => c.status !== "pass")
              .map((c) => (
                <div key={c.key} className="space-y-0.5">
                  <div
                    className={`font-medium ${
                      c.status === "warn" ? "text-amber-300" : "text-rose-300"
                    }`}
                  >
                    {c.label}: {c.summary}
                  </div>
                  {c.details?.map((d, i) => (
                    <div key={i} className="pl-3 text-slate-400 font-mono text-[11px]">
                      • {d}
                    </div>
                  ))}
                </div>
              ))}
          </div>
        )}
    </div>
  );
}
