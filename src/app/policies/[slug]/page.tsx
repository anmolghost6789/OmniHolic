import React from "react";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

const POLICIES: Record<string, { title: string; updated: string; sections: Array<{ heading: string; body: string }> }> = {
  privacy: {
    title: "Privacy Policy",
    updated: "December 2026",
    sections: [
      { heading: "Data We Collect", body: "We collect account email, name, order records, payment gateway reference IDs (never raw card numbers or UPI PINs), support tickets, and saved currency/theme preferences." },
      { heading: "Data Protection", body: "Passwords are hashed with salted scrypt. Sensitive digital license records and MFA secrets are encrypted at rest with AES-256-GCM. Customers can only access their own records." },
      { heading: "Third-Party Processors", body: "Payments are handled by configured gateway providers such as Razorpay. Transactional emails are delivered via configured email providers (e.g., Resend). Minimal order status alerts may be sent to our private admin Telegram bot without passwords, keys, or secrets." },
    ],
  },
  terms: {
    title: "Terms & Conditions",
    updated: "December 2026",
    sections: [
      { heading: "Independent Seller Disclosure", body: "OMNIHOLIC (Omniholic.com) operates as an independent digital product marketplace unless an explicit official partnership is stated. Third-party trademarks belong to their respective owners." },
      { heading: "Pricing & Accuracy", body: "All prices, discounts, coupons, and currency conversions are calculated server-side. We never silently alter the payable amount at checkout." },
      { heading: "Prohibited Use", body: "Customers may not abuse API quotas, attempt unauthorized access, or resell delivered licenses outside permitted vendor terms." },
    ],
  },
  refund: {
    title: "Refund Policy",
    updated: "December 2026",
    sections: [
      { heading: "Eligible Refunds", body: "Orders awaiting manual fulfilment that have not yet been activated may be cancelled for a full refund. Duplicate verified gateway charges are refunded after review." },
      { heading: "Non-Refundable Digital Codes", body: "Once an authorized voucher code, gift card, or retail license key has been delivered/revealed, it cannot be returned unless verified defective or invalid on first redemption." },
      { heading: "Review & Processing", body: "All refund requests require human administrator review and approval. Approved refunds are sent back to the original payment method (typically 5–7 business days depending on bank)." },
    ],
  },
  cancellation: {
    title: "Cancellation Policy",
    updated: "December 2026",
    sections: [
      { heading: "Before Activation", body: "You may request cancellation of pending or unactivated manual fulfilment orders through Account → Orders or Support Tickets. Inventory is automatically restored upon approved cancellation." },
      { heading: "After Fulfilment", body: "Fulfilled digital deliveries cannot be cancelled after official redemption or issuance." },
    ],
  },
  delivery: {
    title: "Electronic Digital Delivery Policy",
    updated: "December 2026",
    sections: [
      { heading: "Automatic Fulfilment", body: "Available license pool vouchers and BYOK API workspace kits are fulfilled automatically inside your Account → Orders dashboard immediately after verified payment capture." },
      { heading: "Manual Fulfilment", body: "Account-assigned plans move to Processing upon verified payment. Delivery timelines are listed on each product variant card. Status updates arrive by email and dashboard notification." },
    ],
  },
  "license-terms": {
    title: "License & Subscription Terms",
    updated: "December 2026",
    sections: [
      { heading: "Authorized Licensing Only", body: "Every product is intended to be supplied via authorized reseller channels, official vouchers, retail keys, or BYOK software integrations. We never offer shared-login slots or unauthorized educational licenses." },
      { heading: "Region & Duration", body: "Check the selected variant's Region, Authorized Seats, Duration, Renewal Type, and Warranty Terms prior to purchase. Most plans use manual renewal rather than surprise auto-debits." },
    ],
  },
  "api-usage": {
    title: "API Usage Policy",
    updated: "December 2026",
    sections: [
      { heading: "BYOK & Scoped Credentials", body: "Where partner delegation is unavailable, OMNIHOLIC provides Bring Your Own Key (BYOK) tooling. Upstream provider master API keys are never exposed in client-side code." },
      { heading: "Rate Limits & Abuse Prevention", body: "Issued tokens enforce SHA-256 hashed storage, configurable RPM limits, spend caps, quota ceilings, and instant revocation/rotation in Account → API Keys." },
    ],
  },
};

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const policy = POLICIES[slug];
  if (!policy) notFound();

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1 mx-auto w-full max-w-3xl px-4 py-14 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">Policy · Updated {policy.updated}</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-fg">{policy.title}</h1>
        <div className="mt-8 space-y-6">
          {policy.sections.map((s) => (
            <section key={s.heading} className="rounded-xl border border-line bg-surface p-6">
              <h2 className="font-display text-base font-semibold text-fg">{s.heading}</h2>
              <p className="mt-2 text-sm leading-relaxed text-fg-secondary">{s.body}</p>
            </section>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
