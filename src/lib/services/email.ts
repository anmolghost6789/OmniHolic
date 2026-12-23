import crypto from "node:crypto";
import { getSqliteDb } from "../db/sqlite";
import { isEmailConfigured } from "../env";

function renderBaseLayout(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:24px;background:#F5F5F7;font-family:Inter,-apple-system,Arial,sans-serif;color:#1D1D1F;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E5EA;border-radius:14px;overflow:hidden;">
    <tr>
      <td style="padding:22px 28px;border-bottom:1px solid #E5E5EA;background:#FFFFFF;color:#1D1D1F;">
        <div style="font-size:15px;font-weight:700;letter-spacing:0.06em;">OMNIHOLIC</div>
        <div style="font-size:12px;color:#6E6E73;margin-top:2px;">Omniholic.com · Licensed Digital Software &amp; APIs</div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <h1 style="margin:0 0 12px;font-size:20px;font-weight:600;color:#1D1D1F;">${escapeHtml(title)}</h1>
        ${bodyHtml}
      </td>
    </tr>
    <tr>
      <td style="padding:16px 28px;background:#F5F5F7;border-top:1px solid #E5E5EA;font-size:12px;color:#6E6E73;">
        OMNIHOLIC (Omniholic.com) is an independent digital marketplace. We never ask for your password, OTP, or card PIN by email.
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function escapeHtml(str: string): string {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  templateName: string;
  heading: string;
  paragraphs: string[];
  ctaLabel?: string;
  ctaUrl?: string;
}) {
  const db = getSqliteDb();
  const settings = db.prepare(`SELECT * FROM email_settings WHERE id = 1`).get();
  if (settings && !settings.enabled) return { ok: false, skipped: true };

  const bodyHtml =
    params.paragraphs
      .map((p) => `<p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#3F3F46;">${escapeHtml(p)}</p>`)
      .join("") +
    (params.ctaLabel && params.ctaUrl
      ? `<p style="margin:22px 0 6px;"><a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block;padding:10px 18px;background:#09090B;color:#FFFFFF;text-decoration:none;border-radius:6px;font-size:14px;font-weight:500;">${escapeHtml(params.ctaLabel)}</a></p>`
      : "");

  const html = renderBaseLayout(params.heading, bodyHtml);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  if (!isEmailConfigured()) {
    db.prepare(
      `INSERT INTO email_outbox (id, to_email, subject, template_name, html_body, status, error_message, created_at)
       VALUES (?, ?, ?, ?, ?, 'pending_config', 'RESEND_API_KEY not configured — logged for preview', ?)`
    ).run(id, params.to, params.subject, params.templateName, html, now);
    return { ok: false, status: "pending_config" as const, id };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "OMNIHOLIC <noreply@omniholic.com>",
        reply_to: process.env.EMAIL_REPLY_TO || undefined,
        to: [params.to],
        subject: params.subject,
        html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      db.prepare(
        `INSERT INTO email_outbox (id, to_email, subject, template_name, html_body, status, error_message, created_at)
         VALUES (?, ?, ?, ?, ?, 'failed', ?, ?)`
      ).run(id, params.to, params.subject, params.templateName, html, errText.slice(0, 500), now);
      return { ok: false, status: "failed" as const, error: errText };
    }

    const data = (await res.json()) as { id?: string };
    db.prepare(
      `INSERT INTO email_outbox (id, to_email, subject, template_name, html_body, status, provider_message_id, created_at)
       VALUES (?, ?, ?, ?, ?, 'sent', ?, ?)`
    ).run(id, params.to, params.subject, params.templateName, html, data.id ?? null, now);
    return { ok: true, status: "sent" as const, id: data.id };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    db.prepare(
      `INSERT INTO email_outbox (id, to_email, subject, template_name, html_body, status, error_message, created_at)
       VALUES (?, ?, ?, ?, ?, 'failed', ?, ?)`
    ).run(id, params.to, params.subject, params.templateName, html, msg.slice(0, 500), now);
    return { ok: false, status: "failed" as const, error: msg };
  }
}
