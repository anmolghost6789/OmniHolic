import crypto from "node:crypto";
import { getSqliteDb } from "../db/sqlite";
import { hmacSha256Hex, timingSafeEqualHex } from "../crypto";
import { isRazorpayConfigured, isRazorpayWebhookConfigured, isTestPaymentSimulatorEnabled } from "../env";
import type { CurrencyCode } from "../types";

export async function createPaymentOrderForGateway(params: {
  orderId: string;
  orderNumber: string;
  amountMinor: number;
  currency: CurrencyCode;
  provider: "razorpay" | "test_simulator";
}) {
  const db = getSqliteDb();
  const now = new Date().toISOString();

  const setting = db.prepare(`SELECT enabled, supported_currencies FROM payment_settings WHERE provider = ?`).get(params.provider);
  if (!setting || !setting.enabled) {
    if (params.provider === "test_simulator" && !isTestPaymentSimulatorEnabled()) {
      throw new Error("Test payment simulator is disabled.");
    }
    if (params.provider === "razorpay") {
      throw new Error("Razorpay payment gateway is currently disabled by administrator.");
    }
  }

  if (params.provider === "test_simulator") {
    if (!isTestPaymentSimulatorEnabled()) {
      throw new Error("Test payment simulator is disabled. Configure ENABLE_TEST_PAYMENT_SIMULATOR=true for dev/staging testing.");
    }
    const simOrderId = `sim_order_${crypto.randomBytes(6).toString("hex")}`;
    db.prepare(
      `INSERT INTO payments (
        id, order_id, provider, gateway_order_id, idempotency_key,
        amount_minor, currency, status, created_at, updated_at
      ) VALUES (?, ?, 'test_simulator', ?, ?, ?, ?, 'created', ?, ?)`
    ).run(
      crypto.randomUUID(),
      params.orderId,
      simOrderId,
      `init_${params.orderId}_${simOrderId}`,
      params.amountMinor,
      params.currency,
      now,
      now
    );
    return {
      provider: "test_simulator" as const,
      gatewayOrderId: simOrderId,
      amountMinor: params.amountMinor,
      currency: params.currency,
      publicKeyId: null,
      mode: "test_simulator" as const,
    };
  }

  // Real Razorpay server-side order creation
  if (!isRazorpayConfigured()) {
    throw new Error("Razorpay credentials are pending configuration. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.");
  }

  const keyId = process.env.RAZORPAY_KEY_ID!;
  const keySecret = process.env.RAZORPAY_KEY_SECRET!;
  const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: params.amountMinor,
      currency: params.currency,
      receipt: params.orderNumber,
      notes: { order_id: params.orderId, order_number: params.orderNumber },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Razorpay order creation failed: ${errText.slice(0, 240)}`);
  }

  const rzOrder = (await res.json()) as { id: string; amount: number; currency: string };
  db.prepare(
    `INSERT INTO payments (
      id, order_id, provider, gateway_order_id, idempotency_key,
      amount_minor, currency, status, created_at, updated_at
    ) VALUES (?, ?, 'razorpay', ?, ?, ?, ?, 'created', ?, ?)`
  ).run(
    crypto.randomUUID(),
    params.orderId,
    rzOrder.id,
    `init_${params.orderId}_${rzOrder.id}`,
    params.amountMinor,
    params.currency,
    now,
    now
  );

  return {
    provider: "razorpay" as const,
    gatewayOrderId: rzOrder.id,
    amountMinor: rzOrder.amount,
    currency: rzOrder.currency as CurrencyCode,
    publicKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || keyId,
    mode: "razorpay" as const,
  };
}

export function verifyRazorpayCheckoutSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  if (!isRazorpayConfigured()) return false;
  const expected = hmacSha256Hex(
    process.env.RAZORPAY_KEY_SECRET!,
    `${params.razorpayOrderId}|${params.razorpayPaymentId}`
  );
  return timingSafeEqualHex(expected, params.razorpaySignature);
}

export function verifyRazorpayWebhookSignature(rawBody: string, signatureHeader: string): boolean {
  if (!isRazorpayWebhookConfigured()) return false;
  const expected = hmacSha256Hex(process.env.RAZORPAY_WEBHOOK_SECRET!, rawBody);
  return timingSafeEqualHex(expected, signatureHeader);
}
