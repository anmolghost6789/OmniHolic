import crypto from "node:crypto";
import { getSqliteDb } from "../src/lib/db/sqlite.ts";
import { hashPassword } from "../src/lib/crypto.ts";

const email = (process.env.ADMIN_SETUP_EMAIL || "").trim().toLowerCase();
const password = process.env.ADMIN_SETUP_PASSWORD || "";
const fullName = process.env.ADMIN_SETUP_NAME || "OMNIHOLIC Administrator";

if (!email || !password || password.length < 10) {
  console.error(
    "Usage: Set ADMIN_SETUP_EMAIL and ADMIN_SETUP_PASSWORD (min 10 chars) in environment variables before running npm run db:create-admin."
  );
  process.exit(1);
}

if (process.env.ADMIN_STORE === "supabase" || process.env.VERCEL) {
  const { adminStore } = await import("../src/lib/db/admin-store.ts");
  const remote = adminStore();
  if (!remote) throw new Error("Missing Supabase admin configuration");
  // Insert only. Never reset an existing production administrator on a rerun.
  await remote.insert({
    email, full_name: fullName, password_hash: hashPassword(password), role_name: "super_admin",
  }).throwOnError();
  console.log("Created Supabase administrator:", email);
  process.exit(0);
}

const db = getSqliteDb();
const now = new Date().toISOString();
const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
let userId: string;

if (existing) {
  userId = String(existing.id);
  db.prepare(`UPDATE users SET password_hash = ?, full_name = ?, is_active = 1, updated_at = ? WHERE id = ?`).run(
    hashPassword(password),
    fullName,
    now,
    userId
  );
} else {
  userId = crypto.randomUUID();
  db.prepare(
    `INSERT INTO users (id, email, password_hash, full_name, preferred_currency, preferred_theme, preferred_locale, loyalty_points, referral_code, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'INR', 'system', 'en', 0, ?, 1, ?, ?)`
  ).run(userId, email, hashPassword(password), fullName, `OMN${crypto.randomBytes(3).toString("hex").toUpperCase()}`, now, now);
}

const role = db.prepare(`SELECT id FROM roles WHERE name = 'super_admin'`).get();
if (!role) throw new Error("super_admin role missing");

const existingAdmin = db.prepare(`SELECT id FROM admin_users WHERE user_id = ?`).get(userId);
if (!existingAdmin) {
  db.prepare(
    `INSERT INTO admin_users (id, user_id, role_id, mfa_enabled, agent_available, created_at, updated_at)
     VALUES (?, ?, ?, 0, 1, ?, ?)`
  ).run(crypto.randomUUID(), userId, String(role.id), now, now);
} else {
  db.prepare(`UPDATE admin_users SET role_id = ?, updated_at = ? WHERE user_id = ?`).run(String(role.id), now, userId);
}

console.log(`Admin account ready: ${email} (role: super_admin). Sign in at /admin/login and enable TOTP MFA under Team & Security.`);
