import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createUserScopedSupabase, getSupabaseEnv } from "@/lib/supabase/server";
import { appendAuditLog } from "@/lib/pipeline";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid email and password." },
      { status: 400 }
    );
  }

  const { url, key } = getSupabaseEnv();

  // Collect session cookies written by signInWithPassword so they are
  // explicitly attached to the returned NextResponse (recommended Next.js 15 pattern).
  const pendingCookies: { name: string; value: string; options: CookieOptions }[] = [];

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach((c) => pendingCookies.push(c));
      },
    },
  });

  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email.trim(),
    password: parsed.data.password,
  });

  if (error || !data.user || !data.session) {
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  // Use a user-scoped client explicitly carrying the new session's JWT so
  // PostgREST immediately evaluates RLS as role `authenticated` with auth.uid() = data.user.id.
  // This avoids @supabase/ssr cookie timing gaps while keeping ALL RLS rules enforced.
  const userClient = createUserScopedSupabase(data.session.access_token);

  const { data: profile, error: profileError } = await userClient
    .from("profiles")
    .select("id, company_id")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profileError) {
    console.error("[login] profiles lookup failed:", {
      code: profileError.code,
      message: profileError.message,
      details: profileError.details,
      hint: profileError.hint,
    });
    return NextResponse.json(
      {
        error: `Could not verify your company profile (${profileError.code || "DB_ERROR"}): ${profileError.message}`,
      },
      { status: 500 }
    );
  }

  if (!profile || !profile.company_id) {
    await supabase.auth.signOut();
    return NextResponse.json(
      {
        error:
          "This account is not assigned to a company yet. Run supabase/seed.sql in the Supabase SQL Editor (or fix DATABASE_URL and run npm run db:seed) to attach it.",
      },
      { status: 403 }
    );
  }

  // Non-fatal audit log write using the same authenticated user JWT (RLS enforced)
  try {
    await appendAuditLog(userClient, profile.company_id, data.user.id, "user_login", {
      email: data.user.email,
    });
  } catch (auditErr) {
    console.warn("[login] audit log write skipped:", auditErr);
  }

  const response = NextResponse.json({ ok: true });
  for (const { name, value, options } of pendingCookies) {
    response.cookies.set(name, value, options);
  }
  return response;
}
