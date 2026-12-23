"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShoppingBag, Trash2, ShieldCheck, Tag, CreditCard, AlertTriangle } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { BrandMark } from "@/components/brand-mark";
import { Badge, Card, EmptyState, Input, Skeleton } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useStore } from "@/components/providers";
import { formatMoney } from "@/lib/format";
import type { CartLineSummary } from "@/lib/services/orders";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export default function CartPage() {
  const router = useRouter();
  const { currency, user, refreshCartCount, toast } = useStore();
  const [items, setItems] = useState<CartLineSummary[]>([]);
  const [subtotalMinor, setSubtotalMinor] = useState(0);
  const [loading, setLoading] = useState(true);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountMinor: number } | null>(null);
  const [exchangeRate, setExchangeRate] = useState<number>(84.5);
  const [simEnabled, setSimEnabled] = useState(false);
  const [rzConfigured, setRzConfigured] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadCart = useCallback(async () => {
    setLoading(true);
    try {
      const [cartRes, rateRes, statusRes] = await Promise.all([
        fetch("/api/cart", { cache: "no-store" }),
        fetch("/api/exchange-rate", { cache: "no-store" }),
        fetch("/api/checkout/status", { cache: "no-store" }).catch(() => null),
      ]);
      if (cartRes.ok) {
        const data = await cartRes.json();
        setItems(data.items || []);
        setSubtotalMinor(data.subtotalMinor || 0);
      }
      if (rateRes.ok) {
        const r = await rateRes.json();
        if (r.rate) setExchangeRate(Number(r.rate));
      }
      if (statusRes?.ok) {
        const st = await statusRes.json();
        setSimEnabled(Boolean(st.simulatorEnabled));
        setRzConfigured(Boolean(st.razorpayConfigured));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCart();
  }, [loadCart, currency]);

  const updateQty = async (variantId: string, quantity: number) => {
    if (quantity <= 0) {
      await fetch(`/api/cart?variantId=${encodeURIComponent(variantId)}`, { method: "DELETE" });
    } else {
      await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId, quantity }),
      });
    }
    setAppliedCoupon(null);
    await refreshCartCount();
    await loadCart();
  };

  const applyCoupon = async () => {
    if (!couponCode.trim()) return;
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: couponCode.trim(), currency }),
    });
    const data = await res.json();
    if (res.ok && data.valid) {
      setAppliedCoupon({ code: data.coupon.code, discountMinor: data.coupon.discountMinor });
      toast(`Coupon ${data.coupon.code} applied`, "success");
    } else {
      setAppliedCoupon(null);
      toast(data.error || "Invalid coupon", "error");
    }
  };

  const loadRazorpayScript = () =>
    new Promise<boolean>((resolve) => {
      if (typeof window === "undefined") return resolve(false);
      if (window.Razorpay) return resolve(true);
      const s = document.createElement("script");
      s.src = "https://checkout.razorpay.com/v1/checkout.js";
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false);
      document.body.appendChild(s);
    });

  const handleCheckout = async (provider: "razorpay" | "test_simulator") => {
    setBusy(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currency,
          couponCode: appliedCoupon?.code,
          provider,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Checkout failed", "error");
        return;
      }

      if (provider === "test_simulator") {
        const verifyRes = await fetch("/api/payments/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId: data.order.orderId,
            provider: "test_simulator",
            gatewayOrderId: data.payment.gatewayOrderId,
            gatewayPaymentId: "sim_auto",
            simulateOutcome: "success",
          }),
        });
        const verifyData = await verifyRes.json();
        if (verifyRes.ok) {
          await refreshCartCount();
          toast(`Order ${data.order.orderNumber} completed in test mode!`, "success");
          router.push("/account?tab=orders");
        } else {
          toast(verifyData.error || "Payment verification failed", "error");
        }
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        toast("Could not load Razorpay Checkout SDK.", "error");
        return;
      }

      const rzp = new window.Razorpay({
        key: data.payment.publicKeyId,
        amount: data.payment.amountMinor,
        currency: data.payment.currency,
        name: "OMNIHOLIC",
        description: `Order ${data.order.orderNumber}`,
        order_id: data.payment.gatewayOrderId,
        prefill: { name: user?.fullName, email: user?.email },
        handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          const vRes = await fetch("/api/payments/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              orderId: data.order.orderId,
              provider: "razorpay",
              gatewayOrderId: resp.razorpay_order_id,
              gatewayPaymentId: resp.razorpay_payment_id,
              signature: resp.razorpay_signature,
            }),
          });
          const vData = await vRes.json();
          if (vRes.ok) {
            await refreshCartCount();
            toast(`Payment verified! Order ${data.order.orderNumber}`, "success");
            router.push("/account?tab=orders");
          } else {
            toast(vData.error || "Signature verification failed", "error");
          }
        },
        theme: { color: "#0071E3" },
      });
      rzp.open();
    } finally {
      setBusy(false);
    }
  };

  const finalTotalMinor = Math.max(0, subtotalMinor - (appliedCoupon?.discountMinor || 0));
  const estInrChargeMinor = currency === "USD" ? Math.round(finalTotalMinor * exchangeRate) : finalTotalMinor;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <p className="section-label">Checkout</p>
        <h1 className="font-display text-3xl font-bold tracking-tight text-fg">Shopping <span>bag</span></h1>
        <p className="mt-1.5 text-sm text-fg-muted">
          All prices, coupons, stock availability, and charge currencies are verified server-side before order creation.
        </p>

        {loading ? (
          <div className="mt-8 space-y-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : !user ? (
          <div className="mt-8">
            <EmptyState
              icon={<ShoppingBag size={32} />}
              title="Sign in to view your cart"
              description="Customer carts are securely linked to your account for accurate order tracking and digital delivery."
              action={<Link href="/account/login?next=/cart"><Button>Sign In / Register</Button></Link>}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              icon={<ShoppingBag size={32} />}
              title="Your cart is empty"
              description="Explore authorized software subscriptions, AI tools, vouchers, and API developer kits."
              action={<Link href="/shop"><Button>Explore Products</Button></Link>}
            />
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              {items.map((item) => (
                <Card key={item.cartItemId} className="flex flex-col gap-4 p-5 xl:flex-row xl:items-center xl:justify-between">
                  <div className="flex items-start gap-3">
                    <BrandMark slug={item.brandIconSlug} brand={item.brand} />
                    <div>
                      <Link href={`/products/${item.productSlug}`} className="font-display text-sm font-semibold text-fg hover:text-accent">
                        {item.productName}
                      </Link>
                      <div className="text-xs text-fg-secondary">{item.variantName}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge tone="neutral">{item.durationLabel}</Badge>
                        <Badge tone={item.deliveryType === "automatic" ? "success" : "warning"}>
                          {item.deliveryType === "automatic" ? "Automatic Delivery" : "Manual Activation"}
                        </Badge>
                        <span className="font-mono text-[11px] text-fg-muted">{item.sku}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <Input
                      type="number"
                      min={1}
                      max={Math.min(20, Math.max(1, item.stockAvailable))}
                      value={item.quantity}
                      onChange={(e) => void updateQty(item.variantId, Number(e.target.value) || 1)}
                      className="h-9 w-16 font-mono text-xs tabular-nums"
                      aria-label={`Quantity for ${item.productName}`}
                    />
                    <div className="min-w-[84px] text-right font-mono text-sm font-semibold text-fg tabular-nums">
                      {formatMoney(item.lineTotalMinor, currency)}
                    </div>
                    <button
                      type="button"
                      onClick={() => void updateQty(item.variantId, 0)}
                      aria-label={`Remove ${item.productName}`}
                      className="rounded-md p-2 text-fg-muted hover:bg-subtle hover:text-danger cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </Card>
              ))}
            </div>

            <aside className="lg:col-span-5">
              <Card className="purchase-panel lg:sticky lg:top-28 p-5 sm:p-6">
                <h2 className="font-display text-lg font-semibold text-fg">Order Summary</h2>

                <div className="mt-4 flex gap-2">
                  <Input
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="Coupon code"
                    aria-label="Coupon code"
                    className="font-mono text-xs"
                  />
                  <Button variant="outline" size="md" onClick={() => void applyCoupon()}>
                    <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                    Apply
                  </Button>
                </div>

                <dl className="mt-5 space-y-2.5 border-y border-line py-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-fg-muted">Subtotal ({currency})</dt>
                    <dd className="font-mono tabular-nums text-fg">{formatMoney(subtotalMinor, currency)}</dd>
                  </div>
                  {appliedCoupon && (
                    <div className="flex justify-between text-success">
                      <dt>Discount ({appliedCoupon.code})</dt>
                      <dd className="font-mono tabular-nums">-{formatMoney(appliedCoupon.discountMinor, currency)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 text-base font-semibold text-fg border-t border-line">
                    <dt>Total Payable</dt>
                    <dd className="font-mono tabular-nums">{formatMoney(finalTotalMinor, currency)}</dd>
                  </div>
                </dl>

                {currency === "USD" && (
                  <div className="mt-4 rounded-lg border border-warning/30 bg-warning-bg p-3 text-xs text-warning">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      Currency Disclosure
                    </div>
                    <p className="mt-1">
                      If USD processing is unavailable on Razorpay, the order will be charged in INR at the saved rate (1 USD ≈ ₹{exchangeRate.toFixed(2)}), approx.{" "}
                      <strong className="font-mono">{formatMoney(estInrChargeMinor, "INR")}</strong>.
                    </p>
                  </div>
                )}

                <div className="mt-5 space-y-2.5">
                  <Button
                    size="lg"
                    className="h-auto min-h-12 w-full whitespace-normal px-3 py-3"
                    disabled={busy || !rzConfigured}
                    onClick={() => void handleCheckout("razorpay")}
                  >
                    <CreditCard className="h-4 w-4" aria-hidden="true" />
                    {rzConfigured ? "Pay with Razorpay" : "Razorpay unavailable"}
                  </Button>

                  {simEnabled && (
                    <>
                      <Button
                        variant="accent"
                        size="lg"
                        className="h-auto min-h-12 w-full whitespace-normal px-3 py-3"
                        disabled={busy}
                        onClick={() => void handleCheckout("test_simulator")}
                      >
                        Simulate test payment
                      </Button>
                      {!rzConfigured && (
                        <p className="rounded-lg border border-line bg-subtle p-2.5 text-[11px] text-fg-muted">
                          Local dev mode: no real charge is made. Add <code className="font-mono">RAZORPAY_KEY_ID</code> and <code className="font-mono">RAZORPAY_KEY_SECRET</code> to <code className="font-mono">.env.local</code> for live Razorpay payments.
                        </p>
                      )}
                    </>
                  )}

                  {!rzConfigured && !simEnabled && (
                    <p className="rounded-lg border border-line bg-subtle p-3 text-xs text-fg-muted">
                      Live payment credentials (<code className="font-mono">RAZORPAY_KEY_ID</code> / <code className="font-mono">RAZORPAY_KEY_SECRET</code>) are pending configuration. For local testing, set <code className="font-mono">ENABLE_TEST_PAYMENT_SIMULATOR=true</code> in <code className="font-mono">.env.local</code>.
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center gap-2 text-xs text-fg-muted">
                  <ShieldCheck className="h-4 w-4 text-success shrink-0" aria-hidden="true" />
                  <span>Orders are only marked paid after server-side signature verification.</span>
                </div>
              </Card>
            </aside>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
