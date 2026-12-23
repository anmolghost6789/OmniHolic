import { NextRequest, NextResponse } from "next/server";
import { listProducts } from "@/lib/services/catalogue";
import { getSelectedCurrency } from "@/lib/auth";
import type { CurrencyCode } from "@/lib/types";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const fallbackCurr = await getSelectedCurrency();
  const currParam = sp.get("currency");
  const currency: CurrencyCode = currParam === "USD" || currParam === "INR" ? currParam : fallbackCurr;

  const products = listProducts({
    categorySlug: sp.get("category") || undefined,
    query: sp.get("q") || undefined,
    brand: sp.get("brand") || undefined,
    duration: sp.get("duration") || undefined,
    licenseType: sp.get("licenseType") || undefined,
    availability: sp.get("availability") === "in_stock" ? "in_stock" : "all",
    featured: sp.get("featured") === "true" || undefined,
    bestSeller: sp.get("bestSeller") === "true" || undefined,
    newArrival: sp.get("newArrival") === "true" || undefined,
    specialOffer: sp.get("specialOffer") === "true" || undefined,
    productType: sp.get("productType") || undefined,
    currency,
    sort: (sp.get("sort") as "featured" | "price_asc" | "price_desc" | "newest" | "best_discount" | "popular") || "featured",
    limit: sp.get("limit") ? Math.min(100, Number(sp.get("limit")) || 20) : undefined,
  });

  return NextResponse.json({ currency, products });
}
