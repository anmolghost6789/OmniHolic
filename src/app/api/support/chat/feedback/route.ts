import { NextResponse } from "next/server";
import { z } from "zod";
import { getCustomerSession } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";

const schema = z.object({
  sessionId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(500).optional(),
  guestToken: z.string().optional(),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid feedback" }, { status: 400 });

  const session = await getCustomerSession();
  const db = getSqliteDb();
  const chat = db.prepare(`SELECT user_id, guest_token FROM chat_sessions WHERE id = ?`).get(parsed.data.sessionId);
  if (!chat) return NextResponse.json({ error: "Session not found" }, { status: 404 });

  const allowed =
    (session && chat.user_id === session.userId) ||
    (!session && parsed.data.guestToken && chat.guest_token === parsed.data.guestToken);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  db.prepare(`UPDATE chat_sessions SET feedback_rating = ?, feedback_comment = ?, updated_at = ? WHERE id = ?`).run(
    parsed.data.rating,
    parsed.data.comment ?? null,
    new Date().toISOString(),
    parsed.data.sessionId
  );

  return NextResponse.json({ ok: true });
}
