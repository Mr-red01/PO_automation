import Link from "next/link";
import { Database, ExternalLink } from "lucide-react";
import { getAuthContext } from "@/lib/supabase/server";
import { formatCurrency, formatDateTime } from "@/lib/pricing";

export default async function ERPPage() {
  const ctx = await getAuthContext();
  if (!ctx) return null;
  const { supabase, auth } = ctx;

  const { data: orders } = await supabase
    .from("sales_orders")
    .select("*, sales_order_lines(*)")
    .order("created_at", { ascending: false });

  const list = orders ?? [];
  const totalValue = list.reduce((sum, o) => sum + Number(o.total), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-emerald-400" />
            <h1 className="text-xl font-semibold tracking-tight text-white">
              {auth.companyName} ERP — Sales Orders
            </h1>
          </div>
          <p className="text-xs text-slate-400">
            Sales orders are only created here after a staff member approves the PO in the pipeline.
          </p>
        </div>
        <div className="flex items-center gap-3 font-mono text-xs">
          <div className="rounded-lg border border-slate-800 bg-[#0f151e] px-3 py-2">
            <span className="text-slate-500 mr-2">Orders</span>
            <span className="font-semibold text-white">{list.length}</span>
          </div>
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2">
            <span className="text-emerald-200/80 mr-2">Total Value</span>
            <span className="font-semibold text-emerald-300 tabular-nums">
              {formatCurrency(totalValue)}
            </span>
          </div>
        </div>
      </div>

      {list.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0f151e] p-10 text-center text-sm text-slate-400">
          No sales orders in ERP yet. Approve a PO from the{" "}
          <Link href="/" className="text-emerald-300 underline">
            Pipeline
          </Link>{" "}
          to see it appear here.
        </div>
      ) : (
        <div className="space-y-4">
          {list.map((so) => {
            const lines = (so.sales_order_lines ?? []) as {
              id: string;
              line_number: number;
              part_number: string;
              description: string;
              qty: number;
              unit: string;
              unit_price: number;
              line_total: number;
            }[];
            lines.sort((a, b) => a.line_number - b.line_number);

            return (
              <div
                key={so.id}
                className="rounded-2xl border border-slate-800 bg-[#0f151e] overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-sm font-semibold text-emerald-300">
                      {so.so_number}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-sm font-medium text-white">{so.customer_name}</span>
                    <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                      PO #{so.po_number}
                    </span>
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium uppercase text-emerald-300">
                      {so.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <span className="font-mono text-slate-400">
                      Ship: {so.requested_ship_date || "TBD"}
                    </span>
                    <span className="font-mono text-sm font-semibold text-white tabular-nums">
                      {formatCurrency(Number(so.total))}
                    </span>
                    <Link
                      href={`/pos/${so.po_id}`}
                      className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200"
                    >
                      Pipeline
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-950/60 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-4 py-2 text-left">#</th>
                        <th className="px-4 py-2 text-left">Part #</th>
                        <th className="px-4 py-2 text-left">Description</th>
                        <th className="px-4 py-2 text-right">Qty</th>
                        <th className="px-4 py-2 text-right">Unit Price</th>
                        <th className="px-4 py-2 text-right">Line Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {lines.map((l) => (
                        <tr key={l.id}>
                          <td className="px-4 py-2 font-mono text-slate-500">{l.line_number}</td>
                          <td className="px-4 py-2 font-mono text-emerald-300">{l.part_number}</td>
                          <td className="px-4 py-2 text-slate-200">{l.description}</td>
                          <td className="px-4 py-2 text-right font-mono text-slate-300 tabular-nums">
                            {Number(l.qty)} {l.unit}
                          </td>
                          <td className="px-4 py-2 text-right font-mono text-slate-300 tabular-nums">
                            {formatCurrency(Number(l.unit_price))}
                          </td>
                          <td className="px-4 py-2 text-right font-mono font-medium text-white tabular-nums">
                            {formatCurrency(Number(l.line_total))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 bg-slate-950/40 px-5 py-2 text-[11px] font-mono text-slate-500">
                  <span>Created {formatDateTime(so.created_at)}</span>
                  <span>
                    Sub {formatCurrency(Number(so.subtotal))} · Tax {formatCurrency(Number(so.tax))} · Freight {formatCurrency(Number(so.shipping))}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
