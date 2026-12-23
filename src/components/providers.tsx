"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { MotionConfig } from "framer-motion";
import type { CurrencyCode } from "@/lib/types";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

interface ToastItem {
  id: string;
  message: string;
  tone: "success" | "error" | "info";
}

interface StoreContextValue {
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => Promise<void>;
  cartCount: number;
  refreshCartCount: () => Promise<void>;
  wishlistIds: string[];
  toggleWishlist: (productId: string) => Promise<void>;
  user: {
    userId: string;
    email: string;
    fullName: string;
  } | null;
  refreshUser: () => Promise<void>;
  toast: (message: string, tone?: "success" | "error" | "info") => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside Providers");
  return ctx;
}

export function Providers({
  children,
  initialCurrency = "INR",
}: {
  children: React.ReactNode;
  initialCurrency?: CurrencyCode;
}) {
  const [currency, setCurrencyState] = useState<CurrencyCode>(initialCurrency);
  const [cartCount, setCartCount] = useState(0);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [user, setUser] = useState<StoreContextValue["user"]>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toast = useCallback((message: string, tone: "success" | "error" | "info" = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshCartCount = useCallback(async () => {
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const items = Array.isArray(data.items) ? data.items : [];
        setCartCount(items.reduce((sum: number, i: { quantity: number }) => sum + i.quantity, 0));
      } else {
        setCartCount(0);
      }
    } catch {
      // ignore network error
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
        if (data.wishlistIds) setWishlistIds(data.wishlistIds);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
    void refreshCartCount();
  }, [refreshUser, refreshCartCount]);

  const setCurrency = useCallback(
    async (c: CurrencyCode) => {
      setCurrencyState(c);
      try {
        await fetch("/api/preferences", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ currency: c }),
        });
        toast(`Currency updated to ${c}`, "info");
      } catch {
        toast("Could not save currency preference", "error");
      }
    },
    [toast]
  );

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (!user) {
        toast("Sign in to save products to your wishlist.", "info");
        return;
      }
      const res = await fetch("/api/account/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      if (res.ok) {
        const data = await res.json();
        setWishlistIds(data.wishlistIds || []);
        toast(data.added ? "Added to wishlist" : "Removed from wishlist", "success");
      } else {
        toast("Could not update wishlist", "error");
      }
    },
    [user, toast]
  );

  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="light"
      storageKey="omniholic-theme"
      enableSystem={false}
      disableTransitionOnChange
    >
      <MotionConfig reducedMotion="user">
        <StoreContext.Provider
          value={{
            currency,
            setCurrency,
            cartCount,
            refreshCartCount,
            wishlistIds,
            toggleWishlist,
            user,
            refreshUser,
            toast,
          }}
        >
          {children}
          {/* Accessible Toast Region */}
          <div
            aria-live="polite"
            aria-atomic="true"
            className="pointer-events-none fixed bottom-20 right-4 z-[60] flex w-full max-w-xs flex-col gap-2"
          >
            {toasts.map((t) => (
              <div
                key={t.id}
                className="pointer-events-auto flex items-center gap-2.5 rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm text-fg shadow-lg"
              >
                {t.tone === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                ) : t.tone === "error" ? (
                  <AlertCircle className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
                ) : (
                  <Info className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                )}
                <span className="flex-1">{t.message}</span>
                <button
                  type="button"
                  onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                  aria-label="Dismiss notification"
                  className="text-fg-muted hover:text-fg cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </StoreContext.Provider>
      </MotionConfig>
    </NextThemesProvider>
  );
}
