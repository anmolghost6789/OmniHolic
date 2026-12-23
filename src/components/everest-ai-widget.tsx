"use client";

import React, { useEffect, useRef, useState } from "react";
import { MessageCircle, X, Send, UserCheck, ShieldCheck, Globe, ThumbsUp, ThumbsDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useStore } from "./providers";

interface ChatMessage {
  id: string;
  sender: "customer" | "ai" | "admin" | "system";
  content: string;
  tool_calls?: Array<{ name: string; summary: string }>;
  citations?: Array<{ title: string }>;
  created_at?: string;
}

const QUICK_ACTIONS = {
  en: [
    "My Order",
    "Payment Problem",
    "Product Not Working",
    "Activation Help",
    "Refund Request",
    "Talk to Human",
  ],
  hi: [
    "मेरा ऑर्डर",
    "पेमेंट समस्या",
    "प्रोडक्ट काम नहीं कर रहा",
    "एक्टिवेशन मदद",
    "रिफंड अनुरोध",
    "Talk to Human",
  ],
};

export function OmniholicAiWidget() {
  const { user, toast } = useStore();
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<"en" | "hi">("en");
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [guestToken, setGuestToken] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [rated, setRated] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const savedSession = typeof window !== "undefined" ? localStorage.getItem("omniholic_chat_session") : null;
    const savedGuest = typeof window !== "undefined" ? localStorage.getItem("omniholic_chat_guest") : null;
    if (savedSession) setSessionId(savedSession);
    if (savedGuest) setGuestToken(savedGuest);
  }, []);

  useEffect(() => {
    if (!open || !sessionId || messages.length > 0) return;
    const qs = new URLSearchParams({ sessionId });
    if (guestToken && !user) qs.set("guestToken", guestToken);
    fetch(`/api/support/chat?${qs.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.messages?.length) {
          setMessages(
            data.messages.map((m: Record<string, unknown>) => ({
              id: String(m.id),
              sender: m.sender as ChatMessage["sender"],
              content: String(m.content),
              tool_calls: typeof m.tool_calls === "string" ? JSON.parse(m.tool_calls) : undefined,
              citations: typeof m.citations === "string" ? JSON.parse(m.citations) : undefined,
            }))
          );
        }
      })
      .catch(() => {});
  }, [open, sessionId, guestToken, user, messages.length]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setInput("");
    setMessages((prev) => [
      ...prev,
      { id: `local-${Date.now()}`, sender: "customer", content: trimmed },
    ]);
    setBusy(true);
    try {
      const res = await fetch("/api/support/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          guestToken,
          message: trimmed,
          language: lang,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        if (data.sessionId) {
          setSessionId(data.sessionId);
          localStorage.setItem("omniholic_chat_session", data.sessionId);
        }
        if (data.guestToken) {
          setGuestToken(data.guestToken);
          localStorage.setItem("omniholic_chat_guest", data.guestToken);
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            sender: "ai",
            content: data.reply,
            tool_calls: data.toolsUsed,
            citations: data.citations,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { id: `err-${Date.now()}`, sender: "system", content: data.error || "Unable to respond right now." },
        ]);
      }
    } finally {
      setBusy(false);
    }
  };

  const submitRating = async (rating: number) => {
    if (!sessionId) return;
    setRated(true);
    await fetch("/api/support/chat/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, guestToken, rating }),
    });
    toast(lang === "hi" ? "फीडबैक के लिए धन्यवाद!" : "Thanks for rating Omniholic Support!", "success");
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <section
          aria-label="Omniholic AI Support Chat"
          className="flex h-[548px] w-[calc(100vw-2.5rem)] max-w-[392px] flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_24px_64px_-16px_rgba(0,0,0,0.22)]"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-line bg-subtle/90 px-4 py-3.5 backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-accent-fg shadow-xs">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <div className="font-display text-sm font-semibold text-fg">Omniholic Support</div>
                <div className="text-[11px] text-fg-muted">
                  {lang === "hi" ? "अंग्रेजी और हिन्दी में सहायता" : "Orders, payments, setup & warranty help"}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLang((l) => (l === "en" ? "hi" : "en"))}
                className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-fg-secondary hover:text-fg cursor-pointer transition-colors"
                aria-label="Switch chat language between English and Hindi"
              >
                <Globe className="h-3 w-3" aria-hidden="true" />
                {lang === "en" ? "हिन्दी" : "EN"}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close support chat"
                className="rounded-full p-1.5 text-fg-muted hover:bg-elevated hover:text-fg cursor-pointer transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-canvas p-4 text-[13px]">
            {messages.length === 0 && (
              <div className="rounded-2xl border border-line bg-subtle p-4 text-fg-secondary">
                <p className="font-display font-semibold text-fg">
                  {lang === "hi" ? "नमस्ते! मैं आपकी कैसे मदद कर सकता हूँ?" : "Hi there. How can we help today?"}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-fg-muted">
                  {lang === "hi"
                    ? "मैं आपके ऑर्डर स्टेटस, पेमेंट वेरिफिकेशन, एक्टिवेशन गाइड या रिफंड नीति में मदद कर सकता हूँ। कृपया कभी भी पासवर्ड या OTP साझा न करें।"
                    : "Ask about an order, payment status, product warranty, activation steps, or connect with a human specialist. We never ask for passwords or OTPs."}
                </p>
              </div>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                className={cn(
                  "flex flex-col",
                  m.sender === "customer" ? "items-end" : "items-start"
                )}
              >
                <div
                  className={cn(
                    "max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 leading-relaxed",
                    m.sender === "customer"
                      ? "bg-accent text-accent-fg rounded-br-md"
                      : m.sender === "system"
                      ? "border border-danger/25 bg-danger-bg text-danger"
                      : "border border-line bg-subtle text-fg rounded-bl-md"
                  )}
                >
                  {m.content}
                </div>
                {m.tool_calls && m.tool_calls.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {m.tool_calls.map((tc, i) => (
                      <span
                        key={i}
                        className="rounded-full border border-line bg-subtle px-2 py-0.5 font-mono text-[10px] text-fg-muted"
                      >
                        {tc.name}
                      </span>
                    ))}
                  </div>
                )}
                {m.citations && m.citations.length > 0 && (
                  <div className="mt-1 text-[10px] text-fg-muted">
                    Source: {m.citations.map((c) => c.title).join(", ")}
                  </div>
                )}
              </div>
            ))}
            {busy && (
              <div className="inline-flex rounded-2xl border border-line bg-subtle px-3.5 py-2 text-xs text-fg-muted">
                {lang === "hi" ? "जांच हो रही है…" : "Checking live records…"}
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap gap-1.5 border-t border-line bg-subtle/60 px-3.5 py-2.5">
            {QUICK_ACTIONS[lang].map((action) => (
              <button
                key={action}
                type="button"
                onClick={() => void sendMessage(action)}
                disabled={busy}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50",
                  action === "Talk to Human"
                    ? "border-accent/30 bg-info-bg text-accent hover:opacity-85"
                    : "border-line bg-surface text-fg-secondary hover:text-fg"
                )}
              >
                {action === "Talk to Human" && <UserCheck className="mr-1 inline h-3 w-3" aria-hidden="true" />}
                {action}
              </button>
            ))}
          </div>

          {/* Feedback strip */}
          {sessionId && messages.length >= 2 && !rated && (
            <div className="flex items-center justify-between border-t border-line bg-canvas px-4 py-1.5 text-[11px] text-fg-muted">
              <span>{lang === "hi" ? "क्या यह मददगार था?" : "Was this helpful?"}</span>
              <div className="flex gap-2.5">
                <button type="button" onClick={() => void submitRating(5)} aria-label="Helpful" className="hover:text-success cursor-pointer">
                  <ThumbsUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => void submitRating(2)} aria-label="Not helpful" className="hover:text-danger cursor-pointer">
                  <ThumbsDown className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-line bg-surface p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={lang === "hi" ? "संदेश या ऑर्डर नंबर लिखें..." : "Ask a question or paste Order ID..."}
              className="h-10 flex-1 rounded-full border border-line-strong bg-subtle/60 px-4 text-xs text-fg placeholder:text-fg-muted focus-visible:border-accent"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send message"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-fg shadow-xs hover:bg-accent-hover disabled:opacity-40 cursor-pointer transition-colors"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close Omniholic Support" : "Open Omniholic Support"}
        className="inline-flex h-12 items-center gap-2 rounded-full border border-line/60 bg-action px-4.5 text-sm font-medium text-action-fg shadow-[0_12px_32px_-8px_rgba(0,0,0,0.28)] transition-all hover:scale-[1.03] hover:opacity-95 cursor-pointer"
      >
        {open ? <X className="h-5 w-5" aria-hidden="true" /> : <MessageCircle className="h-5 w-5" aria-hidden="true" />}
        <span className="hidden sm:inline">{open ? "Close" : "Support"}</span>
      </button>
    </div>
  );
}
