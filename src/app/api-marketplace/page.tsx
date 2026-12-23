import React from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard } from "@/components/product-card";
import { Card } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { listProducts } from "@/lib/services/catalogue";
import { KeyRound, ShieldAlert, Activity, BookOpen } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "AI API Marketplace",
  description: "BYOK-compliant developer API kits, scoped token monitoring, and authorized partner quotas.",
};

export default function ApiMarketplacePage() {
  const products = listProducts({ categorySlug: "ai-api-marketplace" });

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">
        <section className="border-b border-line bg-subtle py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">Category B · Developers</p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-fg sm:text-4xl">
              AI API Marketplace &amp; BYOK Hub
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-fg-secondary">
              Integrate OpenAI, Google Gemini, Anthropic, Groq, and ElevenLabs using legitimate Bring Your Own Key (BYOK) workflows or approved partner quota allocations. Master provider keys are never stored in browser code or resold without authorization.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/account?tab=api">
                <Button>Open API Usage Dashboard</Button>
              </Link>
              <Link href="/policies/api-usage">
                <Button variant="outline">Read API Usage Policy</Button>
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: KeyRound, title: "Hashed Scoped Keys", desc: "Plaintext tokens shown once; SHA-256 hashes persisted with instant revocation." },
              { icon: Activity, title: "Usage & Spend Limits", desc: "Configurable RPM throttling, monthly unit quotas, and error logging." },
              { icon: ShieldAlert, title: "BYOK First", desc: "Attach your own official provider key where reseller delegation is unavailable." },
              { icon: BookOpen, title: "Official Documentation", desc: "Direct links to each provider's authentic setup docs and compliance policies." },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="p-4">
                  <Icon className="h-4 w-4 text-accent" aria-hidden="true" />
                  <h2 className="mt-2 font-display text-sm font-semibold text-fg">{item.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-fg-muted">{item.desc}</p>
                </Card>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
