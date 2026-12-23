import { NextResponse } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { getIntegrationStatusSummary } from "@/lib/env";
import { refreshExchangeRate } from "@/lib/services/exchange-rate";

export async function GET() {
  try {
    await requireAdmin("settings.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = getSqliteDb();
  const storeSettingsRows = db.prepare(`SELECT key, value FROM store_settings`).all();
  const storeSettings: Record<string, unknown> = {};
  for (const r of storeSettingsRows) {
    try {
      storeSettings[String(r.key)] = JSON.parse(String(r.value));
    } catch {
      storeSettings[String(r.key)] = r.value;
    }
  }

  const paymentSettings = db.prepare(`SELECT * FROM payment_settings`).all();
  const telegramSettings = db.prepare(`SELECT * FROM telegram_settings WHERE id = 1`).get();
  const emailSettings = db.prepare(`SELECT * FROM email_settings WHERE id = 1`).get();
  const telegramLogs = db.prepare(`SELECT * FROM telegram_alerts ORDER BY created_at DESC LIMIT 20`).all();
  const emailOutbox = db
    .prepare(`SELECT id, to_email, subject, template_name, status, error_message, created_at FROM email_outbox ORDER BY created_at DESC LIMIT 20`)
    .all();
  const exchangeRate = db.prepare(`SELECT * FROM exchange_rates WHERE base_currency = 'USD' AND quote_currency = 'INR'`).get();

  return NextResponse.json({
    storeSettings,
    paymentSettings,
    telegramSettings,
    emailSettings,
    telegramLogs,
    emailOutbox,
    exchangeRate,
    integrations: getIntegrationStatusSummary(),
  });
}

export async function PATCH(req: Request) {
  let admin;
  try {
    admin = await requireAdmin("settings.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json()) as {
    section: "telegram" | "payment" | "email" | "store" | "refresh_exchange_rate";
    data?: Record<string, unknown>;
  };
  const db = getSqliteDb();
  const now = new Date().toISOString();

  if (body.section === "refresh_exchange_rate") {
    const result = await refreshExchangeRate();
    return NextResponse.json(result);
  }

  if (body.section === "telegram" && body.data) {
    const d = body.data;
    db.prepare(
      `UPDATE telegram_settings SET
        alerts_enabled = ?, notify_new_order = ?, notify_payment_success = ?, notify_payment_failure = ?,
        notify_refund = ?, notify_low_stock = ?, notify_delivery_pending = ?, notify_daily_summary = ?,
        notify_support_escalation = ?, updated_at = ?
       WHERE id = 1`
    ).run(
      d.alerts_enabled ? 1 : 0,
      d.notify_new_order ? 1 : 0,
      d.notify_payment_success ? 1 : 0,
      d.notify_payment_failure ? 1 : 0,
      d.notify_refund ? 1 : 0,
      d.notify_low_stock ? 1 : 0,
      d.notify_delivery_pending ? 1 : 0,
      d.notify_daily_summary ? 1 : 0,
      d.notify_support_escalation ? 1 : 0,
      now
    );
  } else if (body.section === "payment" && body.data) {
    db.prepare(`UPDATE payment_settings SET enabled = ?, updated_at = ? WHERE provider = ?`).run(
      body.data.enabled ? 1 : 0,
      now,
      String(body.data.provider)
    );
  } else if (body.section === "email" && body.data) {
    db.prepare(`UPDATE email_settings SET enabled = ?, from_name = ?, reply_to = ?, updated_at = ? WHERE id = 1`).run(
      body.data.enabled ? 1 : 0,
      String(body.data.from_name || "OMNIHOLIC"),
      String(body.data.reply_to || "support@omniholic.com"),
      now
    );
  } else if (body.section === "store" && body.data) {
    const key = String(body.data.key || "");
    if (["announcement_bar", "branding", "tax"].includes(key)) {
      db.prepare(
        `INSERT INTO store_settings (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).run(key, JSON.stringify(body.data.value), now);
    }
  }

  writeAuditLog({
    actorUserId: admin.userId,
    actorRole: admin.adminRole,
    action: `settings.update_${body.section}`,
    entityType: "settings",
    entityId: body.section,
  });
  return NextResponse.json({ ok: true });
}
