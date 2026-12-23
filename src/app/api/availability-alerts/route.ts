import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCustomerSession } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { sendTelegramAdminAlert } from "@/lib/services/telegram";

const schema = z.object({
  variantId: z.string().min(1),
  email: z.string().trim().email("Enter a valid email address"),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const session = await getCustomerSession();
  const email = parsed.data.email.toLowerCase();
  const db = getSqliteDb();
  const res = db
    .prepare(
      `INSERT OR IGNORE INTO availability_alerts (id, variant_id, email, user_id, created_at)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(crypto.randomUUID(), parsed.data.variantId, email, session?.userId ?? null, new Date().toISOString());

  if (res.changes > 0) {
    const v = db.prepare(`SELECT sku FROM product_variants WHERE id = ?`).get(parsed.data.variantId);
    await sendTelegramAdminAlert(
      "subscriber_signup",
      `Restock alert signup: ${email}\nSKU: ${String(v?.sku || parsed.data.variantId)}`
    );
  }

  return NextResponse.json({ ok: true, message: "We'll email you when this plan is back in stock." });
}
