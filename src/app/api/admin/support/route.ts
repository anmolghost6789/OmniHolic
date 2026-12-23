import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { ticketReplySchema } from "@/lib/validation";

export async function GET() {
  try {
    await requireAdmin("support.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = getSqliteDb();
  const tickets = db
    .prepare(
      `SELECT t.*, u.email AS customer_email, o.order_number
       FROM support_tickets t
       LEFT JOIN users u ON u.id = t.user_id
       LEFT JOIN orders o ON o.id = t.order_id
       ORDER BY t.updated_at DESC LIMIT 100`
    )
    .all()
    .map((t) => ({
      ...t,
      messages: db
        .prepare(`SELECT sender_type, body, created_at FROM ticket_messages WHERE ticket_id = ? ORDER BY created_at ASC`)
        .all(t.id),
    }));

  const chats = db
    .prepare(
      `SELECT cs.*, u.email AS customer_email
       FROM chat_sessions cs
       LEFT JOIN users u ON u.id = cs.user_id
       ORDER BY cs.updated_at DESC LIMIT 40`
    )
    .all()
    .map((c) => ({
      ...c,
      messages: db
        .prepare(`SELECT sender, content, created_at FROM chat_messages WHERE session_id = ? ORDER BY created_at ASC LIMIT 30`)
        .all(c.id),
    }));

  const aiSettings = db.prepare(`SELECT * FROM ai_settings WHERE id = 1`).get();
  const templates = db.prepare(`SELECT * FROM response_templates ORDER BY created_at DESC`).all();
  const analytics = {
    totalChats: Number(db.prepare(`SELECT COUNT(*) AS c FROM chat_sessions`).get()?.c || 0),
    escalatedChats: Number(db.prepare(`SELECT COUNT(*) AS c FROM chat_sessions WHERE status = 'escalated'`).get()?.c || 0),
    avgFeedback: db.prepare(`SELECT AVG(feedback_rating) AS a FROM chat_sessions WHERE feedback_rating IS NOT NULL`).get()?.a ?? null,
    openTickets: Number(db.prepare(`SELECT COUNT(*) AS c FROM support_tickets WHERE status IN ('open','pending','in_progress')`).get()?.c || 0),
    resolvedTickets: Number(db.prepare(`SELECT COUNT(*) AS c FROM support_tickets WHERE status IN ('resolved','closed')`).get()?.c || 0),
  };

  return NextResponse.json({ tickets, chats, aiSettings, templates, analytics });
}

export async function POST(req: Request) {
  let admin;
  try {
    admin = await requireAdmin("support.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json()) as {
    action: "reply_ticket" | "update_ai_settings" | "create_template";
    ticketId?: string;
    message?: string;
    status?: string;
    aiSettings?: { enabled: boolean; bot_name: string; system_instructions: string; escalation_rules: string };
    template?: { title: string; category: string; language: "en" | "hi"; body: string };
  };

  const db = getSqliteDb();
  const now = new Date().toISOString();

  if (body.action === "reply_ticket" && body.ticketId) {
    const parsed = ticketReplySchema.safeParse({ body: body.message, status: body.status });
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });

    db.prepare(
      `INSERT INTO ticket_messages (id, ticket_id, sender_type, sender_user_id, body, created_at)
       VALUES (?, ?, 'admin', ?, ?, ?)`
    ).run(crypto.randomUUID(), body.ticketId, admin.userId, parsed.data.body, now);

    db.prepare(`UPDATE support_tickets SET status = COALESCE(?, status), assigned_admin_id = ?, updated_at = ? WHERE id = ?`).run(
      parsed.data.status ?? "in_progress",
      admin.userId,
      now,
      body.ticketId
    );
    writeAuditLog({ actorUserId: admin.userId, actorRole: admin.adminRole, action: "ticket.reply", entityType: "support_ticket", entityId: body.ticketId });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "update_ai_settings" && body.aiSettings) {
    db.prepare(
      `UPDATE ai_settings SET enabled = ?, bot_name = ?, system_instructions = ?, escalation_rules = ?, updated_at = ? WHERE id = 1`
    ).run(
      body.aiSettings.enabled ? 1 : 0,
      body.aiSettings.bot_name,
      body.aiSettings.system_instructions,
      body.aiSettings.escalation_rules,
      now
    );
    writeAuditLog({ actorUserId: admin.userId, actorRole: admin.adminRole, action: "ai_settings.update", entityType: "ai_settings", entityId: "1" });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "create_template" && body.template) {
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO response_templates (id, title, category, language, body, created_at) VALUES (?, ?, ?, ?, ?, ?)`
    ).run(id, body.template.title, body.template.category, body.template.language, body.template.body, now);
    return NextResponse.json({ ok: true, id });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
