"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Globe,
  Heart,
  ShieldCheck,
  ShoppingBag,
  Users,
  Zap,
  Bell,
  ExternalLink,
} from "lucide-react";
import type { Product } from "@/lib/types";
import { BrandMark } from "./brand-mark";
import { Badge, Card, Input } from "./ui/primitives";
import { Button } from "./ui/button";
import { useStore } from "./providers";
import { computeDiscountPercent, formatMoney, STOCK_STATUS_META } from "@/lib/format";
import { cn } from "@/lib/utils";

export function ProductDetailClient({
  product,
  reviews,
}: {
  product: Product;
  reviews: Array<Record<string, unknown>>;
}) {
  const router = useRouter();
  const { currency, user, refreshCartCount, wishlistIds, toggleWishlist, toast } = useStore();
  const defaultVar = product.variants.find((v) => v.is_default) || product.variants[0];
  const [selectedId, setSelectedId] = useState(defaultVar?.id || "");
  const [qty, setQty] = useState(1);
  const [adding, setAdding] = useState(false);
  const [alertEmail, setAlertEmail] = useState(user?.email || "");
  const [alertSent, setAlertSent] = useState(false);

  const selected = product.variants.find((v) => v.id === selectedId) || defaultVar;
  if (!selected) return null;

  const price = selected.prices[currency];
  const discountPct = computeDiscountPercent(price.amount_minor, price.compare_at_minor);
  const stockMeta = STOCK_STATUS_META[selected.status] || STOCK_STATUS_META.in_stock;
  const purchasable = selected.status === "in_stock" || selected.status === "low_stock";
  const isWishlisted = wishlistIds.includes(product.id);

  const addToCart = async (goCheckout = false) => {
    if (!user) {
      toast("Please sign in to add items to your cart.", "info");
      router.push(`/account/login?next=/products/${product.slug}`);
      return;
    }
    setAdding(true);
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId: selected.id, quantity: qty }),
      });
      const data = await res.json();
      if (res.ok) {
        await refreshCartCount();
        if (goCheckout) router.push("/cart");
        else toast(`Added ${selected.name} to cart`, "success");
      } else {
        toast(data.error || "Could not add to cart", "error");
      }
    } finally {
      setAdding(false);
    }
  };

  const subscribeAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/availability-alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ variantId: selected.id, email: alertEmail }),
    });
    if (res.ok) {
      setAlertSent(true);
      toast("Back-in-stock alert saved.", "success");
    }
  };

  return (
    <div className="product-page mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-6 text-xs text-fg-muted">
        <Link href="/" className="hover:text-fg">Home</Link>
        <span className="mx-2">/</span>
        <Link href={`/shop?category=${product.category_slug || ""}`} className="hover:text-fg">
          {product.category_name || "Shop"}
        </Link>
        <span className="mx-2">/</span>
        <span className="text-fg">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left: Product Overview & Selectable Variant Cards */}
        <div className="lg:col-span-7">
          <div className="product-intro flex flex-col items-start gap-4 sm:flex-row">
            <BrandMark slug={product.brand_icon_slug} brand={product.brand} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold uppercase tracking-wider text-accent">
                {product.brand} · {product.category_name}
              </div>
              <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-fg">
                {product.name}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-fg-secondary">
                {product.short_description}
              </p>
            </div>
          </div>

          {/* Selectable Variant Cards */}
          <div className="mt-8">
            <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-fg-muted">
              Select Plan / Variant
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {product.variants.map((v) => {
                const vp = v.prices[currency];
                const active = v.id === selected.id;
                const sm = STOCK_STATUS_META[v.status] || STOCK_STATUS_META.in_stock;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(v.id);
                      setQty(1);
                    }}
                    aria-pressed={active}
                    className={cn(
                      "flex flex-col rounded-xl border p-4 text-left transition-all cursor-pointer",
                      active
                        ? "border-accent bg-info-bg/40 ring-1 ring-accent"
                        : "border-line bg-surface hover:border-line-strong"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-display text-sm font-semibold text-fg">{v.name}</span>
                      <span className="font-mono text-sm font-semibold text-fg tabular-nums whitespace-nowrap">
                        {formatMoney(vp.amount_minor, currency)}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <Badge tone={sm.tone}>{sm.label}</Badge>
                      <Badge tone="neutral">{v.duration_label}</Badge>
                    </div>
                    <div className="mt-2 text-[11px] text-fg-muted font-mono">
                      SKU: {v.sku} · {v.region}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Variant Details & Features */}
          <Card className="mt-8 p-6">
            <h2 className="font-display text-base font-semibold text-fg">Overview &amp; Specifications</h2>
            <p className="mt-2 text-sm leading-relaxed text-fg-secondary">{product.description}</p>
            {selected.description && (
              <p className="mt-2 rounded-lg border border-line bg-subtle p-3 text-xs text-fg-secondary">
                <strong className="text-fg">Selected variant:</strong> {selected.description}
              </p>
            )}

            <dl className="mt-5 grid grid-cols-1 gap-3 border-t border-line pt-5 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-fg-muted">License Type</dt><dd className="font-medium text-fg">{selected.license_type}</dd></div>
              <div><dt className="text-xs text-fg-muted">Duration</dt><dd className="font-medium text-fg">{selected.duration_label}</dd></div>
              <div><dt className="text-xs text-fg-muted">Authorized Seats</dt><dd className="font-medium text-fg">{selected.user_limit_label || `${selected.authorized_seats} authorized seat`}</dd></div>
              <div><dt className="text-xs text-fg-muted">Region</dt><dd className="font-medium text-fg">{selected.region}</dd></div>
              <div><dt className="text-xs text-fg-muted">Activation Method</dt><dd className="font-medium text-fg">{selected.activation_method}</dd></div>
              <div><dt className="text-xs text-fg-muted">Renewal Type</dt><dd className="font-medium text-fg">{selected.renewal_type}</dd></div>
              {selected.storage_limit_label && (
                <div><dt className="text-xs text-fg-muted">Storage</dt><dd className="font-medium text-fg">{selected.storage_limit_label}</dd></div>
              )}
              {selected.api_credits_label && (
                <div><dt className="text-xs text-fg-muted">API Credits / Quota</dt><dd className="font-medium text-fg">{selected.api_credits_label}</dd></div>
              )}
              <div className="sm:col-span-2"><dt className="text-xs text-fg-muted">Support Terms</dt><dd className="font-medium text-fg">{selected.warranty_terms}</dd></div>
            </dl>

            {product.features.length > 0 && (
              <div className="mt-5 border-t border-line pt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-muted">Included Highlights</h3>
                <ul className="mt-3 space-y-2 text-sm text-fg-secondary">
                  {product.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {product.api_meta && (
              <div className="mt-5 rounded-xl border border-line bg-subtle p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-fg">API Marketplace Metadata</h3>
                  {product.api_meta.documentation_url && (
                    <a
                      href={product.api_meta.documentation_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                    >
                      Official Docs
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <div><span className="text-fg-muted">Provider:</span> <strong className="text-fg">{product.api_meta.provider}</strong></div>
                  <div><span className="text-fg-muted">Rate limit:</span> <strong className="text-fg">{product.api_meta.rate_limit_rpm} RPM</strong></div>
                  <div><span className="text-fg-muted">Provisioning:</span> <strong className="text-fg">{product.api_meta.provisioning_mode.replaceAll("_", " ")}</strong></div>
                  <div><span className="text-fg-muted">BYOK supported:</span> <strong className="text-fg">{product.api_meta.supports_byok ? "Yes" : "No"}</strong></div>
                </div>
              </div>
            )}

            {product.activation_instructions && (
              <div className="mt-5 border-t border-line pt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-muted">Activation Instructions</h3>
                <p className="mt-2 text-sm leading-relaxed text-fg-secondary">{product.activation_instructions}</p>
              </div>
            )}
          </Card>

          {/* Verified Reviews */}
          <Card className="mt-6 p-6">
            <h2 className="font-display text-base font-semibold text-fg">
              Verified Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="mt-2 text-sm text-fg-muted">
                No verified reviews for this product yet. Reviews are accepted only after order fulfilment.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {reviews.map((r) => (
                  <div key={String(r.id)} className="border-t border-line pt-4 first:border-t-0 first:pt-0">
                    <div className="flex items-center justify-between text-xs text-fg-muted">
                      <span className="font-semibold text-fg">{String(r.rating)} / 5 · {String(r.full_name)}</span>
                      <span>Verified Purchase</span>
                    </div>
                    <div className="mt-1 text-sm font-medium text-fg">{String(r.title)}</div>
                    <p className="mt-1 text-sm text-fg-secondary">{String(r.body)}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right: Sticky Purchase Card */}
        <aside className="lg:col-span-5">
          <div className="purchase-panel lg:sticky lg:top-28 rounded-2xl border border-line bg-surface p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <Badge tone={stockMeta.tone}>
                <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
                {stockMeta.label}
                {purchasable && selected.quantity_available <= 10 ? ` (${selected.quantity_available} left)` : ""}
              </Badge>
              <span className="font-mono text-xs text-fg-muted">SKU: {selected.sku}</span>
            </div>

            <div className="mt-5 flex flex-wrap items-baseline gap-3">
              <span className="font-mono text-3xl font-bold text-fg tabular-nums">
                {formatMoney(price.amount_minor, currency)}
              </span>
              {price.compare_at_minor && price.compare_at_minor > price.amount_minor && (
                <span className="font-mono text-sm text-fg-muted line-through tabular-nums">
                  {formatMoney(price.compare_at_minor, currency)}
                </span>
              )}
              {discountPct && (
                <span className="rounded bg-success-bg px-2 py-0.5 text-xs font-semibold text-success">
                  Save {discountPct}%
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-fg-muted">
              Displayed in {currency}. Final charge currency is confirmed transparently at checkout.
            </p>

            <div className="mt-5 space-y-2.5 border-y border-line py-4 text-xs text-fg-secondary">
              <div className="flex items-center gap-2">
                {selected.delivery_type === "automatic" ? (
                  <Zap className="h-4 w-4 text-success" aria-hidden="true" />
                ) : (
                  <Clock className="h-4 w-4 text-warning" aria-hidden="true" />
                )}
                <span><strong className="text-fg">Delivery:</strong> {selected.delivery_eta}</span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-fg-muted" aria-hidden="true" />
                <span><strong className="text-fg">License:</strong> {selected.user_limit_label || `${selected.authorized_seats} authorized user`}</span>
              </div>
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-fg-muted" aria-hidden="true" />
                <span><strong className="text-fg">Region:</strong> {selected.region}</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Never requires sharing your password or OTP</span>
              </div>
            </div>

            {purchasable ? (
              <div className="mt-5 space-y-3">
                <div className="flex items-center gap-3">
                  <label htmlFor="qty" className="text-xs font-medium text-fg-muted">Quantity</label>
                  <Input
                    id="qty"
                    type="number"
                    min={1}
                    max={Math.min(10, selected.quantity_available)}
                    value={qty}
                    onChange={(e) => setQty(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
                    className="w-24 font-mono tabular-nums"
                  />
                </div>
                <Button size="lg" className="w-full" disabled={adding} onClick={() => void addToCart(true)}>
                  Buy Now
                </Button>
                <div className="grid grid-cols-[1fr_44px] gap-2">
                  <Button
                    variant="outline"
                    className="min-w-0"
                    disabled={adding}
                    onClick={() => void addToCart(false)}
                  >
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    {adding ? "Adding…" : "Add to Cart"}
                  </Button>
                  <Button
                    variant="outline"
                    aria-label="Toggle wishlist"
                    onClick={() => void toggleWishlist(product.id)}
                  >
                    <Heart className={cn("h-4 w-4", isWishlisted && "fill-current text-danger")} />
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mt-5">
                <Button disabled className="w-full">{stockMeta.label}</Button>
                {!alertSent ? (
                  <form onSubmit={subscribeAlert} className="mt-4 space-y-2 rounded-xl border border-line bg-subtle p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-fg">
                      <Bell className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      Notify me when available
                    </div>
                    <div className="flex gap-2">
                      <Input
                        type="email"
                        required
                        value={alertEmail}
                        onChange={(e) => setAlertEmail(e.target.value)}
                        placeholder="you@domain.com"
                        className="h-9 text-xs"
                      />
                      <Button type="submit" size="sm" variant="secondary">Notify</Button>
                    </div>
                  </form>
                ) : (
                  <p className="mt-3 text-xs text-success">You are subscribed for restock updates.</p>
                )}
              </div>
            )}

            <p className="mt-4 text-[11px] leading-snug text-fg-muted">
              Independent seller disclosure: OMNIHOLIC (Omniholic.com) is not officially affiliated with {product.brand} unless explicitly stated. Review our{" "}
              <Link href="/policies/refund" className="underline">Refund Policy</Link> before ordering.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
