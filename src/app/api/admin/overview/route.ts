import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { getIntegrationStatusSummary } from "@/lib/env";

export async function GET() {
  try {
    await requireAdmin("dashboard.view");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getSqliteDb();

  const revInr = Number(
    db.prepare(`SELECT COALESCE(SUM(total_minor), 0) AS s FROM orders WHERE currency = 'INR' AND status IN ('paid','processing','fulfilled')`).get()?.s || 0
  );
  const revUsd = Number(
    db.prepare(`SELECT COALESCE(SUM(total_minor), 0) AS s FROM orders WHERE currency = 'USD' AND status IN ('paid','processing','fulfilled')`).get()?.s || 0
  );
  const totalOrders = Number(db.prepare(`SELECT COUNT(*) AS c FROM orders`).get()?.c || 0);
  const pendingOrders = Number(db.prepare(`SELECT COUNT(*) AS c FROM orders WHERE status = 'pending_payment'`).get()?.c || 0);
  const successfulPayments = Number(db.prepare(`SELECT COUNT(*) AS c FROM payments WHERE status = 'captured'`).get()?.c || 0);
  const failedPayments = Number(db.prepare(`SELECT COUNT(*) AS c FROM payments WHERE status = 'failed'`).get()?.c || 0);
  const totalProducts = Number(db.prepare(`SELECT COUNT(*) AS c FROM products`).get()?.c || 0);
  const activeProducts = Number(db.prepare(`SELECT COUNT(*) AS c FROM products WHERE status = 'active'`).get()?.c || 0);
  const outOfStockVariants = Number(db.prepare(`SELECT COUNT(*) AS c FROM product_variants WHERE status = 'out_of_stock'`).get()?.c || 0);
  const lowStockVariants = Number(db.prepare(`SELECT COUNT(*) AS c FROM product_variants WHERE status = 'low_stock'`).get()?.c || 0);
  const pendingDelivery = Number(db.prepare(`SELECT COUNT(*) AS c FROM digital_deliveries WHERE status IN ('pending','processing')`).get()?.c || 0);
  const refundRequests = Number(db.prepare(`SELECT COUNT(*) AS c FROM refunds WHERE status = 'pending'`).get()?.c || 0);
  const openTickets = Number(db.prepare(`SELECT COUNT(*) AS c FROM support_tickets WHERE status IN ('open','pending','in_progress')`).get()?.c || 0);
  const customersCount = Number(
    db.prepare(`SELECT COUNT(*) AS c FROM users u WHERE NOT EXISTS (SELECT 1 FROM admin_users au WHERE au.user_id = u.id)`).get()?.c || 0
  );

  // Real time-series aggregations (empty array when zero orders — NO fake data!)
  const monthlySales = db
    .prepare(
      `SELECT substr(created_at, 1, 7) AS period,
              COUNT(*) AS orders,
              COALESCE(SUM(CASE WHEN currency = 'INR' THEN total_minor ELSE 0 END), 0) AS inr_minor,
              COALESCE(SUM(CASE WHEN currency = 'USD' THEN total_minor ELSE 0 END), 0) AS usd_minor
       FROM orders
       WHERE status IN ('paid','processing','fulfilled')
       GROUP BY period
       ORDER BY period ASC LIMIT 12`
    )
    .all();

  const dailyOrders = db
    .prepare(
      `SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS orders
       FROM orders
       GROUP BY day
       ORDER BY day DESC LIMIT 14`
    )
    .all()
    .reverse();

  const popularProducts = db
    .prepare(
      `SELECT oi.product_name, SUM(oi.quantity) AS units, COUNT(DISTINCT oi.order_id) AS order_count
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.status IN ('paid','processing','fulfilled')
       GROUP BY oi.product_id
       ORDER BY units DESC LIMIT 5`
    )
    .all();

  return NextResponse.json({
    metrics: {
      revenueInrMinor: revInr,
      revenueUsdMinor: revUsd,
      totalOrders,
      pendingOrders,
      successfulPayments,
      failedPayments,
      totalProducts,
      activeProducts,
      outOfStockVariants,
      lowStockVariants,
      pendingDelivery,
      refundRequests,
      openTickets,
      customersCount,
    },
    charts: { monthlySales, dailyOrders, popularProducts },
    integrations: getIntegrationStatusSummary(),
  });
}
