import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "./server";

/**
 * Returns a server-only Supabase client authenticated with SUPABASE_SERVICE_ROLE_KEY.
 * Throws if called in the browser or if SUPABASE_SERVICE_ROLE_KEY is missing.
 *
 * SECURITY CONTRACT:
 * Every caller using this client MUST first verify the signed-in user via
 * `getAuthContext()` and MUST explicitly scope every query, write, and storage
 * path to `auth.companyId` (and check ownership before reading/modifying rows).
 */
export function createAdminSupabase(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error("createAdminSupabase() must only be called on the server.");
  }

  const { url } = getSupabaseEnv();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!serviceRoleKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is not set in server environment variables."
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Uses the server-only service role client when SUPABASE_SERVICE_ROLE_KEY is set,
 * otherwise falls back to the authenticated user-scoped client (RLS enforced).
 * Callers MUST always pass explicit `.eq("company_id", auth.companyId)` filters
 * regardless of which client is returned.
 */
export function getServerWriteClient(userSupabase: SupabaseClient): {
  client: SupabaseClient;
  isServiceRole: boolean;
} {
  if (typeof window !== "undefined") {
    throw new Error("getServerWriteClient() must only be called on the server.");
  }
  const hasServiceKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
  if (hasServiceKey) {
    return { client: createAdminSupabase(), isServiceRole: true };
  }
  return { client: userSupabase, isServiceRole: false };
}
