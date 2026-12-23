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
  Award,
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
import { Button } from "@/components/ui/button";
import { FadeIn, HeroParallaxStage, ParallaxGlow, StaggerGroup, StaggerItem } from "@/components/motion";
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
  const bestSellers = listProducts({ bestSeller: true, limit: 4 });
  const aiTools = listProducts({ categorySlug: "ai-assistants", limit: 4 });
  const videoTools = listProducts({ categorySlug: "video-creative", limit: 4 });
  const designTools = listProducts({ categorySlug: "design-software", limit: 4 });
  const productivityTools = listProducts({ categorySlug: "productivity", limit: 4 });
  const streamingTools = listProducts({ categorySlug: "streaming", limit: 4 });
  const apiTools = listProducts({ categorySlug: "ai-api-marketplace", limit: 4 });
  const newArrivals = listProducts({ newArrival: true, limit: 4 });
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

  const showcaseBrands = [
    { brand: "Google Gemini", slug: "googlegemini", label: "AI Assistants", tag: "Monthly & Annual" },
    { brand: "Anthropic", slug: "anthropic", label: "Claude Plans", tag: "Authorized Seat" },
    { brand: "Figma", slug: "figma", label: "Design Seats", tag: "Pro Workspace" },
    { brand: "Notion", slug: "notion", label: "Productivity", tag: "Plus Annual" },
    { brand: "ElevenLabs", slug: "elevenlabs", label: "Voice API", tag: "BYOK Ready" },
    { brand: "Perplexity", slug: "perplexity", label: "Search AI", tag: "Official Voucher" },
    { brand: "NordVPN", slug: "nordvpn", label: "Security", tag: "Retail Code" },
    { brand: "Spotify", slug: "spotify", label: "Entertainment", tag: "Prepaid Gift" },
    { brand: "Autodesk", slug: "autodesk", label: "Engineering", tag: "Commercial" },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <SiteHeader announcement={announcement} />

      <main className="flex-1">
        {/* HERO SECTION — Apple-inspired airy centered showcase with subtle parallax */}
        <section className="omniholic-hero-mesh relative overflow-hidden border-b border-line/60">
          <ParallaxGlow className="left-1/2 top-12 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-gradient-to-r from-[#0071E3]/10 via-[#5E5CE6]/8 to-[#38BDF8]/10 blur-3xl" />

          <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-16 sm:px-6 sm:pb-28 sm:pt-24 lg:px-8">
            <FadeIn className="mx-auto max-w-3xl text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/85 px-3.5 py-1 text-[12px] font-medium text-fg-secondary shadow-xs backdrop-blur-md">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
                Omniholic.com · Independent Digital Marketplace
              </div>

              <h1 className="mt-6 font-display text-4xl font-bold leading-[1.06] tracking-[-0.032em] text-fg sm:text-6xl lg:text-[4.25rem]">
                Digital software,
                <br />
                <span className="bg-gradient-to-r from-[#1D1D1F] via-[#0071E3] to-[#5E5CE6] bg-clip-text text-transparent dark:from-[#F5F5F7] dark:via-[#2997FF] dark:to-[#9E9BFF]">
                  remarkably refined.
                </span>
              </h1>

              <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-fg-secondary sm:text-[1.1875rem]">
                OMNIHOLIC brings licensed software subscriptions, AI tools, creative applications, prepaid vouchers, and BYOK developer APIs into one calm, transparent store.
              </p>

              <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
                <Link href="/shop">
                  <Button variant="accent" size="lg">
                    Shop All Products
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
                <Link href="/shop?category=ai-assistants">
                  <Button variant="outline" size="lg">
                    Explore AI Tools
                  </Button>
                </Link>
              </div>
            </FadeIn>

            {/* Parallax Bento Brand Showcase */}
            <HeroParallaxStage className="mx-auto mt-16 max-w-5xl">
              <div className="rounded-3xl border border-line/80 bg-surface/80 p-4 shadow-[0_24px_64px_-24px_rgba(0,0,0,0.12)] backdrop-blur-xl sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="text-xs font-semibold tracking-tight text-fg">
                    Curated software ecosystem on Omniholic.com
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-fg-muted">
                    <span className="font-mono">{categories.length} categories</span>
                    <span>·</span>
                    <span>INR &amp; USD</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-9">
                  {showcaseBrands.map((b) => (
                    <Link
                      key={b.brand}
                      href={`/shop?q=${encodeURIComponent(b.brand.split(" ")[0])}`}
                      className="group flex flex-col items-center rounded-2xl border border-line/80 bg-subtle/70 px-2.5 py-4 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface hover:shadow-md"
                    >
                      <BrandMark
                        slug={b.slug}
                        brand={b.brand}
                        size="md"
                        className="rounded-xl bg-surface shadow-xs group-hover:scale-105 transition-transform"
                      />
                      <div className="mt-2.5 w-full truncate text-[12px] font-semibold text-fg">
                        {b.brand}
                      </div>
                      <div className="mt-0.5 w-full truncate text-[10px] text-fg-muted">
                        {b.tag}
                      </div>
                    </Link>
                  ))}
                </div>

                <p className="mt-4 px-1 text-center text-[11px] text-fg-muted">
                  Third-party brand marks are displayed strictly for product identification and belong to their respective owners.
                </p>
              </div>
            </HeroParallaxStage>
          </div>
        </section>

        {/* SECURE PAYMENT & TRUST STRIP */}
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

        {/* CATEGORY BENTO GRID */}
        <section className="bg-canvas py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <FadeIn className="mb-10 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-accent">
                  Categories
                </p>
                <h2 className="mt-1.5 font-display text-3xl font-bold tracking-[-0.024em] text-fg">
                  Explore by discipline.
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
                          {cat.product_count ?? 0} plans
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

        {/* CURATED MARKETPLACE SECTIONS */}
        <ProductSection
          id="featured"
          eyebrow="Featured"
          title="Popular essentials."
          description="Curated subscriptions, creative suites, and developer toolkits with live inventory."
          products={featured}
          viewAllHref="/shop?sort=featured"
          tinted
        />
        <ProductSection
          id="ai-tools"
          eyebrow="AI Assistants"
          title="Intelligence for everyday work."
          description="Individual and team AI subscriptions provisioned cleanly on your own account."
          products={aiTools}
          viewAllHref="/shop?category=ai-assistants"
        />
        <ProductSection
          id="video-tools"
          eyebrow="Video & Creative"
          title="Made for editors and studios."
          description="Official creative video editors and licensed generative media subscriptions."
          products={videoTools}
          viewAllHref="/shop?category=video-creative"
          tinted
        />
        <ProductSection
          id="design-tools"
          eyebrow="Design"
          title="Tools for visual craft."
          description="Collaborative UI/UX seats and brand design plans."
          products={designTools}
          viewAllHref="/shop?category=design-software"
        />
        <ProductSection
          id="productivity"
          eyebrow="Productivity"
          title="Calm, connected workspaces."
          description="Cloud office suites, notes, and team software with clear term tracking."
          products={productivityTools}
          viewAllHref="/shop?category=productivity"
          tinted
        />
        <ProductSection
          id="api-tools"
          eyebrow="Developers"
          title="API Marketplace & BYOK."
          description="Scoped hashed keys, rate-limit guardrails, and Bring Your Own Key workflows."
          products={apiTools}
          viewAllHref="/api-marketplace"
        />
        <ProductSection
          id="streaming"
          eyebrow="Entertainment"
          title="Official prepaid vouchers."
          description="Genuine regional gift cards applied to your own account — zero shared login slots."
          products={streamingTools}
          viewAllHref="/shop?category=streaming"
          tinted
        />
        <ProductSection
          id="best-sellers"
          eyebrow="Highlights"
          title="Frequently chosen."
          description="Core digital software plans across creative, developer, and business categories."
          products={bestSellers}
          viewAllHref="/shop?sort=popular"
        />
        <ProductSection
          id="new-arrivals"
          eyebrow="Latest"
          title="Recently added."
          description="Newest licensed plans and developer toolkit releases on Omniholic.com."
          products={newArrivals}
          viewAllHref="/shop?sort=newest"
          tinted
        />
        <ProductSection
          id="offers"
          eyebrow="Offers"
          title="Verifiable savings."
          description="Transparent annual billing tiers and active promotional listings — no fake markups."
          products={offers}
          viewAllHref="/offers"
        />

        {/* WARRANTY, SECURITY & TRUST SECTION */}
        <section className="border-t border-line/70 bg-subtle py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <FadeIn className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-accent">
                  Built on Clarity
                </p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-[-0.025em] text-fg sm:text-4xl">
                  Transparency in every checkout.
                </h2>
                <p className="mt-4 text-[15px] leading-relaxed text-fg-secondary">
                  Every listing on Omniholic.com discloses its exact license type, region, activation method, delivery speed, and warranty coverage before you pay. We never hide auto-renewals, credential sharing, or currency surcharges.
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Link href="/policies/license-terms">
                    <Button variant="primary" size="md">
                      Read License &amp; Warranty Terms
                    </Button>
                  </Link>
                  <Link href="/support">
                    <Button variant="outline" size="md">
                      Contact Support
                    </Button>
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
                {[
                  { icon: Award, title: "Per-Plan Warranty", desc: "Support coverage matches the stated subscription term on each variant card." },
                  { icon: Lock, title: "Encrypted License Vault", desc: "Voucher codes are encrypted with AES-256-GCM at rest and unlocked only for the buyer." },
                  { icon: Layers, title: "Idempotent Payments", desc: "Server-side signature & webhook verification prevents duplicate charges or double delivery." },
                  { icon: Terminal, title: "Scoped API Security", desc: "BYOK-first integrations with SHA-256 hashed tokens, RPM limits, and instant revocation." },
                ].map((f) => {
                  const Icon = f.icon;
                  return (
                    <div key={f.title} className="omniholic-card rounded-2xl border border-line bg-surface p-6">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-info-bg text-accent">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <h3 className="mt-4 font-display text-base font-semibold text-fg">{f.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{f.desc}</p>
                    </div>
                  );
                })}
              </div>
            </FadeIn>
          </div>
        </section>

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
