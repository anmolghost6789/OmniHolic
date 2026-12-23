import React from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ChevronDown } from "lucide-react";

export const metadata = { title: "Frequently Asked Questions" };

const ITEMS = [
  { q: "Is OMNIHOLIC officially affiliated with OpenAI, Adobe, Microsoft, or Google?", a: "No. OMNIHOLIC (Omniholic.com) operates as an independent digital marketplace unless an official partnership is explicitly disclosed. All trademarks belong to their respective owners." },
  { q: "Are shared login accounts or fake education licenses sold?", a: "Never. Every listing must correspond to an authorized reseller agreement, official prepaid voucher, legitimate retail license, or BYOK/approved API integration." },
  { q: "How does automatic vs manual fulfilment work?", a: "Automatic items (pre-stocked encrypted vouchers/license pools and BYOK API kits) deliver right after verified payment capture. Manual activation items enter our Processing queue for authorized provisioning on your own email account." },
  { q: "Why does INR show at checkout when I selected USD?", a: "If your connected merchant account is only approved for INR transactions, OMNIHOLIC transparently discloses the exact USD-to-INR exchange rate and final INR charge before payment." },
  { q: "What happens if my payment fails or gets debited without confirmation?", a: "Do not pay again right away. Payment webhooks update orders idempotently. If status stays Pending Payment after 15 minutes, use Omniholic Support chat or open a ticket with your Order Number." },
  { q: "Can I get a refund?", a: "Unactivated orders awaiting manual fulfilment are eligible for cancellation and refund review. Redeemed digital codes cannot be returned unless verified defective upon delivery. All refunds require human admin review." },
];

export default function FaqPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1 mx-auto w-full max-w-3xl px-4 py-14 sm:px-6">
        <p className="section-label">Help center</p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-fg">Frequently Asked Questions</h1>
        <div className="mt-8 divide-y divide-line rounded-xl border border-line bg-surface">
          {ITEMS.map((item) => (
            <details key={item.q} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-fg">
                {item.q}
                <ChevronDown className="h-4 w-4 shrink-0 text-fg-muted transition-transform group-open:rotate-180" />
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-fg-secondary">{item.a}</p>
            </details>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
