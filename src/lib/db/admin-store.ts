import { createClient } from "@supabase/supabase-js";
import type { UserSession } from "../types";

// Never fall back to a temporary database on a Vercel instance.
export function adminStore() {
  if (!process.env.VERCEL && process.env.ADMIN_STORE !== "supabase") return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || (process.env.APP_SESSION_SECRET?.length ?? 0) < 32 ||
      (process.env.LICENSE_ENCRYPTION_KEY?.length ?? 0) < 32) {
    throw new Error("Admin storage configuration incomplete");
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  }).from("omniholic_admins");
}

export async function remoteAdminSession(store: NonNullable<ReturnType<typeof adminStore>>, id: string, verified: boolean): Promise<UserSession | null> {
  const { data } = await store.select("id,email,full_name,role_name,permissions,mfa_enabled")
    .eq("id", id).eq("is_active", true).maybeSingle().throwOnError();
  if (!data || (data.mfa_enabled && !verified)) return null;
  return {
    userId: data.id, email: data.email, fullName: data.full_name,
    preferredCurrency: "INR", preferredTheme: "system", preferredLocale: "en",
    isAdmin: true, adminRole: data.role_name, permissions: data.permissions,
    mfaEnabled: data.mfa_enabled, mfaVerified: verified || !data.mfa_enabled,
  };
}
