import { getSqliteDb } from "../db/sqlite";
import type { CurrencyCode } from "../types";

export interface ValidatedCoupon {
  id: string;
  code: string;
  description: string;
  discountMinor: number;
}

export interface CartEvalItem {
  productId: string;
  categoryId: string;
  lineTotalMinor: number;
}

export function validateCouponForCart(params: {
  code: string;
  userId: string;
  currency: CurrencyCode;
  subtotalMinor: number;
  items: CartEvalItem[];
}): { valid: true; coupon: ValidatedCoupon } | { valid: false; error: string } {
  const db = getSqliteDb();
  const normalized = params.code.trim().toUpperCase();
  const row = db.prepare(`SELECT * FROM coupons WHERE UPPER(code) = ?`).get(normalized);
  if (!row || !row.is_active) {
    return { valid: false, error: "Invalid or inactive coupon code." };
  }

  const now = Date.now();
  if (row.starts_at && new Date(String(row.starts_at)).getTime() > now) {
    return { valid: false, error: "This coupon is not active yet." };
  }
  if (row.expires_at && new Date(String(row.expires_at)).getTime() < now) {
    return { valid: false, error: "This coupon has expired." };
  }
  if (row.usage_limit !== null && Number(row.usage_count) >= Number(row.usage_limit)) {
    return { valid: false, error: "This coupon has reached its usage limit." };
  }
  if (row.customer_user_id && String(row.customer_user_id) !== params.userId) {
    return { valid: false, error: "This coupon is not assigned to your account." };
  }
  if (row.first_order_only) {
    const prior = db
      .prepare(`SELECT COUNT(*) AS cnt FROM orders WHERE user_id = ? AND status IN ('paid','processing','fulfilled')`)
      .get(params.userId);
    if (Number(prior?.cnt || 0) > 0) {
      return { valid: false, error: "This coupon is valid only for your first order." };
    }
  }

  const minCart = Number(row.min_cart_minor || 0);
  if (params.subtotalMinor < minCart) {
    return { valid: false, error: `Minimum cart value not met for coupon ${normalized}.` };
  }

  let eligibleBase = params.subtotalMinor;
  if (row.product_id) {
    eligibleBase = params.items
      .filter((i) => i.productId === String(row.product_id))
      .reduce((sum, i) => sum + i.lineTotalMinor, 0);
    if (eligibleBase === 0) return { valid: false, error: "Coupon does not apply to items in your cart." };
  } else if (row.category_id) {
    eligibleBase = params.items
      .filter((i) => i.categoryId === String(row.category_id))
      .reduce((sum, i) => sum + i.lineTotalMinor, 0);
    if (eligibleBase === 0) return { valid: false, error: "Coupon does not apply to categories in your cart." };
  }

  let discountMinor = 0;
  if (row.discount_type === "percentage") {
    discountMinor = Math.round((eligibleBase * Number(row.discount_value)) / 100);
  } else {
    if (row.currency && String(row.currency) !== params.currency) {
      return { valid: false, error: `Coupon ${normalized} is only valid for ${row.currency} orders.` };
    }
    discountMinor = Math.round(Number(row.discount_value) * 100);
  }

  if (row.max_discount_minor !== null && row.max_discount_minor !== undefined) {
    discountMinor = Math.min(discountMinor, Number(row.max_discount_minor));
  }
  discountMinor = Math.max(0, Math.min(discountMinor, eligibleBase));

  return {
    valid: true,
    coupon: {
      id: String(row.id),
      code: String(row.code),
      description: String(row.description || ""),
      discountMinor,
    },
  };
}
