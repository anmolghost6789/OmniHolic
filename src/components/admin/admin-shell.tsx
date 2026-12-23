"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  LayoutDashboard,
  Package,
  FolderKanban,
  Layers,
  DollarSign,
  Boxes,
  ShoppingCart,
  CreditCard,
  RotateCcw,
  Users,
  Send,
  Terminal,
  Tag,
  BarChart3,
  Bot,
  Settings,
  Mail,
  Globe,
  ShieldCheck,
  FileSearch,
  LogOut,
  Sun,
  Moon,
  Download,
  Plus,
  Menu,
  X,
} from "lucide-react";
import { OmniholicLogo } from "@/components/omniholic-logo";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Badge, Card, EmptyState, Input, Modal, Select, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Textarea } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useStore } from "@/components/providers";
import { formatMoney, ORDER_STATUS_META } from "@/lib/format";
import type { Category, CurrencyCode, OrderStatus, Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AdminSupportPanel } from "./admin-support-panel";
import { AdminSettingsPanel } from "./admin-settings-panel";

type SectionId =
  | "overview"
  | "products"
  | "categories"
  | "variants"
  | "pricing"
  | "inventory"
  | "orders"
  | "payments"
  | "refunds"
  | "customers"
  | "fulfilment"
  | "api-usage"
  | "coupons"
  | "reports"
  | "support-center"
  | "telegram"
  | "payment-settings"
  | "email-settings"
  | "website-settings"
  | "team-roles"
  | "audit-logs";

const SIDEBAR: Array<{ id: SectionId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "products", label: "Products", icon: Package },
  { id: "categories", label: "Categories", icon: FolderKanban },
  { id: "variants", label: "Product Variants", icon: Layers },
  { id: "pricing", label: "Pricing", icon: DollarSign },
  { id: "inventory", label: "Inventory", icon: Boxes },
  { id: "orders", label: "Orders", icon: ShoppingCart },
  { id: "payments", label: "Payments", icon: CreditCard },
  { id: "refunds", label: "Refunds", icon: RotateCcw },
  { id: "customers", label: "Customers", icon: Users },
  { id: "fulfilment", label: "Digital Fulfilment", icon: Send },
  { id: "api-usage", label: "API Usage", icon: Terminal },
  { id: "coupons", label: "Coupons", icon: Tag },
  { id: "reports", label: "Reports", icon: BarChart3 },
  { id: "support-center", label: "Support Center (AI)", icon: Bot },
  { id: "telegram", label: "Telegram Settings", icon: Send },
  { id: "payment-settings", label: "Payment Settings", icon: Settings },
  { id: "email-settings", label: "Email Settings", icon: Mail },
  { id: "website-settings", label: "Website Settings", icon: Globe },
  { id: "team-roles", label: "Team and Roles", icon: ShieldCheck },
  { id: "audit-logs", label: "Audit Logs", icon: FileSearch },
];

export function AdminShell({ admin }: { admin: { email: string; fullName: string; role: string; mfaEnabled: boolean } }) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const { toast } = useStore();
  const [section, setSection] = useState<SectionId>("overview");
  const [navOpen, setNavOpen] = useState(false);

  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [inventoryData, setInventoryData] = useState<{ stock: Array<Record<string, unknown>>; movements: Array<Record<string, unknown>>; licenses: Array<Record<string, unknown>> }>({ stock: [], movements: [], licenses: [] });
  const [orders, setOrders] = useState<Array<Record<string, unknown>>>([]);
  const [refundsData, setRefundsData] = useState<{ refunds: Array<Record<string, unknown>>; payments: Array<Record<string, unknown>> }>({ refunds: [], payments: [] });
  const [customersData, setCustomersData] = useState<{
    customers: Array<Record<string, unknown>>;
    apiUsageSummary: Array<Record<string, unknown>>;
    subscribers?: Array<Record<string, unknown>>;
    availabilityAlerts?: Array<Record<string, unknown>>;
  }>({ customers: [], apiUsageSummary: [], subscribers: [], availabilityAlerts: [] });
  const [coupons, setCoupons] = useState<Array<Record<string, unknown>>>([]);

  const [newProdOpen, setNewProdOpen] = useState(false);
  const [newProd, setNewProd] = useState({ name: "", slug: "", brand: "", category_id: "cat-ai", short_description: "", description: "", product_type: "subscription", delivery_type: "manual", license_type: "Authorized Plan" });
  const [newCat, setNewCat] = useState({ name: "", slug: "", description: "" });
  const [newCoupon, setNewCoupon] = useState({ code: "", description: "", discount_type: "percentage", discount_value: "10" });
  const [licModalVariant, setLicModalVariant] = useState<string | null>(null);
  const [licCodesText, setLicCodesText] = useState("");
  const [fulfilModalOrder, setFulfilModalOrder] = useState<string | null>(null);
  const [fulfilNote, setFulfilNote] = useState("");
  const [orderSearch, setOrderSearch] = useState("");

  const loadSection = useCallback(async (s: SectionId) => {
    if (s === "overview" || s === "reports") {
      const r = await fetch("/api/admin/overview", { cache: "no-store" });
      if (r.ok) setOverview(await r.json());
    } else if (s === "products" || s === "variants" || s === "pricing") {
      const [pr, cr] = await Promise.all([
        fetch("/api/admin/products", { cache: "no-store" }),
        fetch("/api/admin/categories", { cache: "no-store" }),
      ]);
      if (pr.ok) setProducts((await pr.json()).products || []);
      if (cr.ok) setCategories((await cr.json()).categories || []);
    } else if (s === "categories") {
      const cr = await fetch("/api/admin/categories", { cache: "no-store" });
      if (cr.ok) setCategories((await cr.json()).categories || []);
    } else if (s === "inventory") {
      const ir = await fetch("/api/admin/inventory", { cache: "no-store" });
      if (ir.ok) setInventoryData(await ir.json());
    } else if (s === "orders" || s === "fulfilment") {
      const or = await fetch(`/api/admin/orders?q=${encodeURIComponent(orderSearch)}`, { cache: "no-store" });
      if (or.ok) setOrders((await or.json()).orders || []);
    } else if (s === "refunds" || s === "payments") {
      const rr = await fetch("/api/admin/refunds", { cache: "no-store" });
      if (rr.ok) setRefundsData(await rr.json());
    } else if (s === "customers" || s === "api-usage") {
      const cu = await fetch("/api/admin/customers", { cache: "no-store" });
      if (cu.ok) setCustomersData(await cu.json());
    } else if (s === "coupons") {
      const cp = await fetch("/api/admin/coupons", { cache: "no-store" });
      if (cp.ok) setCoupons((await cp.json()).coupons || []);
    }
  }, [orderSearch]);

  useEffect(() => {
    void loadSection(section);
  }, [section, loadSection]);

  const logout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    router.push("/admin/login");
  };

  const metrics = (overview?.metrics as Record<string, number>) || {};
  const charts = (overview?.charts as { monthlySales?: Array<Record<string, unknown>>; dailyOrders?: Array<Record<string, unknown>>; popularProducts?: Array<Record<string, unknown>> }) || {};
  const integrations = (overview?.integrations as Record<string, { configured?: boolean; label?: string }>) || {};

  return (
    <div className="console-layout flex min-h-screen">
      {navOpen && (
        <button type="button" aria-label="Dismiss navigation" onClick={() => setNavOpen(false)}
          className="fixed inset-0 z-30 bg-black/35 backdrop-blur-sm lg:hidden" />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-line bg-surface transition-transform shrink-0 lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0",
          navOpen ? "translate-x-0" : "invisible -translate-x-full lg:visible"
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-line px-4">
          <Link href="/" className="flex items-center">
            <OmniholicLogo size="sm" />
          </Link>
          <button type="button" aria-label="Close navigation" onClick={() => setNavOpen(false)} className="lg:hidden text-fg-muted cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-2.5 space-y-0.5" aria-label="Admin sidebar">
          {SIDEBAR.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setNavOpen(false);
                }}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors cursor-pointer text-left",
                  section === item.id
                    ? "primary-fill"
                    : "text-fg-secondary hover:bg-subtle hover:text-fg"
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-line p-3 text-[11px]">
          <div className="truncate font-semibold text-fg">{admin.email}</div>
          <div className="mt-0.5 flex items-center gap-1.5">
            <Badge tone="neutral">{admin.role}</Badge>
            <Badge tone={admin.mfaEnabled ? "success" : "warning"}>
              {admin.mfaEnabled ? "MFA On" : "MFA Off"}
            </Badge>
          </div>
          <Button variant="ghost" size="sm" className="mt-2 w-full justify-start" onClick={() => void logout()}>
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface/90 px-4 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Open navigation" onClick={() => setNavOpen(true)} className="lg:hidden rounded-md p-1.5 border border-line cursor-pointer">
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="font-display text-base font-bold text-fg">
              {SIDEBAR.find((s) => s.id === section)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/" className="whitespace-nowrap text-xs font-medium text-fg-muted hover:text-fg">
              <span className="sm:hidden">Store</span>
              <span className="hidden sm:inline">View storefront</span> ↗
            </Link>
            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              aria-label="Toggle theme"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line cursor-pointer"
            >
              {resolvedTheme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] flex-1 p-3 sm:p-6 xl:p-8">
          {(section === "overview" || section === "reports") && (
            <div className="space-y-5">
              <div>
                <p className="section-label">Admin console</p>
                <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                  {section === "overview" ? "Store overview" : "Store reports"}
                </h2>
              </div>
              <div className="service-grid grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-5">
                {Object.entries(integrations).map(([k, v]) => (
                  <div key={k} className="rounded-lg border border-line bg-surface px-3 py-2 text-[11px]">
                    <div className="flex items-center justify-between font-semibold uppercase text-fg">
                      {k}
                      <span className={cn("h-2 w-2 rounded-full", v.configured ? "bg-success" : "bg-warning")} />
                    </div>
                    <div className="mt-0.5 break-words text-fg-muted">{v.label}</div>
                  </div>
                ))}
              </div>

              {/* Real DB KPIs */}
              <div className="metric-grid grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-6">
                {[
                  { label: "Revenue (INR)", value: formatMoney(metrics.revenueInrMinor || 0, "INR") },
                  { label: "Revenue (USD)", value: formatMoney(metrics.revenueUsdMinor || 0, "USD") },
                  { label: "Total Orders", value: String(metrics.totalOrders || 0) },
                  { label: "Pending Delivery", value: String(metrics.pendingDelivery || 0) },
                  { label: "Active Products", value: `${metrics.activeProducts || 0} / ${metrics.totalProducts || 0}` },
                  { label: "Low / Out Stock", value: `${metrics.lowStockVariants || 0} / ${metrics.outOfStockVariants || 0}` },
                ].map((kpi) => (
                  <Card key={kpi.label} className="p-3.5">
                    <div className="text-[11px] text-fg-muted">{kpi.label}</div>
                    <div className="mt-1 font-mono text-lg font-bold text-fg tabular-nums">{kpi.value}</div>
                  </Card>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Card className="p-4">
                  <h2 className="mb-3 font-display text-sm font-semibold text-fg">Monthly Sales (INR)</h2>
                  {(charts.monthlySales || []).length === 0 ? (
                    <p className="py-12 text-center text-xs text-fg-muted">
                      No captured orders yet. Real sales data will chart here automatically.
                    </p>
                  ) : (
                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={(charts.monthlySales || []).map((m) => ({ period: m.period, revenue: Number(m.inr_minor) / 100 }))}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                          <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Area type="monotone" dataKey="revenue" stroke="#0071E3" fill="#0071E3" fillOpacity={0.14} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </Card>

                <Card className="p-4">
                  <h2 className="mb-3 font-display text-sm font-semibold text-fg">Daily Orders</h2>
                  {(charts.dailyOrders || []).length === 0 ? (
                    <p className="py-12 text-center text-xs text-fg-muted">No orders recorded yet.</p>
                  ) : (
                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={charts.dailyOrders}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                          <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="orders" fill="#0071E3" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </Card>
              </div>
              {section === "reports" && (
                <Card className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
                  <span>Export real order &amp; payment history as CSV report.</span>
                  <a href="/api/admin/orders?format=csv">
                    <Button size="sm" variant="outline"><Download className="h-3.5 w-3.5" /> Export Orders CSV</Button>
                  </a>
                </Card>
              )}
            </div>
          )}

          {section === "products" && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <Button size="sm" onClick={() => setNewProdOpen(true)}>
                  <Plus className="h-3.5 w-3.5" /> New Product
                </Button>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Delivery</TableHead>
                    <TableHead>Variants</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>
                        <div className="font-semibold text-fg">{p.name}</div>
                        <div className="font-mono text-[11px] text-fg-muted">{p.slug}</div>
                      </TableCell>
                      <TableCell className="text-xs">{p.category_name}</TableCell>
                      <TableCell><Badge tone={p.delivery_type === "automatic" ? "success" : "warning"}>{p.delivery_type}</Badge></TableCell>
                      <TableCell className="font-mono text-xs">{p.variants.length}</TableCell>
                      <TableCell><Badge tone={p.status === "active" ? "success" : "neutral"}>{p.status}</Badge></TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={async () => {
                            await fetch("/api/admin/products", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ id: p.id, status: p.status === "active" ? "draft" : "active" }),
                            });
                            void loadSection("products");
                          }}
                        >
                          {p.status === "active" ? "Unpublish" : "Publish"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {(section === "variants" || section === "pricing") && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead>Product / Variant</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>INR Price</TableHead>
                  <TableHead>USD Price</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.flatMap((p) =>
                  p.variants.map((v) => (
                    <TableRow key={v.id}>
                      <TableCell className="font-mono text-xs">{v.sku}</TableCell>
                      <TableCell className="text-xs"><strong className="text-fg">{p.name}</strong> — {v.name}</TableCell>
                      <TableCell className="text-xs">{v.duration_label}</TableCell>
                      <TableCell className="font-mono text-xs">{formatMoney(v.prices.INR.amount_minor, "INR")}</TableCell>
                      <TableCell className="font-mono text-xs">{formatMoney(v.prices.USD.amount_minor, "USD")}</TableCell>
                      <TableCell><Badge tone={v.status === "in_stock" ? "success" : v.status === "low_stock" ? "warning" : "danger"}>{v.status}</Badge></TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}

          {section === "categories" && (
            <div className="space-y-4">
              <Card className="p-4">
                <form
                  className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const res = await fetch("/api/admin/categories", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify(newCat),
                    });
                    if (res.ok) {
                      toast("Category added.", "success");
                      setNewCat({ name: "", slug: "", description: "" });
                      void loadSection("categories");
                    } else {
                      toast((await res.json()).error || "Failed", "error");
                    }
                  }}
                >
                  <Input required placeholder="Category Name" value={newCat.name} onChange={(e) => setNewCat((c) => ({ ...c, name: e.target.value, slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-") }))} />
                  <Input required placeholder="slug" value={newCat.slug} onChange={(e) => setNewCat((c) => ({ ...c, slug: e.target.value }))} className="font-mono" />
                  <Input placeholder="Description" value={newCat.description} onChange={(e) => setNewCat((c) => ({ ...c, description: e.target.value }))} />
                  <Button type="submit">Add Category</Button>
                </form>
              </Card>
              <Table>
                <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Slug</TableHead><TableHead>Products</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                <TableBody>
                  {categories.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-semibold text-fg">{c.name}</TableCell>
                      <TableCell className="font-mono text-xs">{c.slug}</TableCell>
                      <TableCell className="font-mono text-xs">{c.product_count ?? 0}</TableCell>
                      <TableCell><Badge tone={c.is_active ? "success" : "neutral"}>{c.is_active ? "Active" : "Hidden"}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {section === "inventory" && (
            <div className="space-y-5">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>SKU</TableHead>
                    <TableHead>Product / Variant</TableHead>
                    <TableHead>Stock</TableHead>
                    <TableHead>License Pool</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {inventoryData.stock.map((s) => (
                    <TableRow key={String(s.variant_id)}>
                      <TableCell className="font-mono text-xs">{String(s.sku)}</TableCell>
                      <TableCell className="text-xs"><strong className="text-fg">{String(s.product_name)}</strong> — {String(s.variant_name)}</TableCell>
                      <TableCell className="font-mono text-xs font-bold">{String(s.quantity_available)}</TableCell>
                      <TableCell className="font-mono text-xs">{String(s.license_pool_available || 0)}</TableCell>
                      <TableCell><Badge tone={s.status === "in_stock" ? "success" : s.status === "low_stock" ? "warning" : "danger"}>{String(s.status)}</Badge></TableCell>
                      <TableCell className="space-x-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            await fetch("/api/admin/inventory", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ variantId: s.variant_id, delta: 5, reason: "restock", note: "Quick restock +5" }),
                            });
                            void loadSection("inventory");
                          }}
                        >
                          +5
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => setLicModalVariant(String(s.variant_id))}>
                          Import Keys
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {(section === "orders" || section === "fulfilment") && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <Input
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search Order ID or email..."
                    className="h-9 w-64 text-xs"
                  />
                  <Button size="sm" variant="outline" onClick={() => void loadSection("orders")}>Search</Button>
                </div>
                <a href="/api/admin/orders?format=csv">
                  <Button size="sm" variant="outline"><Download className="h-3.5 w-3.5" /> CSV</Button>
                </a>
              </div>

              {orders.length === 0 ? (
                <EmptyState title="No orders yet" description="Verified customer orders and manual fulfilment queues will appear here." />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order #</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Payment</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.map((o) => {
                      const sm = ORDER_STATUS_META[String(o.status) as OrderStatus] || ORDER_STATUS_META.pending_payment;
                      return (
                        <TableRow key={String(o.id)}>
                          <TableCell className="font-mono text-xs font-bold text-fg">{String(o.order_number)}</TableCell>
                          <TableCell className="text-xs">{String(o.customer_email)}</TableCell>
                          <TableCell className="font-mono text-xs">{formatMoney(Number(o.total_minor), o.currency as CurrencyCode)}</TableCell>
                          <TableCell><Badge tone={sm.tone}>{sm.label}</Badge></TableCell>
                          <TableCell className="text-xs">{String(o.payment_status || "unpaid")}</TableCell>
                          <TableCell className="space-x-1">
                            {o.status === "processing" && (
                              <Button size="sm" onClick={() => setFulfilModalOrder(String(o.id))}>Fulfil</Button>
                            )}
                            {["pending_payment", "processing"].includes(String(o.status)) && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={async () => {
                                  await fetch("/api/admin/orders", {
                                    method: "PATCH",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ orderId: o.id, action: "cancel" }),
                                  });
                                  void loadSection("orders");
                                }}
                              >
                                Cancel
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </div>
          )}

          {(section === "refunds" || section === "payments") && (
            <div className="space-y-5">
              <Table>
                <TableHeader><TableRow><TableHead>Order</TableHead><TableHead>Provider</TableHead><TableHead>Amount</TableHead><TableHead>Status</TableHead><TableHead>Verified</TableHead></TableRow></TableHeader>
                <TableBody>
                  {refundsData.payments.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="text-center text-fg-muted">No payment transactions yet.</TableCell></TableRow>
                  ) : refundsData.payments.map((p) => (
                    <TableRow key={String(p.id)}>
                      <TableCell className="font-mono text-xs">{String(p.order_number)}</TableCell>
                      <TableCell className="text-xs">{String(p.provider)}</TableCell>
                      <TableCell className="font-mono text-xs">{formatMoney(Number(p.amount_minor), p.currency as CurrencyCode)}</TableCell>
                      <TableCell><Badge tone={p.status === "captured" ? "success" : "warning"}>{String(p.status)}</Badge></TableCell>
                      <TableCell>{p.signature_verified ? "Yes" : "No"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {refundsData.refunds.length > 0 && (
                <Table>
                  <TableHeader><TableRow><TableHead>Order</TableHead><TableHead>Reason</TableHead><TableHead>Status</TableHead><TableHead>Decision</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {refundsData.refunds.map((r) => (
                      <TableRow key={String(r.id)}>
                        <TableCell className="font-mono text-xs">{String(r.order_number)}</TableCell>
                        <TableCell className="text-xs">{String(r.reason)}</TableCell>
                        <TableCell><Badge tone={r.status === "processed" ? "success" : "warning"}>{String(r.status)}</Badge></TableCell>
                        <TableCell className="space-x-1">
                          {r.status === "pending" && (
                            <>
                              <Button size="sm" onClick={async () => {
                                await fetch("/api/admin/refunds", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refundId: r.id, decision: "processed", restoreStock: true }) });
                                void loadSection("refunds");
                              }}>Approve</Button>
                              <Button size="sm" variant="outline" onClick={async () => {
                                await fetch("/api/admin/refunds", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refundId: r.id, decision: "rejected" }) });
                                void loadSection("refunds");
                              }}>Reject</Button>
                            </>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          )}

          {section === "customers" && (
            <div className="space-y-6">
              <div>
                <h2 className="mb-2.5 font-display text-sm font-semibold text-fg">Registered Customers</h2>
                <Table>
                  <TableHeader><TableRow><TableHead>Customer</TableHead><TableHead>Currency</TableHead><TableHead>Orders</TableHead><TableHead>Loyalty Pts</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {customersData.customers.length === 0 ? (
                      <TableRow><TableCell colSpan={4} className="text-center text-fg-muted">No customer accounts registered yet.</TableCell></TableRow>
                    ) : customersData.customers.map((c) => (
                      <TableRow key={String(c.id)}>
                        <TableCell><div className="font-medium text-fg">{String(c.full_name)}</div><div className="text-xs text-fg-muted">{String(c.email)}</div></TableCell>
                        <TableCell className="text-xs">{String(c.preferred_currency)}</TableCell>
                        <TableCell className="font-mono text-xs">{String(c.order_count)}</TableCell>
                        <TableCell className="font-mono text-xs">{String(c.loyalty_points)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div>
                <h2 className="mb-2.5 font-display text-sm font-semibold text-fg">
                  Notify Me / Newsletter Subscribers ({(customersData.subscribers || []).length})
                </h2>
                <Table>
                  <TableHeader><TableRow><TableHead>Email</TableHead><TableHead>Status</TableHead><TableHead>Subscribed At</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {(customersData.subscribers || []).length === 0 ? (
                      <TableRow><TableCell colSpan={3} className="text-center text-fg-muted">No &ldquo;Notify Me&rdquo; signups yet.</TableCell></TableRow>
                    ) : (customersData.subscribers || []).map((s) => (
                      <TableRow key={String(s.id)}>
                        <TableCell className="font-medium text-fg">{String(s.email)}</TableCell>
                        <TableCell><Badge tone={s.subscribed ? "success" : "neutral"}>{s.subscribed ? "Subscribed" : "Unsubscribed"}</Badge></TableCell>
                        <TableCell className="font-mono text-xs">{String(s.created_at).slice(0, 19).replace("T", " ")}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div>
                <h2 className="mb-2.5 font-display text-sm font-semibold text-fg">
                  Out-of-Stock Restock Alerts ({(customersData.availabilityAlerts || []).length})
                </h2>
                <Table>
                  <TableHeader><TableRow><TableHead>Email</TableHead><TableHead>Product / Plan</TableHead><TableHead>SKU</TableHead><TableHead>Requested At</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {(customersData.availabilityAlerts || []).length === 0 ? (
                      <TableRow><TableCell colSpan={4} className="text-center text-fg-muted">No restock alerts requested yet.</TableCell></TableRow>
                    ) : (customersData.availabilityAlerts || []).map((a) => (
                      <TableRow key={String(a.id)}>
                        <TableCell className="font-medium text-fg">{String(a.email)}</TableCell>
                        <TableCell className="text-xs">{String(a.product_name)} — {String(a.variant_name)}</TableCell>
                        <TableCell className="font-mono text-xs">{String(a.sku)}</TableCell>
                        <TableCell className="font-mono text-xs">{String(a.created_at).slice(0, 19).replace("T", " ")}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {section === "api-usage" && (
            <Table>
              <TableHeader><TableRow><TableHead>Prefix</TableHead><TableHead>Provider</TableHead><TableHead>Customer</TableHead><TableHead>Usage</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {customersData.apiUsageSummary.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center text-fg-muted">No scoped API tokens issued yet.</TableCell></TableRow>
                ) : customersData.apiUsageSummary.map((k) => (
                  <TableRow key={String(k.id)}>
                    <TableCell className="font-mono text-xs">{String(k.key_prefix)}</TableCell>
                    <TableCell className="text-xs">{String(k.provider)}</TableCell>
                    <TableCell className="text-xs">{String(k.customer_email)}</TableCell>
                    <TableCell className="font-mono text-xs">{String(k.units_used)} / {String(k.quota_units)}</TableCell>
                    <TableCell><Badge tone={k.status === "active" ? "success" : "danger"}>{String(k.status)}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {section === "coupons" && (
            <div className="space-y-4">
              <Card className="p-4">
                <form
                  className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-5"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const res = await fetch("/api/admin/coupons", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        code: newCoupon.code,
                        description: newCoupon.description,
                        discount_type: newCoupon.discount_type,
                        discount_value: Number(newCoupon.discount_value),
                        currency: newCoupon.discount_type === "fixed" ? "INR" : null,
                      }),
                    });
                    if (res.ok) {
                      toast("Coupon created.", "success");
                      setNewCoupon({ code: "", description: "", discount_type: "percentage", discount_value: "10" });
                      void loadSection("coupons");
                    } else {
                      toast((await res.json()).error || "Failed", "error");
                    }
                  }}
                >
                  <Input required placeholder="WELCOME10" value={newCoupon.code} onChange={(e) => setNewCoupon((c) => ({ ...c, code: e.target.value.toUpperCase() }))} className="font-mono" />
                  <Input placeholder="Description" value={newCoupon.description} onChange={(e) => setNewCoupon((c) => ({ ...c, description: e.target.value }))} />
                  <Select value={newCoupon.discount_type} onChange={(e) => setNewCoupon((c) => ({ ...c, discount_type: e.target.value }))}>
                    <option value="percentage">Percentage %</option>
                    <option value="fixed">Fixed INR</option>
                  </Select>
                  <Input type="number" min={1} required value={newCoupon.discount_value} onChange={(e) => setNewCoupon((c) => ({ ...c, discount_value: e.target.value }))} />
                  <Button type="submit">Create Coupon</Button>
                </form>
              </Card>
              <Table>
                <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Discount</TableHead><TableHead>Used</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                <TableBody>
                  {coupons.length === 0 ? (
                    <TableRow><TableCell colSpan={4} className="text-center text-fg-muted">No coupons created yet.</TableCell></TableRow>
                  ) : coupons.map((c) => (
                    <TableRow key={String(c.id)}>
                      <TableCell className="font-mono font-bold text-fg">{String(c.code)}</TableCell>
                      <TableCell className="text-xs">{c.discount_type === "percentage" ? `${c.discount_value}%` : `₹${c.discount_value}`}</TableCell>
                      <TableCell className="font-mono text-xs">{String(c.usage_count)}</TableCell>
                      <TableCell><Badge tone={c.is_active ? "success" : "neutral"}>{c.is_active ? "Active" : "Paused"}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {section === "support-center" && <AdminSupportPanel />}
          {section === "telegram" && <AdminSettingsPanel mode="telegram" />}
          {section === "payment-settings" && <AdminSettingsPanel mode="payments" />}
          {section === "email-settings" && <AdminSettingsPanel mode="email" />}
          {section === "website-settings" && <AdminSettingsPanel mode="website" />}
          {section === "team-roles" && <AdminSettingsPanel mode="security" />}
          {section === "audit-logs" && <AdminSettingsPanel mode="audit" />}
        </main>
      </div>

      {/* Create Product Modal */}
      <Modal open={newProdOpen} onClose={() => setNewProdOpen(false)} title="Create Product">
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await fetch("/api/admin/products", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(newProd),
            });
            if (res.ok) {
              toast("Product created!", "success");
              setNewProdOpen(false);
              void loadSection("products");
            } else {
              toast((await res.json()).error || "Failed", "error");
            }
          }}
        >
          <Input required placeholder="Product Name" value={newProd.name} onChange={(e) => setNewProd((p) => ({ ...p, name: e.target.value, slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-") }))} />
          <div className="grid grid-cols-2 gap-2">
            <Input required placeholder="slug" value={newProd.slug} onChange={(e) => setNewProd((p) => ({ ...p, slug: e.target.value }))} className="font-mono" />
            <Input required placeholder="Brand" value={newProd.brand} onChange={(e) => setNewProd((p) => ({ ...p, brand: e.target.value }))} />
          </div>
          <Select value={newProd.category_id} onChange={(e) => setNewProd((p) => ({ ...p, category_id: e.target.value }))}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Input required placeholder="Short description" value={newProd.short_description} onChange={(e) => setNewProd((p) => ({ ...p, short_description: e.target.value }))} />
          <Textarea required placeholder="Full description" value={newProd.description} onChange={(e) => setNewProd((p) => ({ ...p, description: e.target.value }))} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setNewProdOpen(false)}>Cancel</Button>
            <Button type="submit">Create Product</Button>
          </div>
        </form>
      </Modal>

      {/* Import Encrypted License Keys Modal */}
      <Modal
        open={Boolean(licModalVariant)}
        onClose={() => setLicModalVariant(null)}
        title="Import Authorized License / Voucher Codes"
        description="Codes are encrypted with AES-256-GCM at rest and hashed to prevent duplicates. One code per line."
      >
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const codes = licCodesText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
            const res = await fetch("/api/admin/inventory", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ variantId: licModalVariant, codes }),
            });
            const data = await res.json();
            if (res.ok) {
              toast(`Imported ${data.inserted} encrypted keys (${data.skipped} skipped).`, "success");
              setLicCodesText("");
              setLicModalVariant(null);
              void loadSection("inventory");
            } else {
              toast(data.error || "Import failed", "error");
            }
          }}
        >
          <Textarea required rows={6} value={licCodesText} onChange={(e) => setLicCodesText(e.target.value)} placeholder="VOUCHER-CODE-1&#10;VOUCHER-CODE-2" className="font-mono text-xs" />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setLicModalVariant(null)}>Cancel</Button>
            <Button type="submit">Encrypt &amp; Import</Button>
          </div>
        </form>
      </Modal>

      {/* Manual Fulfilment Modal */}
      <Modal
        open={Boolean(fulfilModalOrder)}
        onClose={() => setFulfilModalOrder(null)}
        title="Complete Manual Fulfilment"
        description="Provide authorized redemption instructions or confirmation note (encrypted at rest). Never enter third-party account passwords."
      >
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await fetch("/api/admin/orders", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ orderId: fulfilModalOrder, action: "fulfil_manual", deliveryNote: fulfilNote }),
            });
            if (res.ok) {
              toast("Order marked fulfilled and customer emailed.", "success");
              setFulfilModalOrder(null);
              setFulfilNote("");
              void loadSection("orders");
            }
          }}
        >
          <Textarea required value={fulfilNote} onChange={(e) => setFulfilNote(e.target.value)} placeholder="e.g., Official workspace invite sent to your registered email address." />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setFulfilModalOrder(null)}>Cancel</Button>
            <Button type="submit">Confirm Fulfilment</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
