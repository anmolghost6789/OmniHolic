import type { CurrencyCode, OrderStatus, StockStatus } from "./types";

export function formatMoney(amountMinor: number, currency: CurrencyCode): string {
  const value = amountMinor / 100;
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: amountMinor % 100 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    const symbol = currency === "INR" ? "₹" : "$";
    return `${symbol}${value.toFixed(2)}`;
  }
}

export function computeDiscountPercent(
  amountMinor: number,
  compareAtMinor: number | null | undefined
): number | null {
  if (!compareAtMinor || compareAtMinor <= amountMinor || amountMinor < 0) return null;
  const pct = Math.round(((compareAtMinor - amountMinor) / compareAtMinor) * 100);
  return pct >= 1 && pct <= 95 ? pct : null;
}

export function formatDate(iso: string | null | undefined, locale: "en" | "hi" = "en"): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; tone: "neutral" | "success" | "warning" | "danger" | "info" }> = {
  pending_payment: { label: "Pending Payment", tone: "warning" },
  payment_authorized: { label: "Payment Authorized", tone: "info" },
  paid: { label: "Paid", tone: "info" },
  processing: { label: "Processing", tone: "warning" },
  fulfilled: { label: "Fulfilled", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  refund_pending: { label: "Refund Pending", tone: "warning" },
  refunded: { label: "Refunded", tone: "neutral" },
};

export const STOCK_STATUS_META: Record<StockStatus, { label: string; tone: "success" | "warning" | "danger" | "neutral" | "info" }> = {
  in_stock: { label: "In Stock", tone: "success" },
  low_stock: { label: "Low Stock", tone: "warning" },
  out_of_stock: { label: "Out of Stock", tone: "danger" },
  coming_soon: { label: "Coming Soon", tone: "info" },
  temporarily_unavailable: { label: "Temporarily Unavailable", tone: "neutral" },
  draft: { label: "Draft", tone: "neutral" },
};
