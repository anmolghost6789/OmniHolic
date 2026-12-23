export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function isRazorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

export function isRazorpayWebhookConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_WEBHOOK_SECRET);
}

export function isTestPaymentSimulatorEnabled(): boolean {
  return process.env.ENABLE_TEST_PAYMENT_SIMULATOR === "true";
}

export function isTelegramConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_ADMIN_CHAT_ID);
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

export function getActiveAiProvider(): "openai" | "gemini" | "anthropic" | "none" {
  const explicit = (process.env.AI_PROVIDER || "").toLowerCase();
  if (explicit === "openai" && process.env.OPENAI_API_KEY) return "openai";
  if (explicit === "gemini" && process.env.GEMINI_API_KEY) return "gemini";
  if (explicit === "anthropic" && process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.OPENAI_API_KEY) return "openai";
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return "none";
}

export function getSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
}

export function getIntegrationStatusSummary() {
  return {
    database: {
      mode: isSupabaseConfigured() ? "supabase_postgresql" : "local_sqlite",
      configured: isSupabaseConfigured(),
      label: isSupabaseConfigured()
        ? "Supabase PostgreSQL (Connected)"
        : process.env.VERCEL
        ? "Vercel ephemeral /tmp SQLite — resets across cold starts; connect Supabase PostgreSQL for persistent storage"
        : "Local SQLite database — configure Supabase env vars for production",
    },
    razorpay: {
      configured: isRazorpayConfigured(),
      webhookConfigured: isRazorpayWebhookConfigured(),
      simulatorEnabled: isTestPaymentSimulatorEnabled(),
      label: isRazorpayConfigured()
        ? "Razorpay Configured"
        : isTestPaymentSimulatorEnabled()
        ? "Test Mode Simulator Enabled (No Live Charges)"
        : "Pending Configuration",
    },
    telegram: {
      configured: isTelegramConfigured(),
      label: isTelegramConfigured() ? "Telegram Bot Connected" : "Pending Configuration",
    },
    email: {
      configured: isEmailConfigured(),
      label: isEmailConfigured() ? "Resend Connected" : "Pending Configuration (Outbox Logged)",
    },
    ai: {
      provider: getActiveAiProvider(),
      configured: getActiveAiProvider() !== "none",
      label:
        getActiveAiProvider() === "none"
          ? "Grounded RAG & Live Tools Mode (Add LLM API Key for generative responses)"
          : `Connected (${getActiveAiProvider().toUpperCase()})`,
    },
  };
}
