import Link from "next/link";
import { Download, FileJson, FileText, FolderArchive, Users } from "lucide-react";
import { getAuthContext } from "@/lib/supabase/server";
import type { POAddress } from "@/lib/types";

function formatAddress(addr: POAddress | null | undefined): string {
  if (!addr) return "—";
  const parts = [
    addr.address,
    [addr.city, addr.state].filter(Boolean).join(", "),
    addr.postal_code,
  ].filter(Boolean);
  return parts.join(" · ") || "—";
}

export default async function CRMPage() {
  const ctx = await getAuthContext();
  if (!ctx) return null;
  const { supabase, auth } = ctx;

  const { data: customers } = await supabase
    .from("customers")
    .select("*, buyers(*), customer_files(*)")
    .order("updated_at", { ascending: false });

  const list = customers ?? [];
  const totalFiles = list.reduce(
    (sum, c) => sum + ((c.customer_files as unknown[])?.length ?? 0),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-emerald-400" />
            <h1 className="text-xl font-semibold tracking-tight text-white">
              {auth.companyName} CRM &amp; Customer Folders
            </h1>
          </div>
          <p className="text-xs text-slate-400">
            Accounts, buyer contacts, and archived PDF + approved JSON files saved privately per customer.
          </p>
        </div>
        <div className="flex items-center gap-3 font-mono text-xs">
          <div className="rounded-lg border border-slate-800 bg-[#0f151e] px-3 py-2">
            <span className="text-slate-500 mr-2">Customers</span>
            <span className="font-semibold text-white">{list.length}</span>
          </div>
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2">
            <span className="text-emerald-200/80 mr-2">Saved Files</span>
            <span className="font-semibold text-emerald-300">{totalFiles}</span>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {list.map((cust) => {
          const buyers = (cust.buyers ?? []) as {
            id: string;
            name: string;
            email: string | null;
            phone: string | null;
          }[];
          const files = (cust.customer_files ?? []) as {
            id: string;
            po_id: string;
            file_type: string;
            filename: string;
            size_bytes: number;
            created_at: string;
          }[];
          const billTo = cust.bill_to as POAddress;
          const shipTo = cust.ship_to as POAddress;

          return (
            <div
              key={cust.id}
              className="rounded-2xl border border-slate-800 bg-[#0f151e] p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-white">{cust.name}</h2>
                  {cust.account_code && (
                    <span className="font-mono text-[10px] text-emerald-300">
                      {cust.account_code}
                    </span>
                  )}
                </div>
                {files.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                    <FolderArchive className="h-3 w-3" />
                    {files.length} file{files.length === 1 ? "" : "s"}
                  </span>
                )}
              </div>

              <div className="grid gap-2 sm:grid-cols-2 text-[11px] text-slate-400">
                <div className="rounded-lg bg-slate-950/50 p-2.5">
                  <div className="font-mono text-[10px] uppercase text-slate-500 mb-0.5">Bill To</div>
                  <div className="text-slate-300">{formatAddress(billTo)}</div>
                </div>
                <div className="rounded-lg bg-slate-950/50 p-2.5">
                  <div className="font-mono text-[10px] uppercase text-slate-500 mb-0.5">Ship To</div>
                  <div className="text-slate-300">{formatAddress(shipTo)}</div>
                </div>
              </div>

              {/* Buyers */}
              <div className="space-y-1">
                <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  Buyers ({buyers.length})
                </div>
                {buyers.length === 0 ? (
                  <div className="text-xs text-slate-600">No buyer contacts yet.</div>
                ) : (
                  <div className="space-y-1">
                    {buyers.map((b) => (
                      <div
                        key={b.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs rounded-md border border-slate-800/70 bg-slate-950/40 px-2.5 py-1.5"
                      >
                        <span className="font-medium text-slate-200">{b.name}</span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {b.email || "—"} {b.phone ? `· ${b.phone}` : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Saved Customer Folder files */}
              {files.length > 0 && (
                <div className="space-y-1.5 border-t border-slate-800/80 pt-3">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-emerald-300/90">
                    Customer Folder
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {files.map((f) => (
                      <div
                        key={f.id}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 text-[11px]"
                      >
                        {f.file_type === "approved_json" ? (
                          <FileJson className="h-3.5 w-3.5 text-amber-300" />
                        ) : (
                          <FileText className="h-3.5 w-3.5 text-emerald-300" />
                        )}
                        <span className="font-mono text-slate-200">{f.filename}</span>
                        <a
                          href={`/api/files/${f.id}`}
                          className="text-emerald-300 hover:text-emerald-200"
                          title="Download file"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                        <Link
                          href={`/pos/${f.po_id}`}
                          className="text-[10px] text-slate-500 hover:text-slate-300"
                        >
                          PO
                        </Link>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
