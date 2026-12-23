import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { listProducts } from "@/lib/services/catalogue";
import { productSchema } from "@/lib/validation";

export async function GET() {
  try {
    await requireAdmin("dashboard.view");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const products = listProducts({ includeDrafts: true });
  return NextResponse.json({ products });
}

export async function POST(req: Request) {
  let admin;
  try {
    admin = await requireAdmin("products.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = productSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid product" }, { status: 400 });
  }

  const db = getSqliteDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const d = parsed.data;

  try {
    db.prepare(
      `INSERT INTO products (
        id, slug, name, brand, brand_icon_slug, category_id,
        short_description, description, features, activation_instructions,
        image_url, logo_url, product_type, delivery_type, license_type,
        is_featured, is_best_seller, is_new_arrival, is_special_offer,
        status, seo_title, seo_description, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 99, ?, ?)`
    ).run(
      id, d.slug, d.name, d.brand, d.brand_icon_slug || null, d.category_id,
      d.short_description, d.description, JSON.stringify(d.features), d.activation_instructions,
      d.image_url || null, d.logo_url || null, d.product_type, d.delivery_type, d.license_type,
      d.is_featured ? 1 : 0, d.is_best_seller ? 1 : 0, d.is_new_arrival ? 1 : 0, d.is_special_offer ? 1 : 0,
      d.status, d.seo_title || null, d.seo_description || null, now, now
    );
    writeAuditLog({
      actorUserId: admin.userId,
      actorRole: admin.adminRole,
      action: "product.create",
      entityType: "product",
      entityId: id,
      metadata: { name: d.name, slug: d.slug },
    });
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not create product (slug may already exist)." }, { status: 409 });
  }
}

export async function PATCH(req: Request) {
  let admin;
  try {
    admin = await requireAdmin("products.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = (await req.json()) as { id?: string } & Record<string, unknown>;
  if (!body.id) return NextResponse.json({ error: "Missing product id" }, { status: 400 });

  const db = getSqliteDb();
  const now = new Date().toISOString();
  const parsed = productSchema.partial().safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const d = parsed.data;

  const existing = db.prepare(`SELECT * FROM products WHERE id = ?`).get(body.id);
  if (!existing) return NextResponse.json({ error: "Product not found" }, { status: 404 });

  db.prepare(
    `UPDATE products SET
      name = ?, brand = ?, category_id = ?, short_description = ?, description = ?,
      features = ?, activation_instructions = ?, product_type = ?, delivery_type = ?, license_type = ?,
      is_featured = ?, is_best_seller = ?, is_new_arrival = ?, is_special_offer = ?, status = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    d.name ?? existing.name,
    d.brand ?? existing.brand,
    d.category_id ?? existing.category_id,
    d.short_description ?? existing.short_description,
    d.description ?? existing.description,
    d.features ? JSON.stringify(d.features) : existing.features,
    d.activation_instructions ?? existing.activation_instructions,
    d.product_type ?? existing.product_type,
    d.delivery_type ?? existing.delivery_type,
    d.license_type ?? existing.license_type,
    d.is_featured !== undefined ? (d.is_featured ? 1 : 0) : existing.is_featured,
    d.is_best_seller !== undefined ? (d.is_best_seller ? 1 : 0) : existing.is_best_seller,
    d.is_new_arrival !== undefined ? (d.is_new_arrival ? 1 : 0) : existing.is_new_arrival,
    d.is_special_offer !== undefined ? (d.is_special_offer ? 1 : 0) : existing.is_special_offer,
    d.status ?? existing.status,
    now,
    body.id
  );
  writeAuditLog({
    actorUserId: admin.userId,
    actorRole: admin.adminRole,
    action: "product.update",
    entityType: "product",
    entityId: body.id,
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  let admin;
  try {
    admin = await requireAdmin("products.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const db = getSqliteDb();
  db.prepare(`UPDATE products SET status = 'archived', updated_at = ? WHERE id = ?`).run(new Date().toISOString(), id);
  writeAuditLog({ actorUserId: admin.userId, actorRole: admin.adminRole, action: "product.archive", entityType: "product", entityId: id });
  return NextResponse.json({ ok: true });
}
