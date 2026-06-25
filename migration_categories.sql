-- ═══════════════════════════════════════════════════════════════════════════════
-- FilKart — Category & Catalog Surface Migration
-- Run this in Supabase SQL Editor
-- ═══════════════════════════════════════════════════════════════════════════════

-- 1. Add catalog_surface to products table
ALTER TABLE products ADD COLUMN IF NOT EXISTS catalog_surface text DEFAULT 'market';

-- 2. Add catalog_surface to partner_products table
ALTER TABLE partner_products ADD COLUMN IF NOT EXISTS catalog_surface text DEFAULT 'market';

-- 3. Backfill: products with share_earn_eligible = true → share_earn
UPDATE products SET catalog_surface = 'share_earn' WHERE share_earn_eligible = true AND catalog_surface = 'market';

-- 4. Backfill: products with category = 'share' → share_earn
UPDATE products SET catalog_surface = 'share_earn' WHERE category = 'share' AND catalog_surface = 'market';

-- 5. Backfill: products with category = 'pinoy' → share_earn (Proudly Pinoy is now Share & Earn only)
UPDATE products SET catalog_surface = 'share_earn' WHERE category = 'pinoy' AND catalog_surface = 'market';

-- 6. Index for fast filtering
CREATE INDEX IF NOT EXISTS idx_products_catalog_surface ON products (catalog_surface);
CREATE INDEX IF NOT EXISTS idx_partner_products_catalog_surface ON partner_products (catalog_surface);

-- 7. Create categories table (optional — categories are also defined in frontend code)
CREATE TABLE IF NOT EXISTS categories (
  id text PRIMARY KEY,
  name text NOT NULL,
  parent_id text REFERENCES categories(id),
  catalog_surface text NOT NULL DEFAULT 'market',
  icon text,
  sort_order integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 8. Seed Market categories
INSERT INTO categories (id, name, catalog_surface, icon, sort_order) VALUES
  ('basic', 'Basic Needs', 'market', '🧺', 1),
  ('negosyo', 'Negosyo Starter Kits', 'market', '💼', 2),
  ('farm', 'Farm to Home', 'market', '🌾', 3),
  ('gifts', 'Gift from the Islands', 'market', '🎁', 4),
  ('eservice', 'E-Services', 'market', '📱', 5),
  ('trending', 'Trending Now', 'market', '⭐', 6)
ON CONFLICT (id) DO NOTHING;

-- Market subcategories
INSERT INTO categories (id, name, parent_id, catalog_surface, icon, sort_order) VALUES
  ('pantry', 'Pantry Essentials', 'basic', 'market', '🥫', 1),
  ('household', 'Household Supplies', 'basic', 'market', '🧹', 2),
  ('personal', 'Personal Care', 'basic', 'market', '🧴', 3),
  ('baby', 'Baby Essentials', 'basic', 'market', '👶', 4),
  ('cleaning', 'Cleaning Products', 'basic', 'market', '🧽', 5),
  ('snacks_beverages', 'Snacks & Beverages', 'basic', 'market', '🍿', 6),
  ('food_biz', 'Food Business Kits', 'negosyo', 'market', '🍔', 1),
  ('reseller', 'Reseller Packages', 'negosyo', 'market', '📦', 2),
  ('online', 'Online Selling Bundles', 'negosyo', 'market', '💻', 3),
  ('franchise', 'Franchise Starter Packs', 'negosyo', 'market', '🏪', 4),
  ('produce', 'Fresh Produce', 'farm', 'market', '🥬', 1),
  ('organic', 'Organic Goods', 'farm', 'market', '🌿', 2),
  ('harvest', 'Farm Harvest', 'farm', 'market', '🌽', 3),
  ('seafood', 'Seafood & Meat', 'farm', 'market', '🐟', 4),
  ('pasalubong', 'Pasalubong Boxes', 'gifts', 'market', '🎀', 1),
  ('holiday', 'Holiday Gifts', 'gifts', 'market', '🎄', 2),
  ('corporate', 'Corporate Gifts', 'gifts', 'market', '🏢', 3),
  ('celebration', 'Celebration Bundles', 'gifts', 'market', '🎉', 4),
  ('bills', 'Bills Payment', 'eservice', 'market', '📋', 1),
  ('load', 'Load & Data', 'eservice', 'market', '📶', 2),
  ('vouchers', 'Gift Vouchers', 'eservice', 'market', '🎟️', 3),
  ('delivery', 'Delivery Services', 'eservice', 'market', '🚚', 4),
  ('top_sellers', 'Top Sellers', 'trending', 'market', '🔥', 1),
  ('new_arrivals', 'New Arrivals', 'trending', 'market', '✨', 2),
  ('flash_deals', 'Flash Deals', 'trending', 'market', '⚡', 3),
  ('editors_pick', 'Editor''s Picks', 'trending', 'market', '👑', 4)
ON CONFLICT (id) DO NOTHING;

-- 9. Seed Share & Earn main categories
INSERT INTO categories (id, name, catalog_surface, icon, sort_order) VALUES
  ('se_pinoy', 'Proudly Pinoy', 'share_earn', '🇵🇭', 1),
  ('se_health', 'Health & Wellness', 'share_earn', '💊', 2),
  ('se_local', 'Local Business', 'share_earn', '🏪', 3)
ON CONFLICT (id) DO NOTHING;

-- Share & Earn subcategories
INSERT INTO categories (id, name, parent_id, catalog_surface, icon, sort_order) VALUES
  ('se_delicacies', 'Local Delicacies', 'se_pinoy', 'share_earn', '🍱', 1),
  ('se_handicrafts', 'Handicrafts', 'se_pinoy', 'share_earn', '🧶', 2),
  ('se_processed', 'Processed Foods', 'se_pinoy', 'share_earn', '🥫', 3),
  ('se_agricultural', 'Agricultural Products', 'se_pinoy', 'share_earn', '🌾', 4),
  ('se_organic', 'Organic Products', 'se_pinoy', 'share_earn', '🌿', 5),
  ('se_fashion', 'Fashion Products', 'se_pinoy', 'share_earn', '👘', 6),
  ('se_innovations', 'Local Innovations', 'se_pinoy', 'share_earn', '💡', 7),
  ('se_beauty', 'Beauty & Wellness', 'se_health', 'share_earn', '💅', 1),
  ('se_supps', 'Health Supplements', 'se_health', 'share_earn', '💊', 2),
  ('se_personal', 'Personal Care Brands', 'se_health', 'share_earn', '🧴', 3),
  ('se_specialty', 'Specialty Products', 'se_health', 'share_earn', '✨', 4),
  ('se_restaurants', 'Restaurants', 'se_local', 'share_earn', '🍽️', 1),
  ('se_coffee', 'Coffee Shops', 'se_local', 'share_earn', '☕', 2),
  ('se_grocery', 'Grocery Stores', 'se_local', 'share_earn', '🛒', 3),
  ('se_service', 'Service Providers', 'se_local', 'share_earn', '🔧', 4),
  ('se_market', 'Market Vendors', 'se_local', 'share_earn', '🏬', 5),
  ('se_tourism', 'Tourism Businesses', 'se_local', 'share_earn', '🏝️', 6),
  ('se_homebased', 'Home-Based Businesses', 'se_local', 'share_earn', '🏠', 7)
ON CONFLICT (id) DO NOTHING;

-- Done!
SELECT 'Migration complete! catalog_surface added, categories seeded.' AS result;
