import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCustomerSession, writeAuditLog } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { verifyRazorpayCheckoutSignature } from "@/lib/services/payments";
import { finalizeCapturedOrder } from "@/lib/services/orders";
import { isTestPaymentSimulatorEnabled } from "@/lib/env";
import { sendTelegramAdminAlert } from "@/lib/services/telegram";

const verifySchema = z.object({
  orderId: z.string().min(1),
  provider: z.enum(["razorpay", "test_simulator"]),
  gatewayOrderId: z.string().min(1),
  gatewayPaymentId: z.string().min(1),
  signature: z.string().optional(),
  simulateOutcome: z.enum(["success", "failure"]).optional(),
});

export async function POST(req: Request) {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const parsed = verifySchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid verification payload." }, { status: 400 });

    const db = getSqliteDb();
    const order = db.prepare(`SELECT id, user_id, order_number FROM orders WHERE id = ?`).get(parsed.data.orderId);
    if (!order || String(order.user_id) !== session.userId) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (parsed.data.provider === "test_simulator") {
      if (!isTestPaymentSimulatorEnabled()) {
        return NextResponse.json({ error: "Test payment simulator is disabled." }, { status: 403 });
      }
      if (parsed.data.simulateOutcome === "failure") {
        const now = new Date().toISOString();
        db.prepare(`UPDATE orders SET status = 'failed', updated_at = ? WHERE id = ?`).run(now, order.id);
        db.prepare(`UPDATE payments SET status = 'failed', updated_at = ? WHERE order_id = ?`).run(now, order.id);
        await sendTelegramAdminAlert("payment_failure", `Order ${order.order_number} failed (test simulator).`);
        return NextResponse.json({ ok: false, status: "failed", error: "Simulated payment failure." }, { status: 402 });
      }
      const res = await finalizeCapturedOrder({
        orderId: String(order.id),
        provider: "test_simulator",
        gatewayOrderId: parsed.data.gatewayOrderId,
        gatewayPaymentId: `sim_pay_${crypto.randomBytes(6).toString("hex")}`,
        method: "test_simulator",
        signatureVerified: true,
      });
      writeAuditLog({
        actorUserId: session.userId,
        actorRole: "customer",
        action: "payment.test_simulator_captured",
        entityType: "order",
        entityId: String(order.id),
      });
      return NextResponse.json({ ok: true, ...res });
    }

    // Real Razorpay HMAC-SHA256 verification
    if (!parsed.data.signature) {
      return NextResponse.json({ error: "Missing payment signature." }, { status: 400 });
    }
    const valid = verifyRazorpayCheckoutSignature({
      razorpayOrderId: parsed.data.gatewayOrderId,
      razorpayPaymentId: parsed.data.gatewayPaymentId,
      razorpaySignature: parsed.data.signature,
    });
    if (!valid) {
      await sendTelegramAdminAlert(
        "suspicious_event",
        `Invalid Razorpay checkout signature received for order ${order.order_number}.`
      );
      return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
    }

    const res = await finalizeCapturedOrder({
      orderId: String(order.id),
      provider: "razorpay",
      gatewayOrderId: parsed.data.gatewayOrderId,
      gatewayPaymentId: parsed.data.gatewayPaymentId,
      method: "razorpay_checkout",
      signatureVerified: true,
    });
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    console.error("[payments/verify]", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Verification error" }, { status: 500 });
  }
}
