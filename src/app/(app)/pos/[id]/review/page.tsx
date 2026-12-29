import { getAuthContext } from "@/lib/supabase/server";
import { getServerWriteClient } from "@/lib/supabase/admin";
import { ReviewWorkbench } from "@/components/ReviewWorkbench";
import { PONotFoundCard } from "@/components/PONotFoundCard";
import type { CatalogPart, PurchaseOrderRow } from "@/lib/types";

export default async function POReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) return null;
  const { supabase, auth } = ctx;
  const { client: db } = getServerWriteClient(supabase);
  const { id } = await params;

  const { data: po, error } = await db
    .from("purchase_orders")
    .select("*")
    .eq("id", id)
    .eq("company_id", auth.companyId)
    .maybeSingle();

  if (error) {
    console.error("[/pos/[id]/review] purchase_orders query failed:", error.code, error.message);
    return (
      <PONotFoundCard
        poId={id}
        companyName={auth.companyName}
        errorMessage={`${error.code || "DB_ERROR"}: ${error.message}`}
      />
    );
  }

  if (!po) {
    return <PONotFoundCard poId={id} companyName={auth.companyName} />;
  }

  const [partsRes, customersRes] = await Promise.all([
    db
      .from("parts")
      .select("id, part_number, description, category, unit, unit_price, active")
      .eq("company_id", auth.companyId)
      .eq("active", true)
      .order("part_number", { ascending: true }),
    db
      .from("customers")
      .select("id, name, normalized_name")
      .eq("company_id", auth.companyId)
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
