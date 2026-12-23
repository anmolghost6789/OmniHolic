-- =============================================================================
-- Everest Digital Store — Migration 0002: AI Support Agent & Knowledge Base RAG
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.kb_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('faq', 'manual', 'activation_guide', 'troubleshooting', 'refund_policy', 'product_doc', 'api_guide')),
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  source_filename TEXT,
  mime_type TEXT,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi', 'both')),
  content TEXT NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  uploaded_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.kb_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES public.kb_documents(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  embedding vector(1536),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (document_id, chunk_index)
);

CREATE INDEX IF NOT EXISTS idx_kb_chunks_fts ON public.kb_chunks USING gin (to_tsvector('simple', content));

CREATE TABLE IF NOT EXISTS public.chat_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  guest_token TEXT,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'escalated', 'resolved', 'closed')),
  escalated_ticket_id UUID REFERENCES public.support_tickets(id) ON DELETE SET NULL,
  active_order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  feedback_rating INTEGER CHECK (feedback_rating BETWEEN 1 AND 5),
  feedback_comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.chat_sessions(id) ON DELETE CASCADE,
  sender TEXT NOT NULL CHECK (sender IN ('customer', 'ai', 'admin', 'system')),
  content TEXT NOT NULL,
  tool_calls JSONB,
  citations JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON public.chat_messages(session_id, created_at ASC);

CREATE TABLE IF NOT EXISTS public.ai_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  bot_name TEXT NOT NULL DEFAULT 'Omniholic AI Support',
  system_instructions TEXT NOT NULL DEFAULT 'You are Omniholic AI Support for Omniholic.com, a friendly, patient, professional assistant. Answer in English or Hindi to match the customer. Never invent order or payment status. Never request passwords, OTPs, or payment card numbers. Never expose API keys or license credentials.',
  escalation_rules JSONB NOT NULL DEFAULT '{"escalate_on_refund": true, "escalate_on_unresolved_turns": 3, "escalate_on_payment_dispute": true}'::jsonb,
  default_language TEXT NOT NULL DEFAULT 'en',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.response_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi')),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- pgvector semantic similarity search RPC
CREATE OR REPLACE FUNCTION public.match_kb_chunks(
  query_embedding vector(1536),
  match_count INTEGER DEFAULT 5,
  match_threshold FLOAT DEFAULT 0.55
)
RETURNS TABLE (
  chunk_id UUID,
  document_id UUID,
  title TEXT,
  category TEXT,
  content TEXT,
  similarity FLOAT
)
LANGUAGE sql STABLE AS $$
  SELECT
    c.id AS chunk_id,
    d.id AS document_id,
    d.title,
    d.category,
    c.content,
    1 - (c.embedding <=> query_embedding) AS similarity
  FROM public.kb_chunks c
  INNER JOIN public.kb_documents d ON d.id = c.document_id
  WHERE d.is_published = TRUE
    AND c.embedding IS NOT NULL
    AND 1 - (c.embedding <=> query_embedding) >= match_threshold
  ORDER BY c.embedding <=> query_embedding
  LIMIT match_count;
$$;
