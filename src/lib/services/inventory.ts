import crypto from "node:crypto";
import { getSqliteDb, runInTransaction } from "../db/sqlite";
import { encryptSecret, maskSecretTail, sha256Hex } from "../crypto";
import { sendTelegramAdminAlert } from "./telegram";

export function adjustStock(params: {
  variantId: string;
  delta: number;
  reason: "restock" | "adjustment" | "order_deduction" | "cancellation_restore" | "license_added" | "license_revoked" | "refund_restore";
  referenceId?: string;
  note?: string;
  actorUserId?: string | null;
}) {
  return runInTransaction((db) => {
    const inv = db.prepare(`SELECT quantity_available, low_stock_threshold FROM inventory WHERE variant_id = ?`).get(params.variantId);
    if (!inv) throw new Error("Inventory record not found");
    const current = Number(inv.quantity_available);
    const next = current + params.delta;
    if (next < 0) throw new Error("Stock cannot go negative");

    const now = new Date().toISOString();
    db.prepare(`UPDATE inventory SET quantity_available = ?, updated_at = ? WHERE variant_id = ?`).run(
      next,
      now,
      params.variantId
    );
    db.prepare(
      `INSERT INTO inventory_movements (id, variant_id, delta, reason, reference_id, note, actor_user_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      params.variantId,
      params.delta,
      params.reason,
      params.referenceId ?? null,
      params.note ?? null,
      params.actorUserId ?? null,
      now
    );

    const thresh = Number(inv.low_stock_threshold);
    const vRow = db.prepare(`SELECT status, sku FROM product_variants WHERE id = ?`).get(params.variantId);
    if (vRow && !["draft", "coming_soon", "temporarily_unavailable"].includes(String(vRow.status))) {
      const nextStatus = next === 0 ? "out_of_stock" : next <= thresh ? "low_stock" : "in_stock";
      db.prepare(`UPDATE product_variants SET status = ?, updated_at = ? WHERE id = ?`).run(nextStatus, now, params.variantId);
    }

    return { previous: current, current: next, threshold: thresh, sku: String(vRow?.sku || params.variantId) };
  });
}

export async function importAuthorizedLicenses(params: {
  variantId: string;
  codes: string[];
  expiresAt?: string;
  actorUserId?: string | null;
}) {
  const result = runInTransaction((db) => {
    const variant = db.prepare(`SELECT id, sku FROM product_variants WHERE id = ?`).get(params.variantId);
    if (!variant) throw new Error("Variant not found");

    const now = new Date().toISOString();
    let inserted = 0;
    let skipped = 0;
    const stmt = db.prepare(
      `INSERT OR IGNORE INTO license_records (
        id, variant_id, encrypted_payload, payload_hash, last4_preview, status, expires_at, created_at
      ) VALUES (?, ?, ?, ?, ?, 'available', ?, ?)`
    );

    for (const raw of params.codes) {
      const code = raw.trim();
      if (code.length < 4) {
        skipped += 1;
        continue;
      }
      const hash = sha256Hex(code);
      const encrypted = encryptSecret(code);
      const last4 = maskSecretTail(code);
      const res = stmt.run(crypto.randomUUID(), params.variantId, encrypted, hash, last4, params.expiresAt || null, now);
      if (res.changes > 0) inserted += 1;
      else skipped += 1;
    }

    if (inserted > 0) {
      db.prepare(`UPDATE product_variants SET stock_mode = 'license_pool', delivery_type = 'automatic', updated_at = ? WHERE id = ?`).run(
        now,
        params.variantId
      );
      const inv = db.prepare(`SELECT quantity_available, low_stock_threshold FROM inventory WHERE variant_id = ?`).get(params.variantId);
      const nextQty = Number(inv?.quantity_available ?? 0) + inserted;
      db.prepare(`UPDATE inventory SET quantity_available = ?, updated_at = ? WHERE variant_id = ?`).run(nextQty, now, params.variantId);
      db.prepare(
        `INSERT INTO inventory_movements (id, variant_id, delta, reason, note, actor_user_id, created_at)
         VALUES (?, ?, ?, 'license_added', ?, ?, ?)`
      ).run(crypto.randomUUID(), params.variantId, inserted, `Imported ${inserted} encrypted license records`, params.actorUserId ?? null, now);

      const thresh = Number(inv?.low_stock_threshold ?? 5);
      const nextStatus = nextQty === 0 ? "out_of_stock" : nextQty <= thresh ? "low_stock" : "in_stock";
      db.prepare(`UPDATE product_variants SET status = ?, updated_at = ? WHERE id = ?`).run(nextStatus, now, params.variantId);
    }

    return { inserted, skipped, sku: String(variant.sku) };
  });

  return result;
}

export async function notifyLowStockIfNeeded(variantId: string) {
  const db = getSqliteDb();
  const row = db
    .prepare(
      `SELECT v.sku, v.name AS variant_name, p.name AS product_name, i.quantity_available, i.low_stock_threshold
       FROM product_variants v
       JOIN products p ON p.id = v.product_id
       JOIN inventory i ON i.variant_id = v.id
       WHERE v.id = ?`
    )
    .get(variantId);
  if (!row) return;
  const qty = Number(row.quantity_available);
  const thresh = Number(row.low_stock_threshold);
  if (qty <= thresh) {
    await sendTelegramAdminAlert(
      "low_stock",
      `Product: ${row.product_name} (${row.variant_name})\nSKU: ${row.sku}\nRemaining stock: ${qty}`
    );
  }
}
