import { NextResponse } from "next/server";
import { getCustomerSession } from "@/lib/auth";
import { checkoutSchema } from "@/lib/validation";
import { createServerCalculatedOrder } from "@/lib/services/orders";
import { createPaymentOrderForGateway } from "@/lib/services/payments";
import { checkRateLimit, getRequestIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const session = await getCustomerSession();
  if (!session) {
    return NextResponse.json({ error: "Please sign in to complete checkout." }, { status: 401 });
  }

  const rl = checkRateLimit(`checkout:${getRequestIp(req.headers)}`, 20, 60_000 * 5);
  if (!rl.allowed) return NextResponse.json({ error: "Too many checkout attempts." }, { status: 429 });

  try {
    const parsed = checkoutSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid checkout input" }, { status: 400 });
    }

    const order = await createServerCalculatedOrder({
      userId: session.userId,
      currency: parsed.data.currency,
      couponCode: parsed.data.couponCode,
      notes: parsed.data.notes,
    });

    const payment = await createPaymentOrderForGateway({
      orderId: order.orderId,
      orderNumber: order.orderNumber,
      amountMinor: order.chargeTotalMinor,
      currency: order.chargeCurrency,
      provider: parsed.data.provider,
    });

    return NextResponse.json({ order, payment });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Checkout failed.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
