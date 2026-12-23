import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { z } from "zod";
import { requireAdmin, setAdminSessionCookie, writeAuditLog } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { buildOtpAuthUri, generateTotpSecret, verifyTotpCode } from "@/lib/totp";

export async function GET() {
  try {
    const admin = await requireAdmin();
    const secret = generateTotpSecret(20);
    const otpauthUrl = buildOtpAuthUri(admin.email, secret);
    const qrDataUrl = await QRCode.toDataURL(otpauthUrl, { width: 200, margin: 1 });
    return NextResponse.json({ secret, otpauthUrl, qrDataUrl, mfaEnabled: admin.mfaEnabled });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

const enableSchema = z.object({
  action: z.enum(["enable", "disable"]),
  secret: z.string().optional(),
  totpCode: z.string().min(6).max(8),
});

export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    const parsed = enableSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Enter a valid 6-digit code." }, { status: 400 });

    const db = getSqliteDb();
    const row = db.prepare(`SELECT id, mfa_secret_encrypted FROM admin_users WHERE user_id = ?`).get(admin.userId);
    if (!row) return NextResponse.json({ error: "Admin record not found" }, { status: 404 });

    if (parsed.data.action === "enable") {
      if (!parsed.data.secret || !verifyTotpCode(parsed.data.secret, parsed.data.totpCode)) {
        return NextResponse.json({ error: "Invalid verification code for the provided secret." }, { status: 400 });
      }
      db.prepare(`UPDATE admin_users SET mfa_enabled = 1, mfa_secret_encrypted = ?, updated_at = ? WHERE id = ?`).run(
        encryptSecret(parsed.data.secret),
        new Date().toISOString(),
        row.id
      );
      await setAdminSessionCookie(admin.userId, true);
      writeAuditLog({ actorUserId: admin.userId, actorRole: admin.adminRole, action: "admin.mfa_enabled", entityType: "admin_user", entityId: String(row.id) });
      return NextResponse.json({ ok: true, mfaEnabled: true });
    }

    const currentSecret = row.mfa_secret_encrypted ? decryptSecret(String(row.mfa_secret_encrypted)) : "";
    if (!currentSecret || !verifyTotpCode(currentSecret, parsed.data.totpCode)) {
      return NextResponse.json({ error: "Invalid current MFA code." }, { status: 400 });
    }
    db.prepare(`UPDATE admin_users SET mfa_enabled = 0, mfa_secret_encrypted = NULL, updated_at = ? WHERE id = ?`).run(
      new Date().toISOString(),
      row.id
    );
    writeAuditLog({ actorUserId: admin.userId, actorRole: admin.adminRole, action: "admin.mfa_disabled", entityType: "admin_user", entityId: String(row.id) });
    return NextResponse.json({ ok: true, mfaEnabled: false });
  } catch (err) {
    const code = err instanceof Error ? err.message : "ERROR";
    if (code === "UNAUTHORIZED_ADMIN" || code === "MFA_REQUIRED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: "Failed to update MFA" }, { status: 500 });
  }
}
