import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, writeAuditLog } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { adjustStock } from "@/lib/services/inventory";
import { sendTelegramAdminAlert } from "@/lib/services/telegram";
import { sendTransactionalEmail } from "@/lib/services/email";

export async function GET() {
  try {
    await requireAdmin("payments.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const db = getSqliteDb();
  const refunds = db
    .prepare(
      `SELECT r.*, o.order_number, o.customer_email, o.customer_name
       FROM refunds r
       JOIN orders o ON o.id = r.order_id
       ORDER BY r.created_at DESC`
    )
    .all();
  const payments = db
    .prepare(
      `SELECT p.*, o.order_number, o.customer_email
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       ORDER BY p.created_at DESC LIMIT 100`
    )
    .all();
  return NextResponse.json({ refunds, payments });
}

const decideSchema = z.object({
  refundId: z.string().min(1),
  decision: z.enum(["processed", "rejected"]),
  resolutionNote: z.string().trim().max(500).optional(),
  restoreStock: z.boolean().default(false),
});

export async function PATCH(req: Request) {
  let admin;
  try {
    admin = await requireAdmin("payments.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = decideSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid refund decision" }, { status: 400 });

  const db = getSqliteDb();
  const ref = db.prepare(`SELECT r.*, o.order_number, o.customer_email, o.inventory_deducted FROM refunds r JOIN orders o ON o.id = r.order_id WHERE r.id = ?`).get(parsed.data.refundId);
  if (!ref) return NextResponse.json({ error: "Refund record not found" }, { status: 404 });

  const now = new Date().toISOString();
  db.prepare(`UPDATE refunds SET status = ?, reviewed_by_user_id = ?, resolution_note = ?, updated_at = ? WHERE id = ?`).run(
    parsed.data.decision,
    admin.userId,
    parsed.data.resolutionNote ?? null,
    now,
    parsed.data.refundId
  );

  if (parsed.data.decision === "processed") {
    db.prepare(`UPDATE orders SET status = 'refunded', updated_at = ? WHERE id = ?`).run(now, ref.order_id);
    db.prepare(`UPDATE payments SET status = 'refunded', updated_at = ? WHERE order_id = ?`).run(now, ref.order_id);
    if (parsed.data.restoreStock && ref.inventory_deducted) {
      const items = db.prepare(`SELECT variant_id, quantity FROM order_items WHERE order_id = ?`).all(ref.order_id);
      for (const it of items) {
        adjustStock({
          variantId: String(it.variant_id),
          delta: Number(it.quantity),
          reason: "refund_restore",
          referenceId: String(ref.order_number),
          actorUserId: admin.userId,
        });
      }
    }
  } else {
    db.prepare(`UPDATE orders SET status = 'fulfilled', updated_at = ? WHERE id = ?`).run(now, ref.order_id);
  }

  await sendTelegramAdminAlert(
    "refund",
    `Refund ${parsed.data.decision.toUpperCase()} for order ${ref.order_number}.`
  );
  await sendTransactionalEmail({
    to: String(ref.customer_email),
    subject: `Refund Update — Order ${ref.order_number}`,
    templateName: "refund_status",
    heading: `Refund request ${parsed.data.decision}`,
    paragraphs: [
      `Your refund request for order ${ref.order_number} has been marked as ${parsed.data.decision}.`,
      parsed.data.resolutionNote || "Contact support if you have any questions.",
    ],
  });

  writeAuditLog({ actorUserId: admin.userId, actorRole: admin.adminRole, action: `refund.${parsed.data.decision}`, entityType: "refund", entityId: parsed.data.refundId });
  return NextResponse.json({ ok: true });
}
