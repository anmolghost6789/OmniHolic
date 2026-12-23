import { NextResponse } from "next/server";
import { getCustomerSession } from "@/lib/auth";
import { getCustomerCart } from "@/lib/services/orders";
import { validateCouponForCart } from "@/lib/services/coupons";
import { couponValidateSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Sign in to apply a coupon." }, { status: 401 });

  const parsed = couponValidateSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid coupon code." }, { status: 400 });

  const cart = getCustomerCart(session.userId, parsed.data.currency);
  if (cart.items.length === 0) return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });

  const result = validateCouponForCart({
    code: parsed.data.code,
    userId: session.userId,
    currency: parsed.data.currency,
    subtotalMinor: cart.subtotalMinor,
    items: cart.items.map((i) => ({
      productId: i.productId,
      categoryId: i.categoryId,
      lineTotalMinor: i.lineTotalMinor,
    })),
  });

  if (!result.valid) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ valid: true, coupon: result.coupon });
}
