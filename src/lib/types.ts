export type CurrencyCode = "INR" | "USD";
export type ThemeMode = "light" | "dark" | "system";
export type LocaleCode = "en" | "hi";

export type ProductType =
  | "subscription"
  | "license_key"
  | "voucher"
  | "api_credit"
  | "byok_app"
  | "bundle";

export type DeliveryType = "automatic" | "manual";
export type ProductStatus = "draft" | "active" | "archived" | "coming_soon";
export type StockStatus =
  | "in_stock"
  | "low_stock"
  | "out_of_stock"
  | "coming_soon"
  | "temporarily_unavailable"
  | "draft";

export type OrderStatus =
  | "pending_payment"
  | "payment_authorized"
  | "paid"
  | "processing"
  | "fulfilled"
  | "failed"
  | "cancelled"
  | "refund_pending"
  | "refunded";

export type PaymentStatus =
  | "created"
  | "authorized"
  | "captured"
  | "failed"
  | "refunded"
  | "partially_refunded";

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon_name: string;
  parent_id: string | null;
  sort_order: number;
  is_active: boolean;
  product_count?: number;
}

export interface PriceEntry {
  currency: CurrencyCode;
  amount_minor: number;
  compare_at_minor: number | null;
  is_auto_converted: boolean;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  sku: string;
  name: string;
  description: string;
  duration_label: string;
  duration_days: number;
  authorized_seats: number;
  user_limit_label: string | null;
  api_credits_label: string | null;
  storage_limit_label: string | null;
  region: string;
  license_type: string;
  activation_method: string;
  renewal_type: string;
  warranty_terms: string;
  delivery_type: DeliveryType;
  delivery_eta: string;
  stock_mode: "automatic" | "manual" | "license_pool";
  status: StockStatus;
  is_default: boolean;
  sort_order: number;
  prices: {
    INR: PriceEntry;
    USD: PriceEntry;
  };
  quantity_available: number;
  low_stock_threshold: number;
}

export interface ApiProductMeta {
  id: string;
  product_id: string;
  provider: string;
  api_type: "text" | "image" | "video" | "voice" | "embeddings" | "developer_tools";
  pricing_model: string;
  included_usage: string;
  usage_limit_label: string;
  rate_limit_rpm: number;
  monthly_quota_units: number;
  supports_byok: boolean;
  provisioning_mode: "delegated_scoped_key" | "byok" | "partner_voucher";
  documentation_url: string | null;
  activation_guide: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  brand_icon_slug: string | null;
  category_id: string;
  category_slug?: string;
  category_name?: string;
  supplier_name?: string | null;
  short_description: string;
  description: string;
  features: string[];
  activation_instructions: string;
  image_url: string | null;
  logo_url: string | null;
  product_type: ProductType;
  delivery_type: DeliveryType;
  license_type: string;
  is_featured: boolean;
  is_best_seller: boolean;
  is_new_arrival: boolean;
  is_special_offer: boolean;
  status: ProductStatus;
  seo_title: string | null;
  seo_description: string | null;
  sort_order: number;
  variants: ProductVariant[];
  api_meta?: ApiProductMeta | null;
  rating_avg?: number | null;
  rating_count?: number;
}

export interface UserSession {
  userId: string;
  email: string;
  fullName: string;
  preferredCurrency: CurrencyCode;
  preferredTheme: ThemeMode;
  preferredLocale: LocaleCode;
  isAdmin: boolean;
  adminRole: string | null;
  permissions: string[];
  mfaVerified: boolean;
  mfaEnabled: boolean;
}
