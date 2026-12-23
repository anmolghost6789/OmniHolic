import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/auth";
import { getSqliteDb, runInTransaction } from "@/lib/db/sqlite";
import { variantSchema } from "@/lib/validation";

export async function POST(req: Request) {
  let admin;
  try {
    admin = await requireAdmin("products.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = variantSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid variant" }, { status: 400 });
  const d = parsed.data;
  const now = new Date().toISOString();
  const id = crypto.randomUUID();

  try {
    runInTransaction((db) => {
      db.prepare(
        `INSERT INTO product_variants (
          id, product_id, sku, name, description, duration_label, duration_days,
          authorized_seats, user_limit_label, api_credits_label, storage_limit_label,
          region, license_type, activation_method, renewal_type, warranty_terms,
          delivery_type, delivery_eta, stock_mode, status, is_default, sort_order, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 10, ?, ?)`
      ).run(
        id, d.product_id, d.sku, d.name, d.description, d.duration_label, d.duration_days,
        d.authorized_seats, d.user_limit_label ?? null, d.api_credits_label ?? null, d.storage_limit_label ?? null,
        d.region, d.license_type, d.activation_method, d.renewal_type, d.warranty_terms,
        d.delivery_type, d.delivery_eta, d.stock_mode, d.status, d.is_default ? 1 : 0, now, now
      );
      db.prepare(
        `INSERT INTO prices (id, variant_id, currency, amount_minor, compare_at_minor, is_auto_converted, updated_at)
         VALUES (?, ?, 'INR', ?, ?, 0, ?)`
      ).run(crypto.randomUUID(), id, d.price_inr_minor, d.compare_at_inr_minor ?? null, now);
      db.prepare(
        `INSERT INTO prices (id, variant_id, currency, amount_minor, compare_at_minor, is_auto_converted, updated_at)
         VALUES (?, ?, 'USD', ?, ?, 0, ?)`
      ).run(crypto.randomUUID(), id, d.price_usd_minor, d.compare_at_usd_minor ?? null, now);
      db.prepare(
        `INSERT INTO inventory (variant_id, quantity_available, quantity_reserved, low_stock_threshold, auto_deduct, updated_at)
         VALUES (?, ?, 0, ?, 1, ?)`
      ).run(id, d.initial_stock, d.low_stock_threshold, now);
    });
    writeAuditLog({ actorUserId: admin.userId, actorRole: admin.adminRole, action: "variant.create", entityType: "variant", entityId: id, metadata: { sku: d.sku } });
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not create variant" }, { status: 409 });
  }
}

export async function PATCH(req: Request) {
  let admin;
  try {
    admin = await requireAdmin("products.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = (await req.json()) as {
    id: string;
    price_inr_minor?: number;
    compare_at_inr_minor?: number | null;
    price_usd_minor?: number;
    compare_at_usd_minor?: number | null;
    status?: string;
    low_stock_threshold?: number;
  };
  if (!body.id) return NextResponse.json({ error: "Missing variant id" }, { status: 400 });

  const db = getSqliteDb();
  const now = new Date().toISOString();
  if (body.price_inr_minor !== undefined) {
    db.prepare(`UPDATE prices SET amount_minor = ?, compare_at_minor = ?, updated_at = ? WHERE variant_id = ? AND currency = 'INR'`).run(
      Math.max(0, Math.round(body.price_inr_minor)),
      body.compare_at_inr_minor ?? null,
      now,
      body.id
    );
  }
  if (body.price_usd_minor !== undefined) {
    db.prepare(`UPDATE prices SET amount_minor = ?, compare_at_minor = ?, updated_at = ? WHERE variant_id = ? AND currency = 'USD'`).run(
      Math.max(0, Math.round(body.price_usd_minor)),
      body.compare_at_usd_minor ?? null,
      now,
      body.id
    );
  }
  if (body.status) {
    db.prepare(`UPDATE product_variants SET status = ?, updated_at = ? WHERE id = ?`).run(body.status, now, body.id);
  }
  if (body.low_stock_threshold !== undefined) {
    db.prepare(`UPDATE inventory SET low_stock_threshold = ?, updated_at = ? WHERE variant_id = ?`).run(
      Math.max(0, Math.round(body.low_stock_threshold)),
      now,
      body.id
    );
  }
  writeAuditLog({ actorUserId: admin.userId, actorRole: admin.adminRole, action: "variant.price_or_status_update", entityType: "variant", entityId: body.id });
  return NextResponse.json({ ok: true });
}
