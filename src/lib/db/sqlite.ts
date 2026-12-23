import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { LOCAL_SQLITE_SCHEMA } from "./local-schema.ts";
import {
  SEED_CATEGORIES,
  SEED_KB_DOCUMENTS,
  SEED_PERMISSIONS,
  SEED_PRODUCTS,
  SEED_RESPONSE_TEMPLATES,
  SEED_ROLES,
  SEED_ROLE_PERMISSIONS,
  SEED_SUPPLIERS,
} from "./seed-data.ts";

export interface SqliteDb {
  exec(sql: string): void;
  prepare(sql: string): {
    run(...params: unknown[]): { changes: number; lastInsertRowid: number | bigint };
    get(...params: unknown[]): Record<string, unknown> | undefined;
    all(...params: unknown[]): Array<Record<string, unknown>>;
  };
}

let cachedDb: SqliteDb | null = null;

function chunkText(text: string, maxChars = 650): string[] {
  const paragraphs = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let buffer = "";
  for (const p of paragraphs) {
    if ((buffer + "\n\n" + p).length > maxChars && buffer.length > 0) {
      chunks.push(buffer.trim());
      buffer = p;
    } else {
      buffer = buffer ? `${buffer}\n\n${p}` : p;
    }
  }
  if (buffer.trim()) chunks.push(buffer.trim());
  return chunks.length > 0 ? chunks : [text.trim()];
}

export function getSqliteDb(): SqliteDb {
  if (cachedDb) return cachedDb;

  // Load Node 24 built-in node:sqlite via process.getBuiltinModule (bundler & Turbopack safe)
  const getBuiltin = (process as unknown as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule;
  const sqliteMod = (getBuiltin ? getBuiltin("node:sqlite") : null) as {
    DatabaseSync: new (filePath: string) => SqliteDb;
  } | null;
  if (!sqliteMod?.DatabaseSync) {
    throw new Error("Node 22.5+ / 24+ built-in node:sqlite is required. Set Node.js version to 24.x in Vercel project settings or configure Supabase PostgreSQL.");
  }

  let db: SqliteDb;
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

  if (isServerless) {
    const tmpPath = path.join(os.tmpdir(), "omniholic.sqlite");
    try {
      db = new sqliteMod.DatabaseSync(tmpPath);
    } catch {
      db = new sqliteMod.DatabaseSync(":memory:");
    }
  } else {
    const dataDir = path.join(process.cwd(), ".data");
    try {
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      db = new sqliteMod.DatabaseSync(path.join(dataDir, "everest.sqlite"));
    } catch {
      // Fallback for read-only container filesystems
      try {
        db = new sqliteMod.DatabaseSync(path.join(os.tmpdir(), "omniholic.sqlite"));
      } catch {
        db = new sqliteMod.DatabaseSync(":memory:");
      }
    }
  }

  try {
    db.exec(LOCAL_SQLITE_SCHEMA);
  } catch {
    // Retry without WAL pragma if filesystem does not support shared-memory WAL files
    db.exec(LOCAL_SQLITE_SCHEMA.replace("PRAGMA journal_mode = WAL;", "PRAGMA journal_mode = DELETE;"));
  }
  ensureSeedData(db);
  cachedDb = db;
  return db;
}

export function runInTransaction<T>(fn: (db: SqliteDb) => T): T {
  const db = getSqliteDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

function ensureSeedData(db: SqliteDb) {
  const now = new Date().toISOString();

  // Always ensure core RBAC roles/permissions & singleton settings exist
  const insertRole = db.prepare(
    `INSERT OR IGNORE INTO roles (id, name, description, is_system, created_at) VALUES (?, ?, ?, 1, ?)`
  );
  for (const r of SEED_ROLES) insertRole.run(r.id, r.name, r.description, now);

  const insertPerm = db.prepare(
    `INSERT OR IGNORE INTO permissions (id, key, description, module) VALUES (?, ?, ?, ?)`
  );
  for (const p of SEED_PERMISSIONS) insertPerm.run(p.id, p.key, p.description, p.module);

  const insertRp = db.prepare(
    `INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)`
  );
  for (const rp of SEED_ROLE_PERMISSIONS) insertRp.run(rp.roleId, rp.permissionId);

  db.prepare(
    `INSERT OR IGNORE INTO payment_settings (provider, enabled, supported_currencies, display_label, updated_at)
     VALUES ('razorpay', 1, '["INR"]', 'Razorpay (UPI, Cards, Net Banking)', ?)`
  ).run(now);
  db.prepare(
    `INSERT OR IGNORE INTO payment_settings (provider, enabled, supported_currencies, display_label, updated_at)
     VALUES ('test_simulator', 0, '["INR","USD"]', 'Test Mode Payment Simulator (Dev Only)', ?)`
  ).run(now);

  db.prepare(`INSERT OR IGNORE INTO telegram_settings (id, updated_at) VALUES (1, ?)`).run(now);
  db.prepare(`INSERT OR IGNORE INTO email_settings (id, updated_at) VALUES (1, ?)`).run(now);
  db.prepare(
    `INSERT OR IGNORE INTO ai_settings (id, enabled, bot_name, system_instructions, escalation_rules, default_language, updated_at)
     VALUES (1, 1, 'Omniholic AI Support', ?, ?, 'en', ?)`
  ).run(
    "You are Omniholic AI Support for Omniholic.com, a friendly, patient, professional assistant. Answer in English or Hindi to match the customer. Never invent order or payment status. Never request passwords, OTPs, or payment card details. Never expose API secrets or license credentials. Require human approval for refunds and financial disputes.",
    JSON.stringify({ escalate_on_refund: true, escalate_on_unresolved_turns: 3, escalate_on_payment_dispute: true }),
    now
  );

  const defaultRate = Number(process.env.DEFAULT_USD_TO_INR_RATE || 84.5);
  db.prepare(
    `INSERT OR IGNORE INTO exchange_rates (id, base_currency, quote_currency, rate, source, fetched_at)
     VALUES ('rate-usd-inr', 'USD', 'INR', ?, 'default_config', ?)`
  ).run(defaultRate, now);

  const insertSetting = db.prepare(
    `INSERT OR IGNORE INTO store_settings (key, value, updated_at) VALUES (?, ?, ?)`
  );
  insertSetting.run(
    "announcement_bar",
    JSON.stringify({
      enabled: true,
      message: "OMNIHOLIC — Licensed software, AI tools, and developer APIs in INR & USD.",
      link: "/shop",
    }),
    now
  );
  insertSetting.run(
    "branding",
    JSON.stringify({
      name: "OMNIHOLIC",
      tagline: "Omniholic.com",
      disclosure:
        "OMNIHOLIC (Omniholic.com) is an independent digital marketplace. Third-party product trademarks and logos belong to their respective owners and do not imply official affiliation.",
    }),
    now
  );
  insertSetting.run("tax", JSON.stringify({ gst_percent: 0, inclusive: true }), now);

  // Only seed catalogue once (when categories table is empty)
  const catCount = (db.prepare(`SELECT COUNT(*) AS cnt FROM categories`).get()?.cnt as number) || 0;
  if (catCount === 0) {
    const insSup = db.prepare(
      `INSERT OR IGNORE INTO authorized_suppliers (id, name, agreement_type, agreement_reference, contact_email, region_scope, verified, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const s of SEED_SUPPLIERS) {
      insSup.run(s.id, s.name, s.agreement_type, s.agreement_reference, s.contact_email, s.region_scope, s.verified, s.notes, now);
    }

    const insCat = db.prepare(
      `INSERT OR IGNORE INTO categories (id, slug, name, description, icon_name, sort_order, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
    );
    for (const c of SEED_CATEGORIES) {
      insCat.run(c.id, c.slug, c.name, c.description, c.icon_name, c.sort_order, now, now);
    }

    const insProd = db.prepare(
      `INSERT OR IGNORE INTO products (
        id, slug, name, brand, brand_icon_slug, category_id, supplier_id,
        short_description, description, features, activation_instructions,
        product_type, delivery_type, license_type,
        is_featured, is_best_seller, is_new_arrival, is_special_offer,
        status, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insVar = db.prepare(
      `INSERT OR IGNORE INTO product_variants (
        id, product_id, sku, name, description, duration_label, duration_days,
        authorized_seats, user_limit_label, api_credits_label, storage_limit_label,
        region, license_type, activation_method, renewal_type, warranty_terms,
        delivery_type, delivery_eta, stock_mode, status, is_default, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insPrice = db.prepare(
      `INSERT OR IGNORE INTO prices (id, variant_id, currency, amount_minor, compare_at_minor, is_auto_converted, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, ?)`
    );
    const insInv = db.prepare(
      `INSERT OR IGNORE INTO inventory (variant_id, quantity_available, quantity_reserved, low_stock_threshold, auto_deduct, updated_at)
       VALUES (?, ?, 0, 5, 1, ?)`
    );
    const insApi = db.prepare(
      `INSERT OR IGNORE INTO api_products (
        id, product_id, provider, api_type, pricing_model, included_usage, usage_limit_label,
        rate_limit_rpm, monthly_quota_units, supports_byok, provisioning_mode,
        documentation_url, activation_guide, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    SEED_PRODUCTS.forEach((p, idx) => {
      insProd.run(
        p.id, p.slug, p.name, p.brand, p.brand_icon_slug, p.category_id, p.supplier_id,
        p.short_description, p.description, JSON.stringify(p.features), p.activation_instructions,
        p.product_type, p.delivery_type, p.license_type,
        p.is_featured ? 1 : 0, p.is_best_seller ? 1 : 0, p.is_new_arrival ? 1 : 0, p.is_special_offer ? 1 : 0,
        p.status || "active", idx + 1, now, now
      );
      p.variants.forEach((v, vIdx) => {
        insVar.run(
          v.id, p.id, v.sku, v.name, v.description, v.duration_label, v.duration_days,
          v.authorized_seats, v.user_limit_label ?? null, v.api_credits_label ?? null, v.storage_limit_label ?? null,
          v.region, v.license_type, v.activation_method, v.renewal_type, v.warranty_terms,
          v.delivery_type, v.delivery_eta, v.stock_mode, v.status, v.is_default ? 1 : 0, vIdx + 1, now, now
        );
        insPrice.run(`pr-${v.id}-inr`, v.id, "INR", v.price_inr_minor, v.compare_at_inr_minor ?? null, now);
        insPrice.run(`pr-${v.id}-usd`, v.id, "USD", v.price_usd_minor, v.compare_at_usd_minor ?? null, now);
        insInv.run(v.id, v.initial_stock, now);
      });
      if (p.api_meta) {
        const m = p.api_meta;
        insApi.run(
          m.id, p.id, m.provider, m.api_type, m.pricing_model, m.included_usage, m.usage_limit_label,
          m.rate_limit_rpm, m.monthly_quota_units, m.supports_byok ? 1 : 0, m.provisioning_mode,
          m.documentation_url, m.activation_guide, now
        );
      }
    });
  }

  // Seed KB documents & chunks if empty
  const kbCount = (db.prepare(`SELECT COUNT(*) AS cnt FROM kb_documents`).get()?.cnt as number) || 0;
  if (kbCount === 0) {
    const insDoc = db.prepare(
      `INSERT OR IGNORE INTO kb_documents (id, title, category, language, content, is_published, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
    );
    const insChunk = db.prepare(
      `INSERT OR IGNORE INTO kb_chunks (id, document_id, chunk_index, content, created_at)
       VALUES (?, ?, ?, ?, ?)`
    );
    for (const doc of SEED_KB_DOCUMENTS) {
      insDoc.run(doc.id, doc.title, doc.category, doc.language, doc.content, now, now);
      const chunks = chunkText(doc.content);
      chunks.forEach((c, idx) => insChunk.run(`${doc.id}-c${idx}`, doc.id, idx, c, now));
    }

    const insTpl = db.prepare(
      `INSERT OR IGNORE INTO response_templates (id, title, category, language, body, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const tpl of SEED_RESPONSE_TEMPLATES) {
      insTpl.run(tpl.id, tpl.title, tpl.category, tpl.language, tpl.body, now);
    }
  }
  // Sync brand text in already-initialized local SQLite databases without touching orders, users, or prices
  db.prepare(
    `UPDATE store_settings SET value = ?, updated_at = ?
     WHERE key = 'announcement_bar' AND (value LIKE '%Everest%' OR value LIKE '%Everything Digital%' OR value LIKE '%One Trusted Store%')`
  ).run(
    JSON.stringify({
      enabled: true,
      message: "OMNIHOLIC — Licensed software, AI tools, and developer APIs in INR & USD.",
      link: "/shop",
    }),
    now
  );
  db.prepare(
    `UPDATE store_settings SET value = ?, updated_at = ?
     WHERE key = 'branding' AND (value LIKE '%Everest%' OR value LIKE '%Everything Digital%' OR value LIKE '%One Trusted Store%')`
  ).run(
    JSON.stringify({
      name: "OMNIHOLIC",
      tagline: "Omniholic.com",
      disclosure:
        "OMNIHOLIC (Omniholic.com) is an independent digital marketplace. Third-party product trademarks and logos belong to their respective owners and do not imply official affiliation.",
    }),
    now
  );
  db.prepare(
    `UPDATE ai_settings SET bot_name = REPLACE(bot_name, 'Everest', 'Omniholic'),
     system_instructions = REPLACE(REPLACE(system_instructions, 'Everest Digital Store', 'Omniholic.com'), 'Everest', 'Omniholic'),
     updated_at = ? WHERE id = 1 AND bot_name LIKE '%Everest%'`
  ).run(now);
  db.prepare(
    `UPDATE email_settings SET from_name = 'OMNIHOLIC', reply_to = 'support@omniholic.com', updated_at = ?
     WHERE id = 1 AND (from_name LIKE '%Everest%' OR reply_to LIKE '%everest%')`
  ).run(now);
  db.prepare(
    `UPDATE authorized_suppliers SET
     name = REPLACE(name, 'Everest', 'Omniholic'),
     contact_email = REPLACE(contact_email, 'everestdigitalstore.example', 'omniholic.com')
     WHERE name LIKE '%Everest%' OR contact_email LIKE '%everest%'`
  ).run();
  db.prepare(
    `UPDATE products SET
     activation_instructions = REPLACE(REPLACE(activation_instructions, 'Everest Digital Store', 'OMNIHOLIC'), 'Everest', 'OMNIHOLIC')
     WHERE activation_instructions LIKE '%Everest%'`
  ).run();
  db.prepare(
    `UPDATE product_variants SET description = REPLACE(description, 'Everest', 'Omniholic')
     WHERE description LIKE '%Everest%'`
  ).run();
  db.prepare(
    `UPDATE kb_documents SET content = REPLACE(REPLACE(REPLACE(content, 'Everest Digital Store', 'OMNIHOLIC'), 'Everest', 'OMNIHOLIC'), 'EVR-', 'OMN-')
     WHERE content LIKE '%Everest%' OR content LIKE '%EVR-%'`
  ).run();
  db.prepare(
    `UPDATE kb_chunks SET content = REPLACE(REPLACE(REPLACE(content, 'Everest Digital Store', 'OMNIHOLIC'), 'Everest', 'OMNIHOLIC'), 'EVR-', 'OMN-')
     WHERE content LIKE '%Everest%' OR content LIKE '%EVR-%'`
  ).run();
}

export { chunkText };
