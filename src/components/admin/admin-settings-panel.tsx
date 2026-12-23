"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCcw, ShieldCheck, Send } from "lucide-react";
import { Badge, Card, Input, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useStore } from "@/components/providers";

export function AdminSettingsPanel({ mode }: { mode: "telegram" | "payments" | "email" | "website" | "security" | "audit" }) {
  const { toast } = useStore();
  const [data, setData] = useState<Record<string, unknown>>({});
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [team, setTeam] = useState<Array<Record<string, unknown>>>([]);
  const [mfaSetup, setMfaSetup] = useState<{ secret: string; qrDataUrl: string; mfaEnabled: boolean } | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [announcement, setAnnouncement] = useState("");

  const load = useCallback(async () => {
    const sRes = await fetch("/api/admin/settings", { cache: "no-store" });
    if (sRes.ok) {
      const sd = await sRes.json();
      setData(sd);
      const ab = sd.storeSettings?.announcement_bar as { message?: string } | undefined;
      if (ab?.message) setAnnouncement(ab.message);
    }
    if (mode === "audit") {
      const aRes = await fetch("/api/admin/audit", { cache: "no-store" });
      if (aRes.ok) setAuditLogs((await aRes.json()).logs || []);
    }
    if (mode === "security") {
      const [cRes, mRes] = await Promise.all([
        fetch("/api/admin/customers", { cache: "no-store" }),
        fetch("/api/admin/mfa", { cache: "no-store" }),
      ]);
      if (cRes.ok) setTeam((await cRes.json()).team || []);
      if (mRes.ok) setMfaSetup(await mRes.json());
    }
  }, [mode]);

  useEffect(() => {
    void load();
  }, [load]);

  const tg = (data.telegramSettings as Record<string, unknown>) || {};
  const paySettings = (data.paymentSettings as Array<Record<string, unknown>>) || [];
  const integrations = (data.integrations as Record<string, { configured?: boolean; label?: string }>) || {};
  const exchangeRate = (data.exchangeRate as { rate?: number; fetched_at?: string }) || {};

  const toggleTelegramFlag = async (key: string) => {
    const next = { ...tg, [key]: tg[key] ? 0 : 1 };
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ section: "telegram", data: next }),
    });
    if (res.ok) {
      toast("Telegram setting saved.", "success");
      void load();
    }
  };

  if (mode === "telegram") {
    const logs = (data.telegramLogs as Array<Record<string, unknown>>) || [];
    return (
      <div className="space-y-5">
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-semibold text-fg">Telegram Admin Bot Monitoring</h3>
              <p className="mt-1 text-xs text-fg-muted">
                Status: <strong>{integrations.telegram?.label || "Pending Configuration"}</strong>. Credentials remain server-side only. Minimal order metadata sent (no passwords/keys).
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                const res = await fetch("/api/admin/test-telegram", { method: "POST" });
                const j = await res.json();
                toast(j.ok ? "Test alert delivered to Telegram!" : `Status: ${j.status || "pending_config"}`, j.ok ? "success" : "info");
                void load();
              }}
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Send Test Alert
            </Button>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            {[
              ["alerts_enabled", "Master Alerts Enabled"],
              ["notify_new_order", "New Order Alerts"],
              ["notify_payment_success", "Payment Success"],
              ["notify_payment_failure", "Payment Failure"],
              ["notify_refund", "Refund Alerts"],
              ["notify_low_stock", "Low Stock Alerts"],
              ["notify_delivery_pending", "Delivery Pending"],
              ["notify_support_escalation", "Support Escalations"],
              ["notify_daily_summary", "Daily Summaries"],
            ].map(([k, label]) => (
              <label key={k} className="flex items-center gap-2 rounded-lg border border-line bg-subtle px-3 py-2 cursor-pointer">
                <input type="checkbox" checked={Boolean(tg[k])} onChange={() => void toggleTelegramFlag(k)} />
                <span className="text-fg">{label}</span>
              </label>
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="mb-3 font-display text-sm font-semibold text-fg">Recent Alert Dispatch Log</h3>
          <div className="space-y-2 text-xs">
            {logs.length === 0 ? <p className="text-fg-muted">No alerts dispatched yet.</p> : logs.map((l) => (
              <div key={String(l.id)} className="flex items-center justify-between gap-3 rounded border border-line p-2.5">
                <div>
                  <span className="font-mono font-semibold text-fg">{String(l.event_type)}</span>
                  <div className="text-fg-muted">{String(l.message_text).slice(0, 110)}</div>
                </div>
                <Badge tone={l.status === "sent" ? "success" : "warning"}>{String(l.status)}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  if (mode === "payments") {
    return (
      <div className="space-y-5">
        <Card className="p-5">
          <h3 className="font-display text-sm font-semibold text-fg">Payment Gateway Switches</h3>
          <p className="mt-1 text-xs text-fg-muted">
            Secrets are managed exclusively via server environment variables (<code className="font-mono">RAZORPAY_KEY_SECRET</code>, <code className="font-mono">RAZORPAY_WEBHOOK_SECRET</code>).
          </p>
          <div className="mt-4 space-y-3">
            {paySettings.map((ps) => (
              <div key={String(ps.provider)} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-subtle p-3.5 text-xs">
                <div>
                  <div className="font-semibold text-fg">{String(ps.display_label)}</div>
                  <div className="text-fg-muted">Provider: {String(ps.provider)} · Currencies: {String(ps.supported_currencies)}</div>
                </div>
                <Button
                  size="sm"
                  variant={ps.enabled ? "primary" : "outline"}
                  onClick={async () => {
                    await fetch("/api/admin/settings", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ section: "payment", data: { provider: ps.provider, enabled: !ps.enabled } }),
                    });
                    void load();
                  }}
                >
                  {ps.enabled ? "Enabled" : "Disabled"}
                </Button>
              </div>
            ))}
          </div>
        </Card>
        <Card className="flex flex-wrap items-center justify-between gap-3 p-5 text-xs">
          <div>
            <div className="font-semibold text-fg">USD → INR Exchange Rate</div>
            <div className="text-fg-muted">Current saved rate: <strong className="font-mono text-fg">₹{exchangeRate.rate?.toFixed(2) || "84.50"}</strong></div>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              const res = await fetch("/api/admin/settings", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ section: "refresh_exchange_rate" }),
              });
              const r = await res.json();
              toast(r.ok ? `Updated rate: ₹${Number(r.rate).toFixed(2)}` : "Could not reach exchange API; kept current rate.", r.ok ? "success" : "info");
              void load();
            }}
          >
            <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh Live Rate
          </Button>
        </Card>
      </div>
    );
  }

  if (mode === "email") {
    const outbox = (data.emailOutbox as Array<Record<string, unknown>>) || [];
    return (
      <Card className="p-5">
        <h3 className="font-display text-sm font-semibold text-fg">Transactional Email Outbox</h3>
        <p className="mt-1 text-xs text-fg-muted">Provider Status: <strong>{integrations.email?.label || "Pending Configuration"}</strong></p>
        <div className="mt-4 space-y-2 text-xs">
          {outbox.length === 0 ? <p className="text-fg-muted">No emails logged yet.</p> : outbox.map((em) => (
            <div key={String(em.id)} className="flex items-center justify-between gap-3 rounded border border-line p-2.5">
              <div>
                <div className="font-medium text-fg">{String(em.subject)}</div>
                <div className="text-fg-muted">To: {String(em.to_email)} · {String(em.template_name)}</div>
              </div>
              <Badge tone={em.status === "sent" ? "success" : "warning"}>{String(em.status)}</Badge>
            </div>
          ))}
        </div>
      </Card>
    );
  }

  if (mode === "website") {
    return (
      <Card className="p-5">
        <h3 className="font-display text-sm font-semibold text-fg">Homepage Announcement Bar</h3>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <Input value={announcement} onChange={(e) => setAnnouncement(e.target.value)} />
          <Button
            onClick={async () => {
              await fetch("/api/admin/settings", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ section: "store", data: { key: "announcement_bar", value: { enabled: true, message: announcement, link: "/shop" } } }),
              });
              toast("Announcement updated on storefront.", "success");
            }}
          >
            Save
          </Button>
        </div>
      </Card>
    );
  }

  if (mode === "security") {
    return (
      <div className="space-y-5">
        <Card className="p-5">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-fg">
            <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
            Admin TOTP Multi-Factor Authentication
          </div>
          <p className="mt-1 text-xs text-fg-muted">
            Current status: <strong>{mfaSetup?.mfaEnabled ? "Enabled" : "Not Enabled"}</strong>
          </p>
          {mfaSetup && !mfaSetup.mfaEnabled && (
            <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mfaSetup.qrDataUrl} alt="TOTP MFA QR Code" className="h-40 w-40 rounded-lg border border-line bg-white p-2" />
              <div className="space-y-3 text-xs">
                <p className="text-fg-secondary">Scan with Google Authenticator, Authy, or 1Password, or enter secret:</p>
                <code className="block rounded bg-subtle p-2 font-mono text-fg">{mfaSetup.secret}</code>
                <div className="flex gap-2">
                  <Input value={totpCode} onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit code" className="w-36 font-mono" />
                  <Button
                    size="sm"
                    onClick={async () => {
                      const res = await fetch("/api/admin/mfa", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "enable", secret: mfaSetup.secret, totpCode }),
                      });
                      const j = await res.json();
                      if (res.ok) {
                        toast("MFA enabled!", "success");
                        void load();
                      } else {
                        toast(j.error || "Invalid code", "error");
                      }
                    }}
                  >
                    Enable MFA
                  </Button>
                </div>
              </div>
            </div>
          )}
        </Card>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>MFA</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {team.map((m) => (
              <TableRow key={String(m.id)}>
                <TableCell className="font-medium text-fg">{String(m.email)}</TableCell>
                <TableCell>{String(m.full_name)}</TableCell>
                <TableCell><Badge tone="info">{String(m.role_name)}</Badge></TableCell>
                <TableCell><Badge tone={m.mfa_enabled ? "success" : "warning"}>{m.mfa_enabled ? "On" : "Off"}</Badge></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Time</TableHead>
          <TableHead>Action</TableHead>
          <TableHead>Actor</TableHead>
          <TableHead>Entity</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {auditLogs.length === 0 ? (
          <TableRow><TableCell colSpan={4} className="text-center text-fg-muted">No audit logs recorded yet.</TableCell></TableRow>
        ) : auditLogs.map((l) => (
          <TableRow key={String(l.id)}>
            <TableCell className="font-mono text-xs">{String(l.created_at).slice(0, 19).replace("T", " ")}</TableCell>
            <TableCell className="font-mono text-xs font-medium text-fg">{String(l.action)}</TableCell>
            <TableCell className="text-xs">{String(l.actor_email || l.actor_role || "system")}</TableCell>
            <TableCell className="font-mono text-xs">{String(l.entity_type)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
