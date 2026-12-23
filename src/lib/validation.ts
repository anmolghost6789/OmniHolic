import { z } from "zod";

export const currencySchema = z.enum(["INR", "USD"]);
export const themeSchema = z.enum(["light", "dark", "system"]);
export const localeSchema = z.enum(["en", "hi"]);

export const registerSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(160),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Za-z]/, "Password must contain at least one letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  referralCode: z.string().trim().max(32).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
  totpCode: z.string().trim().optional(),
});

export const cartMutationSchema = z.object({
  variantId: z.string().min(1, "Variant ID is required"),
  quantity: z.number().int().min(1).max(20),
});

export const checkoutSchema = z.object({
  currency: currencySchema,
  couponCode: z.string().trim().max(40).optional(),
  provider: z.enum(["razorpay", "test_simulator"]).default("razorpay"),
  notes: z.string().trim().max(400).optional(),
});

export const couponValidateSchema = z.object({
  code: z.string().trim().min(2).max(40),
  currency: currencySchema,
});

export const categorySchema = z.object({
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(400).default(""),
  icon_name: z.string().trim().min(1).max(40).default("Box"),
  sort_order: z.number().int().min(0).max(999).default(0),
  is_active: z.boolean().default(true),
});

export const productSchema = z.object({
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(140),
  brand: z.string().trim().min(1).max(80),
  brand_icon_slug: z.string().trim().max(60).nullable().optional(),
  category_id: z.string().min(1),
  short_description: z.string().trim().min(4).max(240),
  description: z.string().trim().min(8).max(4000),
  features: z.array(z.string().trim().min(1).max(180)).default([]),
  activation_instructions: z.string().trim().max(3000).default(""),
  image_url: z.string().trim().url().or(z.literal("")).nullable().optional(),
  logo_url: z.string().trim().url().or(z.literal("")).nullable().optional(),
  product_type: z.enum(["subscription", "license_key", "voucher", "api_credit", "byok_app", "bundle"]),
  delivery_type: z.enum(["automatic", "manual"]),
  license_type: z.string().trim().min(2).max(120),
  is_featured: z.boolean().default(false),
  is_best_seller: z.boolean().default(false),
  is_new_arrival: z.boolean().default(false),
  is_special_offer: z.boolean().default(false),
  status: z.enum(["draft", "active", "archived", "coming_soon"]).default("active"),
  seo_title: z.string().trim().max(120).nullable().optional(),
  seo_description: z.string().trim().max(260).nullable().optional(),
});

export const variantSchema = z.object({
  product_id: z.string().min(1),
  sku: z.string().trim().min(3).max(64).regex(/^[A-Za-z0-9_-]+$/),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).default(""),
  duration_label: z.string().trim().min(1).max(60),
  duration_days: z.number().int().min(1).max(3650),
  authorized_seats: z.number().int().min(1).max(1000).default(1),
  user_limit_label: z.string().trim().max(80).nullable().optional(),
  api_credits_label: z.string().trim().max(80).nullable().optional(),
  storage_limit_label: z.string().trim().max(80).nullable().optional(),
  region: z.string().trim().min(2).max(80).default("Global"),
  license_type: z.string().trim().min(2).max(120),
  activation_method: z.string().trim().min(2).max(160),
  renewal_type: z.string().trim().min(2).max(80).default("Manual Renewal"),
  warranty_terms: z.string().trim().max(240).default("Authorized license support for full term"),
  delivery_type: z.enum(["automatic", "manual"]).default("automatic"),
  delivery_eta: z.string().trim().max(120).default("Within 5 minutes of payment confirmation"),
  stock_mode: z.enum(["automatic", "manual", "license_pool"]).default("automatic"),
  status: z
    .enum(["in_stock", "low_stock", "out_of_stock", "coming_soon", "temporarily_unavailable", "draft"])
    .default("in_stock"),
  is_default: z.boolean().default(false),
  price_inr_minor: z.number().int().min(0),
  compare_at_inr_minor: z.number().int().min(0).nullable().optional(),
  price_usd_minor: z.number().int().min(0),
  compare_at_usd_minor: z.number().int().min(0).nullable().optional(),
  initial_stock: z.number().int().min(0).default(0),
  low_stock_threshold: z.number().int().min(0).default(5),
});

export const stockAdjustSchema = z.object({
  variantId: z.string().min(1),
  delta: z.number().int().min(-10000).max(10000),
  reason: z.enum(["restock", "adjustment", "license_added", "license_revoked"]),
  note: z.string().trim().max(240).optional(),
});

export const licenseImportSchema = z.object({
  variantId: z.string().min(1),
  codes: z.array(z.string().trim().min(4).max(500)).min(1).max(200),
  expiresAt: z.string().optional(),
});

export const couponCreateSchema = z.object({
  code: z.string().trim().min(3).max(40).regex(/^[A-Za-z0-9_-]+$/),
  description: z.string().trim().max(240).default(""),
  discount_type: z.enum(["percentage", "fixed"]),
  discount_value: z.number().positive(),
  currency: currencySchema.nullable().optional(),
  min_cart_minor: z.number().int().min(0).default(0),
  max_discount_minor: z.number().int().min(0).nullable().optional(),
  product_id: z.string().nullable().optional(),
  category_id: z.string().nullable().optional(),
  first_order_only: z.boolean().default(false),
  usage_limit: z.number().int().min(1).nullable().optional(),
  expires_at: z.string().nullable().optional(),
  is_active: z.boolean().default(true),
});

export const supportTicketSchema = z.object({
  subject: z.string().trim().min(4).max(160),
  category: z.enum(["general", "order", "payment", "delivery", "activation", "refund", "api", "complaint"]).default("general"),
  orderNumber: z.string().trim().max(40).optional(),
  message: z.string().trim().min(8).max(3000),
  guestEmail: z.string().trim().email().optional(),
});

export const ticketReplySchema = z.object({
  body: z.string().trim().min(1).max(3000),
  status: z.enum(["open", "pending", "in_progress", "resolved", "closed"]).optional(),
});

export const refundRequestSchema = z.object({
  orderId: z.string().min(1),
  reason: z.string().trim().min(8).max(1000),
});

export const chatMessageSchema = z.object({
  sessionId: z.string().optional(),
  message: z.string().trim().min(1).max(2000),
  language: localeSchema.default("en"),
  guestToken: z.string().max(120).optional(),
});

export const reviewCreateSchema = z.object({
  productId: z.string().min(1),
  orderId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(10).max(2000),
});

export const apiKeyCreateSchema = z.object({
  apiProductId: z.string().min(1),
  label: z.string().trim().min(2).max(80),
  spendLimitMinor: z.number().int().min(0).default(0),
});

export const kbDocumentSchema = z.object({
  title: z.string().trim().min(3).max(160),
  category: z.enum(["faq", "manual", "activation_guide", "troubleshooting", "refund_policy", "product_doc", "api_guide"]),
  product_id: z.string().nullable().optional(),
  language: z.enum(["en", "hi", "both"]).default("en"),
  content: z.string().trim().min(10).max(100000),
  is_published: z.boolean().default(true),
});

export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  const escaped = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${escaped.replaceAll('"', '""')}"`;
}
