"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Heart, ArrowRight, ShoppingBag, Zap, Clock, ShieldCheck } from "lucide-react";
import type { Product } from "@/lib/types";
import { BrandMark } from "./brand-mark";
import { Badge } from "./ui/primitives";
import { Button } from "./ui/button";
import { useStore } from "./providers";
import { computeDiscountPercent, formatMoney, STOCK_STATUS_META } from "@/lib/format";
import { cn } from "@/lib/utils";

export function ProductCard({ product }: { product: Product }) {
  const { currency, wishlistIds, toggleWishlist, refreshCartCount, user, toast } = useStore();
  const [adding, setAdding] = useState(false);

  const variant = product.variants.find((v) => v.is_default) || product.variants[0];
  if (!variant) return null;

  const price = variant.prices[currency];
  const discountPct = computeDiscountPercent(price.amount_minor, price.compare_at_minor);
  const stockMeta = STOCK_STATUS_META[variant.status] || STOCK_STATUS_META.in_stock;
  const purchasable = variant.status === "in_stock" || variant.status === "low_stock";
  const isWishlisted = wishlistIds.includes(product.id);

  const handleAddToCart = async () => {
    if (!user) {
      toast("Sign in first to add plans to your bag.", "info");
      return;
    }
    setAdding(true);
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId: variant.id, quantity: 1 }),
      });
      const data = await res.json();
      if (res.ok) {
        await refreshCartCount();
        toast(`Added ${product.name} to bag`, "success");
      } else {
        toast(data.error || "Could not add to bag", "error");
      }
    } finally {
      setAdding(false);
    }
  };

  return (
    <article className="omniholic-card group flex h-full flex-col rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <BrandMark
            slug={product.brand_icon_slug}
            brand={product.brand}
            className="brand-tile rounded-xl border-line/80 bg-subtle"
          />
          <div className="min-w-0">
            <div className="truncate text-[11px] font-medium text-fg-muted">
              {product.category_name || product.brand}
            </div>
            <Link
              href={`/products/${product.slug}`}
              className="mt-0.5 block break-words font-display text-[15px] font-semibold tracking-[-0.01em] text-fg group-hover:text-accent transition-colors"
            >
              {product.name}
            </Link>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void toggleWishlist(product.id)}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          aria-pressed={isWishlisted}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-fg-muted hover:bg-subtle hover:text-fg cursor-pointer transition-colors"
        >
          <Heart className={cn("h-4 w-4", isWishlisted && "fill-current text-danger")} aria-hidden="true" />
        </button>
      </div>

      <p className="mt-3.5 line-clamp-2 flex-1 text-[13px] leading-relaxed text-fg-secondary">
        {product.short_description}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <Badge tone={stockMeta.tone} className="rounded-full">
          <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
          {stockMeta.label}
        </Badge>
        <Badge tone="neutral" className="rounded-full">{variant.duration_label}</Badge>
        <Badge tone="neutral" className="rounded-full">
          {variant.delivery_type === "automatic" ? (
            <Zap className="h-3 w-3 text-success" aria-hidden="true" />
          ) : (
            <Clock className="h-3 w-3 text-warning" aria-hidden="true" />
          )}
          {variant.delivery_type === "automatic" ? "Instant" : "Assisted"}
        </Badge>
      </div>

      <div className="mt-4 border-t border-line pt-4">
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-lg font-semibold tracking-tight text-fg tabular-nums">
              {formatMoney(price.amount_minor, currency)}
            </span>
            {price.compare_at_minor && price.compare_at_minor > price.amount_minor && (
              <span className="font-mono text-xs text-fg-muted line-through tabular-nums">
                {formatMoney(price.compare_at_minor, currency)}
              </span>
            )}
          </div>
          {discountPct && (
            <span className="rounded-full bg-success-bg px-2 py-0.5 text-[11px] font-semibold text-success tabular-nums">
              -{discountPct}%
            </span>
          )}
        </div>
        <div className="mt-1 flex items-center gap-1 truncate text-[11px] text-fg-muted">
          <ShieldCheck className="h-3 w-3 shrink-0 text-accent" aria-hidden="true" />
          <span className="truncate">
            {product.license_type}
            {product.variants.length > 1 ? ` · ${product.variants.length} plans` : ""}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link href={`/products/${product.slug}`} className="w-full">
            <Button variant="secondary" size="sm" className="w-full">
              Learn more
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Button>
          </Link>
          <Button
            variant="accent"
            size="sm"
            disabled={!purchasable || adding}
            onClick={() => void handleAddToCart()}
            className="w-full"
          >
            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
            {!purchasable ? stockMeta.label : adding ? "Adding…" : "Add"}
          </Button>
        </div>
      </div>
    </article>
  );
}
