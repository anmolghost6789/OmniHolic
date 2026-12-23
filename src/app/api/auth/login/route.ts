import { NextResponse } from "next/server";
import { getSqliteDb } from "@/lib/db/sqlite";
import { verifyPassword } from "@/lib/crypto";
import { setCustomerSessionCookie, writeAuditLog } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import { checkRateLimit, getRequestIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const ip = getRequestIp(req.headers);
  const rl = checkRateLimit(`login:${ip}`, 15, 60_000 * 10);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many sign-in attempts. Please wait and try again." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid credentials" }, { status: 400 });
    }

    const db = getSqliteDb();
    const row = db
      .prepare(`SELECT id, email, password_hash, full_name, is_active FROM users WHERE email = ?`)
      .get(parsed.data.email.toLowerCase());

    if (!row || !row.is_active || !verifyPassword(parsed.data.password, String(row.password_hash))) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const userId = String(row.id);
    await setCustomerSessionCookie(userId);
    writeAuditLog({
      actorUserId: userId,
      actorRole: "customer",
      action: "customer.login",
      entityType: "user",
      entityId: userId,
      ipAddress: ip,
    });

    return NextResponse.json({
      user: {
        userId,
        email: String(row.email),
        fullName: String(row.full_name || ""),
      },
    });
  } catch (err) {
    console.error("[auth/login]", err);
    return NextResponse.json({ error: "Sign-in failed." }, { status: 500 });
  }
}
