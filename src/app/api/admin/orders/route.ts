import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/auth";
import { getSqliteDb, runInTransaction } from "@/lib/db/sqlite";
import { encryptSecret } from "@/lib/crypto";
import { adjustStock } from "@/lib/services/inventory";
import { sendTransactionalEmail } from "@/lib/services/email";
import { sanitizeCsvCell } from "@/lib/validation";
import { getSiteUrl } from "@/lib/env";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin("orders.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") || "").trim().toLowerCase();
  const status = sp.get("status") || "";
  const format = sp.get("format") || "";

  const db = getSqliteDb();
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (q) {
    clauses.push(`(LOWER(o.order_number) LIKE ? OR LOWER(o.customer_email) LIKE ?)`);
    params.push(`%${q}%`, `%${q}%`);
  }
  if (status) {
    clauses.push(`o.status = ?`);
    params.push(status);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";

  const rows = db
    .prepare(
      `SELECT o.*,
              (SELECT status FROM payments p WHERE p.order_id = o.id ORDER BY p.created_at DESC LIMIT 1) AS payment_status,
              (SELECT gateway_payment_id FROM payments p WHERE p.order_id = o.id ORDER BY p.created_at DESC LIMIT 1) AS gateway_payment_id
       FROM orders o
       ${where}
       ORDER BY o.created_at DESC LIMIT 200`
    )
    .all(...params);

  if (format === "csv") {
    const header = ["Order Number", "Customer Email", "Status", "Payment Status", "Currency", "Total", "Created At"].join(",");
    const lines = rows.map((r) =>
      [
        sanitizeCsvCell(r.order_number),
        sanitizeCsvCell(r.customer_email),
        sanitizeCsvCell(r.status),
        sanitizeCsvCell(r.payment_status || "unpaid"),
        sanitizeCsvCell(r.currency),
        sanitizeCsvCell((Number(r.total_minor) / 100).toFixed(2)),
        sanitizeCsvCell(r.created_at),
      ].join(",")
    );
    return new NextResponse([header, ...lines].join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="omniholic-orders.csv"`,
      },
    });
  }

  const enriched = rows.map((r) => ({
    ...r,
    items: db.prepare(`SELECT * FROM order_items WHERE order_id = ?`).all(r.id),
    deliveries: db
      .prepare(`SELECT id, order_item_id, method, status, delivery_reference, delivered_at, expires_at FROM digital_deliveries WHERE order_id = ?`)
      .all(r.id),
  }));

  return NextResponse.json({ orders: enriched });
}

export async function PATCH(req: Request) {
  let admin;
  try {
    admin = await requireAdmin("fulfilment.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json()) as {
    orderId: string;
    action: "fulfil_manual" | "cancel" | "update_status";
    deliveryNote?: string;
    deliveryReference?: string;
    status?: string;
  };
  if (!body.orderId) return NextResponse.json({ error: "Missing orderId" }, { status: 400 });

  const db = getSqliteDb();
  const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(body.orderId);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  const now = new Date().toISOString();

  if (body.action === "fulfil_manual") {
    const encryptedNote = body.deliveryNote ? encryptSecret(body.deliveryNote.trim()) : null;
    runInTransaction((tx) => {
      tx.prepare(
        `UPDATE digital_deliveries
         SET status = 'delivered', encrypted_delivery_note = COALESCE(?, encrypted_delivery_note),
             delivery_reference = COALESCE(?, delivery_reference), delivered_by_user_id = ?, delivered_at = ?, updated_at = ?
         WHERE order_id = ? AND status IN ('pending','processing')`
      ).run(encryptedNote, body.deliveryReference || `MAN-${order.order_number}`, admin.userId, now, now, body.orderId);
      tx.prepare(`UPDATE order_items SET fulfilment_status = 'fulfilled' WHERE order_id = ?`).run(body.orderId);
      tx.prepare(`UPDATE orders SET status = 'fulfilled', updated_at = ? WHERE id = ?`).run(now, body.orderId);
    });

    await sendTransactionalEmail({
      to: String(order.customer_email),
      subject: `Order Delivered — ${order.order_number}`,
      templateName: "order_delivered",
      heading: `Your order ${order.order_number} has been fulfilled`,
      paragraphs: [
        "Our team has completed your authorized digital product activation.",
        "Sign in to your OMNIHOLIC account dashboard to view delivery details and expiry information.",
      ],
      ctaLabel: "View Delivery",
      ctaUrl: `${getSiteUrl()}/account?tab=orders`,
    });

    writeAuditLog({ actorUserId: admin.userId, actorRole: admin.adminRole, action: "order.manual_fulfil", entityType: "order", entityId: body.orderId });
    return NextResponse.json({ ok: true, status: "fulfilled" });
  }

  if (body.action === "cancel") {
    if (order.inventory_deducted) {
      const items = db.prepare(`SELECT variant_id, quantity FROM order_items WHERE order_id = ?`).all(body.orderId);
      for (const it of items) {
        adjustStock({
          variantId: String(it.variant_id),
          delta: Number(it.quantity),
          reason: "cancellation_restore",
          referenceId: String(order.order_number),
          note: "Restored on approved cancellation",
          actorUserId: admin.userId,
        });
      }
      db.prepare(`UPDATE orders SET inventory_deducted = 0 WHERE id = ?`).run(body.orderId);
    }
    db.prepare(`UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ?`).run(now, body.orderId);
    db.prepare(`UPDATE order_items SET fulfilment_status = 'cancelled' WHERE order_id = ?`).run(body.orderId);
    writeAuditLog({ actorUserId: admin.userId, actorRole: admin.adminRole, action: "order.cancel_restore_stock", entityType: "order", entityId: body.orderId });
    return NextResponse.json({ ok: true, status: "cancelled" });
  }

  if (body.status) {
    db.prepare(`UPDATE orders SET status = ?, updated_at = ? WHERE id = ?`).run(body.status, now, body.orderId);
    writeAuditLog({ actorUserId: admin.userId, actorRole: admin.adminRole, action: "order.status_update", entityType: "order", entityId: body.orderId, metadata: { status: body.status } });
  }

  return NextResponse.json({ ok: true });
}
