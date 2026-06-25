-- Run this script in your Supabase Dashboard -> SQL Editor -> New Query

-- 1. Create the latest_updates table
CREATE TABLE IF NOT EXISTS public.latest_updates (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  title text NOT NULL,
  author text DEFAULT 'FilKart' NOT NULL,
  content text NOT NULL,
  header_image_url text NOT NULL,
  status text DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'unpublished', 'expired')),
  published_at timestamptz,
  expiry_date timestamptz NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- 2. Turn on Row Level Security (RLS)
ALTER TABLE public.latest_updates ENABLE ROW LEVEL SECURITY;

-- 3. Policy: Public read access for published updates that haven't expired
CREATE POLICY "Public read published updates" ON public.latest_updates
  FOR SELECT
  USING (
    status = 'published' AND 
    expiry_date >= now()
  );

-- 4. Policy: Admin/Anon can perform all actions (matches your current app.js anon key admin setup)
CREATE POLICY "Enable all access for anon" ON public.latest_updates 
  FOR ALL 
  USING (true) 
  WITH CHECK (true);
