import crypto from "node:crypto";
import { getSqliteDb } from "../db/sqlite";
import { generateTicketNumber } from "../crypto";
import { getActiveAiProvider } from "../env";
import { formatMoney } from "../format";
import type { CurrencyCode, LocaleCode, UserSession } from "../types";
import { listProducts } from "./catalogue";
import { sendTelegramAdminAlert } from "./telegram";

export interface ToolResult {
  name: string;
  summary: string;
  data?: unknown;
}

export interface KbCitation {
  documentId: string;
  title: string;
  category: string;
  excerpt: string;
}

// ---------------------------------------------------------------------------
// 10 SECURE, PERMISSION-CHECKED BACKEND TOOL FUNCTIONS (MODULE 24)
// ---------------------------------------------------------------------------

export function get_customer_orders(session: UserSession | null) {
  if (!session) return { authorized: false, orders: [], error: "Please sign in to look up your orders." };
  const db = getSqliteDb();
  const rows = db
    .prepare(
      `SELECT id, order_number, status, total_minor, currency, created_at
       FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 10`
    )
    .all(session.userId);
  return {
    authorized: true,
    orders: rows.map((r) => ({
      orderNumber: String(r.order_number),
      status: String(r.status),
      total: formatMoney(Number(r.total_minor), r.currency as CurrencyCode),
      createdAt: String(r.created_at),
    })),
  };
}

export function get_order_status(session: UserSession | null, orderNumber: string) {
  if (!session) return { authorized: false, error: "Please sign in so we can verify ownership of this order." };
  const db = getSqliteDb();
  const row = db
    .prepare(
      `SELECT id, order_number, status, total_minor, currency, created_at, updated_at
       FROM orders WHERE UPPER(order_number) = UPPER(?) AND user_id = ?`
    )
    .get(orderNumber.trim(), session.userId);
  if (!row) return { authorized: true, found: false, error: "No order matching that number was found under your account." };
  return {
    authorized: true,
    found: true,
    orderNumber: String(row.order_number),
    status: String(row.status),
    total: formatMoney(Number(row.total_minor), row.currency as CurrencyCode),
    updatedAt: String(row.updated_at),
  };
}

export function get_payment_status(session: UserSession | null, orderNumber: string) {
  if (!session) return { authorized: false, error: "Sign in to check your payment status." };
  const db = getSqliteDb();
  const row = db
    .prepare(
      `SELECT o.order_number, p.provider, p.status, p.amount_minor, p.currency, p.paid_at, p.signature_verified
       FROM orders o
       LEFT JOIN payments p ON p.order_id = o.id
       WHERE UPPER(o.order_number) = UPPER(?) AND o.user_id = ?
       ORDER BY p.created_at DESC LIMIT 1`
    )
    .get(orderNumber.trim(), session.userId);
  if (!row) return { authorized: true, found: false, error: "Order not found under your account." };
  return {
    authorized: true,
    found: true,
    orderNumber: String(row.order_number),
    provider: row.provider ? String(row.provider) : "not_initiated",
    paymentStatus: row.status ? String(row.status) : "unpaid",
    verified: Boolean(row.signature_verified),
    amount: row.amount_minor ? formatMoney(Number(row.amount_minor), row.currency as CurrencyCode) : null,
    paidAt: row.paid_at ? String(row.paid_at) : null,
  };
}

export function get_product_details(query: string) {
  const hits = listProducts({ query, limit: 3 });
  return hits.map((p) => {
    const def = p.variants.find((v) => v.is_default) || p.variants[0];
    return {
      slug: p.slug,
      name: p.name,
      brand: p.brand,
      category: p.category_name,
      deliveryType: p.delivery_type,
      licenseType: p.license_type,
      startingPriceInr: def ? formatMoney(def.prices.INR.amount_minor, "INR") : null,
      startingPriceUsd: def ? formatMoney(def.prices.USD.amount_minor, "USD") : null,
      variants: p.variants.map((v) => `${v.name} (${v.status})`).join(", "),
    };
  });
}

export function get_product_availability(query: string) {
  const hits = listProducts({ query, limit: 3 });
  return hits.map((p) => ({
    name: p.name,
    variants: p.variants.map((v) => ({
      sku: v.sku,
      name: v.name,
      status: v.status,
      quantityAvailable: v.quantity_available,
    })),
  }));
}

export function get_delivery_status(session: UserSession | null, orderNumber: string) {
  if (!session) return { authorized: false, error: "Sign in to view delivery status." };
  const db = getSqliteDb();
  const rows = db
    .prepare(
      `SELECT o.order_number, oi.product_name, oi.variant_name, dd.method, dd.status, dd.delivered_at, dd.expires_at
       FROM orders o
       JOIN order_items oi ON oi.order_id = o.id
       LEFT JOIN digital_deliveries dd ON dd.order_item_id = oi.id
       WHERE UPPER(o.order_number) = UPPER(?) AND o.user_id = ?`
    )
    .all(orderNumber.trim(), session.userId);
  if (rows.length === 0) return { authorized: true, found: false, error: "Order not found under your account." };
  return {
    authorized: true,
    found: true,
    deliveries: rows.map((r) => ({
      orderNumber: String(r.order_number),
      item: `${r.product_name} — ${r.variant_name}`,
      method: r.method ? String(r.method) : "pending",
      status: r.status ? String(r.status) : "awaiting_payment",
      deliveredAt: r.delivered_at ? String(r.delivered_at) : null,
      expiresAt: r.expires_at ? String(r.expires_at) : null,
    })),
  };
}

export function get_subscription_expiry(session: UserSession | null) {
  if (!session) return { authorized: false, error: "Sign in to check your subscription expiries." };
  const db = getSqliteDb();
  const rows = db
    .prepare(
      `SELECT o.order_number, oi.product_name, oi.variant_name, dd.expires_at, dd.status
       FROM digital_deliveries dd
       JOIN order_items oi ON oi.id = dd.order_item_id
       JOIN orders o ON o.id = dd.order_id
       WHERE o.user_id = ? AND dd.expires_at IS NOT NULL
       ORDER BY dd.expires_at ASC LIMIT 10`
    )
    .all(session.userId);
  return {
    authorized: true,
    subscriptions: rows.map((r) => ({
      orderNumber: String(r.order_number),
      item: `${r.product_name} — ${r.variant_name}`,
      status: String(r.status),
      expiresAt: String(r.expires_at),
    })),
  };
}

export function create_support_ticket(params: {
  session: UserSession | null;
  subject: string;
  category: string;
  message: string;
  orderNumber?: string;
  chatSessionId?: string;
}) {
  const db = getSqliteDb();
  const ticketId = crypto.randomUUID();
  const ticketNumber = generateTicketNumber();
  const now = new Date().toISOString();

  let orderId: string | null = null;
  if (params.orderNumber && params.session) {
    const o = db
      .prepare(`SELECT id FROM orders WHERE UPPER(order_number) = UPPER(?) AND user_id = ?`)
      .get(params.orderNumber.trim(), params.session.userId);
    if (o) orderId = String(o.id);
  }

  db.prepare(
    `INSERT INTO support_tickets (id, ticket_number, user_id, order_id, chat_session_id, category, priority, status, subject, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'normal', 'open', ?, ?, ?)`
  ).run(
    ticketId,
    ticketNumber,
    params.session?.userId ?? null,
    orderId,
    params.chatSessionId ?? null,
    params.category,
    params.subject.slice(0, 150),
    now,
    now
  );

  db.prepare(
    `INSERT INTO ticket_messages (id, ticket_id, sender_type, sender_user_id, body, created_at)
     VALUES (?, ?, 'customer', ?, ?, ?)`
  ).run(crypto.randomUUID(), ticketId, params.session?.userId ?? null, params.message.slice(0, 3000), now);

  return { ticketId, ticketNumber, status: "open" };
}

export function get_support_ticket_status(session: UserSession | null, ticketNumber: string) {
  if (!session) return { authorized: false, error: "Sign in to view ticket statuses." };
  const db = getSqliteDb();
  const row = db
    .prepare(
      `SELECT ticket_number, subject, category, status, updated_at
       FROM support_tickets WHERE UPPER(ticket_number) = UPPER(?) AND user_id = ?`
    )
    .get(ticketNumber.trim(), session.userId);
  if (!row) return { authorized: true, found: false, error: "Ticket not found under your account." };
  return { authorized: true, found: true, ...row };
}

export async function escalate_to_human(params: {
  session: UserSession | null;
  chatSessionId: string;
  orderNumber?: string;
  category?: string;
  reason: string;
}) {
  const db = getSqliteDb();
  const messages = db
    .prepare(`SELECT sender, content, created_at FROM chat_messages WHERE session_id = ? ORDER BY created_at ASC LIMIT 30`)
    .all(params.chatSessionId);
  const transcript = messages
    .map((m) => `[${String(m.sender).toUpperCase()}] ${String(m.content)}`)
    .join("\n")
    .slice(0, 2800);

  const ticket = create_support_ticket({
    session: params.session,
    subject: `Escalation: ${params.reason.slice(0, 90)}`,
    category: params.category || "general",
    orderNumber: params.orderNumber,
    chatSessionId: params.chatSessionId,
    message: `Escalated from Omniholic AI Support.\nOrder Ref: ${params.orderNumber || "Not provided"}\nReason: ${params.reason}\n\n--- Chat History ---\n${transcript}`,
  });

  db.prepare(`UPDATE chat_sessions SET status = 'escalated', escalated_ticket_id = ?, updated_at = ? WHERE id = ?`).run(
    ticket.ticketId,
    new Date().toISOString(),
    params.chatSessionId
  );

  await sendTelegramAdminAlert(
    "support_escalation",
    `Ticket: ${ticket.ticketNumber}\nCategory: ${params.category || "general"}\nOrder Ref: ${params.orderNumber || "None"}\nReason: ${params.reason.slice(0, 180)}`
  );

  return ticket;
}

// ---------------------------------------------------------------------------
// RAG KNOWLEDGE BASE RETRIEVAL (Lexical TF-scoring on SQLite, pgvector on Supabase)
// ---------------------------------------------------------------------------
const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "your", "have", "what", "how", "can", "are", "you", "not", "but", "was", "will", "about", "please", "help", "need", "mera", "hai", "kya", "nahi", "kar", "mein",
]);

export function searchKnowledgeBase(query: string, limit = 3): KbCitation[] {
  const db = getSqliteDb();
  const terms = query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));

  if (terms.length === 0) return [];

  const rows = db
    .prepare(
      `SELECT c.content, d.id AS document_id, d.title, d.category
       FROM kb_chunks c
       JOIN kb_documents d ON d.id = c.document_id
       WHERE d.is_published = 1`
    )
    .all();

  const scored = rows
    .map((r) => {
      const hay = `${r.title} ${r.category} ${r.content}`.toLowerCase();
      let score = 0;
      for (const t of terms) {
        if (hay.includes(t)) score += String(r.title).toLowerCase().includes(t) ? 3 : 1;
      }
      return { row: r, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored.map(({ row }) => ({
    documentId: String(row.document_id),
    title: String(row.title),
    category: String(row.category),
    excerpt: String(row.content).slice(0, 320),
  }));
}

// ---------------------------------------------------------------------------
// SAFETY GUARDRAILS
// ---------------------------------------------------------------------------
const SENSITIVE_REQUEST_RE = /\b(password|otp|cvv|card number|upi pin|secret key|private key|master key)\b/i;

function extractOrderNumber(text: string): string | null {
  const m = text.match(/(?:OMN|EVR)-\d{6}-[A-Z0-9]{4,8}/i);
  return m ? m[0].toUpperCase() : null;
}

function extractTicketNumber(text: string): string | null {
  const m = text.match(/TKT-[A-Z0-9]{4,8}/i);
  return m ? m[0].toUpperCase() : null;
}

function detectLanguage(text: string, fallback: LocaleCode): LocaleCode {
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  if (/\b(mera|meri|nahi|hai|madad|paise|kaam|chahiye|refund chahiye|namaste)\b/i.test(text)) return "hi";
  return fallback;
}

// ---------------------------------------------------------------------------
// MAIN ORCHESTRATOR (LLM Provider + Tool Calling + RAG Grounding)
// ---------------------------------------------------------------------------
export async function handleAiSupportTurn(params: {
  session: UserSession | null;
  chatSessionId: string;
  userMessage: string;
  requestedLanguage: LocaleCode;
}): Promise<{ reply: string; toolsUsed: ToolResult[]; citations: KbCitation[]; escalatedTicketNumber?: string }> {
  const db = getSqliteDb();
  const lang = detectLanguage(params.userMessage, params.requestedLanguage);
  const msgLower = params.userMessage.toLowerCase();
  const toolsUsed: ToolResult[] = [];
  const citations = searchKnowledgeBase(params.userMessage, 3);

  // Safety check: remind customer never to share sensitive credentials
  if (SENSITIVE_REQUEST_RE.test(params.userMessage) && /\b\d{6}\b|\b\d{12,16}\b/.test(params.userMessage)) {
    const reply =
      lang === "hi"
        ? "सुरक्षा चेतावनी: कृपया चैट में कभी भी अपना पासवर्ड, OTP, CVV, UPI PIN या पूरा कार्ड नंबर साझा न करें। हमारी टीम इसकी कभी मांग नहीं करती। कृपया अपना केवल ऑर्डर नंबर (जैसे OMN-202612-XXXXXX) भेजें।"
        : "Security notice: Please never share passwords, OTPs, CVVs, UPI PINs, or full payment card numbers in chat. OMNIHOLIC never asks for them. Only share your Order Number (e.g., OMN-202612-XXXXXX) if needed.";
    return { reply, toolsUsed, citations };
  }

  const orderNum = extractOrderNumber(params.userMessage);
  const ticketNum = extractTicketNumber(params.userMessage);

  // Escalate if customer explicitly asks for human support
  if (/(talk to human|human agent|speak to support|escalate|agent se baat|इंसान|ह्यूमन)/i.test(params.userMessage)) {
    const escalated = await escalate_to_human({
      session: params.session,
      chatSessionId: params.chatSessionId,
      orderNumber: orderNum ?? undefined,
      category: /refund|रिफंड/i.test(params.userMessage)
        ? "refund"
        : /payment|पेमेंट/i.test(params.userMessage)
        ? "payment"
        : "general",
      reason: params.userMessage,
    });
    toolsUsed.push({ name: "escalate_to_human", summary: `Created ticket ${escalated.ticketNumber}`, data: escalated });
    const reply =
      lang === "hi"
        ? `मैंने आपकी चैट हमारी सहायता टीम को भेज दी है। आपका टिकट नंबर **${escalated.ticketNumber}** है और पूरी चैट हिस्ट्री संलग्न कर दी गई है। हमारी टीम जल्द संपर्क करेगी।`
        : `I have transferred your conversation with full chat history to our human support team. Your ticket number is **${escalated.ticketNumber}**. A support specialist will review and reply shortly.`;
    return { reply, toolsUsed, citations, escalatedTicketNumber: escalated.ticketNumber };
  }

  // Run permission-checked live backend tools based on intent
  if (ticketNum) {
    const t = get_support_ticket_status(params.session, ticketNum);
    toolsUsed.push({ name: "get_support_ticket_status", summary: `Looked up ${ticketNum}`, data: t });
  }
  if (orderNum) {
    toolsUsed.push({ name: "get_order_status", summary: `Checked order ${orderNum}`, data: get_order_status(params.session, orderNum) });
    if (/(payment|paid|pending|deducted|पेमेंट|पैसे)/i.test(msgLower)) {
      toolsUsed.push({ name: "get_payment_status", summary: `Checked payment for ${orderNum}`, data: get_payment_status(params.session, orderNum) });
    }
    if (/(deliver|key|code|working|activation|डिलीवर|काम)/i.test(msgLower)) {
      toolsUsed.push({ name: "get_delivery_status", summary: `Checked delivery for ${orderNum}`, data: get_delivery_status(params.session, orderNum) });
    }
  } else if (/(my order|order status|recent order|mera order|order check|मेरा ऑर्डर)/i.test(msgLower)) {
    toolsUsed.push({ name: "get_customer_orders", summary: "Fetched recent customer orders", data: get_customer_orders(params.session) });
  }

  if (/(expir|renew|validity|समाप्त|रिन्यू)/i.test(msgLower)) {
    toolsUsed.push({ name: "get_subscription_expiry", summary: "Checked subscription expiry dates", data: get_subscription_expiry(params.session) });
  }

  const productKeywordMatch = msgLower.match(/(chatgpt|gemini|claude|perplexity|copilot|adobe|premiere|acrobat|canva|figma|microsoft|365|notion|ilovepdf|nordvpn|spotify|netflix|duolingo|autodesk|groq|elevenlabs|capcut|runway)/i);
  if (productKeywordMatch) {
    toolsUsed.push({
      name: "get_product_details",
      summary: `Looked up product "${productKeywordMatch[1]}"`,
      data: get_product_details(productKeywordMatch[1]),
    });
    if (/(stock|available|price|उपलब्ध|कीमत)/i.test(msgLower)) {
      toolsUsed.push({
        name: "get_product_availability",
        summary: `Checked live stock for "${productKeywordMatch[1]}"`,
        data: get_product_availability(productKeywordMatch[1]),
      });
    }
  }

  // If an external LLM provider key is configured, call it strictly grounded in toolsUsed + citations
  const provider = getActiveAiProvider();
  const aiCfg = db.prepare(`SELECT system_instructions FROM ai_settings WHERE id = 1`).get();
  const systemInstructions = String(
    aiCfg?.system_instructions ||
      "You are Omniholic AI Support for Omniholic.com. Match the user's language (English or Hindi). Never fabricate order or payment status. Never request passwords, OTPs, or card numbers."
  );

  if (provider !== "none") {
    const contextBlock = JSON.stringify({
      language: lang,
      customerAuthenticated: Boolean(params.session),
      verifiedBackendToolResults: toolsUsed.map((t) => ({ tool: t.name, result: t.data })),
      knowledgeBaseExcerpts: citations.map((c) => ({ title: c.title, excerpt: c.excerpt })),
    });
    try {
      const llmReply = await callConfiguredLlm(provider, systemInstructions, contextBlock, params.userMessage);
      if (llmReply) {
        return { reply: llmReply, toolsUsed, citations };
      }
    } catch (err) {
      console.error("[AI Support] LLM provider failed, falling back to grounded orchestrator:", err);
    }
  }

  // Deterministic, truthful RAG + live-tool response builder (ZERO hallucinated data)
  const lines: string[] = [];

  for (const t of toolsUsed) {
    if (t.name === "get_customer_orders") {
      const d = t.data as ReturnType<typeof get_customer_orders>;
      if (!d.authorized) {
        lines.push(
          lang === "hi"
            ? "अपने ऑर्डर देखने के लिए कृपया पहले साइन इन करें (Account → Sign In)।"
            : "Please sign in to your OMNIHOLIC account so I can securely check your orders."
        );
      } else if (d.orders.length === 0) {
        lines.push(
          lang === "hi"
            ? "आपके अकाउंट में अभी कोई ऑर्डर नहीं मिला।"
            : "I checked your account and there are no orders placed yet."
        );
      } else {
        lines.push(
          lang === "hi" ? "आपके हाल के ऑर्डर:" : "Here are your recent orders:"
        );
        d.orders.slice(0, 5).forEach((o) => {
          lines.push(`• **${o.orderNumber}** — ${o.total} (${o.status.replaceAll("_", " ")})`);
        });
      }
    } else if (t.name === "get_order_status") {
      const d = t.data as { authorized: boolean; found?: boolean; orderNumber?: string; status?: string; total?: string; error?: string };
      if (!d.authorized || !d.found) {
        lines.push(d.error || "Unable to verify that order.");
      } else {
        lines.push(
          lang === "hi"
            ? `ऑर्डर **${d.orderNumber}**: वर्तमान स्थिति **${String(d.status).replaceAll("_", " ")}** है (राशि: ${d.total})।`
            : `Order **${d.orderNumber}** is currently **${String(d.status).replaceAll("_", " ")}** (Total: ${d.total}).`
        );
      }
    } else if (t.name === "get_payment_status") {
      const d = t.data as { found?: boolean; paymentStatus?: string; verified?: boolean; amount?: string | null };
      if (d.found) {
        lines.push(
          lang === "hi"
            ? `पेमेंट स्थिति: **${d.paymentStatus}** (सिग्नेचर वेरिफाइड: ${d.verified ? "हां" : "नहीं"}${d.amount ? `, राशि: ${d.amount}` : ""})।`
            : `Payment status: **${d.paymentStatus}** (Signature verified: ${d.verified ? "Yes" : "No"}${d.amount ? `, Amount: ${d.amount}` : ""}).`
        );
      }
    } else if (t.name === "get_delivery_status") {
      const d = t.data as { found?: boolean; deliveries?: Array<{ item: string; status: string; method: string; expiresAt: string | null }> };
      if (d.found && d.deliveries) {
        lines.push(lang === "hi" ? "डिलीवरी स्थिति:" : "Delivery status:");
        for (const item of d.deliveries) {
          lines.push(`• ${item.item}: **${item.status}** (${item.method})${item.expiresAt ? ` — expires ${item.expiresAt.slice(0, 10)}` : ""}`);
        }
      }
    } else if (t.name === "get_subscription_expiry") {
      const d = t.data as ReturnType<typeof get_subscription_expiry>;
      if (!d.authorized) {
        lines.push(lang === "hi" ? "सब्सक्रिप्शन एक्सपायरी देखने के लिए कृपया साइन इन करें।" : d.error || "Please sign in.");
      } else if (!d.subscriptions || d.subscriptions.length === 0) {
        lines.push(lang === "hi" ? "कोई सक्रिय डिजिटल डिलीवरी नहीं मिली।" : "No delivered subscriptions with expiry dates were found on your account.");
      } else {
        lines.push(lang === "hi" ? "आपकी डिलीवरी एक्सपायरी तिथियाँ:" : "Your subscription expiry dates:");
        d.subscriptions.forEach((s) => lines.push(`• ${s.item} (${s.orderNumber}) — expires ${s.expiresAt.slice(0, 10)}`));
      }
    } else if (t.name === "get_product_details") {
      const items = t.data as ReturnType<typeof get_product_details>;
      if (items.length > 0) {
        const first = items[0];
        lines.push(
          lang === "hi"
            ? `**${first.name}** (${first.category}): शुरुआती कीमत ${first.startingPriceInr} / ${first.startingPriceUsd}, डिलीवरी: ${first.deliveryType}, लाइसेंस: ${first.licenseType}।`
            : `**${first.name}** (${first.category}): Starting at ${first.startingPriceInr} / ${first.startingPriceUsd} · Delivery: ${first.deliveryType} · License: ${first.licenseType}. Variants: ${first.variants}`
        );
      }
    }
  }

  if (/(refund|cancel|रिफंड|कैंसल)/i.test(msgLower)) {
    lines.push(
      lang === "hi"
        ? "रिफंड अनुरोध के लिए: सभी रिफंड मानव सहायता टीम की नीति जांच और मंजूरी के बाद ही प्रोसेस किए जाते हैं। यदि आपका ऑर्डर अभी एक्टिवेट नहीं हुआ है, तो आप Account → Orders से रिफंड अनुरोध भेज सकते हैं या Talk to Human पर क्लिक कर सकते हैं।"
        : "Refund requests require human review and policy verification before processing. Unactivated manual orders are eligible for cancellation. You can submit a request under Account → Orders or click **Talk to Human** with your Order Number."
    );
  }

  if (/(not working|issue|problem|error|fail|काम नहीं|समस्या|दिक्कत)/i.test(msgLower) && !orderNum) {
    lines.push(
      lang === "hi"
        ? "समस्या हल करने में मदद करने के लिए कृपया अपना **ऑर्डर नंबर** (जैसे OMN-202612-XXXXXX) भेजें। कृपया कभी भी पासवर्ड, OTP या कार्ड विवरण साझा न करें।"
        : "To troubleshoot step by step, please share your **Order Number** (for example `OMN-202612-XXXXXX`). Remember, never share passwords, OTPs, or payment card details."
    );
  }

  if (lines.length === 0 && citations.length > 0) {
    lines.push(citations[0].excerpt);
  }

  if (lines.length === 0) {
    lines.push(
      lang === "hi"
        ? "मैं एवरेस्ट एआई सपोर्ट हूँ। मैं आपके ऑर्डर स्टेटस, पेमेंट वेरिफिकेशन, डिलीवरी, एक्टिवेशन गाइड, API/BYOK सेटअप और रिफंड नीति में मदद कर सकता हूँ। कृपया अपना प्रश्न या ऑर्डर नंबर भेजें, या **Talk to Human** चुनें।"
        : "I'm Omniholic AI Support. I can help check your order status, payment verification, delivery status, activation guides, API/BYOK troubleshooting, and refund policy. Share your question or Order Number (e.g., `OMN-202612-XXXXXX`), or choose **Talk to Human** anytime."
    );
  }

  if (/(not working|issue|problem|error)/i.test(msgLower)) {
    lines.push(
      lang === "hi"
        ? "\nक्या इससे आपकी समस्या हल हुई? यदि नहीं, तो **Talk to Human** चुनें ताकि हम टिकट बना सकें।"
        : "\nDid this resolve your issue? If not, click **Talk to Human** and I'll escalate with your full conversation."
    );
  }

  return { reply: lines.join("\n"), toolsUsed, citations };
}

async function callConfiguredLlm(
  provider: "openai" | "gemini" | "anthropic",
  systemInstructions: string,
  contextBlock: string,
  userMessage: string
): Promise<string | null> {
  const fullSystem = `${systemInstructions}\n\nSTRICT GROUNDING RULES: Only cite order, payment, delivery, and availability facts present in verifiedBackendToolResults below. Never fabricate statuses or issue refunds. Never request passwords, OTPs, or card numbers.\n\nContext:\n${contextBlock}`;

  if (provider === "openai") {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.2,
        messages: [
          { role: "system", content: fullSystem },
          { role: "user", content: userMessage },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return data.choices?.[0]?.message?.content ?? null;
  }

  if (provider === "gemini") {
    const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: fullSystem }] },
          contents: [{ role: "user", parts: [{ text: userMessage }] }],
          generationConfig: { temperature: 0.2 },
        }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    return data.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
  }

  if (provider === "anthropic") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": process.env.ANTHROPIC_API_KEY!,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-latest",
        max_tokens: 600,
        system: fullSystem,
        messages: [{ role: "user", content: userMessage }],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { content?: Array<{ text?: string }> };
    return data.content?.[0]?.text ?? null;
  }

  return null;
}
