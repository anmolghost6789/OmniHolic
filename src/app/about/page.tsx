import React from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Card } from "@/components/ui/primitives";
import { ShieldCheck, Lock, Globe } from "lucide-react";

export const metadata = { title: "About OMNIHOLIC" };

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1 mx-auto w-full max-w-4xl px-4 py-14 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-accent">About Omniholic.com</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.025em] text-fg sm:text-5xl">
          Software commerce, built on clarity.
        </h1>
        <p className="mt-5 text-base leading-relaxed text-fg-secondary">
          OMNIHOLIC (Omniholic.com) is an independent digital marketplace built for transparent software subscriptions, official prepaid vouchers, and BYOK developer API toolkits priced in INR and USD.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-fg-muted">
          We operate strictly as an independent seller unless an official brand partnership is explicitly disclosed for a specific SKU. We never resell unauthorized account-sharing slots, fake education keys, or stolen credentials.
        </p>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            { icon: ShieldCheck, title: "Legitimate Sourcing", desc: "Products map to authorized reseller agreements, official vouchers, or BYOK integrations." },
            { icon: Lock, title: "Security First", desc: "AES-256-GCM license encryption, scrypt password hashing, TOTP admin MFA, and audit logs." },
            { icon: Globe, title: "Clear Currency", desc: "Explicit INR and USD pricing with exchange rates recorded on every order." },
          ].map((c) => {
            const Icon = c.icon;
            return (
              <Card key={c.title} className="p-5">
                <Icon className="h-5 w-5 text-fg" aria-hidden="true" />
                <h2 className="mt-3 font-display text-sm font-semibold text-fg">{c.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-fg-muted">{c.desc}</p>
              </Card>
            );
          })}
        </div>

        <div className="mt-10 text-sm text-fg-secondary">
          Questions? Visit <Link href="/support" className="underline">Customer Support</Link> or review our{" "}
          <Link href="/policies/license-terms" className="underline">License &amp; Subscription Terms</Link>.
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
