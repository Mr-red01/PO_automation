-- Oakmere Industrial PO Automation
-- Initial multi-tenant schema with strict Row-Level Security (RLS) on every table.
-- Idempotent so it can be safely re-applied.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Companies (tenants)
CREATE TABLE IF NOT EXISTS public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. User profiles (maps auth.users -> company_id)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'staff' CHECK (role IN ('admin', 'staff')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Helper: current authenticated user's company_id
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
GRANT EXECUTE ON FUNCTION public.current_user_company_id() TO authenticated;

-- 3. Parts catalog / price list
CREATE TABLE IF NOT EXISTS public.parts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  part_number text NOT NULL,
  description text NOT NULL,
  category text NOT NULL,
  unit text NOT NULL DEFAULT 'EA',
  unit_price numeric(12, 2) NOT NULL CHECK (unit_price >= 0),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, part_number)
);

-- 4. Customers (CRM)
CREATE TABLE IF NOT EXISTS public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  normalized_name text NOT NULL,
  account_code text,
  bill_to jsonb NOT NULL DEFAULT '{}'::jsonb,
  ship_to jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, normalized_name)
);

-- 5. Buyers (CRM contacts)
CREATE TABLE IF NOT EXISTS public.buyers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text,
  phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_buyers_customer ON public.buyers(company_id, customer_id);

-- 6. Purchase orders (pipeline core)
CREATE TABLE IF NOT EXISTS public.purchase_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  uploaded_by uuid NOT NULL REFERENCES auth.users(id),
  status text NOT NULL DEFAULT 'reading'
    CHECK (status IN ('reading', 'needs_review', 'approved', 'done', 'failed')),
  original_filename text NOT NULL,
  storage_path text NOT NULL,
  file_size_bytes integer NOT NULL DEFAULT 0,
  ai_extracted_json jsonb,
  reviewed_json jsonb,
  validation_json jsonb,
  ai_model text,
  ai_duration_ms integer,
  prompt_tokens integer,
  candidate_tokens integer,
  total_tokens integer,
  estimated_cost_usd numeric(12, 6),
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  ai_completed_at timestamptz,
  approved_by uuid REFERENCES auth.users(id),
  approved_at timestamptz,
  completed_at timestamptz,
  error_message text
);

CREATE INDEX IF NOT EXISTS idx_pos_company_status ON public.purchase_orders(company_id, status, uploaded_at DESC);
CREATE INDEX IF NOT EXISTS idx_pos_rate_limit ON public.purchase_orders(uploaded_by, uploaded_at DESC);

-- 7. Per-step execution tracking (idempotent retries)
CREATE TABLE IF NOT EXISTS public.po_step_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  po_id uuid NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
  step_key text NOT NULL
    CHECK (step_key IN ('upload', 'ai_read', 'review', 'erp', 'crm', 'folder', 'order_log', 'email')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'running', 'done', 'failed', 'skipped')),
  status_message text,
  result_json jsonb,
  started_at timestamptz,
  finished_at timestamptz,
  error_message text,
  UNIQUE (po_id, step_key)
);

CREATE INDEX IF NOT EXISTS idx_step_runs_po ON public.po_step_runs(company_id, po_id);

-- 8. Timestamped run log lines (shown in pipeline side panel)
CREATE TABLE IF NOT EXISTS public.po_run_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  po_id uuid NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
  step_key text NOT NULL,
  level text NOT NULL DEFAULT 'info' CHECK (level IN ('info', 'warn', 'error', 'success')),
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_run_logs_po ON public.po_run_logs(company_id, po_id, created_at ASC);

-- 9. Sequential SO counter per company
CREATE TABLE IF NOT EXISTS public.company_counters (
  company_id uuid PRIMARY KEY REFERENCES public.companies(id) ON DELETE CASCADE,
  last_so_number integer NOT NULL DEFAULT 5000
);

-- 10. ERP: Sales orders
CREATE TABLE IF NOT EXISTS public.sales_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  po_id uuid NOT NULL REFERENCES public.purchase_orders(id) ON DELETE RESTRICT,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  so_number text NOT NULL,
  po_number text NOT NULL,
  po_date date,
  requested_ship_date date,
  customer_name text NOT NULL,
  buyer_name text,
  buyer_email text,
  bill_to jsonb NOT NULL DEFAULT '{}'::jsonb,
  ship_to jsonb NOT NULL DEFAULT '{}'::jsonb,
  subtotal numeric(12, 2) NOT NULL DEFAULT 0,
  tax numeric(12, 2) NOT NULL DEFAULT 0,
  shipping numeric(12, 2) NOT NULL DEFAULT 0,
  total numeric(12, 2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_production', 'shipped', 'cancelled')),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, po_id),
  UNIQUE (company_id, so_number)
);

-- 11. ERP: Sales order lines
CREATE TABLE IF NOT EXISTS public.sales_order_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  sales_order_id uuid NOT NULL REFERENCES public.sales_orders(id) ON DELETE CASCADE,
  line_number integer NOT NULL,
  part_number text NOT NULL,
  description text NOT NULL,
  qty numeric(12, 3) NOT NULL,
  unit text NOT NULL DEFAULT 'EA',
  unit_price numeric(12, 2) NOT NULL,
  line_total numeric(12, 2) NOT NULL,
  UNIQUE (sales_order_id, line_number)
);

-- 12. Customer Folder files index
CREATE TABLE IF NOT EXISTS public.customer_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  po_id uuid NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
  file_type text NOT NULL CHECK (file_type IN ('po_pdf', 'approved_json')),
  storage_path text NOT NULL,
  filename text NOT NULL,
  size_bytes integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (po_id, file_type)
);

-- 13. Order Log (exportable to Excel)
CREATE TABLE IF NOT EXISTS public.order_log_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  po_id uuid NOT NULL REFERENCES public.purchase_orders(id) ON DELETE RESTRICT,
  so_number text NOT NULL,
  po_number text NOT NULL,
  customer_name text NOT NULL,
  buyer_name text,
  buyer_email text,
  po_date date,
  requested_ship_date date,
  line_count integer NOT NULL DEFAULT 0,
  subtotal numeric(12, 2) NOT NULL DEFAULT 0,
  tax numeric(12, 2) NOT NULL DEFAULT 0,
  shipping numeric(12, 2) NOT NULL DEFAULT 0,
  total numeric(12, 2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'approved',
  approved_by_name text,
  approved_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, po_id)
);

-- 14. Append-only Audit Log
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  po_id uuid REFERENCES public.purchase_orders(id) ON DELETE SET NULL,
  actor_user_id uuid NOT NULL REFERENCES auth.users(id),
  action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_company_created ON public.audit_logs(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_po ON public.audit_logs(company_id, po_id, created_at ASC);

-- ============================================================
-- Atomic RPC: Rate-limited PO creation (max 50 / user / hour)
-- ============================================================
CREATE OR REPLACE FUNCTION public.create_po_if_under_limit(
  p_po_id uuid,
  p_original_filename text,
  p_storage_path text,
  p_file_size_bytes integer,
  p_max_per_hour integer DEFAULT 50
)
RETURNS public.purchase_orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_company_id uuid;
  v_recent_count integer;
  v_row public.purchase_orders;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  SELECT company_id INTO v_company_id FROM public.profiles WHERE id = v_user_id;
  IF v_company_id IS NULL THEN
    RAISE EXCEPTION 'PROFILE_NOT_FOUND';
  END IF;

  -- Serialize concurrent uploads by this user
  PERFORM pg_advisory_xact_lock(hashtext(v_user_id::text));

  SELECT count(*) INTO v_recent_count
  FROM public.purchase_orders
  WHERE uploaded_by = v_user_id
    AND uploaded_at >= now() - interval '1 hour';

  IF v_recent_count >= p_max_per_hour THEN
    RAISE EXCEPTION 'RATE_LIMIT_EXCEEDED';
  END IF;

  INSERT INTO public.purchase_orders (
    id, company_id, uploaded_by, status, original_filename, storage_path, file_size_bytes
  ) VALUES (
    p_po_id, v_company_id, v_user_id, 'reading', p_original_filename, p_storage_path, p_file_size_bytes
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.create_po_if_under_limit(uuid, text, text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_po_if_under_limit(uuid, text, text, integer, integer) TO authenticated;

-- ============================================================
-- Atomic RPC: Next sequential SO number for current user's company
-- ============================================================
CREATE OR REPLACE FUNCTION public.next_so_number()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company_id uuid := public.current_user_company_id();
  v_next integer;
BEGIN
  IF v_company_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  INSERT INTO public.company_counters (company_id, last_so_number)
  VALUES (v_company_id, 5001)
  ON CONFLICT (company_id)
  DO UPDATE SET last_so_number = public.company_counters.last_so_number + 1
  RETURNING last_so_number INTO v_next;

  RETURN 'SO-' || to_char(now(), 'YYYY') || '-' || lpad(v_next::text, 4, '0');
END;
$$;

REVOKE ALL ON FUNCTION public.next_so_number() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.next_so_number() TO authenticated;

-- ============================================================
-- Enable Row-Level Security on EVERY table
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

-- companies: read own company only
DROP POLICY IF EXISTS companies_select_own ON public.companies;
CREATE POLICY companies_select_own ON public.companies
  FOR SELECT TO authenticated
  USING (id = public.current_user_company_id());

-- profiles: read own company profiles; users cannot change their company_id
DROP POLICY IF EXISTS profiles_select_own_company ON public.profiles;
CREATE POLICY profiles_select_own_company ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR company_id = public.current_user_company_id());

-- parts: read/manage own company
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

-- po_run_logs (append-only from client side; SELECT + INSERT only)
DROP POLICY IF EXISTS po_run_logs_select_own_company ON public.po_run_logs;
CREATE POLICY po_run_logs_select_own_company ON public.po_run_logs
  FOR SELECT TO authenticated
  USING (company_id = public.current_user_company_id());

DROP POLICY IF EXISTS po_run_logs_insert_own_company ON public.po_run_logs;
CREATE POLICY po_run_logs_insert_own_company ON public.po_run_logs
  FOR INSERT TO authenticated
  WITH CHECK (company_id = public.current_user_company_id());

-- company_counters (only touched via SECURITY DEFINER next_so_number, read allowed for own)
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

-- audit_logs: strictly APPEND-ONLY (no UPDATE or DELETE policies)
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
-- Private Supabase Storage bucket + RLS policies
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
