import fs from "node:fs";
import path from "node:path";
import {
  COMPANY_B_CUSTOMERS,
  COMPANY_B_PARTS,
  COMPANY_B_SLUG,
  OAKMERE_CUSTOMERS,
  OAKMERE_PARTS,
  OAKMERE_SLUG,
  normalizeName,
  type SeedCustomer,
  type SeedPart,
} from "./seed-data";

const esc = (s: string) => s.replaceAll("'", "''");
const jsonLit = (o: unknown) => `'${esc(JSON.stringify(o))}'::jsonb`;

function partValues(varName: string, parts: SeedPart[]): string {
  return parts
    .map(
      (p, i) =>
        `    (${varName}, '${esc(p.part_number)}', '${esc(p.description)}', '${esc(p.category)}', '${esc(p.unit)}', ${p.unit_price.toFixed(2)}, true)${
          i < parts.length - 1 ? "," : ""
        }`
    )
    .join("\n");
}

function customerBlocks(varName: string, customers: SeedCustomer[]): string[] {
  const out: string[] = [];
  for (const c of customers) {
    out.push(
      `  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)`,
      `  VALUES (${varName}, '${esc(c.name)}', '${esc(normalizeName(c.name))}', '${esc(c.account_code)}', ${jsonLit(c.bill_to)}, ${jsonLit(c.ship_to)})`,
      `  ON CONFLICT (company_id, normalized_name) DO UPDATE SET`,
      `    name = EXCLUDED.name,`,
      `    account_code = EXCLUDED.account_code,`,
      `    bill_to = EXCLUDED.bill_to,`,
      `    ship_to = EXCLUDED.ship_to,`,
      `    updated_at = now()`,
      `  RETURNING id INTO v_customer_id;`,
      ``,
      `  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)`,
      `  SELECT ${varName}, v_customer_id, '${esc(c.buyer_name)}', '${esc(c.buyer_email)}', '${esc(c.buyer_phone)}'`,
      `  WHERE NOT EXISTS (`,
      `    SELECT 1 FROM public.buyers b`,
      `    WHERE b.company_id = ${varName}`,
      `      AND b.customer_id = v_customer_id`,
      `      AND lower(b.email) = lower('${esc(c.buyer_email)}')`,
      `  );`,
      ``
    );
  }
  return out;
}

const lines: string[] = [
  `-- Oakmere Industrial PO Automation — Idempotent Seed Script`,
  `-- Generated from scripts/seed-data.ts`,
  `-- Safe to run multiple times. Contains NO DROP, DELETE, or TRUNCATE statements.`,
  `-- Paste directly into Supabase Dashboard -> SQL Editor, or run via psql.`,
  ``,
  `DO $$`,
  `DECLARE`,
  `  v_oakmere_id uuid;`,
  `  v_company_b_id uuid;`,
  `  v_customer_id uuid;`,
  `BEGIN`,
  `  -- 1. Companies`,
  `  INSERT INTO public.companies (name, slug)`,
  `  VALUES ('Oakmere Industrial', '${OAKMERE_SLUG}')`,
  `  ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name`,
  `  RETURNING id INTO v_oakmere_id;`,
  ``,
  `  INSERT INTO public.companies (name, slug)`,
  `  VALUES ('Test Company B', '${COMPANY_B_SLUG}')`,
  `  ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name`,
  `  RETURNING id INTO v_company_b_id;`,
  ``,
  `  -- 2. Sequential Sales Order Counters`,
  `  INSERT INTO public.company_counters (company_id, last_so_number)`,
  `  VALUES (v_oakmere_id, 5000), (v_company_b_id, 5000)`,
  `  ON CONFLICT (company_id) DO NOTHING;`,
  ``,
  `  -- 3. Oakmere Industrial Parts (${OAKMERE_PARTS.length} parts, including all 10 sample PO SKUs)`,
  `  INSERT INTO public.parts (company_id, part_number, description, category, unit, unit_price, active)`,
  `  VALUES`,
  partValues("v_oakmere_id", OAKMERE_PARTS),
  `  ON CONFLICT (company_id, part_number) DO UPDATE SET`,
  `    description = EXCLUDED.description,`,
  `    category = EXCLUDED.category,`,
  `    unit = EXCLUDED.unit,`,
  `    unit_price = EXCLUDED.unit_price,`,
  `    active = true;`,
  ``,
  `  -- 4. Test Company B Parts (${COMPANY_B_PARTS.length} parts for RLS isolation verification)`,
  `  INSERT INTO public.parts (company_id, part_number, description, category, unit, unit_price, active)`,
  `  VALUES`,
  partValues("v_company_b_id", COMPANY_B_PARTS),
  `  ON CONFLICT (company_id, part_number) DO UPDATE SET`,
  `    description = EXCLUDED.description,`,
  `    category = EXCLUDED.category,`,
  `    unit = EXCLUDED.unit,`,
  `    unit_price = EXCLUDED.unit_price,`,
  `    active = true;`,
  ``,
  `  -- 5. Oakmere Industrial Customers (${OAKMERE_CUSTOMERS.length}) & Buyers`,
  ...customerBlocks("v_oakmere_id", OAKMERE_CUSTOMERS),
  `  -- 6. Test Company B Customers (${COMPANY_B_CUSTOMERS.length}) & Buyers`,
  ...customerBlocks("v_company_b_id", COMPANY_B_CUSTOMERS),
  `  -- 7. Link specific existing auth user to Oakmere Industrial (create or update profile)`,
  `  INSERT INTO public.profiles (id, company_id, full_name, email, role)`,
  `  SELECT`,
  `    u.id,`,
  `    v_oakmere_id,`,
  `    COALESCE(NULLIF(trim(u.raw_user_meta_data->>'full_name'), ''), split_part(u.email, '@', 1)),`,
  `    u.email,`,
  `    'admin'`,
  `  FROM auth.users u`,
  `  WHERE lower(u.email) = lower('rohithpoojary.offical@gmail.com')`,
  `  ON CONFLICT (id) DO UPDATE SET`,
  `    company_id = EXCLUDED.company_id,`,
  `    email = EXCLUDED.email,`,
  `    role = EXCLUDED.role;`,
  ``,
  `  -- 8. Also attach any other existing auth user that has no profiles row yet to Oakmere`,
  `  INSERT INTO public.profiles (id, company_id, full_name, email, role)`,
  `  SELECT`,
  `    u.id,`,
  `    v_oakmere_id,`,
  `    COALESCE(NULLIF(trim(u.raw_user_meta_data->>'full_name'), ''), split_part(COALESCE(u.email, 'staff'), '@', 1)),`,
  `    COALESCE(u.email, u.id::text || '@unknown.local'),`,
  `    'staff'`,
  `  FROM auth.users u`,
  `  WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id)`,
  `  ON CONFLICT (id) DO NOTHING;`,
  `END $$;`,
  ``,
  `-- Verification summary`,
  `SELECT`,
  `  c.name AS company,`,
  `  c.slug,`,
  `  (SELECT count(*) FROM public.customers cu WHERE cu.company_id = c.id) AS customers,`,
  `  (SELECT count(*) FROM public.parts p WHERE p.company_id = c.id) AS parts,`,
  `  (SELECT count(*) FROM public.profiles pr WHERE pr.company_id = c.id) AS linked_profiles`,
  `FROM public.companies c`,
  `ORDER BY c.name;`,
  ``,
];

const outPath = path.join(process.cwd(), "supabase", "seed.sql");
fs.writeFileSync(outPath, lines.join("\n"), "utf8");
console.log(`Generated ${outPath} (${lines.length} lines)`);
