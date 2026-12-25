import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { getAuthContext } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/pricing";

export default async function AuditPage() {
  const ctx = await getAuthContext();
  if (!ctx) return null;
  const { supabase } = ctx;

  const [logsRes, profilesRes] = await Promise.all([
    supabase
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("profiles").select("id, full_name, email"),
  ]);

  const logs = logsRes.data ?? [];
  const profileMap = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, p.full_name || p.email])
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <h1 className="text-xl font-semibold tracking-tight text-white">Audit Log</h1>
          </div>
          <p className="text-xs text-slate-400">
            Append-only trail of every upload, AI extraction, edit, approval, destination write, and export.
            RLS blocks UPDATE and DELETE on this table.
          </p>
        </div>
        <div className="font-mono text-xs rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-emerald-300">
          {logs.length} event{logs.length === 1 ? "" : "s"}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#0f151e] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-slate-800 bg-slate-950/70 font-mono text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3 text-left">Time</th>
                <th className="px-4 py-3 text-left">Action</th>
                <th className="px-4 py-3 text-left">Actor</th>
                <th className="px-4 py-3 text-left">PO</th>
                <th className="px-4 py-3 text-left">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    No audit events logged yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/30 align-top">
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
                      {formatDateTime(log.created_at)}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <ActionBadge action={log.action} />
                    </td>
                    <td className="px-4 py-2.5 text-slate-300 whitespace-nowrap">
                      {profileMap.get(log.actor_user_id) || log.actor_user_id.slice(0, 8)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap">
                      {log.po_id ? (
                        <Link
                          href={`/pos/${log.po_id}`}
                          className="text-emerald-300 hover:underline"
                        >
                          {log.po_id.slice(0, 8)}…
                        </Link>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 max-w-xl">
                      <details>
                        <summary className="cursor-pointer font-mono text-[11px] text-slate-400 hover:text-slate-200 truncate max-w-md">
                          {JSON.stringify(log.details)}
                        </summary>
                        <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-slate-950 p-2 font-mono text-[10px] text-slate-300">
                          {JSON.stringify(log.details, null, 2)}
                        </pre>
                      </details>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ActionBadge({ action }: { action: string }) {
  const isError = action.includes("failed");
  const isApprove = action.includes("approved") || action.includes("completed") || action.includes("sent");
  const cls = isError
    ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
    : isApprove
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
      : "border-slate-700 bg-slate-900 text-slate-300";
  return (
    <span className={`inline-block rounded-full border px-2 py-0.5 font-mono text-[10px] ${cls}`}>
      {action}
    </span>
  );
}
