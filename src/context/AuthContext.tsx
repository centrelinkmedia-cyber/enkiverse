import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { UserProfile, CreatorCategory } from '../types';
import { supabase } from '../lib/supabase';
import { soundEngine } from '../lib/sound-engine';

export type AuthStateStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextType {
  authStatus: AuthStateStatus;
  sessionUser: any | null;
  user: UserProfile | null;
  allProfiles: UserProfile[];
  profileError: string | null;
  retryProfileLoad: () => Promise<void>;
  signUpWithEmail: (email: string, pass: string, fullName: string, username: string, discipline: CreatorCategory) => Promise<{ error: string | null }>;
  signInWithEmail: (email: string, pass: string) => Promise<{ error: string | null }>;
  signOutUser: () => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  addPortfolioItem: (item: { title: string; type: 'audio' | 'video' | 'script' | 'design' | 'article'; url: string; description: string; discipline: CreatorCategory }) => Promise<void>;
  isCustomizing: boolean;
  setIsCustomizing: (val: boolean) => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authStatus, setAuthStatus] = useState<AuthStateStatus>('loading');
  const [sessionUser, setSessionUser] = useState<any | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [allProfiles, setAllProfiles] = useState<UserProfile[]>([]);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [isCustomizing, setIsCustomizing] = useState<boolean>(false);

  // Fetch directory of creator profiles from public.profiles
  const fetchAllProfiles = useCallback(async () => {
    try {
      const { data: profilesData, error: profilesErr } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (profilesErr) {
        console.error('Technical Supabase Profiles Directory Fetch Error:', profilesErr);
      } else if (profilesData) {
        setAllProfiles(profilesData as UserProfile[]);
      }
    } catch (e) {
      console.error('Technical fetchAllProfiles exception:', e);
    }
  }, []);

  /**
   * Load specific creator profile from public.profiles using safe .maybeSingle() query.
   * Guarantees 0 rows returned (or RLS delays) never throw PGRST116 and never treat user as unauthenticated.
   */
  const loadUserProfile = useCallback(async (userId: string, authUser: any) => {
    setProfileError(null);
    try {
      // Safe maybeSingle query: returns { data: null, error: null } on 0 rows instead of throwing PGRST116!
      let { data: myProfile, error: profileErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      // If profile is temporarily missing right after signup while the database trigger executes, retry cleanly with exponential backoff
      if (profileErr || !myProfile) {
        await new Promise(r => setTimeout(r, 400));
        const retry1 = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
        if (retry1.data) {
          myProfile = retry1.data;
          profileErr = null;
        } else {
          await new Promise(r => setTimeout(r, 800));
          const retry2 = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
          if (retry2.data) {
            myProfile = retry2.data;
            profileErr = null;
          }
        }
      }

      if (profileErr) {
        console.error('Technical Postgres Profile Fetch Error:', profileErr);
        const temporaryProfile: UserProfile = {
          id: userId,
          username: authUser?.user_metadata?.username || authUser?.email?.split('@')[0] || `creator_${userId.substring(0, 6)}`,
          full_name: authUser?.user_metadata?.full_name || authUser?.email?.split('@')[0] || 'Verified Creator',
          headline: `${authUser?.user_metadata?.primary_discipline || 'Music'} Architect`,
          bio: 'Verified Creator inside the ENKI Creator Operating System.',
          avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200',
          banner_url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&q=80&w=1200',
          creator_categories: [authUser?.user_metadata?.primary_discipline || 'Music'],
          primary_discipline: authUser?.user_metadata?.primary_discipline || 'Music',
          location: 'Remote Node / 432Hz',
          nki_balance: 500.00,
          ascension_tier: 'Apprentice',
          resonance_score: 432,
          is_verified: true,
          created_at: new Date().toISOString(),
          social_links: {},
          portfolio_items: [],
        };
        setUser(temporaryProfile);
        setProfileError('Your creator profile data is currently synchronizing across the database node.');
      } else if (myProfile) {
        setUser(myProfile as UserProfile);
        setProfileError(null);
      } else {
        // 0 rows returned via maybeSingle (e.g. before profile setup trigger finishes or if RLS is resolving)
        // Strictly treat user as authenticated with a clean temporary profile representation!
        const temporaryProfile: UserProfile = {
          id: userId,
          username: authUser?.user_metadata?.username || authUser?.email?.split('@')[0] || `creator_${userId.substring(0, 6)}`,
          full_name: authUser?.user_metadata?.full_name || authUser?.email?.split('@')[0] || 'Verified Creator',
          headline: `${authUser?.user_metadata?.primary_discipline || 'Music'} Architect`,
          bio: 'Verified Creator inside the ENKI Creator Operating System.',
          avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200',
          banner_url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&q=80&w=1200',
          creator_categories: [authUser?.user_metadata?.primary_discipline || 'Music'],
          primary_discipline: authUser?.user_metadata?.primary_discipline || 'Music',
          location: 'Remote Node / 432Hz',
          nki_balance: 500.00,
          ascension_tier: 'Apprentice',
          resonance_score: 432,
          is_verified: true,
          created_at: new Date().toISOString(),
          social_links: {},
          portfolio_items: [],
        };
        setUser(temporaryProfile);
        setProfileError('Your profile setup is completing in the background. You may proceed across all studios.');
      }
    } catch (err) {
      console.error('Technical loadUserProfile exception:', err);
      setProfileError('Unable to load complete creator profile at this moment.');
    }
  }, []);

  const retryProfileLoad = useCallback(async () => {
    if (sessionUser?.id) {
      await loadUserProfile(sessionUser.id, sessionUser);
    }
  }, [sessionUser, loadUserProfile]);

  useEffect(() => {
    let isMounted = true;

    // 1. Verify Supabase Auth session initialization FIRST before querying profiles
    const initAuth = async () => {
      setAuthStatus('loading');
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) {
          console.error('Technical Supabase getSession error:', error);
        }

        if (!isMounted) return;

        if (session?.user) {
          setSessionUser(session.user);
          setAuthStatus('authenticated');
          await loadUserProfile(session.user.id, session.user);
        } else {
          setSessionUser(null);
          setUser(null);
          setAuthStatus('unauthenticated');
        }
      } catch (err) {
        console.error('Technical auth initialization exception:', err);
        if (isMounted) {
          setAuthStatus('unauthenticated');
        }
      } finally {
        if (isMounted) {
          fetchAllProfiles();
        }
      }
    };

    initAuth();

    // 2. Subscribe to real-time auth state transitions
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!isMounted) return;

      if (session?.user) {
        setSessionUser(session.user);
        setAuthStatus('authenticated');
        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED' || event === 'INITIAL_SESSION') {
          await loadUserProfile(session.user.id, session.user);
        }
      } else if (event === 'SIGNED_OUT') {
        setSessionUser(null);
        setUser(null);
        setAuthStatus('unauthenticated');
      }
    });

    // 3. Subscribe to real-time public.profiles updates
    const profileSub = supabase.channel('public:profiles_auth').on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'profiles' },
      () => {
        if (isMounted) {
          fetchAllProfiles();
          if (sessionUser?.id) {
            loadUserProfile(sessionUser.id, sessionUser);
          }
        }
      }
    ).subscribe();

    return () => {
      isMounted = false;
      subscription.unsubscribe();
      profileSub.unsubscribe();
    };
  }, [fetchAllProfiles, loadUserProfile]);

  const signUpWithEmail = async (email: string, pass: string, fullName: string, username: string, discipline: CreatorCategory) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password: pass,
        options: {
          data: { 
            full_name: fullName, 
            username: username.toLowerCase().replace(/\s+/g, '_'),
            primary_discipline: discipline
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        console.error('Technical Supabase SignUp Error:', error);
        if (error.message.toLowerCase().includes('already registered')) {
          return { error: 'An account with this email address already exists. Please sign in instead.' };
        }
        if (error.message.toLowerCase().includes('rate limit')) {
          return { error: 'Too many registration attempts right now. Please wait a moment and try again.' };
        }
        return { error: 'Unable to register your creator account at this time. Please verify your details or try again shortly.' };
      }

      if (data.user && data.session) {
        setSessionUser(data.user);
        setAuthStatus('authenticated');
        await loadUserProfile(data.user.id, data.user);
      }
      soundEngine.playHarmonicChime(528, 0.8);
      return { error: null };
    } catch (err) {
      console.error('Technical SignUp Exception:', err);
      return { error: 'Unable to process registration at this moment. Please try again shortly.' };
    }
  };

  const signInWithEmail = async (email: string, pass: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password: pass });
      if (error) {
        console.error('Technical Supabase SignIn Error:', error);
        if (error.message.toLowerCase().includes('invalid login credentials')) {
          return { error: 'Incorrect email address or password. Please verify your credentials and try again.' };
        }
        if (error.message.toLowerCase().includes('email not confirmed')) {
          return { error: 'Your email address has not been verified yet. Please check your inbox for the confirmation link.' };
        }
        return { error: 'Unable to sign in at this time. Please check your internet connection or try again shortly.' };
      }
      soundEngine.playHarmonicChime(432, 0.8);
      if (data.session?.user) {
        setSessionUser(data.session.user);
        setAuthStatus('authenticated');
        await loadUserProfile(data.session.user.id, data.session.user);
      }
      return { error: null };
    } catch (err) {
      console.error('Technical SignIn Exception:', err);
      return { error: 'We encountered a temporary authentication issue. Please try signing in again.' };
    }
  };

  const signOutUser = async () => {
    try {
      await supabase.auth.signOut();
      setSessionUser(null);
      setUser(null);
      setAuthStatus('unauthenticated');
      soundEngine.playMicClick(false);
    } catch (err) {
      console.error('Technical SignOut Error:', err);
      setSessionUser(null);
      setUser(null);
      setAuthStatus('unauthenticated');
    }
  };

  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!sessionUser) return;
    try {
      const { error } = await supabase.from('profiles').update(updates).eq('id', sessionUser.id);
      if (error) {
        console.error('Technical Profile Update Postgres Error:', error);
      } else {
        setUser(prev => prev ? { ...prev, ...updates } : null);
        soundEngine.playHarmonicChime(432, 0.6);
      }
    } catch (err) {
      console.error('Technical Profile Update Exception:', err);
    }
  };

  const addPortfolioItem = async (item: { title: string; type: 'audio' | 'video' | 'script' | 'design' | 'article'; url: string; description: string; discipline: CreatorCategory }) => {
    if (!sessionUser) return;
    try {
      const newItem = {
        ...item,
        id: `port-${Date.now()}`,
        resonanceScore: 432,
        created_at: new Date().toISOString()
      };
      const updatedItems = [newItem, ...(user?.portfolio_items || [])];
      await updateProfile({ portfolio_items: updatedItems });

      const { error: txErr } = await supabase.from('nki_transactions').insert({
        sender_id: null,
        receiver_id: sessionUser.id,
        amount: 75.00,
        transaction_type: 'bounty',
        memo: `ENKI Portfolio Contribution Verification: ${item.title}`
      });
      if (txErr) {
        console.error('Technical Portfolio Bounty Transaction Error:', txErr);
      }
      await updateProfile({ nki_balance: (user?.nki_balance || 0) + 75.00 });
    } catch (err) {
      console.error('Technical Add Portfolio Item Exception:', err);
    }
  };

  return (
    <AuthContext.Provider value={{
      authStatus,
      sessionUser,
      user,
      allProfiles,
      profileError,
      retryProfileLoad,
      signUpWithEmail,
      signInWithEmail,
      signOutUser,
      updateProfile,
      addPortfolioItem,
      isCustomizing,
      setIsCustomizing,
      isLoading: authStatus === 'loading'
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
