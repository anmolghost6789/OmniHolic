import { getSqliteDb } from "../db/sqlite";
import { isTelegramConfigured } from "../env";
import crypto from "node:crypto";

export type TelegramAlertEvent =
  | "new_order"
  | "payment_success"
  | "payment_failure"
  | "refund"
  | "low_stock"
  | "delivery_pending"
  | "daily_summary"
  | "support_escalation"
  | "suspicious_event"
  | "subscriber_signup";

const SETTING_MAP: Record<TelegramAlertEvent, string | null> = {
  new_order: "notify_new_order",
  payment_success: "notify_payment_success",
  payment_failure: "notify_payment_failure",
  refund: "notify_refund",
  low_stock: "notify_low_stock",
  delivery_pending: "notify_delivery_pending",
  daily_summary: "notify_daily_summary",
  support_escalation: "notify_support_escalation",
  suspicious_event: null,
  subscriber_signup: null,
};

/**
 * Sends minimal, non-sensitive operational alerts to the private admin Telegram chat.
 * NEVER pass passwords, OTPs, payment secrets, master API keys, or license keys into messageText.
 */
export async function sendTelegramAdminAlert(event: TelegramAlertEvent, messageText: string) {
  const db = getSqliteDb();
  const settings = db.prepare(`SELECT * FROM telegram_settings WHERE id = 1`).get();
  if (settings && !settings.alerts_enabled) return { ok: false, skipped: true };

  const col = SETTING_MAP[event];
  if (col && settings && settings[col] === 0) {
    return { ok: false, skipped: true };
  }

  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const safeText = `[OMNIHOLIC] ${event.toUpperCase().replaceAll("_", " ")}\n${messageText}`.slice(0, 3500);

  if (!isTelegramConfigured()) {
    db.prepare(
      `INSERT INTO telegram_alerts (id, event_type, message_text, status, error_message, created_at)
       VALUES (?, ?, ?, 'pending_config', 'TELEGRAM_BOT_TOKEN or TELEGRAM_ADMIN_CHAT_ID not configured', ?)`
    ).run(id, event, safeText, now);
    return { ok: false, status: "pending_config" as const };
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: process.env.TELEGRAM_ADMIN_CHAT_ID,
        text: safeText,
        disable_web_page_preview: true,
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      db.prepare(
        `INSERT INTO telegram_alerts (id, event_type, message_text, status, error_message, created_at)
         VALUES (?, ?, ?, 'failed', ?, ?)`
      ).run(id, event, safeText, errText.slice(0, 500), now);
      return { ok: false, status: "failed" as const, error: errText };
    }
    db.prepare(
      `INSERT INTO telegram_alerts (id, event_type, message_text, status, created_at)
       VALUES (?, ?, ?, 'sent', ?)`
    ).run(id, event, safeText, now);
    return { ok: true, status: "sent" as const };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    db.prepare(
      `INSERT INTO telegram_alerts (id, event_type, message_text, status, error_message, created_at)
       VALUES (?, ?, ?, 'failed', ?, ?)`
    ).run(id, event, safeText, msg.slice(0, 500), now);
    return { ok: false, status: "failed" as const, error: msg };
  }
}

export function isTelegramAdminIdAllowed(telegramUserId: number | string): boolean {
  const raw = process.env.TELEGRAM_ALLOWED_ADMIN_IDS || "";
  const allowed = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (allowed.length === 0) return false;
  return allowed.includes(String(telegramUserId));
}
