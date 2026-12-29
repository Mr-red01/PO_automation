import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { getAuthContext } from "@/lib/supabase/server";
import { getServerWriteClient } from "@/lib/supabase/admin";
import { PipelineView } from "@/components/PipelineView";
import { PONotFoundCard } from "@/components/PONotFoundCard";
import type { PORunLog, POStepRun, PurchaseOrderRow } from "@/lib/types";

export default async function POPipelinePage({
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
    console.error("[/pos/[id]] purchase_orders query failed:", error.code, error.message);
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

  const [stepsRes, logsRes, soRes, filesRes] = await Promise.all([
    db
      .from("po_step_runs")
      .select("*")
      .eq("po_id", id)
      .eq("company_id", auth.companyId),
    db
      .from("po_run_logs")
      .select("*")
      .eq("po_id", id)
      .eq("company_id", auth.companyId)
      .order("created_at", { ascending: true }),
    db
      .from("sales_orders")
      .select("id, so_number, total, status")
      .eq("po_id", id)
      .eq("company_id", auth.companyId)
      .maybeSingle(),
    db
      .from("customer_files")
      .select("id, file_type, filename")
      .eq("po_id", id)
      .eq("company_id", auth.companyId),
  ]);

  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
        </div>
      }
    >
      <PipelineView
        initialData={{
          po: po as PurchaseOrderRow,
          steps: (stepsRes.data ?? []) as POStepRun[],
          logs: (logsRes.data ?? []) as PORunLog[],
          salesOrder: soRes.data ?? null,
          files: filesRes.data ?? [],
          demoInboxHint: process.env.TEST_INBOX?.trim() || null,
        }}
      />
    </Suspense>
  );
}
