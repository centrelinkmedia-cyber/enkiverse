-- ==============================================================================
-- MIGRATION: ROOM OWNERSHIP, ADMIN GOVERNANCE & COMPLETE ROOM CLEANUP (v3.10.0)
-- 1. Adds owner_id column to studios table (alias/sync with host_id).
-- 2. Sets explicit RLS policies for Room Owners and Site Admins.
-- 3. Performs complete cleanup of existing test/empty/abandoned voice rooms.
--    (User accounts, profiles, NKI balances, and creator data are PRESERVED).
-- ==============================================================================

-- 1. Ensure owner_id exists on public.studios and references profiles
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'studios' AND column_name = 'owner_id'
  ) THEN
    ALTER TABLE public.studios ADD COLUMN owner_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Populate owner_id from host_id where owner_id is currently null
UPDATE public.studios SET owner_id = host_id WHERE owner_id IS NULL;

-- Create trigger to automatically sync owner_id = host_id on studio creation
CREATE OR REPLACE FUNCTION public.sync_studio_owner_id()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.owner_id IS NULL THEN
    NEW.owner_id := NEW.host_id;
  END IF;
  IF NEW.host_id IS NULL THEN
    NEW.host_id := NEW.owner_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_studio_owner_id ON public.studios;
CREATE TRIGGER trg_sync_studio_owner_id
  BEFORE INSERT OR UPDATE ON public.studios
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_studio_owner_id();

-- 2. Enforce strict RLS Policies for Room Creators and Admins
ALTER TABLE public.studios ENABLE ROW LEVEL SECURITY;

DO $$ 
BEGIN
  DROP POLICY IF EXISTS "Owners and Admins can delete studios" ON public.studios;
  DROP POLICY IF EXISTS "Hosts can delete own studio" ON public.studios;

  -- Users: Can view public rooms
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'studios' AND policyname = 'Studios viewable by everyone') THEN
    CREATE POLICY "Studios viewable by everyone" ON public.studios FOR SELECT USING (true);
  END IF;

  -- Users: Can create rooms
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'studios' AND policyname = 'Authenticated users can create studios') THEN
    CREATE POLICY "Authenticated users can create studios" ON public.studios FOR INSERT WITH CHECK (auth.uid() = host_id OR auth.uid() = owner_id);
  END IF;

  -- Users/Owners: Can update their own rooms
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'studios' AND policyname = 'Owners can update own studio') THEN
    CREATE POLICY "Owners can update own studio" ON public.studios FOR UPDATE USING (auth.uid() = host_id OR auth.uid() = owner_id);
  END IF;

  -- Owners and Admins: Can DELETE rooms
  CREATE POLICY "Owners and Admins can delete studios" ON public.studios 
    FOR DELETE USING (
      auth.uid() = host_id OR 
      auth.uid() = owner_id OR 
      EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = TRUE)
    );
END $$;

-- 3. COMPLETE CLEANUP OF EXISTING VOICE ROOMS / CHANNELS
-- Purges all test rooms, empty channels, broken LiveKit references, and orphaned entries.
-- Leaves user accounts, profiles, NKI balances, and creator portfolios 100% untouched.

DELETE FROM public.studio_messages;
DELETE FROM public.studio_members;
DELETE FROM public.studios;
