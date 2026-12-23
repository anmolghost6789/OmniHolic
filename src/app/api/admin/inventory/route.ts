import { NextResponse } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { adjustStock, importAuthorizedLicenses } from "@/lib/services/inventory";
import { licenseImportSchema, stockAdjustSchema } from "@/lib/validation";

export async function GET() {
  try {
    await requireAdmin("inventory.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = getSqliteDb();
  const stock = db
    .prepare(
      `SELECT v.id AS variant_id, v.sku, v.name AS variant_name, v.stock_mode, v.status,
              p.name AS product_name,
              i.quantity_available, i.low_stock_threshold, i.auto_deduct, i.updated_at,
              (SELECT COUNT(*) FROM license_records lr WHERE lr.variant_id = v.id AND lr.status = 'available') AS license_pool_available
       FROM product_variants v
       JOIN products p ON p.id = v.product_id
       LEFT JOIN inventory i ON i.variant_id = v.id
       ORDER BY i.quantity_available ASC, p.name ASC`
    )
    .all();

  const movements = db
    .prepare(
      `SELECT m.*, v.sku, p.name AS product_name
       FROM inventory_movements m
       JOIN product_variants v ON v.id = m.variant_id
       JOIN products p ON p.id = v.product_id
       ORDER BY m.created_at DESC LIMIT 40`
    )
    .all();

  // Never return decrypted unused license keys here — only metadata/masked tail
  const licenses = db
    .prepare(
      `SELECT lr.id, lr.variant_id, lr.last4_preview, lr.status, lr.expires_at, lr.created_at, lr.assigned_at, v.sku
       FROM license_records lr
       JOIN product_variants v ON v.id = lr.variant_id
       ORDER BY lr.created_at DESC LIMIT 50`
    )
    .all();

  return NextResponse.json({ stock, movements, licenses });
}

export async function POST(req: Request) {
  let admin;
  try {
    admin = await requireAdmin("inventory.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  if (body.codes) {
    const parsed = licenseImportSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    const res = await importAuthorizedLicenses({
      variantId: parsed.data.variantId,
      codes: parsed.data.codes,
      expiresAt: parsed.data.expiresAt,
      actorUserId: admin.userId,
    });
    writeAuditLog({
      actorUserId: admin.userId,
      actorRole: admin.adminRole,
      action: "inventory.license_import",
      entityType: "variant",
      entityId: parsed.data.variantId,
      metadata: { inserted: res.inserted, skipped: res.skipped },
    });
    return NextResponse.json({ ok: true, ...res });
  }

  const parsed = stockAdjustSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  try {
    const res = adjustStock({ ...parsed.data, actorUserId: admin.userId });
    writeAuditLog({
      actorUserId: admin.userId,
      actorRole: admin.adminRole,
      action: "inventory.adjust",
      entityType: "variant",
      entityId: parsed.data.variantId,
      metadata: { delta: parsed.data.delta, reason: parsed.data.reason },
    });
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Stock update failed" }, { status: 400 });
  }
}
