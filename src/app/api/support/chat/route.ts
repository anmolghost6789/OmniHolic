import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCustomerSession } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { chatMessageSchema } from "@/lib/validation";
import { handleAiSupportTurn } from "@/lib/services/ai-support";
import { checkRateLimit, getRequestIp } from "@/lib/rate-limit";

export async function GET(req: Request) {
  const session = await getCustomerSession();
  const { searchParams } = new URL(req.url);
  const sessionId = searchParams.get("sessionId");
  const guestToken = searchParams.get("guestToken");

  const db = getSqliteDb();
  if (sessionId) {
    const chat = db.prepare(`SELECT * FROM chat_sessions WHERE id = ?`).get(sessionId);
    if (!chat) return NextResponse.json({ messages: [] });
    const isOwner =
      (session && chat.user_id && String(chat.user_id) === session.userId) ||
      (!session && guestToken && chat.guest_token && String(chat.guest_token) === guestToken);
    if (!isOwner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const messages = db
      .prepare(`SELECT id, sender, content, tool_calls, citations, created_at FROM chat_messages WHERE session_id = ? ORDER BY created_at ASC`)
      .all(sessionId);
    return NextResponse.json({ session: chat, messages });
  }

  if (!session) return NextResponse.json({ sessions: [] });
  const sessions = db
    .prepare(`SELECT id, status, language, escalated_ticket_id, created_at, updated_at FROM chat_sessions WHERE user_id = ? ORDER BY updated_at DESC LIMIT 10`)
    .all(session.userId);
  return NextResponse.json({ sessions });
}

export async function POST(req: Request) {
  const rl = checkRateLimit(`chat:${getRequestIp(req.headers)}`, 40, 60_000 * 5);
  if (!rl.allowed) return NextResponse.json({ error: "Too many messages. Please pause briefly." }, { status: 429 });

  const session = await getCustomerSession();
  const parsed = chatMessageSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid message" }, { status: 400 });
  }

  const db = getSqliteDb();
  const now = new Date().toISOString();
  let chatSessionId = parsed.data.sessionId;
  const guestToken = session ? null : parsed.data.guestToken || crypto.randomBytes(12).toString("hex");

  if (chatSessionId) {
    const existing = db.prepare(`SELECT id, user_id, guest_token FROM chat_sessions WHERE id = ?`).get(chatSessionId);
    if (existing) {
      const ok =
        (session && existing.user_id === session.userId) ||
        (!session && parsed.data.guestToken && existing.guest_token === parsed.data.guestToken);
      if (!ok) chatSessionId = undefined;
    } else {
      chatSessionId = undefined;
    }
  }

  if (!chatSessionId) {
    chatSessionId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO chat_sessions (id, user_id, guest_token, language, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'active', ?, ?)`
    ).run(chatSessionId, session?.userId ?? null, guestToken, parsed.data.language, now, now);
  }

  db.prepare(
    `INSERT INTO chat_messages (id, session_id, sender, content, created_at) VALUES (?, ?, 'customer', ?, ?)`
  ).run(crypto.randomUUID(), chatSessionId, parsed.data.message, now);

  const turn = await handleAiSupportTurn({
    session,
    chatSessionId,
    userMessage: parsed.data.message,
    requestedLanguage: parsed.data.language,
  });

  const aiMsgId = crypto.randomUUID();
  const aiNow = new Date().toISOString();
  db.prepare(
    `INSERT INTO chat_messages (id, session_id, sender, content, tool_calls, citations, created_at)
     VALUES (?, ?, 'ai', ?, ?, ?, ?)`
  ).run(
    aiMsgId,
    chatSessionId,
    turn.reply,
    JSON.stringify(turn.toolsUsed.map((t) => ({ name: t.name, summary: t.summary }))),
    JSON.stringify(turn.citations),
    aiNow
  );
  db.prepare(`UPDATE chat_sessions SET updated_at = ? WHERE id = ?`).run(aiNow, chatSessionId);

  return NextResponse.json({
    sessionId: chatSessionId,
    guestToken,
    reply: turn.reply,
    toolsUsed: turn.toolsUsed.map((t) => ({ name: t.name, summary: t.summary })),
    citations: turn.citations,
    escalatedTicketNumber: turn.escalatedTicketNumber,
  });
}
