import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import { createClient } from "@supabase/supabase-js";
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

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

async function seedCompany(
  client: pg.Client,
  name: string,
  slug: string,
  parts: SeedPart[],
  customers: SeedCustomer[]
): Promise<string> {
  const companyRes = await client.query(
    `INSERT INTO public.companies (name, slug)
     VALUES ($1, $2)
     ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    [name, slug]
  );
  const companyId = companyRes.rows[0].id as string;

  await client.query(
    `INSERT INTO public.company_counters (company_id, last_so_number)
     VALUES ($1, 5000)
     ON CONFLICT (company_id) DO NOTHING`,
    [companyId]
  );

  for (const p of parts) {
    await client.query(
      `INSERT INTO public.parts (company_id, part_number, description, category, unit, unit_price, active)
       VALUES ($1, $2, $3, $4, $5, $6, true)
       ON CONFLICT (company_id, part_number) DO UPDATE SET
         description = EXCLUDED.description,
         category = EXCLUDED.category,
         unit = EXCLUDED.unit,
         unit_price = EXCLUDED.unit_price,
         active = true`,
      [companyId, p.part_number, p.description, p.category, p.unit, p.unit_price]
    );
  }

  for (const c of customers) {
    const normalized = normalizeName(c.name);
    const custRes = await client.query(
      `INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb)
       ON CONFLICT (company_id, normalized_name) DO UPDATE SET
         name = EXCLUDED.name,
         account_code = EXCLUDED.account_code,
         bill_to = EXCLUDED.bill_to,
         ship_to = EXCLUDED.ship_to,
         updated_at = now()
       RETURNING id`,
      [
        companyId,
        c.name,
        normalized,
        c.account_code,
        JSON.stringify(c.bill_to),
        JSON.stringify(c.ship_to),
      ]
    );
    const customerId = custRes.rows[0].id as string;

    const existingBuyer = await client.query(
      `SELECT id FROM public.buyers WHERE company_id = $1 AND customer_id = $2 AND lower(email) = lower($3) LIMIT 1`,
      [companyId, customerId, c.buyer_email]
    );
    if (existingBuyer.rowCount === 0) {
      await client.query(
        `INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
         VALUES ($1, $2, $3, $4, $5)`,
        [companyId, customerId, c.buyer_name, c.buyer_email, c.buyer_phone]
      );
    }
  }

  return companyId;
}

async function attachDemoUsers(
  client: pg.Client,
  oakmereId: string,
  companyBId: string
) {
  const oakmereEmail = process.env.OAKMERE_DEMO_EMAIL;
  const companyBEmail = process.env.COMPANY_B_DEMO_EMAIL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.SUPABASE_URL;

  const mappings = [
    { email: oakmereEmail, companyId: oakmereId, fullName: "Alex Rivera (Oakmere Staff)", role: "admin" },
    { email: companyBEmail, companyId: companyBId, fullName: "Jordan Ellis (Company B)", role: "admin" },
  ];

  for (const m of mappings) {
    if (!m.email) continue;
    const found = await client.query(
      `SELECT id, email FROM auth.users WHERE lower(email) = lower($1) LIMIT 1`,
      [m.email]
    );
    if (found.rowCount && found.rowCount > 0) {
      const userId = found.rows[0].id as string;
      await client.query(
        `INSERT INTO public.profiles (id, company_id, full_name, email, role)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET
           company_id = EXCLUDED.company_id,
           full_name = EXCLUDED.full_name,
           email = EXCLUDED.email,
           role = EXCLUDED.role`,
        [userId, m.companyId, m.fullName, m.email, m.role]
      );
      console.log(`Linked existing Auth user ${m.email} -> company ${m.companyId}`);
    } else if (serviceKey && supabaseUrl) {
      const demoPassword = process.env.DEMO_USER_PASSWORD;
      if (!demoPassword) {
        console.log(`Skipping auto-create for ${m.email} (set DEMO_USER_PASSWORD in .env.local).`);
        continue;
      }
      const admin = createClient(supabaseUrl, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await admin.auth.admin.createUser({
        email: m.email,
        password: demoPassword,
        email_confirm: true,
      });
      if (error || !data.user) {
        console.warn(`Could not auto-create ${m.email}: ${error?.message ?? "unknown error"}`);
        continue;
      }
      await client.query(
        `INSERT INTO public.profiles (id, company_id, full_name, email, role)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET company_id = EXCLUDED.company_id`,
        [data.user.id, m.companyId, m.fullName, m.email, m.role]
      );
      console.log(`Created & linked Auth user ${m.email}`);
    } else {
      console.log(`Auth user ${m.email} not found yet. Create it in Supabase Dashboard -> Auth -> Users, then re-run db:seed.`);
    }
  }

  // Also report any unlinked auth users cleanly
  const unlinked = await client.query(
    `SELECT u.email FROM auth.users u
     LEFT JOIN public.profiles p ON p.id = u.id
     WHERE p.id IS NULL`
  );
  if (unlinked.rowCount && unlinked.rowCount > 0) {
    console.log(
      "Note: Found Auth user(s) without a company profile:",
      unlinked.rows.map((r) => r.email).join(", ")
    );
  }
}

async function main() {
  loadEnvLocal();
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("ERROR: DATABASE_URL is missing in .env.local");
    process.exit(1);
  }

  const client = new pg.Client({
    connectionString: databaseUrl,
    ssl: databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1")
      ? undefined
      : { rejectUnauthorized: false },
  });

  await client.connect();
  try {
    const oakmereId = await seedCompany(
      client,
      "Oakmere Industrial",
      OAKMERE_SLUG,
      OAKMERE_PARTS,
      OAKMERE_CUSTOMERS
    );
    console.log(`Seeded Oakmere Industrial: ${OAKMERE_PARTS.length} parts, ${OAKMERE_CUSTOMERS.length} customers.`);

    const companyBId = await seedCompany(
      client,
      "Test Company B",
      COMPANY_B_SLUG,
      COMPANY_B_PARTS,
      COMPANY_B_CUSTOMERS
    );
    console.log(`Seeded Test Company B: ${COMPANY_B_PARTS.length} parts, ${COMPANY_B_CUSTOMERS.length} customers.`);

    await attachDemoUsers(client, oakmereId, companyBId);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
