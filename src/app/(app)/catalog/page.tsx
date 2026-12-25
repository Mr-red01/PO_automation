import Link from "next/link";
import { BookOpen } from "lucide-react";
import { getAuthContext } from "@/lib/supabase/server";
import { formatCurrency } from "@/lib/pricing";

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) return null;
  const { supabase, auth } = ctx;
  const { category } = await searchParams;

  const { data: parts } = await supabase
    .from("parts")
    .select("*")
    .order("part_number", { ascending: true });

  const allParts = parts ?? [];
  const categories = Array.from(new Set(allParts.map((p) => p.category))).sort();
  const filtered =
    category && category !== "All"
      ? allParts.filter((p) => p.category === category)
      : allParts;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-emerald-400" />
            <h1 className="text-xl font-semibold tracking-tight text-white">
              {auth.companyName} Price List
            </h1>
          </div>
          <p className="text-xs text-slate-400">
            Authoritative catalog used by plain-code validation checks for SKU existence and unit price matching.
          </p>
        </div>
        <div className="font-mono text-xs rounded-lg border border-slate-800 bg-[#0f151e] px-3 py-2 text-slate-300">
          {filtered.length} / {allParts.length} parts
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {["All", ...categories].map((cat) => {
          const active = (category || "All") === cat;
          return (
            <Link
              key={cat}
              href={cat === "All" ? "/catalog" : `/catalog?category=${encodeURIComponent(cat)}`}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                active
                  ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-300"
                  : "border-slate-800 bg-[#0f151e] text-slate-400 hover:border-slate-700 hover:text-slate-200"
              }`}
            >
              {cat}
            </Link>
          );
        })}
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#0f151e] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-slate-800 bg-slate-950/70 font-mono text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3 text-left">Part #</th>
                <th className="px-4 py-3 text-left">Description</th>
                <th className="px-4 py-3 text-left">Category</th>
                <th className="px-4 py-3 text-left">Unit</th>
                <th className="px-4 py-3 text-right">List Price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-2 font-mono text-emerald-300 whitespace-nowrap">
                    {p.part_number}
                  </td>
                  <td className="px-4 py-2 text-slate-200">{p.description}</td>
                  <td className="px-4 py-2 text-slate-400 whitespace-nowrap">{p.category}</td>
                  <td className="px-4 py-2 font-mono text-slate-400">{p.unit}</td>
                  <td className="px-4 py-2 text-right font-mono font-medium text-white tabular-nums whitespace-nowrap">
                    {formatCurrency(Number(p.unit_price))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
