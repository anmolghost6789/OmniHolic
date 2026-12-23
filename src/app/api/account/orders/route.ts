import { NextResponse } from "next/server";
import { getCustomerSession } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { getOrderDetailsForOwner } from "@/lib/services/orders";

export async function GET() {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getSqliteDb();
  const rows = db
    .prepare(`SELECT id FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`)
    .all(session.userId);

  const orders = rows
    .map((r) => getOrderDetailsForOwner(String(r.id), session.userId, false))
    .filter(Boolean);

  return NextResponse.json({ orders });
}
