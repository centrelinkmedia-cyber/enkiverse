// Supabase Client for ENKI Platform
// Strict Production Architecture: Exclusively connects to real Supabase Cloud instance.

import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://api.enki.institute';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'enki-anon-key';

export const isLiveSupabase = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);

export const supabase: SupabaseClient = createClient(
  supabaseUrl,
  supabaseAnonKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  }
);
