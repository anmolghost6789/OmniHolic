import { NextResponse } from "next/server";
import { getSqliteDb } from "@/lib/db/sqlite";
import { adminStore } from "@/lib/db/admin-store";
import { decryptSecret, verifyPassword } from "@/lib/crypto";
import { clearAdminSessionCookie, getAdminSession, setAdminSessionCookie, writeAuditLog } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import { verifyTotpCode } from "@/lib/totp";
import { checkRateLimit, getRequestIp } from "@/lib/rate-limit";

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ admin: null });
  return NextResponse.json({
    admin: {
      userId: session.userId,
      email: session.email,
      fullName: session.fullName,
      role: session.adminRole,
      permissions: session.permissions,
      mfaEnabled: session.mfaEnabled,
      mfaVerified: session.mfaVerified,
    },
  });
}

export async function POST(req: Request) {
  try {
    return await login(req);
  } catch {
    return NextResponse.json({ error: "Admin sign-in is temporarily unavailable." }, { status: 503 });
  }
}

async function login(req: Request) {
  const ip = getRequestIp(req.headers);
  const rl = checkRateLimit(`admin_login:${ip}`, 10, 60_000 * 15);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many admin login attempts. Please wait." }, { status: 429 });
  }

  const parsed = loginSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid credentials" }, { status: 400 });
  }

  const remote = adminStore();
  const row = remote ? (await remote.select("id,admin_id:id,email,full_name,password_hash,is_active,mfa_enabled,mfa_secret_encrypted,role_name")
    .eq("email", parsed.data.email.toLowerCase()).maybeSingle().throwOnError()).data : getSqliteDb()
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.password_hash, u.is_active,
              au.id AS admin_id, au.mfa_enabled, au.mfa_secret_encrypted, r.name AS role_name
       FROM users u
       JOIN admin_users au ON au.user_id = u.id
       JOIN roles r ON r.id = au.role_id
       WHERE u.email = ?`
    )
    .get(parsed.data.email.toLowerCase());

  if (!row || !row.is_active || !verifyPassword(parsed.data.password, String(row.password_hash))) {
    return NextResponse.json({ error: "Invalid administrator credentials." }, { status: 401 });
  }

  const mfaEnabled = Boolean(row.mfa_enabled);
  let mfaVerified = false;
  if (mfaEnabled) {
    if (!parsed.data.totpCode) {
      return NextResponse.json({ mfaRequired: true, error: "Enter the 6-digit code from your authenticator app." }, { status: 401 });
    }
    const secret = decryptSecret(String(row.mfa_secret_encrypted));
    if (!verifyTotpCode(secret, parsed.data.totpCode)) {
      return NextResponse.json({ mfaRequired: true, error: "Invalid authenticator code." }, { status: 401 });
    }
    mfaVerified = true;
  }

  const userId = String(row.id);
  const now = new Date().toISOString();
  if (remote) {
    await remote.update({ last_login_at: now }).eq("id", userId).eq("is_active", true).select("id").single().throwOnError();
  } else {
    getSqliteDb().prepare(`UPDATE admin_users SET last_login_at = ?, updated_at = ? WHERE id = ?`).run(now, now, row.admin_id);
  }
  await setAdminSessionCookie(userId, mfaVerified);

  writeAuditLog({
    actorUserId: userId,
    actorRole: String(row.role_name),
    action: "admin.login",
    entityType: "admin_user",
    entityId: String(row.admin_id),
    ipAddress: ip,
  });

  return NextResponse.json({
    admin: {
      userId,
      email: String(row.email),
      fullName: String(row.full_name || ""),
      role: String(row.role_name),
      mfaEnabled,
      mfaVerified: mfaVerified || !mfaEnabled,
    },
  });
}

export async function DELETE() {
  await clearAdminSessionCookie();
  return NextResponse.json({ ok: true });
}
