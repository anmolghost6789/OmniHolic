import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCustomerSession } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { refundRequestSchema } from "@/lib/validation";
import { sendTelegramAdminAlert } from "@/lib/services/telegram";

export async function GET() {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getSqliteDb();
  const refunds = db
    .prepare(
      `SELECT r.*, o.order_number FROM refunds r
       JOIN orders o ON o.id = r.order_id
       WHERE r.user_id = ? ORDER BY r.created_at DESC`
    )
    .all(session.userId);

  return NextResponse.json({ refunds });
}

export async function POST(req: Request) {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = refundRequestSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });

  const db = getSqliteDb();
  const order = db.prepare(`SELECT * FROM orders WHERE id = ? AND user_id = ?`).get(parsed.data.orderId, session.userId);
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  if (!["paid", "processing", "fulfilled"].includes(String(order.status))) {
    return NextResponse.json({ error: "Only paid orders are eligible for a refund request." }, { status: 400 });
  }

  const existing = db.prepare(`SELECT id FROM refunds WHERE order_id = ? AND status IN ('pending','approved','processed')`).get(order.id);
  if (existing) return NextResponse.json({ error: "A refund request already exists for this order." }, { status: 409 });

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO refunds (id, order_id, user_id, amount_minor, currency, reason, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
  ).run(id, String(order.id), session.userId, Number(order.charge_total_minor), String(order.charge_currency), parsed.data.reason, now, now);

  db.prepare(`UPDATE orders SET status = 'refund_pending', updated_at = ? WHERE id = ?`).run(now, order.id);

  await sendTelegramAdminAlert(
    "refund",
    `Refund request submitted for order ${order.order_number}.\nReason: ${parsed.data.reason.slice(0, 140)}\nRequires human admin review.`
  );

  return NextResponse.json({ ok: true, id, status: "pending" });
}
