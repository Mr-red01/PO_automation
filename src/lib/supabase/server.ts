import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { AuthContextInfo } from "@/lib/types";

export function getSupabaseEnv() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY on server.");
  }
  return { url, key };
}

/**
 * Strictly user-scoped Supabase client carrying an explicit user JWT.
 * Preserves full Row-Level Security (role `authenticated`, auth.uid() = JWT sub).
 * Never uses a service-role key.
 */
export function createUserScopedSupabase(accessToken: string) {
  const { url, key } = getSupabaseEnv();
  return createClient(url, key, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function createServerSupabase() {
  const { url, key } = getSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component — middleware handles refreshing cookies.
        }
      },
    },
  });
}

export async function getAuthContext(): Promise<{
  supabase: Awaited<ReturnType<typeof createServerSupabase>>;
  auth: AuthContextInfo;
} | null> {
  const supabase = await createServerSupabase();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, company_id, full_name, email, role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("[getAuthContext] profiles query failed:", profileError.message);
    return null;
  }
  if (!profile || !profile.company_id) return null;

  const { data: company, error: companyError } = await supabase
    .from("companies")
    .select("id, name, slug")
    .eq("id", profile.company_id)
    .maybeSingle();

  if (companyError) {
    console.error("[getAuthContext] companies query failed:", companyError.message);
    return null;
  }
  if (!company) return null;

  return {
    supabase,
    auth: {
      userId: user.id,
      email: profile.email || user.email || "",
      fullName: profile.full_name || user.email || "Staff",
      role: profile.role === "admin" ? "admin" : "staff",
      companyId: company.id,
      companyName: company.name,
      companySlug: company.slug,
    },
  };
}
