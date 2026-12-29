-- Oakmere Industrial PO Automation
-- Migration 0002: Explicit SQL GRANTs + strict company-scoped RLS policies
-- Fixes PostgreSQL 42501 ("permission denied") errors without weakening isolation.
-- Idempotent and contains NO DROP TABLE, DELETE, or TRUNCATE statements.

-- ============================================================
-- 1. Schema & sequence privileges
-- ============================================================
GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;

-- ============================================================
-- 2. Explicit table GRANTs (least privilege for authenticated)
-- ============================================================
GRANT SELECT ON public.companies TO authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT SELECT ON public.company_counters TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.parts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.customers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.buyers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.purchase_orders TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.po_step_runs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sales_orders TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sales_order_lines TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.customer_files TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.order_log_entries TO authenticated;

-- Strictly append-only tables: no UPDATE or DELETE grants for authenticated users
GRANT SELECT, INSERT ON public.po_run_logs TO authenticated;
GRANT SELECT, INSERT ON public.audit_logs TO authenticated;

-- Server-only service_role has full access for server-verified operations
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- ============================================================
-- 3. Helper & RPC functions + EXECUTE grants
-- ============================================================
CREATE OR REPLACE FUNCTION public.current_user_company_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT company_id FROM public.profiles WHERE id = auth.uid()
$$;

REVOKE ALL ON FUNCTION public.current_user_company_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_company_id() TO authenticated, service_role;

-- Make sure RPCs are executable by authenticated and service_role
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'create_po_if_under_limit'
  ) THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.create_po_if_under_limit(uuid, text, text, integer, integer) FROM PUBLIC';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.create_po_if_under_limit(uuid, text, text, integer, integer) TO authenticated, service_role';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'next_so_number'
  ) THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.next_so_number() FROM PUBLIC';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.next_so_number() TO authenticated, service_role';
  END IF;
END $$;

-- ============================================================
-- 4. Enable Row-Level Security on EVERY table
-- ============================================================
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buyers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.po_step_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.po_run_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_order_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_log_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 5. Company-scoped RLS policies (strictly own company only)
-- ============================================================

-- companies: read own company only
DROP POLICY IF EXISTS companies_select_own ON public.companies;
CREATE POLICY companies_select_own ON public.companies
  FOR SELECT TO authenticated
  USING (id = public.current_user_company_id());

-- profiles: always allow self-read directly (zero recursion), plus own company
DROP POLICY IF EXISTS profiles_select_self ON public.profiles;
CREATE POLICY profiles_select_self ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS profiles_select_own_company ON public.profiles;
CREATE POLICY profiles_select_own_company ON public.profiles
  FOR SELECT TO authenticated
  USING (company_id = public.current_user_company_id());

-- parts
DROP POLICY IF EXISTS parts_all_own_company ON public.parts;
CREATE POLICY parts_all_own_company ON public.parts
  FOR ALL TO authenticated
  USING (company_id = public.current_user_company_id())
  WITH CHECK (company_id = public.current_user_company_id());

-- customers
DROP POLICY IF EXISTS customers_all_own_company ON public.customers;
CREATE POLICY customers_all_own_company ON public.customers
  FOR ALL TO authenticated
  USING (company_id = public.current_user_company_id())
  WITH CHECK (company_id = public.current_user_company_id());

-- buyers
DROP POLICY IF EXISTS buyers_all_own_company ON public.buyers;
CREATE POLICY buyers_all_own_company ON public.buyers
  FOR ALL TO authenticated
  USING (company_id = public.current_user_company_id())
  WITH CHECK (company_id = public.current_user_company_id());

-- purchase_orders
DROP POLICY IF EXISTS purchase_orders_all_own_company ON public.purchase_orders;
CREATE POLICY purchase_orders_all_own_company ON public.purchase_orders
  FOR ALL TO authenticated
  USING (company_id = public.current_user_company_id())
  WITH CHECK (company_id = public.current_user_company_id());

-- po_step_runs
DROP POLICY IF EXISTS po_step_runs_all_own_company ON public.po_step_runs;
CREATE POLICY po_step_runs_all_own_company ON public.po_step_runs
  FOR ALL TO authenticated
  USING (company_id = public.current_user_company_id())
  WITH CHECK (company_id = public.current_user_company_id());

-- po_run_logs (append-only)
DROP POLICY IF EXISTS po_run_logs_select_own_company ON public.po_run_logs;
CREATE POLICY po_run_logs_select_own_company ON public.po_run_logs
  FOR SELECT TO authenticated
  USING (company_id = public.current_user_company_id());

DROP POLICY IF EXISTS po_run_logs_insert_own_company ON public.po_run_logs;
CREATE POLICY po_run_logs_insert_own_company ON public.po_run_logs
  FOR INSERT TO authenticated
  WITH CHECK (company_id = public.current_user_company_id());

-- company_counters
DROP POLICY IF EXISTS company_counters_select_own ON public.company_counters;
CREATE POLICY company_counters_select_own ON public.company_counters
  FOR SELECT TO authenticated
  USING (company_id = public.current_user_company_id());

-- sales_orders
DROP POLICY IF EXISTS sales_orders_all_own_company ON public.sales_orders;
CREATE POLICY sales_orders_all_own_company ON public.sales_orders
  FOR ALL TO authenticated
  USING (company_id = public.current_user_company_id())
  WITH CHECK (company_id = public.current_user_company_id());

-- sales_order_lines
DROP POLICY IF EXISTS sales_order_lines_all_own_company ON public.sales_order_lines;
CREATE POLICY sales_order_lines_all_own_company ON public.sales_order_lines
  FOR ALL TO authenticated
  USING (company_id = public.current_user_company_id())
  WITH CHECK (company_id = public.current_user_company_id());

-- customer_files
DROP POLICY IF EXISTS customer_files_all_own_company ON public.customer_files;
CREATE POLICY customer_files_all_own_company ON public.customer_files
  FOR ALL TO authenticated
  USING (company_id = public.current_user_company_id())
  WITH CHECK (company_id = public.current_user_company_id());

-- order_log_entries
DROP POLICY IF EXISTS order_log_entries_all_own_company ON public.order_log_entries;
CREATE POLICY order_log_entries_all_own_company ON public.order_log_entries
  FOR ALL TO authenticated
  USING (company_id = public.current_user_company_id())
  WITH CHECK (company_id = public.current_user_company_id());

-- audit_logs (strictly append-only — NO UPDATE or DELETE policies)
DROP POLICY IF EXISTS audit_logs_select_own_company ON public.audit_logs;
CREATE POLICY audit_logs_select_own_company ON public.audit_logs
  FOR SELECT TO authenticated
  USING (company_id = public.current_user_company_id());

DROP POLICY IF EXISTS audit_logs_insert_own_company ON public.audit_logs;
CREATE POLICY audit_logs_insert_own_company ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    company_id = public.current_user_company_id()
    AND actor_user_id = auth.uid()
  );

-- ============================================================
-- 6. Private Storage bucket (`po-files`) + company-scoped policies
-- ============================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'po-files',
  'po-files',
  false,
  10485760,
  ARRAY['application/pdf', 'application/json']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['application/pdf', 'application/json'];

DROP POLICY IF EXISTS po_files_select_own_company ON storage.objects;
CREATE POLICY po_files_select_own_company ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'po-files'
    AND (storage.foldername(name))[1] = public.current_user_company_id()::text
  );

DROP POLICY IF EXISTS po_files_insert_own_company ON storage.objects;
CREATE POLICY po_files_insert_own_company ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'po-files'
    AND (storage.foldername(name))[1] = public.current_user_company_id()::text
  );

DROP POLICY IF EXISTS po_files_update_own_company ON storage.objects;
CREATE POLICY po_files_update_own_company ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'po-files'
    AND (storage.foldername(name))[1] = public.current_user_company_id()::text
  )
  WITH CHECK (
    bucket_id = 'po-files'
    AND (storage.foldername(name))[1] = public.current_user_company_id()::text
  );

DROP POLICY IF EXISTS po_files_delete_own_company ON storage.objects;
CREATE POLICY po_files_delete_own_company ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'po-files'
    AND (storage.foldername(name))[1] = public.current_user_company_id()::text
  );
