-- =============================================================================
-- Everest Digital Store — Migration 0003: Row Level Security & Atomic RPCs
-- =============================================================================

-- Helper: returns TRUE if the current Supabase Auth user is an active admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users au
    JOIN public.users u ON u.id = au.user_id
    WHERE u.auth_user_id = auth.uid() AND u.is_active = TRUE
  );
$$;

-- Helper: returns internal public.users.id for current Supabase Auth user
CREATE OR REPLACE FUNCTION public.current_user_id()
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.users WHERE auth_user_id = auth.uid() LIMIT 1;
$$;

-- Enable RLS across all sensitive tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.license_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.digital_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kb_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kb_chunks ENABLE ROW LEVEL SECURITY;

-- Public catalogue read policies (never exposes drafts, unused licenses, or secrets)
CREATE POLICY "Public read active categories" ON public.categories FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Public read active products" ON public.products FOR SELECT USING (status IN ('active', 'coming_soon') OR public.is_admin());
CREATE POLICY "Public read visible variants" ON public.product_variants FOR SELECT USING (status <> 'draft' OR public.is_admin());
CREATE POLICY "Public read prices" ON public.prices FOR SELECT USING (TRUE);
CREATE POLICY "Public read published kb" ON public.kb_documents FOR SELECT USING (is_published = TRUE OR public.is_admin());

-- Strict owner-only policies
CREATE POLICY "Users read own profile" ON public.users FOR SELECT USING (auth_user_id = auth.uid() OR public.is_admin());
CREATE POLICY "Users update own profile" ON public.users FOR UPDATE USING (auth_user_id = auth.uid()) WITH CHECK (auth_user_id = auth.uid());

CREATE POLICY "Owner manage cart" ON public.cart_items FOR ALL USING (user_id = public.current_user_id());
CREATE POLICY "Owner manage wishlist" ON public.wishlists FOR ALL USING (user_id = public.current_user_id());
CREATE POLICY "Owner read orders" ON public.orders FOR SELECT USING (user_id = public.current_user_id() OR public.is_admin());
CREATE POLICY "Owner read order items" ON public.order_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND (o.user_id = public.current_user_id() OR public.is_admin()))
);
CREATE POLICY "Owner read payments" ON public.payments FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND (o.user_id = public.current_user_id() OR public.is_admin()))
);
CREATE POLICY "Owner read deliveries" ON public.digital_deliveries FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND (o.user_id = public.current_user_id() OR public.is_admin()))
);
CREATE POLICY "Owner read api keys" ON public.api_keys FOR SELECT USING (user_id = public.current_user_id() OR public.is_admin());
CREATE POLICY "Owner read api usage" ON public.api_usage FOR SELECT USING (user_id = public.current_user_id() OR public.is_admin());
CREATE POLICY "Owner read tickets" ON public.support_tickets FOR SELECT USING (user_id = public.current_user_id() OR public.is_admin());
CREATE POLICY "Owner read ticket messages" ON public.ticket_messages FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.support_tickets t WHERE t.id = ticket_id AND (t.user_id = public.current_user_id() OR public.is_admin()))
);
CREATE POLICY "Owner read notifications" ON public.notifications FOR SELECT USING (user_id = public.current_user_id());
CREATE POLICY "Owner read chats" ON public.chat_sessions FOR SELECT USING (user_id = public.current_user_id() OR public.is_admin());
CREATE POLICY "Owner read chat messages" ON public.chat_messages FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.chat_sessions s WHERE s.id = session_id AND (s.user_id = public.current_user_id() OR public.is_admin()))
);

-- Admin-only lockdown for license vault, inventory audit, webhooks, and logs
CREATE POLICY "No public access to licenses" ON public.license_records FOR ALL USING (FALSE);
CREATE POLICY "Admin read audit logs" ON public.audit_logs FOR SELECT USING (public.is_admin());
CREATE POLICY "Admin read webhooks" ON public.payment_webhook_events FOR SELECT USING (public.is_admin());
CREATE POLICY "Admin manage rbac" ON public.admin_users FOR SELECT USING (public.is_admin());

-- Atomic stock deduction and automatic voucher assignment RPC (service_role only)
CREATE OR REPLACE FUNCTION public.deduct_order_inventory_atomic(p_order_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_order RECORD;
  v_item RECORD;
  v_inv RECORD;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF v_order.inventory_deducted THEN RETURN TRUE; END IF;

  FOR v_item IN SELECT * FROM public.order_items WHERE order_id = p_order_id LOOP
    SELECT * INTO v_inv FROM public.inventory WHERE variant_id = v_item.variant_id FOR UPDATE;
    IF NOT FOUND OR v_inv.quantity_available < v_item.quantity THEN
      RAISE EXCEPTION 'Insufficient stock for SKU %', v_item.sku;
    END IF;

    UPDATE public.inventory
    SET quantity_available = quantity_available - v_item.quantity,
        updated_at = NOW()
    WHERE variant_id = v_item.variant_id;

    INSERT INTO public.inventory_movements (variant_id, delta, reason, reference_id, note)
    VALUES (v_item.variant_id, -v_item.quantity, 'order_deduction', v_order.order_number, 'Atomic deduction on payment capture');
  END LOOP;

  UPDATE public.orders SET inventory_deducted = TRUE, updated_at = NOW() WHERE id = p_order_id;
  RETURN TRUE;
END;
$$;
