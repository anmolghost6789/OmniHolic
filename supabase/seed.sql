-- =============================================================================
-- Everest Digital Store — Seed Data (Catalogue, RBAC, Store Config & KB)
-- NOTE: Contains ZERO fabricated orders, sales figures, or customer reviews.
-- =============================================================================

INSERT INTO public.roles (name, description, is_system) VALUES
  ('super_admin', 'Full platform access including RBAC, payments, and security settings', TRUE),
  ('operations_admin', 'Manage catalogue, inventory, orders, fulfilment, and refunds', TRUE),
  ('support_agent', 'Manage live chats, support tickets, and knowledge base drafts', TRUE),
  ('analyst', 'Read-only access to reports, sales metrics, and audit summaries', TRUE)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.permissions (key, description, module) VALUES
  ('dashboard.view', 'View admin overview and analytics', 'overview'),
  ('products.manage', 'Create, edit, publish, and archive products & variants', 'catalogue'),
  ('inventory.manage', 'Adjust stock and upload authorized license inventory', 'inventory'),
  ('orders.manage', 'View orders and update order status', 'orders'),
  ('fulfilment.manage', 'Approve manual fulfilment and deliver authorized licenses', 'fulfilment'),
  ('payments.manage', 'View payments, process refunds, and toggle gateways', 'payments'),
  ('coupons.manage', 'Create and manage discount coupons', 'marketing'),
  ('support.manage', 'Manage tickets, live chats, KB docs, and AI instructions', 'support'),
  ('settings.manage', 'Update store, Telegram, email, and website settings', 'settings'),
  ('rbac.manage', 'Manage admin team members, roles, and audit logs', 'security')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.payment_settings (provider, enabled, supported_currencies, display_label) VALUES
  ('razorpay', TRUE, '["INR"]'::jsonb, 'Razorpay (UPI, Cards, Net Banking)'),
  ('test_simulator', FALSE, '["INR", "USD"]'::jsonb, 'Test Mode Payment Simulator (Dev Only)')
ON CONFLICT (provider) DO NOTHING;

INSERT INTO public.telegram_settings (id, alerts_enabled) VALUES (1, TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.email_settings (id, enabled) VALUES (1, TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.ai_settings (id, enabled) VALUES (1, TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.exchange_rates (base_currency, quote_currency, rate, source) VALUES ('USD', 'INR', 84.50, 'default_seed')
ON CONFLICT (base_currency, quote_currency) DO UPDATE SET rate = EXCLUDED.rate;

INSERT INTO public.store_settings (key, value) VALUES
  ('announcement_bar', '{"enabled": true, "message": "New authorized AI API developer credits and annual workspace licenses now available.", "link": "/shop"}'::jsonb),
  ('branding', '{"name": "OMNIHOLIC", "tagline": "Omniholic.com", "disclosure": "OMNIHOLIC (Omniholic.com) is an independent digital marketplace. All brand names and trademarks belong to their respective owners."}'::jsonb),
  ('tax', '{"gst_percent": 0, "inclusive": true}'::jsonb)
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.categories (slug, name, description, icon_name, sort_order) VALUES
  ('ai-assistants', 'AI Assistants', 'Authorized productivity and AI assistant subscriptions.', 'Sparkles', 1),
  ('ai-api-marketplace', 'AI API Marketplace', 'Approved API credits, partner allocations, and BYOK developer tools.', 'Terminal', 2),
  ('video-creative', 'Video & Creative', 'Licensed video editing, motion, and generative creative software.', 'Clapperboard', 3),
  ('design-software', 'Design Software', 'Vector, UI/UX, and collaborative brand design subscriptions.', 'PenTool', 4),
  ('productivity', 'Productivity', 'Cloud office suites, notes, writing, and workflow software.', 'Briefcase', 5),
  ('pdf-tools', 'PDF Tools', 'Official PDF editing, signing, and document processing plans.', 'FileText', 6),
  ('vpn-security', 'VPN & Security', 'Authorized privacy, VPN, and endpoint protection subscriptions.', 'Shield', 7),
  ('streaming', 'Streaming & Entertainment', 'Official digital entertainment vouchers and streaming subscriptions.', 'Play', 8),
  ('learning-wellness', 'Learning & Wellness', 'Language learning and mindfulness subscriptions.', 'BookOpen', 9),
  ('engineering', 'Engineering', 'CAD, 3D modeling, and technical professional software.', 'Cpu', 10)
ON CONFLICT (slug) DO NOTHING;
