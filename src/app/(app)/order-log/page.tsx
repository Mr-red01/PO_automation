import Link from "next/link";
import { ClipboardList, Download, ExternalLink } from "lucide-react";
import { getAuthContext } from "@/lib/supabase/server";
import { formatCurrency, formatDateTime } from "@/lib/pricing";

export default async function OrderLogPage() {
  const ctx = await getAuthContext();
  if (!ctx) return null;
  const { supabase } = ctx;

  const { data: rows } = await supabase
    .from("order_log_entries")
    .select("*")
    .order("approved_at", { ascending: false });

  const list = rows ?? [];
  const totalRevenue = list.reduce((sum, r) => sum + Number(r.total), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-emerald-400" />
            <h1 className="text-xl font-semibold tracking-tight text-white">Order Log</h1>
          </div>
          <p className="text-xs text-slate-400">
            Flat approved order log ready for accounting and operations. Export to real Excel (.xlsx) anytime.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0f151e] px-3 py-2 font-mono text-xs">
            <span className="text-slate-500">Rows:</span>
            <span className="font-semibold text-white">{list.length}</span>
            <span className="text-slate-700">|</span>
            <span className="text-emerald-300 font-semibold tabular-nums">
              {formatCurrency(totalRevenue)}
            </span>
          </div>
          <a
            href="/api/order-log/export"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-300 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Download Excel (.xlsx)
          </a>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#0f151e] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-slate-800 bg-slate-950/70 font-mono text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3 text-left">SO #</th>
                <th className="px-4 py-3 text-left">PO #</th>
                <th className="px-4 py-3 text-left">Customer</th>
                <th className="px-4 py-3 text-left">Buyer</th>
                <th className="px-4 py-3 text-left">Ship Date</th>
                <th className="px-4 py-3 text-right">Lines</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-left">Approved By</th>
                <th className="px-4 py-3 text-left">Approved At</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {list.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-slate-500">
                    No approved orders logged yet.
                  </td>
                </tr>
              ) : (
                list.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-2.5 font-mono text-emerald-300 whitespace-nowrap">
                      {r.so_number}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-white whitespace-nowrap">
                      {r.po_number}
                    </td>
                    <td className="px-4 py-2.5 text-slate-200">{r.customer_name}</td>
                    <td className="px-4 py-2.5 text-slate-400">{r.buyer_name || "—"}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-300 whitespace-nowrap">
                      {r.requested_ship_date || "TBD"}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                      {r.line_count}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-white tabular-nums whitespace-nowrap">
                      {formatCurrency(Number(r.total))}
                    </td>
                    <td className="px-4 py-2.5 text-slate-300 whitespace-nowrap">
                      {r.approved_by_name || "—"}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {formatDateTime(r.approved_at)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Link
                        href={`/pos/${r.po_id}`}
                        className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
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
