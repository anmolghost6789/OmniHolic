import { NextResponse } from "next/server";
import { getProductBySlug } from "@/lib/services/catalogue";
import { getSqliteDb } from "@/lib/db/sqlite";

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const product = getProductBySlug(slug);
  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const db = getSqliteDb();
  const reviews = db
    .prepare(
      `SELECT r.id, r.rating, r.title, r.body, r.verified_purchase, r.created_at, u.full_name
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.product_id = ? AND r.is_published = 1
       ORDER BY r.created_at DESC LIMIT 20`
    )
    .all(product.id);

  return NextResponse.json({ product, reviews });
}
