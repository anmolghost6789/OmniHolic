import { NextResponse } from "next/server";
import { z } from "zod";
import { getCustomerSession } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { currencySchema, localeSchema, themeSchema } from "@/lib/validation";

const updateSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(24).optional(),
  preferredCurrency: currencySchema.optional(),
  preferredTheme: themeSchema.optional(),
  preferredLocale: localeSchema.optional(),
});

export async function GET() {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = getSqliteDb();
  const user = db
    .prepare(
      `SELECT id, email, full_name, phone, preferred_currency, preferred_theme, preferred_locale, loyalty_points, referral_code, created_at
       FROM users WHERE id = ?`
    )
    .get(session.userId);
  const notifications = db
    .prepare(`SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`)
    .all(session.userId);
  const loyalty = db
    .prepare(`SELECT * FROM loyalty_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`)
    .all(session.userId);
  const tickets = db
    .prepare(`SELECT * FROM support_tickets WHERE user_id = ? ORDER BY updated_at DESC LIMIT 20`)
    .all(session.userId);

  return NextResponse.json({ user, notifications, loyalty, tickets });
}

export async function PATCH(req: Request) {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });

  const db = getSqliteDb();
  db.prepare(
    `UPDATE users SET full_name = ?, phone = ?, preferred_currency = COALESCE(?, preferred_currency), preferred_theme = COALESCE(?, preferred_theme), preferred_locale = COALESCE(?, preferred_locale), updated_at = ?
     WHERE id = ?`
  ).run(
    parsed.data.fullName,
    parsed.data.phone ?? null,
    parsed.data.preferredCurrency ?? null,
    parsed.data.preferredTheme ?? null,
    parsed.data.preferredLocale ?? null,
    new Date().toISOString(),
    session.userId
  );

  return NextResponse.json({ ok: true });
}
