import fs from "node:fs";
import path from "node:path";
import pg from "pg";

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

async function main() {
  loadEnvLocal();
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL missing");

  const client = new pg.Client({
    connectionString: databaseUrl,
    ssl: databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1")
      ? undefined
      : { rejectUnauthorized: false },
  });

  await client.connect();
  try {
    const tablesRes = await client.query(
      `SELECT tablename, rowsecurity
       FROM pg_tables
       WHERE schemaname = 'public'
       ORDER BY tablename`
    );
    let failures = 0;
    for (const row of tablesRes.rows) {
      if (!row.rowsecurity) {
        console.error(`FAIL: RLS NOT enabled on public.${row.tablename}`);
        failures++;
      } else {
        console.log(`OK: RLS enabled on public.${row.tablename}`);
      }
    }

    const policiesRes = await client.query(
      `SELECT tablename, count(*)::int AS policy_count
       FROM pg_policies
       WHERE schemaname = 'public'
       GROUP BY tablename
       ORDER BY tablename`
    );
    console.log("\nPolicy counts:");
    for (const r of policiesRes.rows) {
      console.log(`  public.${r.tablename}: ${r.policy_count} policy(ies)`);
    }

    const countsRes = await client.query(
      `SELECT c.name,
              (SELECT count(*)::int FROM public.customers cu WHERE cu.company_id = c.id) AS customers,
              (SELECT count(*)::int FROM public.parts p WHERE p.company_id = c.id) AS parts
       FROM public.companies c
       ORDER BY c.name`
    );
    console.log("\nSeeded companies:");
    for (const c of countsRes.rows) {
      console.log(`  ${c.name}: ${c.customers} customers, ${c.parts} parts`);
    }

    // Check audit_logs has no UPDATE or DELETE policies
    const auditMutRes = await client.query(
      `SELECT policyname, cmd FROM pg_policies
       WHERE schemaname = 'public' AND tablename = 'audit_logs'
         AND cmd IN ('UPDATE', 'DELETE', 'ALL')`
    );
    if (auditMutRes.rowCount && auditMutRes.rowCount > 0) {
      console.error("FAIL: audit_logs has mutating policies!", auditMutRes.rows);
      failures++;
    } else {
      console.log("OK: audit_logs is strictly append-only (no UPDATE/DELETE/ALL policies).");
    }

    if (failures > 0) process.exit(1);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Verify RLS failed:", err.message);
  process.exit(1);
});
