-- ==============================================================================
-- DATABASE TRIGGER MIGRATION: AUTO-CREATE PROFILE ON AUTH USER SIGNUP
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
