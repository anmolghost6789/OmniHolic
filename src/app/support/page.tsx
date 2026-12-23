"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ShieldCheck, Mail, MessageSquare, Send } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Card, Input, Select, Textarea } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useStore } from "@/components/providers";

export default function SupportPage() {
  const { user, toast } = useStore();
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("general");
  const [orderNumber, setOrderNumber] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [ticketNumber, setTicketNumber] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/support/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          category,
          orderNumber: orderNumber || undefined,
          guestEmail: user ? undefined : guestEmail,
          message,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setTicketNumber(data.ticketNumber);
        setSubject("");
        setOrderNumber("");
        setMessage("");
        toast(`Ticket ${data.ticketNumber} created`, "success");
      } else {
        toast(data.error || "Could not submit ticket", "error");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">Help Center</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-fg">
            Customer Support &amp; Tickets
          </h1>
          <p className="mt-2 text-sm text-fg-secondary">
            Start with the floating <strong>Omniholic Support</strong> chat widget (English &amp; Hindi) for instant order lookups, or submit a ticket below. Never share passwords, OTPs, or payment card details.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <Card className="p-6 lg:col-span-7">
            <h2 className="font-display text-lg font-semibold text-fg">Open a Support Ticket</h2>
            {ticketNumber ? (
              <div className="mt-4 rounded-xl border border-success/40 bg-success-bg p-5 text-sm">
                <div className="font-semibold text-success">Ticket submitted successfully</div>
                <p className="mt-1 text-fg">
                  Reference number: <strong className="font-mono">{ticketNumber}</strong>
                </p>
                <p className="mt-2 text-xs text-fg-secondary">
                  Our support team has been alerted. Signed-in customers can track replies under{" "}
                  <Link href="/account?tab=tickets" className="underline">Account → Support Tickets</Link>.
                </p>
                <Button variant="outline" size="sm" className="mt-4" onClick={() => setTicketNumber(null)}>
                  Submit another ticket
                </Button>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-4 space-y-4">
                {!user && (
                  <div>
                    <label htmlFor="sp-email" className="mb-1 block text-xs font-medium text-fg">Your Email</label>
                    <Input id="sp-email" type="email" required value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} placeholder="you@domain.com" />
                  </div>
                )}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="sp-cat" className="mb-1 block text-xs font-medium text-fg">Issue Category</label>
                    <Select id="sp-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                      <option value="general">General Question</option>
                      <option value="order">Order Lookup</option>
                      <option value="payment">Payment Problem</option>
                      <option value="delivery">Digital Delivery</option>
                      <option value="activation">Activation Help</option>
                      <option value="refund">Refund Request</option>
                      <option value="api">API / BYOK Help</option>
                      <option value="complaint">Complaint</option>
                    </Select>
                  </div>
                  <div>
                    <label htmlFor="sp-order" className="mb-1 block text-xs font-medium text-fg">Order Number (Optional)</label>
                    <Input id="sp-order" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} placeholder="OMN-202612-XXXXXX" className="font-mono" />
                  </div>
                </div>
                <div>
                  <label htmlFor="sp-subj" className="mb-1 block text-xs font-medium text-fg">Subject</label>
                  <Input id="sp-subj" required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Brief summary of your issue" />
                </div>
                <div>
                  <label htmlFor="sp-msg" className="mb-1 block text-xs font-medium text-fg">Details</label>
                  <Textarea id="sp-msg" required value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Describe what happened. Do NOT include passwords, OTPs, or card numbers." />
                </div>
                <Button type="submit" disabled={busy}>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {busy ? "Submitting…" : "Create Support Ticket"}
                </Button>
              </form>
            )}
          </Card>

          <div className="space-y-4 lg:col-span-5">
            <Card className="p-5">
              <div className="flex items-center gap-2 font-display text-sm font-semibold text-fg">
                <MessageSquare className="h-4 w-4 text-accent" aria-hidden="true" />
                Omniholic Support (24/7)
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-fg-muted">
                Click the <strong>Support</strong> button in the bottom-right corner to check orders, payment verification, activation steps, or escalate directly to a human specialist.
              </p>
            </Card>
            <Card className="p-5">
              <div className="flex items-center gap-2 font-display text-sm font-semibold text-fg">
                <Mail className="h-4 w-4 text-fg" aria-hidden="true" />
                Direct Channels
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-fg-secondary">
                <li>Email: configure <code className="font-mono">EMAIL_REPLY_TO</code> in environment</li>
                <li>
                  Telegram support:{" "}
                  {process.env.NEXT_PUBLIC_TELEGRAM_SUPPORT_URL ? (
                    <a href={process.env.NEXT_PUBLIC_TELEGRAM_SUPPORT_URL} className="underline">Open Channel</a>
                  ) : (
                    <span className="text-fg-muted">Pending configuration</span>
                  )}
                </li>
              </ul>
            </Card>
            <Card className="p-5 border-accent/30 bg-info-bg/30">
              <div className="flex items-center gap-2 font-display text-sm font-semibold text-fg">
                <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
                Customer Safety Notice
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-fg-secondary">
                OMNIHOLIC will never ask for your email password, OTP, UPI PIN, CVV, or remote desktop access.
              </p>
            </Card>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
