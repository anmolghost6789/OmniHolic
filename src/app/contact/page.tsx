import React from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Card } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Contact Us" };

export default function ContactPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1 mx-auto w-full max-w-4xl px-4 py-14 sm:px-6">
        <p className="section-label">Get in touch</p>
            <h1 className="font-display text-3xl font-bold tracking-[-0.025em] text-fg">Contact OMNIHOLIC</h1>
        <p className="mt-2 text-sm text-fg-muted">
          For order lookup, payment verification, authorized activation support, or compliance inquiries, reach us through our tracked channels.
        </p>
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Card className="p-6">
            <h2 className="font-display text-base font-semibold text-fg">Tracked Support Tickets</h2>
            <p className="mt-1.5 text-sm text-fg-secondary">
              Best for order-specific questions, refunds, and manual activation follow-ups.
            </p>
            <Link href="/support" className="mt-4 inline-block"><Button>Open Support Center</Button></Link>
          </Card>
          <Card className="p-6">
            <h2 className="font-display text-base font-semibold text-fg">Business &amp; Licensing</h2>
            <p className="mt-1.5 text-sm text-fg-secondary">
              For authorized supplier onboarding or trademark notices, use the reply-to contact configured in store settings.
            </p>
            <p className="mt-3 font-mono text-xs text-fg-muted">
              {process.env.EMAIL_REPLY_TO || "support@omniholic.com"}
            </p>
          </Card>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
