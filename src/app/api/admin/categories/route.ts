import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { listCategories } from "@/lib/services/catalogue";
import { categorySchema } from "@/lib/validation";

export async function GET() {
  try {
    await requireAdmin("dashboard.view");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ categories: listCategories(true) });
}

export async function POST(req: Request) {
  let admin;
  try {
    admin = await requireAdmin("products.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = categorySchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });

  const db = getSqliteDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const d = parsed.data;
  try {
    db.prepare(
      `INSERT INTO categories (id, slug, name, description, icon_name, sort_order, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, d.slug, d.name, d.description, d.icon_name, d.sort_order, d.is_active ? 1 : 0, now, now);
    writeAuditLog({ actorUserId: admin.userId, actorRole: admin.adminRole, action: "category.create", entityType: "category", entityId: id });
    return NextResponse.json({ ok: true, id });
  } catch {
    return NextResponse.json({ error: "Category slug already exists." }, { status: 409 });
  }
}

export async function PATCH(req: Request) {
  let admin;
  try {
    admin = await requireAdmin("products.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = (await req.json()) as { id?: string; name?: string; description?: string; sort_order?: number; is_active?: boolean };
  if (!body.id) return NextResponse.json({ error: "Missing category id" }, { status: 400 });

  const db = getSqliteDb();
  const ex = db.prepare(`SELECT * FROM categories WHERE id = ?`).get(body.id);
  if (!ex) return NextResponse.json({ error: "Category not found" }, { status: 404 });

  db.prepare(`UPDATE categories SET name = ?, description = ?, sort_order = ?, is_active = ?, updated_at = ? WHERE id = ?`).run(
    body.name ?? ex.name,
    body.description ?? ex.description,
    body.sort_order ?? ex.sort_order,
    body.is_active !== undefined ? (body.is_active ? 1 : 0) : ex.is_active,
    new Date().toISOString(),
    body.id
  );
  writeAuditLog({ actorUserId: admin.userId, actorRole: admin.adminRole, action: "category.update", entityType: "category", entityId: body.id });
  return NextResponse.json({ ok: true });
}
