import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { z } from "zod";
import { requireAdmin, setAdminSessionCookie, writeAuditLog } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { adminStore } from "@/lib/db/admin-store";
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

    const remote = adminStore();
    const row = remote ? (await remote.select("id,mfa_secret_encrypted").eq("id", admin.userId).single().throwOnError()).data :
      getSqliteDb().prepare(`SELECT id, mfa_secret_encrypted FROM admin_users WHERE user_id = ?`).get(admin.userId);
    if (!row) return NextResponse.json({ error: "Admin record not found" }, { status: 404 });

    if (parsed.data.action === "enable") {
      if (row.mfa_secret_encrypted) return NextResponse.json({ error: "Disable existing MFA first." }, { status: 409 });
      if (!parsed.data.secret || !verifyTotpCode(parsed.data.secret, parsed.data.totpCode)) {
        return NextResponse.json({ error: "Invalid verification code for the provided secret." }, { status: 400 });
      }
      if (remote) {
        await remote.update({mfa_enabled:true, mfa_secret_encrypted:encryptSecret(parsed.data.secret)})
          .eq("id", admin.userId).eq("mfa_enabled", false).select("id").single().throwOnError();
      } else getSqliteDb().prepare(`UPDATE admin_users SET mfa_enabled = 1, mfa_secret_encrypted = ?, updated_at = ? WHERE id = ?`).run(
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
    if (remote) {
      await remote.update({mfa_enabled:false, mfa_secret_encrypted:null})
        .eq("id", admin.userId).eq("mfa_secret_encrypted", String(row.mfa_secret_encrypted)).select("id").single().throwOnError();
    } else getSqliteDb().prepare(`UPDATE admin_users SET mfa_enabled = 0, mfa_secret_encrypted = NULL, updated_at = ? WHERE id = ?`).run(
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
