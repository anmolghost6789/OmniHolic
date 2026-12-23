import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { couponCreateSchema } from "@/lib/validation";

export async function GET() {
  try {
    await requireAdmin("coupons.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const db = getSqliteDb();
  const coupons = db.prepare(`SELECT * FROM coupons ORDER BY created_at DESC`).all();
  return NextResponse.json({ coupons });
}

export async function POST(req: Request) {
  let admin;
  try {
    admin = await requireAdmin("coupons.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = couponCreateSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const d = parsed.data;
  const id = crypto.randomUUID();
  try {
    getSqliteDb()
      .prepare(
        `INSERT INTO coupons (
          id, code, description, discount_type, discount_value, currency, min_cart_minor,
          max_discount_minor, product_id, category_id, first_order_only, usage_limit, usage_count, expires_at, is_active, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`
      )
      .run(
        id,
        d.code.toUpperCase(),
        d.description,
        d.discount_type,
        d.discount_value,
        d.currency ?? null,
        d.min_cart_minor,
        d.max_discount_minor ?? null,
        d.product_id ?? null,
        d.category_id ?? null,
        d.first_order_only ? 1 : 0,
        d.usage_limit ?? null,
        d.expires_at ?? null,
        d.is_active ? 1 : 0,
        new Date().toISOString()
      );
    writeAuditLog({ actorUserId: admin.userId, actorRole: admin.adminRole, action: "coupon.create", entityType: "coupon", entityId: id, metadata: { code: d.code.toUpperCase() } });
    return NextResponse.json({ ok: true, id });
  } catch {
    return NextResponse.json({ error: "Coupon code already exists." }, { status: 409 });
  }
}

export async function PATCH(req: Request) {
  let admin;
  try {
    admin = await requireAdmin("coupons.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id, is_active } = (await req.json()) as { id: string; is_active: boolean };
  getSqliteDb().prepare(`UPDATE coupons SET is_active = ? WHERE id = ?`).run(is_active ? 1 : 0, id);
  writeAuditLog({ actorUserId: admin.userId, actorRole: admin.adminRole, action: "coupon.toggle", entityType: "coupon", entityId: id });
  return NextResponse.json({ ok: true });
}
