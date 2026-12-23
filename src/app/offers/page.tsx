import React from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard } from "@/components/product-card";
import { EmptyState } from "@/components/ui/primitives";
import { getSqliteDb } from "@/lib/db/sqlite";
import { listProducts } from "@/lib/services/catalogue";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Offers & Coupons",
  description: "Active promotions and verifiable annual savings on Omniholic.com.",
};

export default function OffersPage() {
  const offers = listProducts({ specialOffer: true });
  const activeCoupons = getSqliteDb()
    .prepare(
      `SELECT code, description, discount_type, discount_value, currency, expires_at
       FROM coupons
       WHERE is_active = 1 AND customer_user_id IS NULL
       ORDER BY created_at DESC LIMIT 20`
    )
    .all();

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <p className="section-label">Store promotions</p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-fg">Offers &amp; Verified Coupons</h1>
        <p className="mt-2 text-sm text-fg-muted">
          We only display genuine promotional codes and verifiable annual billing discounts — never inflated strikethrough prices.
        </p>

        {activeCoupons.length > 0 && (
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activeCoupons.map((c) => (
              <div key={String(c.code)} className="rounded-xl border border-dashed border-accent/50 bg-info-bg/30 p-4">
                <div className="font-mono text-base font-bold text-fg">{String(c.code)}</div>
                <p className="mt-1 text-xs text-fg-secondary">{String(c.description)}</p>
                <p className="mt-2 text-xs font-medium text-accent">
                  {c.discount_type === "percentage"
                    ? `${c.discount_value}% off eligible items`
                    : `${c.currency || ""} ${c.discount_value} off`}
                </p>
              </div>
            ))}
          </div>
        )}

        <h2 className="mt-10 mb-5 font-display text-xl font-semibold text-fg">Featured Offer Listings</h2>
        {offers.length === 0 ? (
          <EmptyState
            title="No active offer listings right now"
            description="Check back soon or subscribe to our newsletter for genuine product drops and promotions."
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {offers.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
