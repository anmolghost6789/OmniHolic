import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCustomerSession } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { reviewCreateSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Sign in to submit a verified review." }, { status: 401 });

  const parsed = reviewCreateSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });

  const db = getSqliteDb();
  const verified = db
    .prepare(
      `SELECT o.id FROM orders o
       JOIN order_items oi ON oi.order_id = o.id
       WHERE o.id = ? AND o.user_id = ? AND oi.product_id = ? AND o.status = 'fulfilled'`
    )
    .get(parsed.data.orderId, session.userId, parsed.data.productId);

  if (!verified) {
    return NextResponse.json({ error: "Only verified fulfilled purchases may submit a product review." }, { status: 403 });
  }

  db.prepare(
    `INSERT OR REPLACE INTO reviews (id, product_id, user_id, order_id, rating, title, body, verified_purchase, is_published, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, ?)`
  ).run(
    crypto.randomUUID(),
    parsed.data.productId,
    session.userId,
    parsed.data.orderId,
    parsed.data.rating,
    parsed.data.title,
    parsed.data.body,
    new Date().toISOString()
  );

  return NextResponse.json({ ok: true });
}
