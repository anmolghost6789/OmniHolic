import crypto from "node:crypto";
import { getSqliteDb, runInTransaction } from "../db/sqlite";
import { decryptSecret, encryptSecret, generateOrderNumber } from "../crypto";
import { formatMoney } from "../format";
import type { CurrencyCode, OrderStatus } from "../types";
import { validateCouponForCart } from "./coupons";
import { getUsdToInrRate } from "./exchange-rate";
import { notifyLowStockIfNeeded } from "./inventory";
import { sendTelegramAdminAlert } from "./telegram";
import { sendTransactionalEmail } from "./email";
import { getSiteUrl } from "../env";

export interface CartLineSummary {
  cartItemId: string;
  variantId: string;
  productId: string;
  productSlug: string;
  productName: string;
  brand: string;
  brandIconSlug: string | null;
  categoryId: string;
  variantName: string;
  sku: string;
  durationLabel: string;
  deliveryType: "automatic" | "manual";
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
  currency: CurrencyCode;
  stockAvailable: number;
  status: string;
}

export function getCustomerCart(userId: string, currency: CurrencyCode): {
  items: CartLineSummary[];
  subtotalMinor: number;
  currency: CurrencyCode;
} {
  const db = getSqliteDb();
  const rows = db
    .prepare(
      `SELECT ci.id AS cart_item_id, ci.quantity, ci.variant_id,
              v.product_id, v.name AS variant_name, v.sku, v.duration_label, v.delivery_type, v.status AS variant_status,
              p.slug AS product_slug, p.name AS product_name, p.brand, p.brand_icon_slug, p.category_id,
              i.quantity_available,
              pr.amount_minor
       FROM cart_items ci
       JOIN product_variants v ON v.id = ci.variant_id
       JOIN products p ON p.id = v.product_id
       LEFT JOIN inventory i ON i.variant_id = v.id
       LEFT JOIN prices pr ON pr.variant_id = v.id AND pr.currency = ?
       WHERE ci.user_id = ?
       ORDER BY ci.created_at DESC`
    )
    .all(currency, userId);

  const items: CartLineSummary[] = rows.map((r) => {
    const qty = Number(r.quantity);
    const unit = Number(r.amount_minor || 0);
    return {
      cartItemId: String(r.cart_item_id),
      variantId: String(r.variant_id),
      productId: String(r.product_id),
      productSlug: String(r.product_slug),
      productName: String(r.product_name),
      brand: String(r.brand),
      brandIconSlug: r.brand_icon_slug ? String(r.brand_icon_slug) : null,
      categoryId: String(r.category_id),
      variantName: String(r.variant_name),
      sku: String(r.sku),
      durationLabel: String(r.duration_label),
      deliveryType: r.delivery_type as "automatic" | "manual",
      quantity: qty,
      unitPriceMinor: unit,
      lineTotalMinor: unit * qty,
      currency,
      stockAvailable: Number(r.quantity_available || 0),
      status: String(r.variant_status),
    };
  });

  const subtotalMinor = items.reduce((acc, item) => acc + item.lineTotalMinor, 0);
  return { items, subtotalMinor, currency };
}

export async function createServerCalculatedOrder(params: {
  userId: string;
  currency: CurrencyCode;
  couponCode?: string;
  notes?: string;
}) {
  const db = getSqliteDb();
  const user = db.prepare(`SELECT id, email, full_name FROM users WHERE id = ?`).get(params.userId);
  if (!user) throw new Error("Customer account not found.");

  const cart = getCustomerCart(params.userId, params.currency);
  if (cart.items.length === 0) throw new Error("Your cart is empty.");

  for (const item of cart.items) {
    if (["out_of_stock", "coming_soon", "temporarily_unavailable", "draft"].includes(item.status)) {
      throw new Error(`${item.productName} (${item.variantName}) is currently unavailable.`);
    }
    if (item.stockAvailable < item.quantity) {
      throw new Error(`Insufficient stock for ${item.productName} (${item.variantName}). Only ${item.stockAvailable} available.`);
    }
  }

  let discountMinor = 0;
  let couponId: string | null = null;
  let appliedCouponCode: string | null = null;

  if (params.couponCode && params.couponCode.trim()) {
    const validated = validateCouponForCart({
      code: params.couponCode,
      userId: params.userId,
      currency: params.currency,
      subtotalMinor: cart.subtotalMinor,
      items: cart.items.map((i) => ({
        productId: i.productId,
        categoryId: i.categoryId,
        lineTotalMinor: i.lineTotalMinor,
      })),
    });
    if (!validated.valid) throw new Error(validated.error);
    discountMinor = validated.coupon.discountMinor;
    couponId = validated.coupon.id;
    appliedCouponCode = validated.coupon.code;
  }

  const taxSettingRow = db.prepare(`SELECT value FROM store_settings WHERE key = 'tax'`).get();
  const taxCfg = taxSettingRow
    ? (JSON.parse(String(taxSettingRow.value)) as { gst_percent: number; inclusive: boolean })
    : { gst_percent: 0, inclusive: true };

  const afterDiscount = Math.max(0, cart.subtotalMinor - discountMinor);
  const taxMinor =
    taxCfg.inclusive || taxCfg.gst_percent <= 0
      ? 0
      : Math.round((afterDiscount * taxCfg.gst_percent) / 100);
  const totalMinor = afterDiscount + taxMinor;

  // Gateway currency check: Razorpay charges in INR unless USD merchant eligibility is explicitly enabled
  const rzSetting = db.prepare(`SELECT supported_currencies FROM payment_settings WHERE provider = 'razorpay'`).get();
  let supported: string[] = ["INR"];
  if (rzSetting?.supported_currencies) {
    try {
      supported = JSON.parse(String(rzSetting.supported_currencies));
    } catch {
      supported = ["INR"];
    }
  }
  const { rate: usdToInrRate } = getUsdToInrRate();
  let chargeCurrency: CurrencyCode = params.currency;
  let chargeTotalMinor = totalMinor;
  if (params.currency === "USD" && !supported.includes("USD")) {
    chargeCurrency = "INR";
    chargeTotalMinor = Math.round(totalMinor * usdToInrRate);
  }

  const orderId = crypto.randomUUID();
  const orderNumber = generateOrderNumber();
  const now = new Date().toISOString();

  runInTransaction((tx) => {
    tx.prepare(
      `INSERT INTO orders (
        id, order_number, user_id, customer_email, customer_name, status,
        currency, charge_currency, exchange_rate,
        subtotal_minor, discount_minor, tax_minor, total_minor, charge_total_minor,
        coupon_id, coupon_code, inventory_deducted, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'pending_payment', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`
    ).run(
      orderId,
      orderNumber,
      params.userId,
      String(user.email),
      String(user.full_name || user.email),
      params.currency,
      chargeCurrency,
      usdToInrRate,
      cart.subtotalMinor,
      discountMinor,
      taxMinor,
      totalMinor,
      chargeTotalMinor,
      couponId,
      appliedCouponCode,
      params.notes ?? null,
      now,
      now
    );

    const insItem = tx.prepare(
      `INSERT INTO order_items (
        id, order_id, product_id, variant_id, sku, product_name, variant_name,
        duration_days, delivery_type, quantity, unit_price_minor, line_total_minor,
        currency, fulfilment_status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
    );

    for (const item of cart.items) {
      const durRow = tx.prepare(`SELECT duration_days FROM product_variants WHERE id = ?`).get(item.variantId);
      insItem.run(
        crypto.randomUUID(),
        orderId,
        item.productId,
        item.variantId,
        item.sku,
        item.productName,
        item.variantName,
        Number(durRow?.duration_days || 30),
        item.deliveryType,
        item.quantity,
        item.unitPriceMinor,
        item.lineTotalMinor,
        params.currency,
        now
      );
    }

    if (couponId) {
      tx.prepare(
        `INSERT INTO coupon_redemptions (id, coupon_id, order_id, user_id, discount_minor, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(crypto.randomUUID(), couponId, orderId, params.userId, discountMinor, now);
      tx.prepare(`UPDATE coupons SET usage_count = usage_count + 1 WHERE id = ?`).run(couponId);
    }
  });

  // Notify admin (minimal non-sensitive fields only)
  await sendTelegramAdminAlert(
    "new_order",
    `Order: ${orderNumber}\nItems: ${cart.items.length}\nTotal: ${formatMoney(totalMinor, params.currency)}\nCharge: ${formatMoney(chargeTotalMinor, chargeCurrency)}`
  );

  return {
    orderId,
    orderNumber,
    currency: params.currency,
    chargeCurrency,
    exchangeRate: usdToInrRate,
    subtotalMinor: cart.subtotalMinor,
    discountMinor,
    taxMinor,
    totalMinor,
    chargeTotalMinor,
    couponCode: appliedCouponCode,
  };
}

/**
 * Idempotent payment capture + atomic stock deduction + automatic/manual fulfilment.
 * Prevents duplicate delivery even under retried/concurrent webhook events.
 */
export async function finalizeCapturedOrder(params: {
  orderId: string;
  provider: "razorpay" | "test_simulator" | "manual";
  gatewayOrderId?: string;
  gatewayPaymentId: string;
  method?: string;
  signatureVerified: boolean;
}) {
  const affectedVariantIds: string[] = [];

  const outcome = runInTransaction((db) => {
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(params.orderId);
    if (!order) throw new Error("Order not found");

    // Idempotency guard: already paid / processing / fulfilled / refunded
    if (["paid", "processing", "fulfilled", "refund_pending", "refunded"].includes(String(order.status))) {
      return {
        alreadyProcessed: true,
        orderNumber: String(order.order_number),
        status: String(order.status) as OrderStatus,
        customerEmail: String(order.customer_email),
        userId: String(order.user_id),
        totalMinor: Number(order.total_minor),
        currency: order.currency as CurrencyCode,
        needsManualFulfilment: false,
      };
    }

    const now = new Date().toISOString();

    // Update or insert payment record
    const existingPay = db.prepare(`SELECT id FROM payments WHERE order_id = ?`).get(params.orderId);
    if (existingPay) {
      db.prepare(
        `UPDATE payments
         SET gateway_payment_id = ?, method = ?, signature_verified = ?, status = 'captured', paid_at = ?, updated_at = ?
         WHERE id = ?`
      ).run(params.gatewayPaymentId, params.method ?? null, params.signatureVerified ? 1 : 0, now, now, existingPay.id);
    } else {
      db.prepare(
        `INSERT INTO payments (
          id, order_id, provider, gateway_order_id, gateway_payment_id, idempotency_key,
          amount_minor, currency, status, method, signature_verified, paid_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'captured', ?, ?, ?, ?, ?)`
      ).run(
        crypto.randomUUID(),
        params.orderId,
        params.provider,
        params.gatewayOrderId ?? null,
        params.gatewayPaymentId,
        `cap_${params.orderId}_${params.gatewayPaymentId}`,
        Number(order.charge_total_minor),
        String(order.charge_currency),
        params.method ?? null,
        params.signatureVerified ? 1 : 0,
        now,
        now,
        now
      );
    }

    const items = db.prepare(`SELECT * FROM order_items WHERE order_id = ?`).all(params.orderId);

    // Atomic stock deduction once per order
    if (!order.inventory_deducted) {
      for (const item of items) {
        const vid = String(item.variant_id);
        const qty = Number(item.quantity);
        const inv = db.prepare(`SELECT quantity_available, low_stock_threshold FROM inventory WHERE variant_id = ?`).get(vid);
        if (!inv || Number(inv.quantity_available) < qty) {
          throw new Error(`Insufficient stock to finalize SKU ${item.sku}`);
        }
        const nextQty = Number(inv.quantity_available) - qty;
        db.prepare(`UPDATE inventory SET quantity_available = ?, updated_at = ? WHERE variant_id = ?`).run(nextQty, now, vid);
        db.prepare(
          `INSERT INTO inventory_movements (id, variant_id, delta, reason, reference_id, note, created_at)
           VALUES (?, ?, ?, 'order_deduction', ?, 'Atomic deduction on verified payment', ?)`
        ).run(crypto.randomUUID(), vid, -qty, String(order.order_number), now);
        const thresh = Number(inv.low_stock_threshold);
        const vStatus = nextQty === 0 ? "out_of_stock" : nextQty <= thresh ? "low_stock" : "in_stock";
        db.prepare(`UPDATE product_variants SET status = ?, updated_at = ? WHERE id = ? AND status NOT IN ('draft','coming_soon','temporarily_unavailable')`).run(
          vStatus,
          now,
          vid
        );
        affectedVariantIds.push(vid);
      }
      db.prepare(`UPDATE orders SET inventory_deducted = 1, updated_at = ? WHERE id = ?`).run(now, params.orderId);
    }

    // Create fulfilment records (automatic encrypted license assignment when eligible & available)
    let allFulfilled = true;
    let needsManual = false;

    for (const item of items) {
      const itemId = String(item.id);
      const vid = String(item.variant_id);
      const existingDelivery = db.prepare(`SELECT id FROM digital_deliveries WHERE order_item_id = ?`).get(itemId);
      if (existingDelivery) continue;

      const expiryIso = new Date(Date.now() + Number(item.duration_days || 30) * 86400000).toISOString();
      const variantRow = db.prepare(`SELECT stock_mode, delivery_type FROM product_variants WHERE id = ?`).get(vid);
      const isLicensePool = variantRow?.stock_mode === "license_pool" && item.delivery_type === "automatic";

      if (isLicensePool && Number(item.quantity) === 1) {
        const lic = db
          .prepare(`SELECT id, expires_at FROM license_records WHERE variant_id = ? AND status = 'available' ORDER BY created_at ASC LIMIT 1`)
          .get(vid);
        if (lic) {
          db.prepare(
            `UPDATE license_records SET status = 'assigned', assigned_order_item_id = ?, assigned_at = ? WHERE id = ?`
          ).run(itemId, now, lic.id);
          db.prepare(
            `INSERT INTO digital_deliveries (
              id, order_id, order_item_id, license_record_id, method, status,
              delivery_reference, delivered_at, expires_at, created_at, updated_at
            ) VALUES (?, ?, ?, ?, 'automatic', 'delivered', ?, ?, ?, ?, ?)`
          ).run(
            crypto.randomUUID(),
            params.orderId,
            itemId,
            String(lic.id),
            `LIC-${String(order.order_number)}`,
            now,
            lic.expires_at ? String(lic.expires_at) : expiryIso,
            now,
            now
          );
          db.prepare(`UPDATE order_items SET fulfilment_status = 'fulfilled' WHERE id = ?`).run(itemId);
          continue;
        }
      }

      // Automatic BYOK/API product or voucher without preloaded key pool falls back safely to processing queue or instant portal access
      const prodRow = db.prepare(`SELECT product_type FROM products WHERE id = ?`).get(item.product_id);
      if (item.delivery_type === "automatic" && prodRow?.product_type === "byok_app") {
        db.prepare(
          `INSERT INTO digital_deliveries (
            id, order_id, order_item_id, method, status, encrypted_delivery_note,
            delivery_reference, delivered_at, expires_at, created_at, updated_at
          ) VALUES (?, ?, ?, 'automatic', 'delivered', ?, ?, ?, ?, ?, ?)`
        ).run(
          crypto.randomUUID(),
          params.orderId,
          itemId,
          encryptSecret("Access enabled: Visit Account -> API Keys to generate your scoped gateway token or attach your official BYOK provider key."),
          `API-${String(order.order_number)}`,
          now,
          expiryIso,
          now,
          now
        );
        db.prepare(`UPDATE order_items SET fulfilment_status = 'fulfilled' WHERE id = ?`).run(itemId);
        continue;
      }

      // Otherwise enter manual fulfilment queue so admin delivers verified authorized asset
      allFulfilled = false;
      needsManual = true;
      db.prepare(
        `INSERT INTO digital_deliveries (
          id, order_id, order_item_id, method, status, expires_at, created_at, updated_at
        ) VALUES (?, ?, ?, 'manual', 'processing', ?, ?, ?)`
      ).run(crypto.randomUUID(), params.orderId, itemId, expiryIso, now, now);
      db.prepare(`UPDATE order_items SET fulfilment_status = 'processing' WHERE id = ?`).run(itemId);
    }

    const nextOrderStatus: OrderStatus = allFulfilled ? "fulfilled" : "processing";
    db.prepare(`UPDATE orders SET status = ?, updated_at = ? WHERE id = ?`).run(nextOrderStatus, now, params.orderId);

    // Clear customer cart after confirmed payment
    db.prepare(`DELETE FROM cart_items WHERE user_id = ?`).run(String(order.user_id));

    // Customer notification
    db.prepare(
      `INSERT INTO notifications (id, user_id, title, body, type, link_url, is_read, created_at)
       VALUES (?, ?, ?, ?, 'order', ?, 0, ?)`
    ).run(
      crypto.randomUUID(),
      String(order.user_id),
      allFulfilled ? `Order ${order.order_number} Delivered` : `Order ${order.order_number} Payment Verified`,
      allFulfilled
        ? "Your payment is confirmed and your digital item is ready in your account."
        : "Your payment is confirmed. Our team has started authorized fulfilment.",
      `/account?tab=orders`,
      now
    );

    // Loyalty points (1 point per ₹100 equivalent)
    const pts =
      order.currency === "INR"
        ? Math.floor(Number(order.total_minor) / 10000)
        : Math.floor((Number(order.total_minor) / 100) * 0.8);
    if (pts > 0) {
      db.prepare(`UPDATE users SET loyalty_points = loyalty_points + ? WHERE id = ?`).run(pts, String(order.user_id));
      db.prepare(
        `INSERT INTO loyalty_transactions (id, user_id, points_delta, reason, order_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(crypto.randomUUID(), String(order.user_id), pts, `Earned on order ${order.order_number}`, params.orderId, now);
    }

    return {
      alreadyProcessed: false,
      orderNumber: String(order.order_number),
      status: nextOrderStatus,
      customerEmail: String(order.customer_email),
      userId: String(order.user_id),
      totalMinor: Number(order.total_minor),
      currency: order.currency as CurrencyCode,
      needsManualFulfilment: needsManual,
    };
  });

  if (!outcome.alreadyProcessed) {
    for (const vid of affectedVariantIds) {
      await notifyLowStockIfNeeded(vid);
    }
    await sendTelegramAdminAlert(
      "payment_success",
      `Order: ${outcome.orderNumber}\nStatus: ${outcome.status}\nAmount: ${formatMoney(outcome.totalMinor, outcome.currency)}\nProvider: ${params.provider}`
    );
    if (outcome.needsManualFulfilment) {
      await sendTelegramAdminAlert(
        "delivery_pending",
        `Order ${outcome.orderNumber} requires authorized manual fulfilment.`
      );
    }
    await sendTransactionalEmail({
      to: outcome.customerEmail,
      subject: `Payment Verified — Order ${outcome.orderNumber}`,
      templateName: outcome.status === "fulfilled" ? "order_delivered" : "payment_success",
      heading: outcome.status === "fulfilled" ? "Your digital order is ready" : "Payment received — fulfilment started",
      paragraphs: [
        `Thank you for your order (${outcome.orderNumber}) totaling ${formatMoney(outcome.totalMinor, outcome.currency)}.`,
        outcome.status === "fulfilled"
          ? "Your authorized digital delivery is now available inside your OMNIHOLIC account dashboard."
          : "Our fulfilment team is now completing your authorized activation. We never request your password, OTP, or card PIN.",
      ],
      ctaLabel: "View Order",
      ctaUrl: `${getSiteUrl()}/account?tab=orders`,
    });
  }

  return outcome;
}

export function getOrderDetailsForOwner(orderId: string, requesterUserId: string, isAdmin = false) {
  const db = getSqliteDb();
  const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId);
  if (!order) return null;
  if (!isAdmin && String(order.user_id) !== requesterUserId) return null;

  const items = db.prepare(`SELECT * FROM order_items WHERE order_id = ?`).all(orderId);
  const payments = db
    .prepare(
      `SELECT id, provider, gateway_order_id, gateway_payment_id, amount_minor, currency, status, method, signature_verified, paid_at, created_at
       FROM payments WHERE order_id = ? ORDER BY created_at DESC`
    )
    .all(orderId);
  const deliveries = db
    .prepare(
      `SELECT dd.*, lr.encrypted_payload AS lic_encrypted, lr.last4_preview AS lic_last4
       FROM digital_deliveries dd
       LEFT JOIN license_records lr ON lr.id = dd.license_record_id
       WHERE dd.order_id = ?`
    )
    .all(orderId)
    .map((d) => {
      let revealedValue: string | null = null;
      if (d.status === "delivered") {
        if (d.lic_encrypted) {
          try {
            revealedValue = decryptSecret(String(d.lic_encrypted));
          } catch {
            revealedValue = `[Decryption error — ref ${d.lic_last4 ?? "N/A"}]`;
          }
        } else if (d.encrypted_delivery_note) {
          try {
            revealedValue = decryptSecret(String(d.encrypted_delivery_note));
          } catch {
            revealedValue = "Delivery details available via support.";
          }
        }
      }
      return {
        id: String(d.id),
        orderItemId: String(d.order_item_id),
        method: String(d.method),
        status: String(d.status),
        deliveryReference: d.delivery_reference ? String(d.delivery_reference) : null,
        deliveredAt: d.delivered_at ? String(d.delivered_at) : null,
        expiresAt: d.expires_at ? String(d.expires_at) : null,
        revealedValue,
      };
    });

  return { order, items, payments, deliveries };
}
