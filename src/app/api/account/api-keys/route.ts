import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCustomerSession } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { generateOpaqueToken, sha256Hex } from "@/lib/crypto";
import { apiKeyCreateSchema } from "@/lib/validation";

export async function GET() {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getSqliteDb();
  const keys = db
    .prepare(
      `SELECT k.id, k.label, k.key_prefix, k.spend_limit_minor, k.rate_limit_rpm, k.quota_units, k.units_used, k.status, k.expires_at, k.last_used_at, k.created_at,
              ap.provider, ap.api_type, p.name AS product_name
       FROM api_keys k
       JOIN api_products ap ON ap.id = k.api_product_id
       JOIN products p ON p.id = ap.product_id
       WHERE k.user_id = ?
       ORDER BY k.created_at DESC`
    )
    .all(session.userId);

  const usage = db
    .prepare(`SELECT * FROM api_usage WHERE user_id = ? ORDER BY created_at DESC LIMIT 30`)
    .all(session.userId);

  const apiProducts = db
    .prepare(`SELECT ap.id, ap.provider, ap.api_type, ap.provisioning_mode, p.name FROM api_products ap JOIN products p ON p.id = ap.product_id`)
    .all();

  return NextResponse.json({ keys, usage, apiProducts });
}

export async function POST(req: Request) {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = apiKeyCreateSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });

  const db = getSqliteDb();
  const ap = db.prepare(`SELECT id, rate_limit_rpm, monthly_quota_units FROM api_products WHERE id = ?`).get(parsed.data.apiProductId);
  if (!ap) return NextResponse.json({ error: "API product not found" }, { status: 404 });

  const rawKey = generateOpaqueToken("omn_live", 24);
  const keyPrefix = rawKey.slice(0, 14) + "…";
  const keyHash = sha256Hex(rawKey);
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 30 * 86400000).toISOString();

  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO api_keys (id, user_id, api_product_id, label, key_prefix, key_hash, spend_limit_minor, rate_limit_rpm, quota_units, units_used, status, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'active', ?, ?)`
  ).run(
    id,
    session.userId,
    String(ap.id),
    parsed.data.label,
    keyPrefix,
    keyHash,
    parsed.data.spendLimitMinor,
    Number(ap.rate_limit_rpm),
    Number(ap.monthly_quota_units),
    expiresAt,
    now
  );

  // Return plaintext key ONCE at creation time; only SHA-256 hash is persisted
  return NextResponse.json({ ok: true, id, apiKey: rawKey, keyPrefix, expiresAt });
}

export async function DELETE(req: Request) {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing key id" }, { status: 400 });

  const db = getSqliteDb();
  db.prepare(`UPDATE api_keys SET status = 'revoked' WHERE id = ? AND user_id = ?`).run(id, session.userId);
  return NextResponse.json({ ok: true });
}
