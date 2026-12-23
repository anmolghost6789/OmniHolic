import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";

export async function GET() {
  try {
    await requireAdmin("rbac.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const db = getSqliteDb();
  const logs = db
    .prepare(
      `SELECT al.*, u.email AS actor_email
       FROM audit_logs al
       LEFT JOIN users u ON u.id = al.actor_user_id
       ORDER BY al.created_at DESC LIMIT 100`
    )
    .all();
  return NextResponse.json({ logs });
}
