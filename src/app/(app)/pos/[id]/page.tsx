import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Loader2 } from "lucide-react";
import { getAuthContext } from "@/lib/supabase/server";
import { PipelineView } from "@/components/PipelineView";
import type { PORunLog, POStepRun, PurchaseOrderRow } from "@/lib/types";

export default async function POPipelinePage({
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

  const [stepsRes, logsRes, soRes, filesRes] = await Promise.all([
    supabase.from("po_step_runs").select("*").eq("po_id", id),
    supabase
      .from("po_run_logs")
      .select("*")
      .eq("po_id", id)
      .order("created_at", { ascending: true }),
    supabase
      .from("sales_orders")
      .select("id, so_number, total, status")
      .eq("po_id", id)
      .maybeSingle(),
    supabase
      .from("customer_files")
      .select("id, file_type, filename")
      .eq("po_id", id),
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
