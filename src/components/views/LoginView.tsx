import React, { useState } from 'react';
import { KeyRound, ArrowRight, LogIn, ShieldCheck, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { soundEngine } from '../../lib/sound-engine';

interface LoginViewProps {
  onSuccessRedirect: () => void;
  onNavigateToSignup: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onSuccessRedirect, onNavigateToSignup }) => {
  const { authStatus, sessionUser, user, signInWithEmail, signOutUser } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If already authenticated, show clean non-looping card allowing immediate entry or switch
  if (authStatus === 'authenticated') {
    return (
      <div className="max-w-md mx-auto px-4 py-16 animate-fade-in font-mono text-xs">
        <div className="glass-panel p-8 rounded-3xl border border-emerald-500/40 space-y-6 text-center shadow-[0_0_40px_-10px_rgba(16,185,129,0.3)]">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center mx-auto text-emerald-400">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold font-serif text-white">Active Session Detected</h2>
            <p className="text-slate-300 font-sans">
              You are currently authenticated as <strong className="text-white">{user?.full_name || sessionUser?.email || 'Verified Creator'}</strong>.
            </p>
          </div>
          <div className="space-y-3 pt-2">
            <button
              onClick={onSuccessRedirect}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-black font-bold uppercase tracking-wider transition-all shadow-sm"
            >
              Enter ENKI Studios
            </button>
            <button
              onClick={async () => {
                await signOutUser();
              }}
              className="w-full py-3 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30 transition-all flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out & Switch Account</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const res = await signInWithEmail(email, password);
      if (res.error) {
        setErrorMsg(res.error);
        setIsSubmitting(false);
      } else {
        soundEngine.playHarmonicChime(432, 0.8);
        setIsSubmitting(false);
        onSuccessRedirect();
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Authentication error occurred.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16 animate-fade-in font-mono">
      <div className="glass-panel p-8 rounded-3xl border border-sky-500/40 space-y-8 relative overflow-hidden shadow-[0_0_50px_-15px_rgba(56,189,248,0.25)]">
        
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="space-y-3 text-center relative z-10">
          <div className="w-12 h-12 rounded-2xl bg-sky-500/15 border border-sky-500/40 flex items-center justify-center mx-auto text-sky-400 shadow-[0_0_20px_-5px_#38bdf8]">
            <LogIn className="w-6 h-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-white tracking-tight">
            Creator Authentication
          </h1>
          <p className="text-xs text-slate-400 font-sans font-light">
            Sign in with your verified Supabase Auth credentials to access ENKI Studios and live rooms.
          </p>
        </div>

        {errorMsg && (
          <div className="p-4 rounded-xl bg-red-500/20 border border-red-500/40 text-red-300 text-xs leading-relaxed font-sans relative z-10">
            ⚡ Auth Error: {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5 relative z-10 text-xs">
          <div className="space-y-2">
            <label className="text-slate-300 uppercase block tracking-wider font-semibold">
              Creator Email Address
            </label>
            <input
              type="email"
              placeholder="creator@enki.institute"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-4 py-3 rounded-xl bg-black/60 border border-white/15 focus:border-sky-400 text-white placeholder:text-slate-600 focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-2">
            <label className="text-slate-300 uppercase block tracking-wider font-semibold">
              Password / Security Key
            </label>
            <input
              type="password"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full px-4 py-3 rounded-xl bg-black/60 border border-white/15 focus:border-sky-400 text-white placeholder:text-slate-600 focus:outline-none transition-colors"
            />
          </div>

          <div className="pt-3">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-4 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-black font-bold tracking-widest transition-all shadow-[0_0_25px_-5px_rgba(56,189,248,0.5)] flex items-center justify-center gap-2 text-xs"
            >
              <KeyRound className="w-4 h-4 text-black" />
              <span>{isSubmitting ? 'AUTHENTICATING NODE...' : 'ENTER PRODUCTION NODE'}</span>
            </button>
          </div>
        </form>

        <div className="pt-6 border-t border-white/10 text-center space-y-3 relative z-10 text-xs">
          <span className="text-slate-400 font-sans block">Don&apos;t have a sovereign creator account yet?</span>
          <button
            onClick={onNavigateToSignup}
            className="text-sky-400 hover:text-sky-300 font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 mx-auto transition-colors"
          >
            <span>Deploy Profile on Supabase</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

      </div>
    </div>
  );
};
