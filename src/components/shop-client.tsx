"use client";

import React, { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal } from "lucide-react";
import type { Category, Product } from "@/lib/types";
import { ProductCard } from "./product-card";
import { EmptyState, Input, Select } from "./ui/primitives";
import { Button } from "./ui/button";
import { useStore } from "./providers";

export function ShopClient({
  initialProducts,
  categories,
}: {
  initialProducts: Product[];
  categories: Category[];
}) {
  const router = useRouter();
  const sp = useSearchParams();
  const { currency } = useStore();

  const [query, setQuery] = useState(sp.get("q") || "");
  const [category, setCategory] = useState(sp.get("category") || "");
  const [duration, setDuration] = useState(sp.get("duration") || "");
  const [availability, setAvailability] = useState(sp.get("availability") || "all");
  const [sort, setSort] = useState(sp.get("sort") || "featured");

  const filtered = useMemo(() => {
    let list = [...initialProducts];
    if (category) list = list.filter((p) => p.category_slug === category);
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.short_description.toLowerCase().includes(q) ||
          (p.category_name || "").toLowerCase().includes(q) ||
          p.features.some((f) => f.toLowerCase().includes(q))
      );
    }
    if (duration) {
      list = list.filter((p) =>
        p.variants.some((v) => v.duration_label.toLowerCase().includes(duration.toLowerCase()))
      );
    }
    if (availability === "in_stock") {
      list = list.filter((p) => p.variants.some((v) => v.status === "in_stock" || v.status === "low_stock"));
    }

    const priceOf = (p: Product) => {
      const v = p.variants.find((x) => x.is_default) || p.variants[0];
      return v ? v.prices[currency].amount_minor : Number.MAX_SAFE_INTEGER;
    };
    if (sort === "price_asc") list.sort((a, b) => priceOf(a) - priceOf(b));
    else if (sort === "price_desc") list.sort((a, b) => priceOf(b) - priceOf(a));
    else if (sort === "newest") list.sort((a, b) => Number(b.is_new_arrival) - Number(a.is_new_arrival));
    else if (sort === "popular") list.sort((a, b) => Number(b.is_best_seller) - Number(a.is_best_seller));
    else list.sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order);

    return list;
  }, [initialProducts, category, query, duration, availability, sort, currency]);

  const clearFilters = () => {
    setQuery("");
    setCategory("");
    setDuration("");
    setAvailability("all");
    setSort("featured");
    router.replace("/shop");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <p className="section-label">Omniholic store</p>
        <h1 className="font-display text-3xl font-bold tracking-tight text-fg">Digital <span>marketplace</span></h1>
        <p className="mt-1.5 text-sm text-fg-muted">
          Browse {initialProducts.length} listings across {categories.length} categories. Live stock &amp; pricing in {currency}.
        </p>
      </div>

      {/* Filters Toolbar */}
      <div className="filter-panel mb-8 rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-12">
          <div className="relative col-span-2 xl:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-fg-muted" aria-hidden="true" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search product, brand, or feature..."
              className="pl-9"
              aria-label="Search products"
            />
          </div>
          <div className="min-w-0 xl:col-span-2">
            <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>{c.name}</option>
              ))}
            </Select>
          </div>
          <div className="min-w-0 xl:col-span-2">
            <Select value={duration} onChange={(e) => setDuration(e.target.value)} aria-label="Filter by duration">
              <option value="">Any Duration</option>
              <option value="month">Monthly</option>
              <option value="12">Annual / 12M</option>
              <option value="30">30 Days</option>
            </Select>
          </div>
          <div className="min-w-0 xl:col-span-2">
            <Select value={availability} onChange={(e) => setAvailability(e.target.value)} aria-label="Filter by availability">
              <option value="all">All Stock States</option>
              <option value="in_stock">In Stock Only</option>
            </Select>
          </div>
          <div className="min-w-0 xl:col-span-2">
            <Select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort products">
              <option value="featured">Featured</option>
              <option value="popular">Popularity</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest</option>
            </Select>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between text-xs text-fg-muted">
          <span className="inline-flex items-center gap-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Showing <strong className="text-fg">{filtered.length}</strong> results
          </span>
          {(query || category || duration || availability !== "all") && (
            <button type="button" onClick={clearFilters} className="font-medium text-accent hover:underline cursor-pointer">
              Reset filters
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No products match your search"
          description="Try clearing filters or searching by brand name such as Adobe, Canva, Microsoft, Gemini, or API."
          action={<Button variant="outline" onClick={clearFilters}>Clear Filters</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
