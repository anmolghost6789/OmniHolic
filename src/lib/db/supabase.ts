import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "../env";

/**
 * Server-side Supabase service-role client for production PostgreSQL deployments.
 * NEVER import this module in client components.
 */
export function getSupabaseAdmin() {
  if (!isSupabaseConfigured()) return null;
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
}
