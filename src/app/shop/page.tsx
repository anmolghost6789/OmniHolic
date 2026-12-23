import React, { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ShopClient } from "@/components/shop-client";
import { listCategories, listProducts } from "@/lib/services/catalogue";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Shop Digital Products",
  description: "Explore authorized AI tools, creative software, productivity suites, vouchers, and BYOK API kits.",
};

export default function ShopPage() {
  const categories = listCategories();
  const products = listProducts();

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">
        <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-16 text-sm text-fg-muted">Loading marketplace…</div>}>
          <ShopClient initialProducts={products} categories={categories} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
