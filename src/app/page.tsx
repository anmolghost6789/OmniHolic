import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  ShieldCheck,
  Zap,
  Globe,
  Lock,
  Layers,
  CheckCircle2,
  ChevronDown,
  Terminal,
  MessageCircle,
  CreditCard,
  Sparkles,
  Clapperboard,
  PenTool,
  Briefcase,
  FileText,
  Shield,
  Play,
  BookOpen,
  Cpu,
  Box,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard } from "@/components/product-card";
import { BrandMark } from "@/components/brand-mark";
import { FadeIn, StaggerGroup, StaggerItem } from "@/components/motion";
import { getStoreSetting, listCategories, listProducts } from "@/lib/services/catalogue";
import { getSqliteDb } from "@/lib/db/sqlite";
import type { Product } from "@/lib/types";

export const dynamic = "force-dynamic";

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Sparkles,
  Terminal,
  Clapperboard,
  PenTool,
  Briefcase,
  FileText,
  Shield,
  Play,
  BookOpen,
  Cpu,
  Box,
};

function ProductSection({
  id,
  eyebrow,
  title,
  description,
  products,
  viewAllHref,
  tinted = false,
}: {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  products: Product[];
  viewAllHref: string;
  tinted?: boolean;
}) {
  if (products.length === 0) return null;
  return (
    <section
      id={id}
      className={tinted ? "border-t border-line/70 bg-subtle/70 py-20" : "border-t border-line/70 bg-canvas py-20"}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <FadeIn className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-accent">{eyebrow}</p>
            <h2 className="mt-1.5 font-display text-3xl font-bold tracking-[-0.024em] text-fg sm:text-[2.125rem]">
              {title}
            </h2>
            <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-fg-muted">{description}</p>
          </div>
          <Link
            href={viewAllHref}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline underline-offset-4 whitespace-nowrap"
          >
            View collection
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </FadeIn>

        <StaggerGroup className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((p) => (
            <StaggerItem key={p.id} className="h-full">
              <ProductCard product={p} />
            </StaggerItem>
          ))}
        </StaggerGroup>
      </div>
    </section>
  );
}

const FAQS = [
  {
    q: "How are products sourced on Omniholic.com?",
    a: "Listings on OMNIHOLIC are structured for authorized reseller channels, official prepaid vouchers, legitimate retail keys, or BYOK/approved API distribution. We never sell shared logins, cracked software, or unauthorized education licenses.",
  },
  {
    q: "What warranty and buyer protection apply to orders?",
    a: "Each product variant explicitly displays its term duration, renewal type, region, activation method, and warranty coverage before checkout. Orders awaiting manual activation can be cancelled for a full refund prior to activation, and verified duplicate charges are refunded after review.",
  },
  {
    q: "How quickly will I receive my digital order?",
    a: "Stocked voucher pools and BYOK developer kits deliver automatically inside your OMNIHOLIC account portal once payment verification completes. Official account-assigned plans enter assisted fulfilment with transparent status updates.",
  },
  {
    q: "Are both INR and USD supported?",
    a: "Yes. Switch between INR ₹ and USD $ anytime in the header. Every order locks the currency and exchange rate transparently before payment.",
  },
  {
    q: "Will OMNIHOLIC ever ask for my password or OTP?",
    a: "Never. We never request email passwords, OTPs, UPI PINs, or full card numbers via email or live chat.",
  },
];

export default function HomePage() {
  const announcement = getStoreSetting("announcement_bar", {
    enabled: true,
    message: "OMNIHOLIC — Licensed software, AI tools, and developer APIs in INR & USD.",
    link: "/shop",
  });
  const categories = listCategories();
  const featured = listProducts({ featured: true, limit: 4 });
  const apiTools = listProducts({ categorySlug: "ai-api-marketplace", limit: 4 });
  const offers = listProducts({ specialOffer: true, limit: 4 });

  // Only genuine fulfilled-purchase reviews — zero fabricated testimonials
  const verifiedReviews = getSqliteDb()
    .prepare(
      `SELECT r.id, r.rating, r.title, r.body, r.created_at, u.full_name, p.name AS product_name
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       JOIN products p ON p.id = r.product_id
       WHERE r.is_published = 1 AND r.verified_purchase = 1
       ORDER BY r.created_at DESC LIMIT 6`
    )
    .all();

  const keys = [
    ["Notion", "notion", "notion-plus"],
    ["Spotify", "spotify", "spotify-gift-voucher"],
    ["Figma", "figma", "figma-professional"],
    ["Claude", "anthropic", "claude-pro-plans"],
    ["Gemini", "googlegemini", "google-ai-gemini-plans"],
    ["Netflix", "netflix", "netflix-official-gift-card"],
    ["Perplexity", "perplexity", "perplexity-pro"],
  ];

  return (
    <div className="flex min-h-screen flex-col storefront">
      <SiteHeader announcement={announcement} />

      <main className="flex-1">
        <section className="showroom">
          <div>
            <p className="kicker"><Layers size={16}/> Digital marketplace</p>
            <h1>Premium tools.<br/><span>One place.</span></h1>
            <p className="intro">Find licensed software, AI subscriptions and developer APIs. Compare plans and pay in INR or USD.</p>
            <div className="actions">
              <Link href="/shop">Shop all products <ArrowRight size={18}/></Link>
              <Link href="/shop?category=ai-assistants"><Sparkles size={17}/>Explore AI tools</Link>
            </div>
          </div>
          <div className="constellation">
            {keys.map(([brand, slug, product]) => (
              <Link key={slug} href={"/products/" + product} aria-label={brand} title={brand}>
                <BrandMark slug={slug} brand={brand}/>
              </Link>
            ))}
          </div>
        </section>
        <section className="border-b border-line/70 bg-surface py-6">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 sm:px-6 md:grid-cols-3 lg:grid-cols-6 lg:px-8">
            {[
              { icon: CreditCard, label: "Razorpay Ready", sub: "UPI, Cards & Net Banking" },
              { icon: Lock, label: "AES-256 Vault", sub: "Encrypted license storage" },
              { icon: ShieldCheck, label: "Clear Warranties", sub: "Per-plan terms upfront" },
              { icon: CheckCircle2, label: "No Shared Logins", sub: "Authorized licenses only" },
              { icon: Globe, label: "INR & USD", sub: "Locked rate at checkout" },
              { icon: MessageCircle, label: "Live Support", sub: "English & Hindi help" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-subtle text-fg">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-fg">{item.label}</div>
                    <div className="truncate text-[11px] text-fg-muted">{item.sub}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        <ProductSection
          id="featured"
          eyebrow="Featured"
          title="Featured products"
          description="Curated subscriptions, creative suites, and developer toolkits with live inventory."
          products={featured}
          viewAllHref="/shop?sort=featured"
          tinted
        />
        <section className="bg-canvas py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <FadeIn className="mb-10 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-accent">
                  Categories
                </p>
                <h2 className="mt-1.5 font-display text-3xl font-bold tracking-[-0.024em] text-fg">
                  Shop by category
                </h2>
              </div>
              <Link href="/shop" className="text-sm font-medium text-accent hover:underline underline-offset-4">
                Browse full catalog →
              </Link>
            </FadeIn>

            <StaggerGroup className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
              {categories.map((cat) => {
                const Icon = CATEGORY_ICONS[cat.icon_name] || Box;
                return (
                  <StaggerItem key={cat.id}>
                    <Link
                      href={`/shop?category=${cat.slug}`}
                      className="omniholic-card flex h-full flex-col justify-between rounded-2xl border border-line bg-subtle/60 p-5 hover:bg-surface"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface text-fg shadow-xs border border-line/70">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="font-mono text-[11px] text-fg-muted tabular-nums">
                          {cat.product_count ?? 0} {cat.product_count === 1 ? "plan" : "plans"}
                        </span>
                      </div>
                      <div className="mt-4">
                        <h3 className="font-display text-[14px] font-semibold text-fg">{cat.name}</h3>
                        <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-fg-muted">
                          {cat.description}
                        </p>
                      </div>
                    </Link>
                  </StaggerItem>
                );
              })}
            </StaggerGroup>
          </div>
        </section>
        <ProductSection
          id="api-tools"
          eyebrow="Developers"
          title="API Marketplace & BYOK."
          description="Scoped hashed keys, rate-limit guardrails, and Bring Your Own Key workflows."
          products={apiTools}
          viewAllHref="/api-marketplace"
        />
        <ProductSection
          id="offers"
          eyebrow="Offers"
          title="Current offers"
          description="Transparent annual billing tiers and active promotional listings — no fake markups."
          products={offers}
          viewAllHref="/offers"
        />

        {/* HOW IT WORKS */}
        <section className="border-t border-line/70 bg-canvas py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <FadeIn className="max-w-xl">
              <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-accent">How It Works</p>
              <h2 className="mt-1.5 font-display text-3xl font-bold tracking-[-0.024em] text-fg">
                Four simple steps.
              </h2>
            </FadeIn>
            <StaggerGroup className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-4">
              {[
                { step: "01", title: "Pick your plan", desc: "Compare duration, seats, region, and INR or USD pricing side by side." },
                { step: "02", title: "Verified checkout", desc: "Discounts, tax, and exchange rates are calculated securely on the server." },
                { step: "03", title: "Signed confirmation", desc: "Payment gateway signatures verify capture before stock is deducted." },
                { step: "04", title: "Delivered to portal", desc: "Retrieve encrypted vouchers or follow assisted activation inside your account." },
              ].map((item) => (
                <StaggerItem key={item.step}>
                  <div className="rounded-2xl border border-line bg-subtle/60 p-6 h-full">
                    <div className="font-mono text-xs font-semibold text-accent">{item.step}</div>
                    <h3 className="mt-3 font-display text-base font-semibold text-fg">{item.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{item.desc}</p>
                  </div>
                </StaggerItem>
              ))}
            </StaggerGroup>
          </div>
        </section>

        {/* VERIFIED CUSTOMER REVIEWS (Zero fake reviews) */}
        <section className="border-t border-line/70 bg-subtle py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <FadeIn className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-accent">Integrity</p>
                <h2 className="mt-1.5 font-display text-3xl font-bold tracking-[-0.024em] text-fg">
                  Verified customer reviews.
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs text-fg-muted">
                <Zap className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Accepted only after fulfilled purchases
              </span>
            </FadeIn>

            {verifiedReviews.length === 0 ? (
              <FadeIn className="mt-8 rounded-3xl border border-line bg-surface p-10 text-center shadow-xs">
                <p className="font-display text-base font-semibold text-fg">No verified reviews published yet</p>
                <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-fg-muted">
                  OMNIHOLIC never displays fabricated testimonials, stock ratings, or unverified claims. Reviews from real buyers appear here automatically once orders are fulfilled.
                </p>
              </FadeIn>
            ) : (
              <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
                {verifiedReviews.map((r) => (
                  <div key={String(r.id)} className="omniholic-card rounded-2xl border border-line bg-surface p-6">
                    <div className="flex items-center justify-between text-xs text-fg-muted">
                      <span className="font-semibold text-fg">{String(r.rating)} / 5</span>
                      <span className="rounded-full bg-success-bg px-2 py-0.5 text-[11px] font-medium text-success">
                        Verified Purchase
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-sm font-semibold text-fg">{String(r.title)}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-fg-secondary">{String(r.body)}</p>
                    <div className="mt-4 text-xs text-fg-muted">
                      {String(r.full_name)} · {String(r.product_name)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* FAQ */}
        <section className="border-t border-line/70 bg-canvas py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <FadeIn className="text-center">
              <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-accent">Questions</p>
              <h2 className="mt-1.5 font-display text-3xl font-bold tracking-[-0.024em] text-fg">
                Frequently asked.
              </h2>
            </FadeIn>
            <FadeIn className="mt-10 divide-y divide-line overflow-hidden rounded-3xl border border-line bg-subtle/40 shadow-xs">
              {FAQS.map((item) => (
                <details key={item.q} className="group px-6 py-5 transition-colors open:bg-surface">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold text-fg">
                    {item.q}
                    <ChevronDown className="h-4 w-4 shrink-0 text-fg-muted transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-fg-secondary">{item.a}</p>
                </details>
              ))}
            </FadeIn>
            <div className="mt-7 text-center">
              <Link href="/faq" className="text-sm font-medium text-accent hover:underline underline-offset-4">
                Read all FAQs →
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
