-- ============================================================================
-- FilKart: Fix order_items RLS + Atomic Order Creation
-- ============================================================================
-- Run this entire script in your Supabase Dashboard → SQL Editor → New Query
-- This fixes:
--   1. order_items INSERT blocked by Row Level Security
--   2. Adds safe atomic order creation via RPC
-- ============================================================================


-- ── PART 1: Fix RLS policies for order_items ────────────────────────────────
-- The error "new row violates row-level security policy for table order_items"
-- means the table has RLS enabled but no INSERT policy for authenticated users.

-- Ensure RLS is enabled
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

-- Drop any existing policies that might conflict (safe to run even if they don't exist)
DROP POLICY IF EXISTS "Users can view own order items" ON order_items;
DROP POLICY IF EXISTS "Users can insert own order items" ON order_items;
DROP POLICY IF EXISTS "Users can view order items" ON order_items;
DROP POLICY IF EXISTS "Users can insert order items" ON order_items;
DROP POLICY IF EXISTS "Allow insert for own orders" ON order_items;
DROP POLICY IF EXISTS "Allow select for own orders" ON order_items;
DROP POLICY IF EXISTS "Enable read access for own order items" ON order_items;
DROP POLICY IF EXISTS "Enable insert for own order items" ON order_items;

-- SELECT: Users can only see order items that belong to their own orders
CREATE POLICY "Users can view own order items"
  ON order_items
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM orders
      WHERE orders.id = order_items.order_id
        AND orders.user_id = auth.uid()
    )
  );

-- INSERT: Users can only add items to their own orders
CREATE POLICY "Users can insert own order items"
  ON order_items
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM orders
      WHERE orders.id = order_items.order_id
        AND orders.user_id = auth.uid()
    )
  );


-- ── PART 2: Atomic Order Creation RPC ───────────────────────────────────────
-- This function creates an order + order_items + clears cart in a single
-- atomic database transaction. If any step fails, everything rolls back.
-- Uses SECURITY DEFINER so it runs with elevated privileges (bypasses RLS)
-- but validates user ownership internally.

CREATE OR REPLACE FUNCTION place_order_v2(
  p_user_id            UUID,
  p_order_number       TEXT,
  p_payment_method     TEXT,
  p_wallet_type        TEXT     DEFAULT NULL,
  p_subtotal           NUMERIC  DEFAULT 0,
  p_shipping_fee       NUMERIC  DEFAULT 0,
  p_total              NUMERIC  DEFAULT 0,
  p_total_pv           INTEGER  DEFAULT 0,
  p_address_snapshot   JSONB    DEFAULT '{}'::JSONB,
  p_items              JSONB    DEFAULT '[]'::JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id  UUID;
  v_result    JSONB;
BEGIN
  -- ── Security: verify the caller is the order owner ──
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF auth.uid() != p_user_id THEN
    RAISE EXCEPTION 'Unauthorized: user mismatch';
  END IF;

  -- ── 1. Create the order record ──
  INSERT INTO orders (
    user_id, order_number, status, payment_method, wallet_type,
    subtotal, shipping_fee, total, total_pv,
    delivery_address_snapshot
  ) VALUES (
    p_user_id, p_order_number, 'placed', p_payment_method, p_wallet_type,
    p_subtotal, p_shipping_fee, p_total, p_total_pv,
    p_address_snapshot
  )
  RETURNING id INTO v_order_id;

  -- ── 2. Insert all order items ──
  INSERT INTO order_items (
    order_id, product_id, product_name, product_image,
    price, quantity, size, pv
  )
  SELECT
    v_order_id,
    (item->>'product_id')::UUID,
    COALESCE(item->>'product_name', 'Product'),
    item->>'product_image',
    COALESCE((item->>'price')::NUMERIC, 0),
    COALESCE((item->>'quantity')::INTEGER, 1),
    item->>'size',
    COALESCE((item->>'pv')::INTEGER, 0)
  FROM jsonb_array_elements(p_items) AS item;

  -- ── 3. Clear the user's cart ──
  DELETE FROM cart_items WHERE user_id = p_user_id;

  -- ── 4. Return the created order ──
  SELECT jsonb_build_object(
    'id',                         o.id,
    'user_id',                    o.user_id,
    'order_number',               o.order_number,
    'status',                     o.status,
    'payment_method',             o.payment_method,
    'wallet_type',                o.wallet_type,
    'subtotal',                   o.subtotal,
    'shipping_fee',               o.shipping_fee,
    'total',                      o.total,
    'total_pv',                   o.total_pv,
    'delivery_address_snapshot',  o.delivery_address_snapshot,
    'created_at',                 o.created_at
  )
  INTO v_result
  FROM orders o
  WHERE o.id = v_order_id;

  RETURN v_result;
END;
$$;


-- ── PART 3: Grant execute permission to authenticated users ─────────────────
GRANT EXECUTE ON FUNCTION place_order_v2(
  UUID, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, NUMERIC, INTEGER, JSONB, JSONB
) TO authenticated;


-- ============================================================================
-- Done! You can now test placing an order from the app.
-- ============================================================================
