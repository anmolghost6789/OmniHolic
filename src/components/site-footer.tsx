"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Lock, ShieldCheck, CreditCard } from "lucide-react";
import { useStore } from "./providers";
import { OmniholicLogo } from "./omniholic-logo";

export function SiteFooter() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const { toast } = useStore();

  const subscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (res.ok) {
        toast(data.message || "Subscribed!", "success");
        setEmail("");
      } else {
        toast(data.error || "Could not subscribe.", "error");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <footer className="border-t border-line bg-subtle">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Link href="/" className="inline-flex">
              <OmniholicLogo size="md" />
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-fg-muted">
              Licensed software subscriptions, AI tools, creative applications, official prepaid vouchers, and BYOK developer APIs on <strong className="font-medium text-fg">Omniholic.com</strong>.
            </p>
            <form onSubmit={subscribe} className="mt-5 flex max-w-sm gap-2">
              <label htmlFor="newsletter-email" className="sr-only">
                Email address for Omniholic updates
              </label>
              <input style={{ minWidth: 0 }}
                id="newsletter-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="h-10 flex-1 rounded-full border border-line-strong bg-surface px-4 text-sm text-fg placeholder:text-fg-muted focus-visible:border-accent"
              />
              <button
                type="submit"
                disabled={busy}
                className="h-10 rounded-full bg-action px-5 text-xs font-semibold text-action-fg hover:opacity-90 disabled:opacity-50 cursor-pointer transition-opacity"
              >
                {busy ? "Saving…" : "Notify Me"}
              </button>
            </form>

            <div className="mt-6 flex flex-wrap items-center gap-2 text-[11px] text-fg-muted">
              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1">
                <Lock className="h-3 w-3 text-success" aria-hidden="true" />
                AES-256 Vault
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1">
                <CreditCard className="h-3 w-3 text-accent" aria-hidden="true" />
                Razorpay Ready
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1">
                <ShieldCheck className="h-3 w-3 text-fg" aria-hidden="true" />
                UPI · Cards · Net Banking
              </span>
            </div>
          </div>

          <div>
            <h3 className="text-[12px] font-semibold tracking-tight text-fg">Store</h3>
            <ul className="mt-3.5 space-y-2.5 text-[13px] text-fg-muted">
              <li><Link href="/shop" className="hover:text-fg transition-colors">All Products</Link></li>
              <li><Link href="/shop?category=ai-assistants" className="hover:text-fg transition-colors">AI Assistants</Link></li>
              <li><Link href="/api-marketplace" className="hover:text-fg transition-colors">API Marketplace</Link></li>
              <li><Link href="/shop?category=video-creative" className="hover:text-fg transition-colors">Video &amp; Creative</Link></li>
              <li><Link href="/shop?category=productivity" className="hover:text-fg transition-colors">Productivity</Link></li>
              <li><Link href="/offers" className="hover:text-fg transition-colors">Offers &amp; Coupons</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-[12px] font-semibold tracking-tight text-fg">Omniholic</h3>
            <ul className="mt-3.5 space-y-2.5 text-[13px] text-fg-muted">
              <li><Link href="/about" className="hover:text-fg transition-colors">About Omniholic</Link></li>
              <li><Link href="/contact" className="hover:text-fg transition-colors">Contact</Link></li>
              <li><Link href="/faq" className="hover:text-fg transition-colors">FAQ</Link></li>
              <li><Link href="/support" className="hover:text-fg transition-colors">Support Center</Link></li>
              <li><Link href="/account" className="hover:text-fg transition-colors">Account Portal</Link></li>
              <li><Link href="/admin/login" className="hover:text-fg transition-colors">Admin Console</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-[12px] font-semibold tracking-tight text-fg">Legal &amp; Policies</h3>
            <ul className="mt-3.5 space-y-2.5 text-[13px] text-fg-muted">
              <li><Link href="/policies/privacy" className="hover:text-fg transition-colors">Privacy Policy</Link></li>
              <li><Link href="/policies/terms" className="hover:text-fg transition-colors">Terms of Service</Link></li>
              <li><Link href="/policies/refund" className="hover:text-fg transition-colors">Refund Policy</Link></li>
              <li><Link href="/policies/cancellation" className="hover:text-fg transition-colors">Cancellation Policy</Link></li>
              <li><Link href="/policies/delivery" className="hover:text-fg transition-colors">Delivery Policy</Link></li>
              <li><Link href="/policies/license-terms" className="hover:text-fg transition-colors">License &amp; Warranty</Link></li>
              <li><Link href="/policies/api-usage" className="hover:text-fg transition-colors">API Usage Policy</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col justify-between gap-4 border-t border-line pt-6 text-[12px] text-fg-muted sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} OMNIHOLIC (Omniholic.com). Independent digital marketplace — all third-party trademarks belong to their respective owners and do not imply official affiliation.
          </p>
          <p className="whitespace-nowrap">Authorized licenses · Clear warranties</p>
        </div>
      </div>
    </footer>
  );
}
