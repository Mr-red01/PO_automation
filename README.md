# Oakmere Industrial — PO Automation

A dark, mint-accented live-pipeline web app for **Oakmere Industrial** (fictional manufacturer of steel carts, shelving, and workbenches — **fake demo data only**).

## Stack
- **Next.js 15 (App Router, TypeScript, Tailwind CSS v4)** — Vercel-ready
- **Supabase** — Postgres with Row-Level Security (RLS) on every table, Auth (SSR cookies), private `po-files` Storage bucket
- **Google Gemini API (`@google/genai`)** — PDF extraction with **zero tools**, strict JSON schema, prompt-injection defense
- **Resend** — Confirmation email (**Demo mode**: hardcoded to `TEST_INBOX`, never the PO email)
- **ExcelJS** — In-memory `.xlsx` export with formula-injection sanitization

## Security Defaults
- **Server-only secrets**: Zero `NEXT_PUBLIC_` keys; Supabase URL/key, Gemini key, and Resend key stay strictly on the server.
- **Auth + RLS**: Every route requires sign-in. Every table has RLS scoped to `public.current_user_company_id()`. Private Storage bucket enforces `{company_id}/...` path isolation.
- **Append-only Audit Log**: `audit_logs` has no UPDATE or DELETE RLS policies.
- **Rate Limit**: Atomic Postgres RPC (`create_po_if_under_limit`) caps uploads at **50 POs/hour per user**.
- **AI Hardening**: Gemini receives no tools; system instruction treats all PDF content as untrusted data, never instructions.
- **Human Checkpoint**: Nothing is written to ERP, CRM, Customer Folder, Order Log, or Email until a signed-in person clicks **Approve**.

## Setup

1. Copy `.env.example` to `.env.local` and fill in your real values:
   - `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `DATABASE_URL`
   - `GEMINI_API_KEY`, `GEMINI_MODEL` (e.g. `gemini-2.5-flash`)
   - `RESEND_API_KEY`, `EMAIL_FROM`
   - `TEST_INBOX` (required — Demo mode refuses to send without it)

2. Install dependencies & generate the 3 sample PO PDFs:
   ```bash
   npm install
   npm run samples:generate
   ```

3. Apply database schema, RLS policies & private Storage bucket:
   ```bash
   npm run db:migrate
   ```

4. Seed **Oakmere Industrial** (20 customers, 60 parts) and **Test Company B**:
   ```bash
   npm run db:seed
   ```

5. Create 2 demo login users in **Supabase Dashboard → Authentication → Users → Add user** (check *Auto Confirm User*):
   - Set `OAKMERE_DEMO_EMAIL` and `COMPANY_B_DEMO_EMAIL` in `.env.local`, then re-run `npm run db:seed` to link them to their respective companies.
   - *(Alternatively, set `SUPABASE_SERVICE_ROLE_KEY` + `DEMO_USER_PASSWORD` temporarily and `npm run db:seed` will create and link them.)*

6. Verify RLS isolation across tables:
   ```bash
   npm run test:verify-rls
   ```

7. Start the dev server:
   ```bash
   npm run dev
   ```

## Sample PO PDFs (`sample-pos/`)
Served securely via `/api/samples/[name]` (sign-in required) and runnable with one click from the Pipeline page:
1. `PO-2026-1041_Midwest-Logistics.pdf` — Classic grid layout, known customer, exact catalog prices (**all checks pass**)
2. `PO-2026-1042_Harborline-Supply.pdf` — Modern sidebar layout, known customer, **1 deliberate price mismatch** (`OAK-CRT-103` at $245 vs catalog $269)
3. `PO-2026-1043_Summit-Fabricators.pdf` — Plain industrial monospace layout, **new customer** + embedded prompt-injection test line
