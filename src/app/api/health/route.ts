import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    configured: {
      supabase: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY),
      supabaseServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()),
      database: Boolean(process.env.DATABASE_URL),
      gemini: Boolean(process.env.GEMINI_API_KEY),
      resend: Boolean(process.env.RESEND_API_KEY),
      testInbox: Boolean(process.env.TEST_INBOX),
    },
  });
}
