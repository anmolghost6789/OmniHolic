import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { adminStore } from "@/lib/db/admin-store";

export async function GET() {
  try {
    await requireAdmin("dashboard.view");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getSqliteDb();
  const customers = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.preferred_currency, u.loyalty_points, u.is_active, u.created_at,
              (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS order_count,
              (SELECT COALESCE(SUM(o.total_minor), 0) FROM orders o WHERE o.user_id = u.id AND o.currency = 'INR' AND o.status IN ('paid','processing','fulfilled')) AS spend_inr_minor
       FROM users u
       WHERE NOT EXISTS (SELECT 1 FROM admin_users au WHERE au.user_id = u.id)
       ORDER BY u.created_at DESC LIMIT 200`
    )
    .all();

  const remote = adminStore();
  const team = remote ? (await remote.select("id,email,full_name,role_name,mfa_enabled,agent_available,last_login_at")
    .order("created_at").throwOnError()).data : db
    .prepare(
      `SELECT au.id, u.email, u.full_name, r.name AS role_name, au.mfa_enabled, au.agent_available, au.last_login_at
       FROM admin_users au
       JOIN users u ON u.id = au.user_id
       JOIN roles r ON r.id = au.role_id
       ORDER BY au.created_at ASC`
    )
    .all();

  const apiUsageSummary = db
    .prepare(
      `SELECT k.id, k.label, k.key_prefix, k.rate_limit_rpm, k.quota_units, k.units_used, k.status,
              u.email AS customer_email, ap.provider
       FROM api_keys k
       JOIN users u ON u.id = k.user_id
       JOIN api_products ap ON ap.id = k.api_product_id
       ORDER BY k.created_at DESC LIMIT 100`
    )
    .all();

  const subscribers = db
    .prepare(`SELECT id, email, subscribed, created_at FROM newsletter_subscribers ORDER BY created_at DESC LIMIT 200`)
    .all();

  const availabilityAlerts = db
    .prepare(
      `SELECT aa.id, aa.email, aa.notified_at, aa.created_at, v.sku, v.name AS variant_name, p.name AS product_name
       FROM availability_alerts aa
       JOIN product_variants v ON v.id = aa.variant_id
       JOIN products p ON p.id = v.product_id
       ORDER BY aa.created_at DESC LIMIT 200`
    )
    .all();

  return NextResponse.json({ customers, team, apiUsageSummary, subscribers, availabilityAlerts });
}
