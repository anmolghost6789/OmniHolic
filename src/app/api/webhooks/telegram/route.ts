import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSqliteDb } from "@/lib/db/sqlite";
import { isTelegramAdminIdAllowed, sendTelegramAdminAlert } from "@/lib/services/telegram";

export async function POST(req: Request) {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const incomingSecret = req.headers.get("x-telegram-bot-api-secret-token") || "";
  if (!expectedSecret || incomingSecret !== expectedSecret) {
    return NextResponse.json({ error: "Unauthorized webhook" }, { status: 401 });
  }

  try {
    const update = (await req.json()) as {
      message?: { from?: { id?: number }; chat?: { id?: number }; text?: string };
    };
    const fromId = update.message?.from?.id;
    const text = (update.message?.text || "").trim();

    if (!fromId || !isTelegramAdminIdAllowed(fromId)) {
      return NextResponse.json({ ok: true, ignored: "unauthorized_sender" });
    }

    if (text === "/status" || text === "/summary") {
      const db = getSqliteDb();
      const pending = Number(
        db.prepare(`SELECT COUNT(*) AS cnt FROM orders WHERE status IN ('processing','paid')`).get()?.cnt || 0
      );
      const openTickets = Number(
        db.prepare(`SELECT COUNT(*) AS cnt FROM support_tickets WHERE status IN ('open','pending','in_progress')`).get()?.cnt || 0
      );
      const lowStock = Number(
        db.prepare(`SELECT COUNT(*) AS cnt FROM product_variants WHERE status IN ('low_stock','out_of_stock')`).get()?.cnt || 0
      );
      await sendTelegramAdminAlert(
        "daily_summary",
        `Orders awaiting fulfilment: ${pending}\nOpen support tickets: ${openTickets}\nLow/Out-of-stock variants: ${lowStock}`
      );
    }

    const db = getSqliteDb();
    db.prepare(
      `INSERT INTO audit_logs (id, actor_role, action, entity_type, entity_id, metadata, created_at)
       VALUES (?, 'telegram_admin', 'telegram.command', 'bot', ?, ?, ?)`
    ).run(crypto.randomUUID(), String(fromId), JSON.stringify({ text: text.slice(0, 60) }), new Date().toISOString());

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Invalid update" }, { status: 400 });
  }
}
