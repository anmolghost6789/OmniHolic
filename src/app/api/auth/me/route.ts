import { NextResponse } from "next/server";
import { getCustomerSession } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";

export async function GET() {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ user: null, wishlistIds: [] });

  const db = getSqliteDb();
  const wishlistRows = db.prepare(`SELECT product_id FROM wishlists WHERE user_id = ?`).all(session.userId);
  const unread = db
    .prepare(`SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND is_read = 0`)
    .get(session.userId);

  return NextResponse.json({
    user: {
      userId: session.userId,
      email: session.email,
      fullName: session.fullName,
      preferredCurrency: session.preferredCurrency,
      preferredTheme: session.preferredTheme,
      preferredLocale: session.preferredLocale,
      unreadNotifications: Number(unread?.cnt || 0),
    },
    wishlistIds: wishlistRows.map((r) => String(r.product_id)),
  });
}
