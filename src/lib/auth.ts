import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getSqliteDb } from "./db/sqlite";
import { adminStore, remoteAdminSession } from "./db/admin-store";
import { signSessionToken, verifySessionToken } from "./crypto";
import type { CurrencyCode, LocaleCode, ThemeMode, UserSession } from "./types";

export const CUSTOMER_COOKIE = "omniholic_customer_session";
export const ADMIN_COOKIE = "omniholic_admin_session";
export const CURRENCY_COOKIE = "omniholic_currency";

const COOKIE_BASE = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export async function setCustomerSessionCookie(userId: string) {
  const token = signSessionToken({ uid: userId, scope: "customer" }, 60 * 60 * 24 * 14);
  const store = await cookies();
  store.set(CUSTOMER_COOKIE, token, { ...COOKIE_BASE, maxAge: 60 * 60 * 24 * 14 });
}

export async function setAdminSessionCookie(userId: string, mfaVerified: boolean) {
  const token = signSessionToken({ uid: userId, scope: "admin", mfaVerified }, 60 * 60 * 12);
  const store = await cookies();
  store.set(ADMIN_COOKIE, token, { ...COOKIE_BASE, maxAge: 60 * 60 * 12 });
}

export async function clearCustomerSessionCookie() {
  const store = await cookies();
  store.set(CUSTOMER_COOKIE, "", { ...COOKIE_BASE, maxAge: 0 });
}

export async function clearAdminSessionCookie() {
  const store = await cookies();
  store.set(ADMIN_COOKIE, "", { ...COOKIE_BASE, maxAge: 0 });
}

function hydrateUserSession(userId: string, scope: "customer" | "admin", mfaVerified = false): UserSession | null {
  const db = getSqliteDb();
  const row = db
    .prepare(
      `SELECT id, email, full_name, preferred_currency, preferred_theme, preferred_locale, is_active
       FROM users WHERE id = ?`
    )
    .get(userId);
  if (!row || !row.is_active) return null;

  let isAdmin = false;
  let adminRole: string | null = null;
  let permissions: string[] = [];
  let mfaEnabled = false;

  if (scope === "admin") {
    const adminRow = db
      .prepare(
        `SELECT au.id, au.mfa_enabled, r.id AS role_id, r.name AS role_name
         FROM admin_users au
         JOIN roles r ON r.id = au.role_id
         WHERE au.user_id = ?`
      )
      .get(userId);
    if (!adminRow) return null;
    isAdmin = true;
    adminRole = String(adminRow.role_name);
    mfaEnabled = Boolean(adminRow.mfa_enabled);
    const permRows = db
      .prepare(
        `SELECT p.key FROM role_permissions rp
         JOIN permissions p ON p.id = rp.permission_id
         WHERE rp.role_id = ?`
      )
      .all(adminRow.role_id);
    permissions = permRows.map((p) => String(p.key));
  }

  return {
    userId: String(row.id),
    email: String(row.email),
    fullName: String(row.full_name || ""),
    preferredCurrency: (row.preferred_currency as CurrencyCode) || "INR",
    preferredTheme: (row.preferred_theme as ThemeMode) || "system",
    preferredLocale: (row.preferred_locale as LocaleCode) || "en",
    isAdmin,
    adminRole,
    permissions,
    mfaVerified: scope === "admin" ? (!mfaEnabled || mfaVerified) : false,
    mfaEnabled,
  };
}

export async function getCustomerSession(): Promise<UserSession | null> {
  const store = await cookies();
  const raw = store.get(CUSTOMER_COOKIE)?.value;
  const payload = verifySessionToken(raw);
  if (!payload || payload.scope !== "customer") return null;
  return hydrateUserSession(payload.uid, "customer", false);
}

export async function getAdminSession(): Promise<UserSession | null> {
  const store = await cookies();
  const raw = store.get(ADMIN_COOKIE)?.value;
  const payload = verifySessionToken(raw);
  if (!payload || payload.scope !== "admin") return null;
  const storeDb = adminStore();
  if (storeDb) return remoteAdminSession(storeDb, payload.uid, Boolean(payload.mfaVerified));
  return hydrateUserSession(payload.uid, "admin", Boolean(payload.mfaVerified));
}

export async function requireAdmin(permission?: string): Promise<UserSession> {
  const session = await getAdminSession();
  if (!session || !session.isAdmin) {
    throw new Error("UNAUTHORIZED_ADMIN");
  }
  if (session.mfaEnabled && !session.mfaVerified) {
    throw new Error("MFA_REQUIRED");
  }
  if (permission && !session.permissions.includes(permission) && session.adminRole !== "super_admin") {
    throw new Error("FORBIDDEN_PERMISSION");
  }
  return session;
}

export async function getSelectedCurrency(): Promise<CurrencyCode> {
  const store = await cookies();
  const cookieVal = store.get(CURRENCY_COOKIE)?.value;
  if (cookieVal === "INR" || cookieVal === "USD") return cookieVal;
  const user = await getCustomerSession();
  if (user) return user.preferredCurrency;
  return "INR";
}

export function writeAuditLog(params: {
  actorUserId?: string | null;
  actorRole?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}) {
  try {
    const db = getSqliteDb();
    db.prepare(
      `INSERT INTO audit_logs (id, actor_user_id, actor_role, action, entity_type, entity_id, metadata, ip_address, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      params.actorUserId ?? null,
      params.actorRole ?? null,
      params.action,
      params.entityType,
      params.entityId ?? null,
      JSON.stringify(params.metadata ?? {}),
      params.ipAddress ?? null,
      new Date().toISOString()
    );
  } catch (err) {
    console.error("[audit_logs] write failed:", err);
  }
}
