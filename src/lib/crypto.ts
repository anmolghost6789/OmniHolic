import crypto from "node:crypto";

const DEV_FALLBACK_SESSION_SECRET = "omniholic-dev-only-session-secret-change-in-production-32b";
const DEV_FALLBACK_LICENSE_KEY = "omniholic-dev-only-license-key-change-in-production-32b";

function getSessionSecret(): Buffer {
  const raw = process.env.APP_SESSION_SECRET;
  if (raw && raw.length >= 16) {
    return crypto.createHash("sha256").update(raw).digest();
  }
  if (process.env.NODE_ENV === "production") {
    console.warn("[SECURITY] APP_SESSION_SECRET is missing or too short. Set a 32+ char secret in environment variables.");
  }
  return crypto.createHash("sha256").update(DEV_FALLBACK_SESSION_SECRET).digest();
}

function getLicenseKey(): Buffer {
  const raw = process.env.LICENSE_ENCRYPTION_KEY;
  if (raw && raw.length >= 16) {
    return crypto.createHash("sha256").update(raw).digest();
  }
  if (process.env.NODE_ENV === "production") {
    console.warn("[SECURITY] LICENSE_ENCRYPTION_KEY is missing or too short. Set a 32+ char secret in environment variables.");
  }
  return crypto.createHash("sha256").update(DEV_FALLBACK_LICENSE_KEY).digest();
}

// ---------------------------------------------------------------------------
// Password hashing (Node built-in scrypt with per-user random salt)
// ---------------------------------------------------------------------------
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  if (!stored || !stored.startsWith("scrypt:")) return false;
  const parts = stored.split(":");
  if (parts.length !== 3) return false;
  const [, salt, hashHex] = parts;
  const computed = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hashHex, "hex");
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

// ---------------------------------------------------------------------------
// AES-256-GCM encryption for license keys, vouchers & MFA secrets
// ---------------------------------------------------------------------------
export function encryptSecret(plaintext: string): string {
  const key = getLicenseKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptSecret(encoded: string): string {
  const key = getLicenseKey();
  const parts = encoded.split(":");
  if (parts.length !== 3) throw new Error("Invalid encrypted payload format");
  const [ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  const data = Buffer.from(dataB64, "base64");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
  return decrypted.toString("utf8");
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function hmacSha256Hex(secret: string, payload: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Signed Session Tokens (HMAC-SHA256 compact token, no external JWT dep)
// ---------------------------------------------------------------------------
export interface SessionTokenPayload {
  uid: string;
  scope: "customer" | "admin";
  mfaVerified?: boolean;
  iat: number;
  exp: number;
}

export function signSessionToken(payload: Omit<SessionTokenPayload, "iat" | "exp">, ttlSeconds = 60 * 60 * 24 * 7): string {
  const now = Math.floor(Date.now() / 1000);
  const full: SessionTokenPayload = { ...payload, iat: now, exp: now + ttlSeconds };
  const body = Buffer.from(JSON.stringify(full)).toString("base64url");
  const sig = crypto.createHmac("sha256", getSessionSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): SessionTokenPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac("sha256", getSessionSecret()).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionTokenPayload;
    if (typeof parsed.exp !== "number" || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    if (!parsed.uid || (parsed.scope !== "customer" && parsed.scope !== "admin")) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function generateOpaqueToken(prefix: string, bytes = 24): string {
  return `${prefix}_${crypto.randomBytes(bytes).toString("base64url")}`;
}

export function generateOrderNumber(): string {
  const now = new Date();
  const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `OMN-${ym}-${rand}`;
}

export function generateTicketNumber(): string {
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `TKT-${rand}`;
}

export function maskSecretTail(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= 4) return "****";
  return `••••${trimmed.slice(-4)}`;
}
