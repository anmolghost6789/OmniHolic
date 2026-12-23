"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Upload, Trash2, Send, BookOpen, MessageSquare, Sparkles } from "lucide-react";
import { Badge, Card, EmptyState, Input, Select, Textarea } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useStore } from "@/components/providers";

export function AdminSupportPanel() {
  const { toast } = useStore();
  const [sub, setSub] = useState<"tickets" | "chats" | "kb" | "ai">("tickets");
  const [tickets, setTickets] = useState<Array<Record<string, unknown>>>([]);
  const [chats, setChats] = useState<Array<Record<string, unknown>>>([]);
  const [analytics, setAnalytics] = useState<Record<string, unknown>>({});
  const [aiSettings, setAiSettings] = useState<Record<string, unknown>>({});
  const [docs, setDocs] = useState<Array<Record<string, unknown>>>([]);
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});
  const [kbTitle, setKbTitle] = useState("");
  const [kbCategory, setKbCategory] = useState("faq");
  const [kbLang, setKbLang] = useState("en");
  const [kbContent, setKbContent] = useState("");
  const [kbFile, setKbFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    const [sRes, kRes] = await Promise.all([
      fetch("/api/admin/support", { cache: "no-store" }),
      fetch("/api/admin/kb", { cache: "no-store" }),
    ]);
    if (sRes.ok) {
      const sd = await sRes.json();
      setTickets(sd.tickets || []);
      setChats(sd.chats || []);
      setAnalytics(sd.analytics || {});
      setAiSettings(sd.aiSettings || {});
    }
    if (kRes.ok) {
      setDocs((await kRes.json()).documents || []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const sendReply = async (ticketId: string, status: string) => {
    const body = (replyMap[ticketId] || "").trim();
    if (!body) return;
    const res = await fetch("/api/admin/support", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reply_ticket", ticketId, message: body, status }),
    });
    if (res.ok) {
      toast("Reply saved to ticket.", "success");
      setReplyMap((m) => ({ ...m, [ticketId]: "" }));
      void load();
    }
  };

  const uploadKb = async (e: React.FormEvent) => {
    e.preventDefault();
    let res: Response;
    if (kbFile) {
      const fd = new FormData();
      fd.set("title", kbTitle || kbFile.name);
      fd.set("category", kbCategory);
      fd.set("language", kbLang);
      fd.set("file", kbFile);
      if (kbContent) fd.set("content", kbContent);
      res = await fetch("/api/admin/kb", { method: "POST", body: fd });
    } else {
      res = await fetch("/api/admin/kb", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: kbTitle, category: kbCategory, language: kbLang, content: kbContent }),
      });
    }
    const data = await res.json();
    if (res.ok) {
      toast(`Indexed ${data.chunks} knowledge base chunks`, "success");
      setKbTitle("");
      setKbContent("");
      setKbFile(null);
      void load();
    } else {
      toast(data.error || "Upload failed", "error");
    }
  };

  const saveAiSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/support", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_ai_settings",
        aiSettings: {
          enabled: Boolean(aiSettings.enabled),
          bot_name: String(aiSettings.bot_name || "Omniholic AI Support"),
          system_instructions: String(aiSettings.system_instructions || ""),
          escalation_rules: String(aiSettings.escalation_rules || "{}"),
        },
      }),
    });
    if (res.ok) toast("AI Support instructions updated.", "success");
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-3.5">
          <div className="text-[11px] text-fg-muted">Total AI Chats</div>
          <div className="mt-1 font-mono text-xl font-bold text-fg">{String(analytics.totalChats ?? 0)}</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-fg-muted">Escalated Chats</div>
          <div className="mt-1 font-mono text-xl font-bold text-fg">{String(analytics.escalatedChats ?? 0)}</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-fg-muted">Open Tickets</div>
          <div className="mt-1 font-mono text-xl font-bold text-fg">{String(analytics.openTickets ?? 0)}</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-fg-muted">Avg Rating</div>
          <div className="mt-1 font-mono text-xl font-bold text-fg">
            {analytics.avgFeedback ? Number(analytics.avgFeedback).toFixed(1) : "—"}
          </div>
        </Card>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: "tickets", label: "Tickets", icon: Send },
          { id: "chats", label: "Live Chats", icon: MessageSquare },
          { id: "kb", label: "Knowledge Base (RAG)", icon: BookOpen },
          { id: "ai", label: "AI Instructions & Rules", icon: Sparkles },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <Button key={t.id} variant={sub === t.id ? "primary" : "outline"} size="sm" onClick={() => setSub(t.id as typeof sub)}>
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {t.label}
            </Button>
          );
        })}
      </div>

      {sub === "tickets" && (
        tickets.length === 0 ? (
          <EmptyState title="No support tickets yet" description="Customer tickets and AI escalations will appear here." />
        ) : (
          <div className="space-y-3">
            {tickets.map((t) => (
              <Card key={String(t.id)} className="p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-fg">{String(t.ticket_number)}</span>
                    <span className="mx-2 text-fg-muted">·</span>
                    <span className="font-semibold text-fg">{String(t.subject)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge tone="neutral">{String(t.category)}</Badge>
                    <Badge tone={t.status === "resolved" ? "success" : "warning"}>{String(t.status)}</Badge>
                  </div>
                </div>
                <div className="mt-1 text-fg-muted">
                  From: {String(t.customer_email || t.guest_email || "Anonymous")}
                  {t.order_number ? ` · Order: ${t.order_number}` : ""}
                </div>
                <div className="mt-3 space-y-1.5">
                  {(t.messages as Array<Record<string, unknown>> | undefined)?.map((m, i) => (
                    <div key={i} className="rounded bg-subtle p-2 text-fg-secondary whitespace-pre-wrap">
                      <strong className="uppercase text-fg">{String(m.sender_type)}: </strong>
                      {String(m.body)}
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <Input
                    value={replyMap[String(t.id)] || ""}
                    onChange={(e) => setReplyMap((prev) => ({ ...prev, [String(t.id)]: e.target.value }))}
                    placeholder="Write support reply..."
                    className="h-9 text-xs"
                  />
                  <Button size="sm" onClick={() => void sendReply(String(t.id), "in_progress")}>Reply</Button>
                  <Button size="sm" variant="outline" onClick={() => void sendReply(String(t.id), "resolved")}>Reply &amp; Resolve</Button>
                </div>
              </Card>
            ))}
          </div>
        )
      )}

      {sub === "chats" && (
        chats.length === 0 ? (
          <EmptyState title="No chat sessions yet" description="Conversations from Omniholic Support will stream here." />
        ) : (
          <div className="space-y-3">
            {chats.map((c) => (
              <Card key={String(c.id)} className="p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-fg">{String(c.customer_email || "Guest session")} ({String(c.language)})</span>
                  <Badge tone={c.status === "escalated" ? "warning" : "success"}>{String(c.status)}</Badge>
                </div>
                <div className="mt-2 space-y-1">
                  {(c.messages as Array<Record<string, unknown>> | undefined)?.map((m, i) => (
                    <div key={i} className="text-fg-secondary">
                      <strong className="uppercase text-fg">{String(m.sender)}: </strong>
                      {String(m.content).slice(0, 220)}
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        )
      )}

      {sub === "kb" && (
        <div className="space-y-5">
          <Card className="p-5">
            <h3 className="font-display text-sm font-semibold text-fg">Upload Knowledge Base Document</h3>
            <p className="mt-1 text-xs text-fg-muted">
              Supports PDF, Markdown, TXT, or pasted text. Content is chunked automatically for grounded RAG retrieval.
            </p>
            <form onSubmit={uploadKb} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Input value={kbTitle} onChange={(e) => setKbTitle(e.target.value)} placeholder="Document title" required={!kbFile} />
                <Select value={kbCategory} onChange={(e) => setKbCategory(e.target.value)}>
                  <option value="faq">FAQ</option>
                  <option value="manual">Product Manual</option>
                  <option value="activation_guide">Activation Guide</option>
                  <option value="troubleshooting">Troubleshooting</option>
                  <option value="refund_policy">Refund Policy</option>
                  <option value="api_guide">API Guide</option>
                </Select>
                <Select value={kbLang} onChange={(e) => setKbLang(e.target.value)}>
                  <option value="en">English</option>
                  <option value="hi">Hindi</option>
                  <option value="both">Bilingual (EN + HI)</option>
                </Select>
              </div>
              <input
                type="file"
                accept=".pdf,.txt,.md,.json"
                onChange={(e) => setKbFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-fg-muted"
              />
              <Textarea value={kbContent} onChange={(e) => setKbContent(e.target.value)} placeholder="Paste documentation text (optional if uploading a file)..." />
              <Button type="submit" size="sm">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Index Document
              </Button>
            </form>
          </Card>

          <div className="space-y-2">
            {docs.map((d) => (
              <Card key={String(d.id)} className="flex items-center justify-between gap-3 p-3.5 text-xs">
                <div>
                  <div className="font-semibold text-fg">{String(d.title)}</div>
                  <div className="text-fg-muted">{String(d.category)} · {String(d.language)} · {String(d.chunk_count)} chunks</div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    await fetch(`/api/admin/kb?id=${encodeURIComponent(String(d.id))}`, { method: "DELETE" });
                    void load();
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5 text-danger" />
                </Button>
              </Card>
            ))}
          </div>
        </div>
      )}

      {sub === "ai" && (
        <Card className="p-5">
          <h3 className="font-display text-sm font-semibold text-fg">Omniholic AI Support Configuration</h3>
          <form onSubmit={saveAiSettings} className="mt-4 space-y-4 text-xs">
            <label className="flex items-center gap-2 font-medium text-fg">
              <input
                type="checkbox"
                checked={Boolean(aiSettings.enabled)}
                onChange={(e) => setAiSettings((s) => ({ ...s, enabled: e.target.checked }))}
              />
              Enable Omniholic AI Support Agent
            </label>
            <div>
              <label className="mb-1 block font-medium text-fg">Bot Display Name</label>
              <Input
                value={String(aiSettings.bot_name || "")}
                onChange={(e) => setAiSettings((s) => ({ ...s, bot_name: e.target.value }))}
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-fg">System Safety Instructions</label>
              <Textarea
                value={String(aiSettings.system_instructions || "")}
                onChange={(e) => setAiSettings((s) => ({ ...s, system_instructions: e.target.value }))}
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-fg">Escalation Rules (JSON)</label>
              <Textarea
                className="font-mono text-xs"
                value={String(aiSettings.escalation_rules || "{}")}
                onChange={(e) => setAiSettings((s) => ({ ...s, escalation_rules: e.target.value }))}
              />
            </div>
            <Button type="submit" size="sm">Save AI Rules</Button>
          </form>
        </Card>
      )}
    </div>
  );
}
