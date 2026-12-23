import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { hashPassword } from "./crypto.ts";
interface CustomerDatabase {
  prepare(sql: string): {
    get(...params: string[]): Record<string, unknown> | undefined;
    run(...params: string[]): unknown;
  };
}

const profile = z.object({
  sub: z.string().min(1),
  email: z.email(),
  email_verified: z.literal(true),
  name: z.string().optional(),
});

export function customerDestination(value: unknown) {
  return typeof value === "string" && /^\/(?:account|cart|shop|products\/[a-z0-9-]+)$/.test(value)
    ? value : "/account";
}

// Run inside a transaction so creating the customer and identity is atomic.
export function googleCustomer(db: CustomerDatabase, input: unknown, linkUser?: string) {
  const info = profile.parse(input);
  const email = info.email.toLowerCase();
  const known = db.prepare(
    "SELECT u.id, u.is_active FROM google_identities g JOIN users u ON u.id=g.user_id WHERE g.subject=?"
  ).get(info.sub);
  if (known) {
    if (!known.is_active || (linkUser && known.id !== linkUser)) throw new Error("Unavailable identity");
    return String(known.id);
  }
  const existing = db.prepare("SELECT id, is_active FROM users WHERE email=?").get(email);
  if (linkUser) {
    if (!existing?.is_active || existing.id !== linkUser) throw new Error("Account mismatch");
  } else if (existing) {
    return null;
  }
  const id = linkUser || randomUUID();
  if (!linkUser) {
    const now = new Date().toISOString();
    db.prepare(`INSERT INTO users
      (id,email,password_hash,full_name,referral_code,email_verified_at,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?)`).run(id, email, hashPassword(randomBytes(32).toString("hex")),
        info.name?.trim().slice(0,100) || email.split("@")[0],
        "OMN" + randomBytes(5).toString("hex").toUpperCase(), now, now, now);
  }
  db.prepare("INSERT INTO google_identities(subject,user_id) VALUES (?,?)").run(info.sub,id);
  return id;
}
