-- ==============================================================================
-- MIGRATION: ROOMS, OWNERSHIP & ADMIN MODERATION PERMISSIONS (v3.9.0)
-- Ensures public.profiles has is_admin column, and RLS policies allow owners/admins
-- to delete rooms and manage participants cleanly.
-- ==============================================================================

-- 1. Add is_admin boolean column to profiles if not present
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'is_admin'
  ) THEN
    ALTER TABLE public.profiles ADD COLUMN is_admin BOOLEAN DEFAULT FALSE;
  END IF;
END $$;

-- Set default admin node for verified platform architects
UPDATE public.profiles SET is_admin = TRUE WHERE username IN ('dario_rossi', 'elena_vance', 'admin');

-- 2. Update RLS policies on public.studios to allow owner and admin deletions
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'studios' AND policyname = 'Hosts can delete own studio'
  ) THEN
    DROP POLICY "Hosts can delete own studio" ON public.studios;
  END IF;

  CREATE POLICY "Owners and Admins can delete studios" ON public.studios 
    FOR DELETE USING (
      auth.uid() = host_id OR 
      EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = TRUE)
    );
END $$;

-- 3. Update RLS policies on public.studio_members for moderation
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'studio_members' AND policyname = 'Users can delete own membership or hosts delete'
  ) THEN
    DROP POLICY "Users can delete own membership or hosts delete" ON public.studio_members;
  END IF;

  CREATE POLICY "Owners, Admins, or Users can delete membership" ON public.studio_members 
    FOR DELETE USING (
      auth.uid() = user_id OR 
      EXISTS (SELECT 1 FROM public.studios WHERE id = studio_id AND host_id = auth.uid()) OR
      EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = TRUE)
    );
END $$;
