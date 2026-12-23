import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCustomerSession, getSelectedCurrency } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { getCustomerCart } from "@/lib/services/orders";
import { cartMutationSchema } from "@/lib/validation";

export async function GET() {
  const session = await getCustomerSession();
  const currency = await getSelectedCurrency();
  if (!session) {
    return NextResponse.json({ items: [], subtotalMinor: 0, currency, authenticated: false });
  }
  const cart = getCustomerCart(session.userId, currency);
  return NextResponse.json({ ...cart, authenticated: true });
}

export async function POST(req: Request) {
  const session = await getCustomerSession();
  if (!session) {
    return NextResponse.json({ error: "Please sign in to add items to your cart." }, { status: 401 });
  }

  try {
    const parsed = cartMutationSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid cart request" }, { status: 400 });
    }

    const db = getSqliteDb();
    const variant = db
      .prepare(
        `SELECT v.id, v.status, i.quantity_available
         FROM product_variants v
         LEFT JOIN inventory i ON i.variant_id = v.id
         WHERE v.id = ?`
      )
      .get(parsed.data.variantId);
    if (!variant) return NextResponse.json({ error: "Selected plan was not found." }, { status: 404 });
    if (["out_of_stock", "coming_soon", "temporarily_unavailable", "draft"].includes(String(variant.status))) {
      return NextResponse.json({ error: "This plan is currently unavailable for purchase." }, { status: 409 });
    }
    if (Number(variant.quantity_available || 0) < parsed.data.quantity) {
      return NextResponse.json({ error: "Requested quantity exceeds available stock." }, { status: 409 });
    }

    const now = new Date().toISOString();
    const existing = db
      .prepare(`SELECT id, quantity FROM cart_items WHERE user_id = ? AND variant_id = ?`)
      .get(session.userId, parsed.data.variantId);

    if (existing) {
      const nextQty = Math.min(20, parsed.data.quantity);
      db.prepare(`UPDATE cart_items SET quantity = ?, updated_at = ? WHERE id = ?`).run(nextQty, now, existing.id);
    } else {
      db.prepare(
        `INSERT INTO cart_items (id, user_id, variant_id, quantity, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(crypto.randomUUID(), session.userId, parsed.data.variantId, parsed.data.quantity, now, now);
    }

    const currency = await getSelectedCurrency();
    return NextResponse.json(getCustomerCart(session.userId, currency));
  } catch (err) {
    console.error("[cart POST]", err);
    return NextResponse.json({ error: "Could not update cart." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const variantId = searchParams.get("variantId");
  const db = getSqliteDb();

  if (variantId) {
    db.prepare(`DELETE FROM cart_items WHERE user_id = ? AND variant_id = ?`).run(session.userId, variantId);
  } else {
    db.prepare(`DELETE FROM cart_items WHERE user_id = ?`).run(session.userId);
  }

  const currency = await getSelectedCurrency();
  return NextResponse.json(getCustomerCart(session.userId, currency));
}
