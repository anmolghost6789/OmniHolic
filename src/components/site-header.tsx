"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Search,
  ShoppingBag,
  User,
  Sun,
  Moon,
  Menu,
  X,
  ArrowUpRight,
} from "lucide-react";
import { useStore } from "./providers";
import { OmniholicLogo } from "./omniholic-logo";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/format";
import type { Product } from "@/lib/types";

interface SiteHeaderProps {
  announcement?: { enabled: boolean; message: string; link?: string };
}

const NAV_LINKS = [
  { href: "/shop", label: "Store" },
  { href: "/shop?category=ai-assistants", label: "AI Tools" },
  { href: "/shop?category=video-creative", label: "Creative" },
  { href: "/shop?category=productivity", label: "Productivity" },
  { href: "/shop?category=streaming", label: "Streaming" },
  { href: "/api-marketplace", label: "APIs" },
  { href: "/offers", label: "Offers" },
  { href: "/support", label: "Support" },
];

export function SiteHeader({ announcement }: SiteHeaderProps) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const { currency, setCurrency, cartCount, user } = useStore();
  const [mounted, setMounted] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Product[]>([]);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!query.trim() || query.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/products?q=${encodeURIComponent(query.trim())}&currency=${currency}&limit=5`
        );
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.products || []);
        }
      } catch {
        setSuggestions([]);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [query, currency]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearchOpen(false);
    router.push(`/shop?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <header className="sticky top-0 z-40 w-full">
      {announcement?.enabled && (
        <div className="border-b border-line bg-subtle text-fg-secondary">
          <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-1.5 text-center text-[12px] font-medium">
            <span>{announcement.message}</span>
            {announcement.link && (
              <Link
                href={announcement.link}
                className="inline-flex items-center gap-0.5 text-accent hover:underline underline-offset-4 whitespace-nowrap"
              >
                Explore
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      )}

      <div className="glass-nav border-b border-line/80">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-8">
            <Link href="/" className="shrink-0 transition-opacity hover:opacity-85">
              <OmniholicLogo size="md" />
            </Link>

            <nav aria-label="Main navigation" className="hidden xl:flex items-center gap-1">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-full px-3 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-elevated hover:text-fg whitespace-nowrap"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search Omniholic.com"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-fg-secondary hover:bg-elevated hover:text-fg cursor-pointer transition-colors"
            >
              <Search className="h-[17px] w-[17px]" aria-hidden="true" />
            </button>

            <div
              role="group"
              aria-label="Currency selector"
              className="hidden sm:inline-flex items-center rounded-full border border-line bg-subtle p-0.5 text-[11px] font-semibold"
            >
              {(["INR", "USD"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => void setCurrency(c)}
                  aria-pressed={currency === c}
                  className={cn(
                    "rounded-full px-2.5 py-1 transition-all cursor-pointer",
                    currency === c
                      ? "bg-surface text-fg shadow-xs"
                      : "text-fg-muted hover:text-fg"
                  )}
                >
                  {c === "INR" ? "₹ INR" : "$ USD"}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              aria-label="Toggle light and dark theme"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-fg-secondary hover:bg-elevated hover:text-fg cursor-pointer transition-colors"
            >
              {mounted && resolvedTheme === "dark" ? (
                <Sun className="h-[17px] w-[17px]" aria-hidden="true" />
              ) : (
                <Moon className="h-[17px] w-[17px]" aria-hidden="true" />
              )}
            </button>

            <Link
              href={user ? "/account" : "/account/login"}
              aria-label={user ? "Customer account" : "Sign in"}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-medium text-fg hover:bg-subtle transition-colors"
            >
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline max-w-[96px] truncate">
                {user ? user.fullName.split(" ")[0] : "Sign In"}
              </span>
            </Link>

            <Link
              href="/cart"
              aria-label={`Shopping bag with ${cartCount} ${cartCount === 1 ? "item" : "items"}`}
              className="relative inline-flex h-9 items-center gap-1.5 rounded-full bg-accent px-3.5 text-xs font-semibold text-accent-fg shadow-xs hover:bg-accent-hover transition-colors"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="tabular-nums">{cartCount}</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
              className="inline-flex xl:hidden h-9 w-9 items-center justify-center rounded-full border border-line text-fg cursor-pointer"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Expanding Search Panel */}
        {searchOpen && (
          <div className="border-t border-line bg-canvas/95 px-4 py-4 sm:px-6">
            <div className="mx-auto max-w-2xl">
              <form onSubmit={handleSearchSubmit} className="relative flex items-center gap-2">
                <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-fg-muted" aria-hidden="true" />
                <input
                  autoFocus
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search AI tools, software, brands, or API kits on Omniholic.com..."
                  className="h-11 w-full rounded-full border border-line-strong bg-surface pl-10 pr-4 text-sm text-fg placeholder:text-fg-muted focus-visible:border-accent"
                />
                <button
                  type="submit"
                  className="h-11 rounded-full bg-accent px-5 text-sm font-medium text-accent-fg hover:bg-accent-hover cursor-pointer transition-colors"
                >
                  Search
                </button>
              </form>
              {suggestions.length > 0 && (
                <div className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-lg">
                  {suggestions.map((p) => {
                    const def = p.variants.find((v) => v.is_default) || p.variants[0];
                    return (
                      <Link
                        key={p.id}
                        href={`/products/${p.slug}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-subtle transition-colors"
                      >
                        <div>
                          <div className="font-medium text-fg">{p.name}</div>
                          <div className="text-xs text-fg-muted">{p.category_name} · {p.license_type}</div>
                        </div>
                        {def && (
                          <span className="font-mono text-xs font-semibold text-fg tabular-nums">
                            {formatMoney(def.prices[currency].amount_minor, currency)}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mobile Nav Drawer */}
        {mobileOpen && (
          <div className="border-t border-line bg-canvas px-4 py-4 xl:hidden">
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-fg-secondary hover:bg-subtle hover:text-fg"
                >
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-2 border-t border-line pt-4 sm:hidden">
              <span className="text-xs font-medium text-fg-muted">Currency:</span>
              {(["INR", "USD"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => void setCurrency(c)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer",
                    currency === c ? "border-accent bg-accent text-accent-fg" : "border-line text-fg-secondary"
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
