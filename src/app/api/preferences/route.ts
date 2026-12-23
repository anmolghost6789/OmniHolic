import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { CURRENCY_COOKIE, getCustomerSession } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { currencySchema, localeSchema, themeSchema } from "@/lib/validation";
import { z } from "zod";

const prefSchema = z.object({
  currency: currencySchema.optional(),
  theme: themeSchema.optional(),
  locale: localeSchema.optional(),
});

export async function POST(req: Request) {
  try {
    const parsed = prefSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid preference" }, { status: 400 });

    const session = await getCustomerSession();
    if (parsed.data.currency) {
      const store = await cookies();
      store.set(CURRENCY_COOKIE, parsed.data.currency, {
        httpOnly: false,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }

    if (session) {
      const db = getSqliteDb();
      const now = new Date().toISOString();
      if (parsed.data.currency) {
        db.prepare(`UPDATE users SET preferred_currency = ?, updated_at = ? WHERE id = ?`).run(
          parsed.data.currency,
          now,
          session.userId
        );
      }
      if (parsed.data.theme) {
        db.prepare(`UPDATE users SET preferred_theme = ?, updated_at = ? WHERE id = ?`).run(
          parsed.data.theme,
          now,
          session.userId
        );
      }
      if (parsed.data.locale) {
        db.prepare(`UPDATE users SET preferred_locale = ?, updated_at = ? WHERE id = ?`).run(
          parsed.data.locale,
          now,
          session.userId
        );
      }
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not save preferences" }, { status: 500 });
  }
}
