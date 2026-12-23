import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/env";
import { listCategories, listProducts } from "@/lib/services/catalogue";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  const staticRoutes = [
    "",
    "/shop",
    "/api-marketplace",
    "/offers",
    "/support",
    "/about",
    "/contact",
    "/faq",
    "/policies/privacy",
    "/policies/terms",
    "/policies/refund",
    "/policies/cancellation",
    "/policies/delivery",
    "/policies/license-terms",
    "/policies/api-usage",
  ].map((p) => ({ url: `${base}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 }));

  const products = listProducts({ limit: 500 }).map((p) => ({
    url: `${base}/products/${p.slug}`,
    changeFrequency: "daily" as const,
    priority: 0.85,
  }));

  const cats = listCategories().map((c) => ({
    url: `${base}/shop?category=${c.slug}`,
    changeFrequency: "weekly" as const,
    priority: 0.75,
  }));

  return [...staticRoutes, ...cats, ...products];
}
