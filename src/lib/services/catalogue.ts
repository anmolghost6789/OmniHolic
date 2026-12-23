import { getSqliteDb } from "../db/sqlite";
import type { ApiProductMeta, Category, CurrencyCode, Product, ProductVariant, StockStatus } from "../types";

function parseJsonArray(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function deriveEffectiveStockStatus(
  rawStatus: StockStatus,
  quantityAvailable: number,
  lowStockThreshold: number
): StockStatus {
  if (rawStatus === "draft" || rawStatus === "coming_soon" || rawStatus === "temporarily_unavailable") {
    return rawStatus;
  }
  if (quantityAvailable <= 0) return "out_of_stock";
  if (quantityAvailable <= lowStockThreshold) return "low_stock";
  return "in_stock";
}

export function listCategories(includeInactive = false): Category[] {
  const db = getSqliteDb();
  const where = includeInactive ? "" : "WHERE c.is_active = 1";
  const rows = db
    .prepare(
      `SELECT c.*, (
         SELECT COUNT(*) FROM products p
         WHERE p.category_id = c.id AND p.status IN ('active', 'coming_soon')
       ) AS product_count
       FROM categories c
       ${where}
       ORDER BY c.sort_order ASC, c.name ASC`
    )
    .all();

  return rows.map((r) => ({
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    description: String(r.description || ""),
    icon_name: String(r.icon_name || "Box"),
    parent_id: r.parent_id ? String(r.parent_id) : null,
    sort_order: Number(r.sort_order || 0),
    is_active: Boolean(r.is_active),
    product_count: Number(r.product_count || 0),
  }));
}

function hydrateProducts(productRows: Array<Record<string, unknown>>, includeDraftVariants = false): Product[] {
  if (productRows.length === 0) return [];
  const db = getSqliteDb();
  const ids = productRows.map((p) => String(p.id));
  const placeholders = ids.map(() => "?").join(",");

  const variantSql = includeDraftVariants
    ? `SELECT v.*, i.quantity_available, i.low_stock_threshold
       FROM product_variants v
       LEFT JOIN inventory i ON i.variant_id = v.id
       WHERE v.product_id IN (${placeholders})
       ORDER BY v.sort_order ASC, v.created_at ASC`
    : `SELECT v.*, i.quantity_available, i.low_stock_threshold
       FROM product_variants v
       LEFT JOIN inventory i ON i.variant_id = v.id
       WHERE v.product_id IN (${placeholders}) AND v.status <> 'draft'
       ORDER BY v.sort_order ASC, v.created_at ASC`;

  const variantRows = db.prepare(variantSql).all(...ids);
  const variantIds = variantRows.map((v) => String(v.id));

  const priceMap = new Map<string, { INR: ProductVariant["prices"]["INR"]; USD: ProductVariant["prices"]["USD"] }>();
  if (variantIds.length > 0) {
    const vPh = variantIds.map(() => "?").join(",");
    const priceRows = db.prepare(`SELECT * FROM prices WHERE variant_id IN (${vPh})`).all(...variantIds);
    for (const pr of priceRows) {
      const vid = String(pr.variant_id);
      const curr = pr.currency as CurrencyCode;
      if (!priceMap.has(vid)) {
        priceMap.set(vid, {
          INR: { currency: "INR", amount_minor: 0, compare_at_minor: null, is_auto_converted: false },
          USD: { currency: "USD", amount_minor: 0, compare_at_minor: null, is_auto_converted: false },
        });
      }
      priceMap.get(vid)![curr] = {
        currency: curr,
        amount_minor: Number(pr.amount_minor || 0),
        compare_at_minor: pr.compare_at_minor !== null && pr.compare_at_minor !== undefined ? Number(pr.compare_at_minor) : null,
        is_auto_converted: Boolean(pr.is_auto_converted),
      };
    }
  }

  const apiRows = db.prepare(`SELECT * FROM api_products WHERE product_id IN (${placeholders})`).all(...ids);
  const apiMap = new Map<string, ApiProductMeta>();
  for (const a of apiRows) {
    apiMap.set(String(a.product_id), {
      id: String(a.id),
      product_id: String(a.product_id),
      provider: String(a.provider),
      api_type: a.api_type as ApiProductMeta["api_type"],
      pricing_model: String(a.pricing_model),
      included_usage: String(a.included_usage),
      usage_limit_label: String(a.usage_limit_label),
      rate_limit_rpm: Number(a.rate_limit_rpm || 60),
      monthly_quota_units: Number(a.monthly_quota_units || 100000),
      supports_byok: Boolean(a.supports_byok),
      provisioning_mode: a.provisioning_mode as ApiProductMeta["provisioning_mode"],
      documentation_url: a.documentation_url ? String(a.documentation_url) : null,
      activation_guide: String(a.activation_guide || ""),
    });
  }

  const ratingRows = db
    .prepare(
      `SELECT product_id, AVG(rating) AS avg_rating, COUNT(*) AS cnt
       FROM reviews WHERE is_published = 1 AND product_id IN (${placeholders})
       GROUP BY product_id`
    )
    .all(...ids);
  const ratingMap = new Map<string, { avg: number; cnt: number }>();
  for (const rr of ratingRows) {
    ratingMap.set(String(rr.product_id), { avg: Number(rr.avg_rating), cnt: Number(rr.cnt) });
  }

  const variantsByProduct = new Map<string, ProductVariant[]>();
  for (const vr of variantRows) {
    const pid = String(vr.product_id);
    const vid = String(vr.id);
    const qty = Number(vr.quantity_available ?? 0);
    const thresh = Number(vr.low_stock_threshold ?? 5);
    const effStatus = deriveEffectiveStockStatus(vr.status as StockStatus, qty, thresh);
    const list = variantsByProduct.get(pid) ?? [];
    list.push({
      id: vid,
      product_id: pid,
      sku: String(vr.sku),
      name: String(vr.name),
      description: String(vr.description || ""),
      duration_label: String(vr.duration_label),
      duration_days: Number(vr.duration_days || 30),
      authorized_seats: Number(vr.authorized_seats || 1),
      user_limit_label: vr.user_limit_label ? String(vr.user_limit_label) : null,
      api_credits_label: vr.api_credits_label ? String(vr.api_credits_label) : null,
      storage_limit_label: vr.storage_limit_label ? String(vr.storage_limit_label) : null,
      region: String(vr.region || "Global"),
      license_type: String(vr.license_type),
      activation_method: String(vr.activation_method),
      renewal_type: String(vr.renewal_type),
      warranty_terms: String(vr.warranty_terms),
      delivery_type: vr.delivery_type as "automatic" | "manual",
      delivery_eta: String(vr.delivery_eta),
      stock_mode: vr.stock_mode as ProductVariant["stock_mode"],
      status: effStatus,
      is_default: Boolean(vr.is_default),
      sort_order: Number(vr.sort_order || 0),
      prices: priceMap.get(vid) ?? {
        INR: { currency: "INR", amount_minor: 0, compare_at_minor: null, is_auto_converted: false },
        USD: { currency: "USD", amount_minor: 0, compare_at_minor: null, is_auto_converted: false },
      },
      quantity_available: qty,
      low_stock_threshold: thresh,
    });
    variantsByProduct.set(pid, list);
  }

  return productRows.map((p) => {
    const pid = String(p.id);
    const rating = ratingMap.get(pid);
    return {
      id: pid,
      slug: String(p.slug),
      name: String(p.name),
      brand: String(p.brand),
      brand_icon_slug: p.brand_icon_slug ? String(p.brand_icon_slug) : null,
      category_id: String(p.category_id),
      category_slug: p.category_slug ? String(p.category_slug) : undefined,
      category_name: p.category_name ? String(p.category_name) : undefined,
      supplier_name: p.supplier_name ? String(p.supplier_name) : null,
      short_description: String(p.short_description),
      description: String(p.description),
      features: parseJsonArray(p.features),
      activation_instructions: String(p.activation_instructions || ""),
      image_url: p.image_url ? String(p.image_url) : null,
      logo_url: p.logo_url ? String(p.logo_url) : null,
      product_type: p.product_type as Product["product_type"],
      delivery_type: p.delivery_type as "automatic" | "manual",
      license_type: String(p.license_type),
      is_featured: Boolean(p.is_featured),
      is_best_seller: Boolean(p.is_best_seller),
      is_new_arrival: Boolean(p.is_new_arrival),
      is_special_offer: Boolean(p.is_special_offer),
      status: p.status as Product["status"],
      seo_title: p.seo_title ? String(p.seo_title) : null,
      seo_description: p.seo_description ? String(p.seo_description) : null,
      sort_order: Number(p.sort_order || 0),
      variants: variantsByProduct.get(pid) ?? [],
      api_meta: apiMap.get(pid) ?? null,
      rating_avg: rating ? Number(rating.avg.toFixed(1)) : null,
      rating_count: rating ? rating.cnt : 0,
    };
  });
}

export interface ProductQueryFilters {
  categorySlug?: string;
  query?: string;
  brand?: string;
  duration?: string;
  licenseType?: string;
  availability?: "in_stock" | "all";
  featured?: boolean;
  bestSeller?: boolean;
  newArrival?: boolean;
  specialOffer?: boolean;
  productType?: string;
  currency?: CurrencyCode;
  minPriceMinor?: number;
  maxPriceMinor?: number;
  sort?: "featured" | "price_asc" | "price_desc" | "newest" | "best_discount" | "popular";
  includeDrafts?: boolean;
  limit?: number;
}

export function listProducts(filters: ProductQueryFilters = {}): Product[] {
  const db = getSqliteDb();
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (!filters.includeDrafts) {
    clauses.push(`p.status IN ('active', 'coming_soon')`);
  }
  if (filters.categorySlug) {
    clauses.push(`c.slug = ?`);
    params.push(filters.categorySlug);
  }
  if (filters.brand) {
    clauses.push(`LOWER(p.brand) = LOWER(?)`);
    params.push(filters.brand);
  }
  if (filters.productType) {
    clauses.push(`p.product_type = ?`);
    params.push(filters.productType);
  }
  if (filters.featured) clauses.push(`p.is_featured = 1`);
  if (filters.bestSeller) clauses.push(`p.is_best_seller = 1`);
  if (filters.newArrival) clauses.push(`p.is_new_arrival = 1`);
  if (filters.specialOffer) clauses.push(`p.is_special_offer = 1`);

  if (filters.query && filters.query.trim()) {
    const like = `%${filters.query.trim().toLowerCase()}%`;
    clauses.push(
      `(LOWER(p.name) LIKE ? OR LOWER(p.brand) LIKE ? OR LOWER(p.short_description) LIKE ? OR LOWER(p.features) LIKE ? OR LOWER(c.name) LIKE ? OR LOWER(p.product_type) LIKE ?)`
    );
    params.push(like, like, like, like, like, like);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = db
    .prepare(
      `SELECT p.*, c.slug AS category_slug, c.name AS category_name, s.name AS supplier_name
       FROM products p
       JOIN categories c ON c.id = p.category_id
       LEFT JOIN authorized_suppliers s ON s.id = p.supplier_id
       ${whereSql}
       ORDER BY p.sort_order ASC, p.created_at DESC`
    )
    .all(...params);

  let hydrated = hydrateProducts(rows, Boolean(filters.includeDrafts));

  const curr = filters.currency || "INR";
  if (filters.duration) {
    const dur = filters.duration.toLowerCase();
    hydrated = hydrated.filter((p) =>
      p.variants.some((v) => v.duration_label.toLowerCase().includes(dur))
    );
  }
  if (filters.licenseType) {
    const lt = filters.licenseType.toLowerCase();
    hydrated = hydrated.filter(
      (p) =>
        p.license_type.toLowerCase().includes(lt) ||
        p.variants.some((v) => v.license_type.toLowerCase().includes(lt))
    );
  }
  if (filters.availability === "in_stock") {
    hydrated = hydrated.filter((p) =>
      p.variants.some((v) => v.status === "in_stock" || v.status === "low_stock")
    );
  }
  if (filters.minPriceMinor !== undefined || filters.maxPriceMinor !== undefined) {
    hydrated = hydrated.filter((p) => {
      const defVar = p.variants.find((v) => v.is_default) || p.variants[0];
      if (!defVar) return false;
      const amt = defVar.prices[curr].amount_minor;
      if (filters.minPriceMinor !== undefined && amt < filters.minPriceMinor) return false;
      if (filters.maxPriceMinor !== undefined && amt > filters.maxPriceMinor) return false;
      return true;
    });
  }

  const getSortPrice = (p: Product) => {
    const v = p.variants.find((x) => x.is_default) || p.variants[0];
    return v ? v.prices[curr].amount_minor : Number.MAX_SAFE_INTEGER;
  };
  const getDiscountPct = (p: Product) => {
    const v = p.variants.find((x) => x.is_default) || p.variants[0];
    if (!v) return 0;
    const pr = v.prices[curr];
    if (!pr.compare_at_minor || pr.compare_at_minor <= pr.amount_minor) return 0;
    return Math.round(((pr.compare_at_minor - pr.amount_minor) / pr.compare_at_minor) * 100);
  };

  switch (filters.sort) {
    case "price_asc":
      hydrated.sort((a, b) => getSortPrice(a) - getSortPrice(b));
      break;
    case "price_desc":
      hydrated.sort((a, b) => getSortPrice(b) - getSortPrice(a));
      break;
    case "best_discount":
      hydrated.sort((a, b) => getDiscountPct(b) - getDiscountPct(a));
      break;
    case "popular":
      hydrated.sort((a, b) => Number(b.is_best_seller) - Number(a.is_best_seller));
      break;
    case "newest":
      hydrated.sort((a, b) => Number(b.is_new_arrival) - Number(a.is_new_arrival));
      break;
    default:
      hydrated.sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order);
  }

  return filters.limit ? hydrated.slice(0, filters.limit) : hydrated;
}

export function getProductBySlug(slug: string, includeDrafts = false): Product | null {
  const db = getSqliteDb();
  const statusClause = includeDrafts ? "" : "AND p.status IN ('active', 'coming_soon')";
  const row = db
    .prepare(
      `SELECT p.*, c.slug AS category_slug, c.name AS category_name, s.name AS supplier_name
       FROM products p
       JOIN categories c ON c.id = p.category_id
       LEFT JOIN authorized_suppliers s ON s.id = p.supplier_id
       WHERE p.slug = ? ${statusClause}`
    )
    .get(slug);
  if (!row) return null;
  return hydrateProducts([row], includeDrafts)[0] ?? null;
}

export function getProductById(id: string): Product | null {
  const db = getSqliteDb();
  const row = db
    .prepare(
      `SELECT p.*, c.slug AS category_slug, c.name AS category_name, s.name AS supplier_name
       FROM products p
       JOIN categories c ON c.id = p.category_id
       LEFT JOIN authorized_suppliers s ON s.id = p.supplier_id
       WHERE p.id = ?`
    )
    .get(id);
  if (!row) return null;
  return hydrateProducts([row], true)[0] ?? null;
}

export function getStoreSetting<T>(key: string, fallback: T): T {
  const db = getSqliteDb();
  const row = db.prepare(`SELECT value FROM store_settings WHERE key = ?`).get(key);
  if (!row) return fallback;
  try {
    return JSON.parse(String(row.value)) as T;
  } catch {
    return fallback;
  }
}
