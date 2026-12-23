import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSqliteDb } from "@/lib/db/sqlite";
import { hashPassword } from "@/lib/crypto";
import { setCustomerSessionCookie, writeAuditLog } from "@/lib/auth";
import { registerSchema } from "@/lib/validation";
import { checkRateLimit, getRequestIp } from "@/lib/rate-limit";
import { sendTransactionalEmail } from "@/lib/services/email";
import { getSiteUrl } from "@/lib/env";

export async function POST(req: Request) {
  const ip = getRequestIp(req.headers);
  const rl = checkRateLimit(`register:${ip}`, 10, 60_000 * 15);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many registration attempts. Please try again later." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase();
    const db = getSqliteDb();
    const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    let referredBy: string | null = null;
    if (parsed.data.referralCode) {
      const refRow = db
        .prepare(`SELECT id FROM users WHERE UPPER(referral_code) = UPPER(?)`)
        .get(parsed.data.referralCode.trim());
      if (refRow) referredBy = String(refRow.id);
    }

    const userId = crypto.randomUUID();
    const refCode = `OMN${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO users (id, email, password_hash, full_name, preferred_currency, preferred_theme, preferred_locale, loyalty_points, referral_code, referred_by_user_id, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'INR', 'system', 'en', 0, ?, ?, 1, ?, ?)`
    ).run(userId, email, hashPassword(parsed.data.password), parsed.data.fullName, refCode, referredBy, now, now);

    if (referredBy) {
      db.prepare(
        `INSERT OR IGNORE INTO referrals (id, referrer_user_id, referred_user_id, reward_points, status, created_at)
         VALUES (?, ?, ?, 50, 'pending', ?)`
      ).run(crypto.randomUUID(), referredBy, userId, now);
    }

    await setCustomerSessionCookie(userId);
    writeAuditLog({
      actorUserId: userId,
      actorRole: "customer",
      action: "customer.register",
      entityType: "user",
      entityId: userId,
      ipAddress: ip,
    });

    await sendTransactionalEmail({
      to: email,
      subject: "Welcome to OMNIHOLIC",
      templateName: "welcome",
      heading: `Welcome, ${parsed.data.fullName}`,
      paragraphs: [
        "Your OMNIHOLIC account on Omniholic.com is ready.",
        "Track orders, view authorized digital deliveries, manage API/BYOK keys, and contact support anytime.",
      ],
      ctaLabel: "Explore Marketplace",
      ctaUrl: `${getSiteUrl()}/shop`,
    });

    return NextResponse.json({
      user: { userId, email, fullName: parsed.data.fullName },
    });
  } catch (err) {
    console.error("[auth/register]", err);
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}
