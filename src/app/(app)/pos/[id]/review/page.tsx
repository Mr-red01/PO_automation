import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/supabase/server";
import { ReviewWorkbench } from "@/components/ReviewWorkbench";
import type { CatalogPart, PurchaseOrderRow } from "@/lib/types";

export default async function POReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) return null;
  const { supabase } = ctx;
  const { id } = await params;

  const { data: po } = await supabase
    .from("purchase_orders")
    .select("*")
    .eq("id", id)
    .single();

  if (!po) notFound();

  const [partsRes, customersRes] = await Promise.all([
    supabase
      .from("parts")
      .select("id, part_number, description, category, unit, unit_price, active")
      .eq("active", true)
      .order("part_number", { ascending: true }),
    supabase
      .from("customers")
      .select("id, name, normalized_name")
      .order("name", { ascending: true }),
  ]);

  return (
    <ReviewWorkbench
      po={po as PurchaseOrderRow}
      parts={((partsRes.data ?? []) as CatalogPart[]).map((p) => ({
        ...p,
        unit_price: Number(p.unit_price),
      }))}
      customers={customersRes.data ?? []}
      demoInbox={process.env.TEST_INBOX?.trim() || null}
    />
  );
}
