import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";

const ALLOWED_SAMPLES = new Set([
  "PO-2026-1041_Midwest-Logistics.pdf",
  "PO-2026-1042_Harborline-Supply.pdf",
  "PO-2026-1043_Summit-Fabricators.pdf",
]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ name: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { name } = await context.params;
  if (!ALLOWED_SAMPLES.has(name)) {
    return NextResponse.json({ error: "Sample not found." }, { status: 404 });
  }

  const filePath = path.join(process.cwd(), "sample-pos", name);
  if (!fs.existsSync(filePath)) {
    return NextResponse.json(
      { error: "Sample PDF not generated yet. Run npm run samples:generate." },
      { status: 404 }
    );
  }

  const bytes = fs.readFileSync(filePath);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
