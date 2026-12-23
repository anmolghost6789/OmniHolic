"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Package,
  KeyRound,
  LifeBuoy,
  User,
  LogOut,
  Copy,
  RefreshCcw,
  Award,
  Printer,
  Trash2,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Badge, Card, EmptyState, Input, Modal, Select, Skeleton, Textarea } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useStore } from "@/components/providers";
import { formatDate, formatMoney, ORDER_STATUS_META } from "@/lib/format";
import type { CurrencyCode, OrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

type Tab = "orders" | "api" | "tickets" | "profile";

interface OrderDetailRecord {
  order: Record<string, unknown>;
  items: Array<Record<string, unknown>>;
  payments: Array<Record<string, unknown>>;
  deliveries: Array<{
    id: string;
    orderItemId: string;
    method: string;
    status: string;
    deliveryReference: string | null;
    deliveredAt: string | null;
    expiresAt: string | null;
    revealedValue: string | null;
  }>;
}

export default function AccountPage() {
  const router = useRouter();
  const { user, refreshUser, refreshCartCount, toast } = useStore();
  const [tab, setTab] = useState<Tab>("orders");
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<OrderDetailRecord[]>([]);
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null);
  const [tickets, setTickets] = useState<Array<Record<string, unknown>>>([]);
  const [apiKeys, setApiKeys] = useState<Array<Record<string, unknown>>>([]);
  const [apiProducts, setApiProducts] = useState<Array<Record<string, unknown>>>([]);
  const [newKeyLabel, setNewKeyLabel] = useState("");
  const [newKeyProduct, setNewKeyProduct] = useState("");
  const [createdKeySecret, setCreatedKeySecret] = useState<string | null>(null);
  const [refundOrderId, setRefundOrderId] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState("");
  const [fullNameEdit, setFullNameEdit] = useState("");
  const [phoneEdit, setPhoneEdit] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [oRes, pRes, aRes, tRes] = await Promise.all([
        fetch("/api/account/orders", { cache: "no-store" }),
        fetch("/api/account/profile", { cache: "no-store" }),
        fetch("/api/account/api-keys", { cache: "no-store" }),
        fetch("/api/support/tickets", { cache: "no-store" }),
      ]);
      if (oRes.status === 401) {
        router.replace("/account/login");
        return;
      }
      if (oRes.ok) setOrders((await oRes.json()).orders || []);
      if (pRes.ok) {
        const pd = await pRes.json();
        setProfile(pd.user || null);
        setFullNameEdit(String(pd.user?.full_name || ""));
        setPhoneEdit(String(pd.user?.phone || ""));
      }
      if (aRes.ok) {
        const ad = await aRes.json();
        setApiKeys(ad.keys || []);
        setApiProducts(ad.apiProducts || []);
        if (ad.apiProducts?.length && !newKeyProduct) setNewKeyProduct(String(ad.apiProducts[0].id));
      }
      if (tRes.ok) setTickets((await tRes.json()).tickets || []);
    } finally {
      setLoading(false);
    }
  }, [router, newKeyProduct]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    await refreshUser();
    await refreshCartCount();
    router.push("/");
  };

  const requestRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundOrderId) return;
    const res = await fetch("/api/account/refunds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: refundOrderId, reason: refundReason }),
    });
    const data = await res.json();
    if (res.ok) {
      toast("Refund request submitted for human review.", "success");
      setRefundOrderId(null);
      setRefundReason("");
      void loadAll();
    } else {
      toast(data.error || "Could not submit refund", "error");
    }
  };

  const createApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/account/api-keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ apiProductId: newKeyProduct, label: newKeyLabel }),
    });
    const data = await res.json();
    if (res.ok) {
      setCreatedKeySecret(data.apiKey);
      setNewKeyLabel("");
      toast("Scoped API token generated — copy it now.", "success");
      void loadAll();
    } else {
      toast(data.error || "Could not create API key", "error");
    }
  };

  const revokeKey = async (id: string) => {
    await fetch(`/api/account/api-keys?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    toast("API key revoked.", "info");
    void loadAll();
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/account/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName: fullNameEdit, phone: phoneEdit }),
    });
    if (res.ok) {
      toast("Profile updated.", "success");
      await refreshUser();
      void loadAll();
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 border-b border-line pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="section-label">Your workspace</p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-fg">
              {user ? `Welcome, ${user.fullName.split(" ")[0]}` : "Customer Portal"}
            </h1>
            <p className="mt-1 text-sm text-fg-muted">{profile ? String(profile.email) : ""}</p>
          </div>
          <div className="flex items-center gap-3">
            {profile && (
              <Badge tone="info">
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                {String(profile.loyalty_points || 0)} Loyalty Pts
              </Badge>
            )}
            <Button variant="outline" size="sm" onClick={() => void logout()}>
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </Button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-6 flex flex-wrap gap-2">
          {[
            { id: "orders", label: "Orders & Deliveries", icon: Package },
            { id: "api", label: "API Keys & Usage", icon: KeyRound },
            { id: "tickets", label: "Support Tickets", icon: LifeBuoy },
            { id: "profile", label: "Profile & Referral", icon: User },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as Tab)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors",
                  tab === item.id
                    ? "border-fg bg-fg text-canvas"
                    : "border-line bg-surface text-fg-secondary hover:text-fg"
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="mt-6">
          {loading ? (
            <div className="space-y-4">
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
          ) : tab === "orders" ? (
            orders.length === 0 ? (
              <EmptyState
                title="No orders yet"
                description="Once you place an order, you can track payment status, digital deliveries, invoices, and expiry reminders here."
                action={<Link href="/shop"><Button>Browse Marketplace</Button></Link>}
              />
            ) : (
              <div className="space-y-4">
                {orders.map((entry) => {
                  const o = entry.order;
                  const meta = ORDER_STATUS_META[String(o.status) as OrderStatus] || ORDER_STATUS_META.pending_payment;
                  return (
                    <Card key={String(o.id)} className="p-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-bold text-fg">{String(o.order_number)}</span>
                            <Badge tone={meta.tone}>{meta.label}</Badge>
                          </div>
                          <div className="mt-0.5 text-xs text-fg-muted">
                            Placed {formatDate(String(o.created_at))} · Total{" "}
                            <span className="font-mono font-semibold text-fg">
                              {formatMoney(Number(o.total_minor), o.currency as CurrencyCode)}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button variant="outline" size="sm" onClick={() => window.print()}>
                            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                            Invoice
                          </Button>
                          {["paid", "processing", "fulfilled"].includes(String(o.status)) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setRefundOrderId(String(o.id))}
                            >
                              <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" />
                              Request Refund
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 space-y-3">
                        {entry.items.map((it) => {
                          const del = entry.deliveries.find((d) => d.orderItemId === String(it.id));
                          return (
                            <div key={String(it.id)} className="rounded-lg border border-line bg-subtle p-3.5 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-medium text-fg">
                                  {String(it.product_name)} — {String(it.variant_name)} (×{String(it.quantity)})
                                </span>
                                <Badge tone={del?.status === "delivered" ? "success" : "warning"}>
                                  {del ? del.status : "awaiting payment"}
                                </Badge>
                              </div>
                              {del?.expiresAt && (
                                <div className="mt-1 text-fg-muted">Expires: {formatDate(del.expiresAt)}</div>
                              )}
                              {del?.revealedValue && (
                                <div className="mt-2 flex items-center justify-between gap-2 rounded-md border border-line bg-surface px-3 py-2 font-mono text-[11px] text-fg">
                                  <span className="truncate">{del.revealedValue}</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void navigator.clipboard.writeText(del.revealedValue || "");
                                      toast("Copied delivery code/note", "success");
                                    }}
                                    className="text-fg-muted hover:text-fg cursor-pointer"
                                    aria-label="Copy delivery details"
                                  >
                                    <Copy className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </Card>
                  );
                })}
              </div>
            )
          ) : tab === "api" ? (
            <div className="space-y-6">
              <Card className="p-5">
                <h2 className="font-display text-base font-semibold text-fg">Generate Scoped API Token</h2>
                <p className="mt-1 text-xs text-fg-muted">
                  Tokens are hashed with SHA-256 and displayed once at creation. Master provider keys are never exposed.
                </p>
                <form onSubmit={createApiKey} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Select value={newKeyProduct} onChange={(e) => setNewKeyProduct(e.target.value)} aria-label="Select API product">
                    {apiProducts.map((ap) => (
                      <option key={String(ap.id)} value={String(ap.id)}>
                        {String(ap.name)} ({String(ap.provider)})
                      </option>
                    ))}
                  </Select>
                  <Input
                    required
                    value={newKeyLabel}
                    onChange={(e) => setNewKeyLabel(e.target.value)}
                    placeholder="Key label (e.g., Production App)"
                  />
                  <Button type="submit">Generate Token</Button>
                </form>
                {createdKeySecret && (
                  <div className="mt-4 rounded-lg border border-success/40 bg-success-bg p-3 text-xs">
                    <div className="font-semibold text-success">Copy your new token now — it will not be shown again:</div>
                    <div className="mt-1 flex items-center justify-between gap-2 font-mono text-fg">
                      <span className="break-all">{createdKeySecret}</span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          void navigator.clipboard.writeText(createdKeySecret);
                          toast("Token copied!", "success");
                        }}
                      >
                        Copy
                      </Button>
                    </div>
                  </div>
                )}
              </Card>

              {apiKeys.length === 0 ? (
                <EmptyState title="No scoped API keys yet" description="Generate a token above or explore the AI API Marketplace." />
              ) : (
                <div className="space-y-3">
                  {apiKeys.map((k) => (
                    <Card key={String(k.id)} className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
                      <div>
                        <div className="font-semibold text-fg">{String(k.label)} · {String(k.provider)}</div>
                        <div className="mt-0.5 font-mono text-fg-muted">{String(k.key_prefix)}</div>
                        <div className="mt-1 text-fg-muted">
                          Used {String(k.units_used)} / {String(k.quota_units)} units · {String(k.rate_limit_rpm)} RPM
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone={k.status === "active" ? "success" : "danger"}>{String(k.status)}</Badge>
                        {k.status === "active" && (
                          <Button variant="ghost" size="sm" onClick={() => void revokeKey(String(k.id))}>
                            <Trash2 className="h-3.5 w-3.5 text-danger" />
                            Revoke
                          </Button>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          ) : tab === "tickets" ? (
            <div className="space-y-4">
              <div className="flex justify-end">
                <Link href="/support"><Button size="sm">New Support Ticket</Button></Link>
              </div>
              {tickets.length === 0 ? (
                <EmptyState title="No support tickets" description="Need help? Use the Omniholic Support chat widget or open a ticket." />
              ) : (
                tickets.map((t) => (
                  <Card key={String(t.id)} className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-fg">{String(t.ticket_number)}</span>
                      <Badge tone={t.status === "resolved" ? "success" : "warning"}>{String(t.status)}</Badge>
                    </div>
                    <h3 className="mt-1 font-display text-sm font-semibold text-fg">{String(t.subject)}</h3>
                    <div className="mt-3 space-y-2">
                      {(t.messages as Array<Record<string, unknown>> | undefined)?.map((m, idx) => (
                        <div key={idx} className="rounded-md bg-subtle p-2.5 text-xs text-fg-secondary">
                          <span className="font-semibold uppercase text-fg">{String(m.sender_type)}: </span>
                          {String(m.body)}
                        </div>
                      ))}
                    </div>
                  </Card>
                ))
              )}
            </div>
          ) : (
            <Card className="max-w-xl p-6">
              <h2 className="font-display text-base font-semibold text-fg">Account Profile</h2>
              <form action="/api/auth/google" method="post" className="mt-4">
                <input type="hidden" name="link" value="yes" />
                <Button type="submit" variant="outline">Link Google account</Button>
                <p className="mt-2 text-xs text-fg-muted">Choose the Google account with your profile email.</p>
              </form>
              <form onSubmit={saveProfile} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="pf-name" className="mb-1 block text-xs font-medium text-fg">Full Name</label>
                  <Input id="pf-name" value={fullNameEdit} onChange={(e) => setFullNameEdit(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="pf-phone" className="mb-1 block text-xs font-medium text-fg">Phone (Optional)</label>
                  <Input id="pf-phone" value={phoneEdit} onChange={(e) => setPhoneEdit(e.target.value)} />
                </div>
                {profile?.referral_code ? (
                  <div className="rounded-lg border border-line bg-subtle p-3 text-xs">
                    <span className="text-fg-muted">Your referral code: </span>
                    <strong className="font-mono text-fg">{String(profile.referral_code)}</strong>
                  </div>
                ) : null}
                <Button type="submit">Save Changes</Button>
              </form>
            </Card>
          )}
        </div>

        <Modal
          open={Boolean(refundOrderId)}
          onClose={() => setRefundOrderId(null)}
          title="Request Refund Review"
          description="All refund requests are checked against our Refund Policy and reviewed by a human administrator."
        >
          <form onSubmit={requestRefund} className="space-y-4">
            <Textarea
              required
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Explain why you are requesting a refund (e.g., not yet activated, duplicate payment)."
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRefundOrderId(null)}>Cancel</Button>
              <Button type="submit">Submit Request</Button>
            </div>
          </form>
        </Modal>
      </main>
      <SiteFooter />
    </div>
  );
}
