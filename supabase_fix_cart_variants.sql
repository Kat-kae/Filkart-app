-- Run this script in your Supabase Dashboard -> SQL Editor -> New Query

-- 1. Drop the old unique constraint that prevents multiple variants
ALTER TABLE cart_items DROP CONSTRAINT IF EXISTS cart_items_user_id_product_id_key;

-- 2. Add a new unique constraint that includes the 'size' column
-- This allows different variants of the same product to exist as separate rows
CREATE UNIQUE INDEX IF NOT EXISTS cart_items_user_id_product_id_size_idx 
ON cart_items (user_id, product_id, COALESCE(size, ''));
