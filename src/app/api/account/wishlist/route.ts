import { NextResponse } from "next/server";
import { getCustomerSession } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";

export async function POST(req: Request) {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { productId } = (await req.json()) as { productId?: string };
  if (!productId) return NextResponse.json({ error: "Missing productId" }, { status: 400 });

  const db = getSqliteDb();
  const existing = db
    .prepare(`SELECT product_id FROM wishlists WHERE user_id = ? AND product_id = ?`)
    .get(session.userId, productId);

  let added = false;
  if (existing) {
    db.prepare(`DELETE FROM wishlists WHERE user_id = ? AND product_id = ?`).run(session.userId, productId);
  } else {
    db.prepare(`INSERT OR IGNORE INTO wishlists (user_id, product_id, created_at) VALUES (?, ?, ?)`).run(
      session.userId,
      productId,
      new Date().toISOString()
    );
    added = true;
  }

  const all = db.prepare(`SELECT product_id FROM wishlists WHERE user_id = ?`).all(session.userId);
  return NextResponse.json({ added, wishlistIds: all.map((r) => String(r.product_id)) });
}
