import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSqliteDb } from "@/lib/db/sqlite";
import { verifyRazorpayWebhookSignature } from "@/lib/services/payments";
import { finalizeCapturedOrder } from "@/lib/services/orders";
import { sendTelegramAdminAlert } from "@/lib/services/telegram";

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature") || "";
  const valid = verifyRazorpayWebhookSignature(rawBody, signature);

  const db = getSqliteDb();
  const now = new Date().toISOString();

  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const eventId =
    req.headers.get("x-razorpay-event-id") ||
    `${String(payload.event || "unknown")}_${crypto.createHash("sha256").update(rawBody).digest("hex").slice(0, 16)}`;
  const eventType = String(payload.event || "unknown");

  // Duplicate event idempotency check
  const existing = db.prepare(`SELECT id, processed FROM payment_webhook_events WHERE event_id = ?`).get(eventId);
  if (existing) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  db.prepare(
    `INSERT INTO payment_webhook_events (id, provider, event_id, event_type, signature_valid, processed, payload, received_at)
     VALUES (?, 'razorpay', ?, ?, ?, 0, ?, ?)`
  ).run(crypto.randomUUID(), eventId, eventType, valid ? 1 : 0, rawBody.slice(0, 20000), now);

  if (!valid) {
    await sendTelegramAdminAlert("suspicious_event", `Rejected Razorpay webhook with invalid signature (${eventType}).`);
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  try {
    const entity = (payload.payload as { payment?: { entity?: Record<string, unknown> } } | undefined)?.payment?.entity;
    const gatewayOrderId = entity?.order_id ? String(entity.order_id) : null;
    const gatewayPaymentId = entity?.id ? String(entity.id) : null;

    if (gatewayOrderId) {
      const payRow = db.prepare(`SELECT order_id FROM payments WHERE gateway_order_id = ?`).get(gatewayOrderId);
      if (payRow) {
        if (eventType === "payment.captured" && gatewayPaymentId) {
          await finalizeCapturedOrder({
            orderId: String(payRow.order_id),
            provider: "razorpay",
            gatewayOrderId,
            gatewayPaymentId,
            method: entity?.method ? String(entity.method) : "webhook",
            signatureVerified: true,
          });
        } else if (eventType === "payment.failed") {
          db.prepare(`UPDATE orders SET status = 'failed', updated_at = ? WHERE id = ? AND status = 'pending_payment'`).run(
            now,
            payRow.order_id
          );
          db.prepare(`UPDATE payments SET status = 'failed', updated_at = ? WHERE gateway_order_id = ?`).run(now, gatewayOrderId);
          await sendTelegramAdminAlert("payment_failure", `Gateway reported payment.failed for order ${gatewayOrderId}.`);
        }
      }
    }

    db.prepare(`UPDATE payment_webhook_events SET processed = 1, processed_at = ? WHERE event_id = ?`).run(now, eventId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[webhooks/razorpay]", err);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
