import React, { useState, useEffect } from 'react';
import { ArrowRight, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { soundEngine } from '../../lib/sound-engine';

interface AuthCallbackViewProps {
  onSuccessRedirect: () => void;
  onNavigateToLogin: () => void;
}

export const AuthCallbackView: React.FC<AuthCallbackViewProps> = ({ onSuccessRedirect, onNavigateToLogin }) => {
  const { updateProfile } = useAuth();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');

  useEffect(() => {
    let isMounted = true;

    const processVerificationCallback = async () => {
      try {
        const queryParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(window.location.hash.substring(1));

        // 1. Check if Supabase redirected with an explicit URL error parameter
        const urlError = queryParams.get('error') || hashParams.get('error');
        if (urlError) {
          if (isMounted) setStatus('error');
          return;
        }

        // 2. Check for PKCE flow authorization code (?code=...)
        const code = queryParams.get('code');
        if (code) {
          const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeErr) {
            if (isMounted) setStatus('error');
            return;
          }
        } else {
          // 3. Check for Implicit flow hash tokens (#access_token=...&refresh_token=...)
          const accessToken = hashParams.get('access_token');
          const refreshToken = hashParams.get('refresh_token');
          if (accessToken && refreshToken) {
            const { error: setSessionErr } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (setSessionErr) {
              if (isMounted) setStatus('error');
              return;
            }
          }
        }

        // 4. Refresh and retrieve current Supabase session to confirm active authentication
        let { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) {
          const { data: refreshed } = await supabase.auth.refreshSession();
          session = refreshed?.session || null;
        }

        if (!session?.user) {
          if (isMounted) setStatus('error');
          return;
        }

        // 5. Update user verification state in public.profiles table
        await supabase.from('profiles').update({ is_verified: true }).eq('id', session.user.id);
        await updateProfile({ is_verified: true });

        if (isMounted) {
          soundEngine.playHarmonicChime(528, 0.8);
          setStatus('success');
        }
      } catch {
        if (isMounted) {
          setStatus('error');
        }
      }
    };

    processVerificationCallback();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="max-w-lg mx-auto px-4 py-20 animate-fade-in font-mono text-xs">
      <div className="glass-panel p-8 sm:p-10 rounded-3xl border border-sky-500/40 space-y-8 relative overflow-hidden shadow-[0_0_50px_-15px_rgba(56,189,248,0.25)] text-center">
        
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

        {status === 'loading' && (
          <div className="space-y-6 py-6 relative z-10">
            <div className="w-14 h-14 rounded-2xl bg-sky-500/15 border border-sky-500/40 flex items-center justify-center mx-auto text-sky-400 shadow-[0_0_20px_-5px_#38bdf8]">
              <RefreshCw className="w-7 h-7 animate-spin text-sky-400" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold font-serif text-white tracking-tight">
                Verifying Creator Account
              </h1>
              <p className="text-xs text-slate-400 font-sans font-light">
                Synchronizing your email verification status...
              </p>
            </div>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-8 py-4 relative z-10">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center mx-auto text-emerald-400 shadow-[0_0_25px_-5px_rgba(16,185,129,0.4)]">
              <CheckCircle2 className="w-8 h-8 text-emerald-400" />
            </div>

            <div className="space-y-3">
              <h1 className="text-2xl sm:text-3xl font-bold font-serif text-white tracking-tight">
                Email verified successfully.
              </h1>
              <p className="text-sm text-slate-300 font-sans font-medium">
                Your ENKI creator account is ready.
              </p>
            </div>

            <div className="pt-4">
              <button
                onClick={onSuccessRedirect}
                className="w-full py-4 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-black font-bold tracking-widest transition-all shadow-[0_0_25px_-5px_rgba(56,189,248,0.5)] flex items-center justify-center gap-2 text-xs uppercase"
              >
                <span>Enter ENKI</span>
                <ArrowRight className="w-4 h-4 text-black" />
              </button>
            </div>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-8 py-4 relative z-10">
            <div className="w-16 h-16 rounded-2xl bg-red-500/15 border border-red-500/40 flex items-center justify-center mx-auto text-red-400 shadow-[0_0_25px_-5px_rgba(239,68,68,0.4)]">
              <AlertCircle className="w-8 h-8 text-red-400" />
            </div>

            <div className="space-y-3">
              <h1 className="text-xl sm:text-2xl font-bold font-serif text-white tracking-tight">
                Verification Link Expired
              </h1>
              <p className="text-xs text-slate-300 font-sans leading-relaxed">
                The email verification link could not be processed or has expired. Please sign in to your account or request a new verification email.
              </p>
            </div>

            <div className="pt-4">
              <button
                onClick={onNavigateToLogin}
                className="w-full py-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold tracking-widest transition-all flex items-center justify-center gap-2 text-xs uppercase"
              >
                <span>Return to Sign In</span>
                <ArrowRight className="w-4 h-4 text-white" />
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
