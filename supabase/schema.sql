-- ==============================================================================
-- ENKI CREATOR OPERATING SYSTEM - SUPABASE SCHEMA (v3.3.0 - Production Node)
-- Complete Relational Schema & Database Triggers
-- ==============================================================================

-- Enable required Postgres extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 1. PROFILES & CREATOR ACCOUNTS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  headline TEXT,
  bio TEXT,
  avatar_url TEXT,
  banner_url TEXT,
  creator_categories TEXT[] DEFAULT '{}',
  primary_discipline TEXT NOT NULL DEFAULT 'Music',
  location TEXT DEFAULT 'Erie, PA / Remote Node',
  nki_balance NUMERIC(12, 2) DEFAULT 500.00,
  ascension_tier TEXT DEFAULT 'Apprentice' CHECK (ascension_tier IN ('Apprentice', 'Artisan', 'Luminary', 'Architect')),
  resonance_score INTEGER DEFAULT 432,
  portfolio_items JSONB DEFAULT '[]'::jsonb,
  social_links JSONB DEFAULT '{}'::jsonb,
  is_admin BOOLEAN DEFAULT FALSE,
  is_verified BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- 2. DATABASE TRIGGER: AUTO-CREATE PROFILE ON AUTH USER SIGNUP
-- ==============================================================================
-- Automatically inserts matching row into public.profiles when auth.users receives a new user.
-- Strictly populates: id, username, full_name, nki_balance, ascension_tier, resonance_score, is_verified
-- Does NOT rely on the frontend signup page to create profiles.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_username TEXT;
  v_full_name TEXT;
  v_discipline TEXT;
BEGIN
  -- Extract username from raw_user_meta_data or derive safely from email/id
  v_username := COALESCE(
    NEW.raw_user_meta_data->>'username',
    SPLIT_PART(NEW.email, '@', 1) || '_' || SUBSTRING(NEW.id::text, 1, 4)
  );
  
  -- Extract full_name from metadata or derive safely from email
  v_full_name := COALESCE(
    NEW.raw_user_meta_data->>'full_name',
    SPLIT_PART(NEW.email, '@', 1)
  );

  -- Extract discipline from metadata or default to Music
  v_discipline := COALESCE(
    NEW.raw_user_meta_data->>'primary_discipline',
    'Music'
  );

  INSERT INTO public.profiles (
    id,
    username,
    full_name,
    headline,
    bio,
    primary_discipline,
    creator_categories,
    avatar_url,
    banner_url,
    nki_balance,
    ascension_tier,
    resonance_score,
    is_verified,
    created_at,
    updated_at
  )
  VALUES (
    NEW.id,
    v_username,
    v_full_name,
    v_discipline || ' Architect',
    'Verified Creator inside the ENKI Creator Operating System.',
    v_discipline,
    ARRAY[v_discipline],
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200',
    'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&q=80&w=1200',
    500.00,
    'Apprentice',
    432,
    true,
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    username = EXCLUDED.username,
    full_name = EXCLUDED.full_name,
    updated_at = NOW();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ==============================================================================
-- 3. ENKI STUDIOS (LIVE CREATIVE AUDIO & STRATEGY ROOMS)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.studios (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  description TEXT,
  host_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  owner_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  discipline TEXT NOT NULL DEFAULT 'Music Production',
  audio_preset TEXT DEFAULT 'Lossless 48kHz / 432Hz Master',
  room_mode TEXT DEFAULT 'Open' CHECK (room_mode IN ('Open', 'Audition', 'Masterclass', 'Private Strategy')),
  status TEXT DEFAULT 'live' CHECK (status IN ('live', 'scheduled', 'offline')),
  listener_count INTEGER DEFAULT 1,
  recording_enabled BOOLEAN DEFAULT FALSE,
  active_asset_url TEXT,
  active_asset_title TEXT,
  livekit_room_name TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

-- ==============================================================================
-- 4. STUDIO MEMBERS (REAL-TIME PARTICIPANTS)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.studio_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  studio_id UUID NOT NULL REFERENCES public.studios(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'listener' CHECK (role IN ('host', 'speaker', 'listener')),
  is_muted BOOLEAN DEFAULT TRUE,
  hand_raised BOOLEAN DEFAULT FALSE,
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(studio_id, user_id)
);

-- ==============================================================================
-- 5. STUDIO ROOM CHAT & SHARED ASSETS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.studio_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  studio_id UUID NOT NULL REFERENCES public.studios(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  message_type TEXT DEFAULT 'text' CHECK (message_type IN ('text', 'asset', 'system', 'tip')),
  asset_url TEXT,
  asset_title TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- 6. NKI INTERNAL ECONOMY & TRANSACTIONS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.nki_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sender_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  receiver_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('reward', 'tip', 'purchase', 'bounty', 'system_grant', 'collaboration_escrow')),
  memo TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- 7. MARKETPLACE & NEXUS EXCHANGE
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.marketplace_listings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  creator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  price_nki NUMERIC(10, 2) NOT NULL,
  delivery_days INTEGER DEFAULT 3,
  tags TEXT[] DEFAULT '{}',
  preview_url TEXT,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- 8. THE ASCENSION (CREATOR GROWTH & MASTERCLASS MODULES)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.ascension_modules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  discipline TEXT NOT NULL,
  tier_required TEXT DEFAULT 'Apprentice',
  description TEXT NOT NULL,
  instructor_name TEXT NOT NULL,
  duration_minutes INTEGER DEFAULT 45,
  nki_reward NUMERIC(8, 2) DEFAULT 150.00,
  content_url TEXT,
  philosophical_note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ascension_progress (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  module_id UUID NOT NULL REFERENCES public.ascension_modules(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed')),
  completed_at TIMESTAMPTZ,
  UNIQUE(user_id, module_id)
);

-- ==============================================================================
-- 9. COLLABORATIONS & BOUNTIES
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.collaborations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  initiator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  partner_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  discipline_required TEXT NOT NULL,
  bounty_nki NUMERIC(10, 2) DEFAULT 0,
  description TEXT NOT NULL,
  status TEXT DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nki_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_listings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Profiles viewable by everyone" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Studios viewable by everyone" ON public.studios FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create studios" ON public.studios FOR INSERT WITH CHECK (auth.uid() = host_id);
CREATE POLICY "Hosts can update own studio" ON public.studios FOR UPDATE USING (auth.uid() = host_id);
CREATE POLICY "Hosts can delete own studio" ON public.studios FOR DELETE USING (auth.uid() = host_id);

CREATE POLICY "Studio members viewable by everyone" ON public.studio_members FOR SELECT USING (true);
CREATE POLICY "Users can insert own membership" ON public.studio_members FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own membership or hosts update room" ON public.studio_members FOR UPDATE USING (
  auth.uid() = user_id OR auth.uid() IN (SELECT host_id FROM public.studios WHERE id = studio_id)
);
CREATE POLICY "Users can delete own membership or hosts delete" ON public.studio_members FOR DELETE USING (
  auth.uid() = user_id OR auth.uid() IN (SELECT host_id FROM public.studios WHERE id = studio_id)
);

CREATE POLICY "Messages viewable by everyone" ON public.studio_messages FOR SELECT USING (true);
CREATE POLICY "Authenticated users can insert messages" ON public.studio_messages FOR INSERT WITH CHECK (auth.uid() = sender_id);
