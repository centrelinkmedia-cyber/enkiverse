import React, { useState } from 'react';
import { ShieldCheck, X, KeyRound, UserPlus, LogIn } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { CreatorCategory } from '../../types';
import { soundEngine } from '../../lib/sound-engine';

interface AuthModalProps {
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ onClose }) => {
  const { user, signUpWithEmail, signInWithEmail, signOutUser, updateProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<'signin' | 'signup' | 'edit'>(user ? 'edit' : 'signin');

  // Sign in state
  const [signInEmail, setSignInEmail] = useState('');
  const [signInPass, setSignInPass] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sign up state
  const [signUpEmail, setSignUpEmail] = useState('');
  const [signUpPass, setSignUpPass] = useState('');
  const [signUpFullName, setSignUpFullName] = useState('');
  const [signUpUsername, setSignUpUsername] = useState('');
  const [signUpDiscipline, setSignUpDiscipline] = useState<CreatorCategory>('Music');

  // Edit profile state
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [headline, setHeadline] = useState(user?.headline || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [primaryDisc, setPrimaryDisc] = useState<CreatorCategory>(user?.primary_discipline || 'Design');

  const disciplines: CreatorCategory[] = [
    'Music', 'Voice Acting', 'Film', 'Writing', 'Design', 'Entrepreneurship'
  ];

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsSubmitting(true);
    const res = await signInWithEmail(signInEmail, signInPass);
    setIsSubmitting(false);
    if (res.error) {
      setAuthError(res.error);
    } else {
      onClose();
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsSubmitting(true);
    const res = await signUpWithEmail(signUpEmail, signUpPass, signUpFullName, signUpUsername, signUpDiscipline);
    setIsSubmitting(false);
    if (res.error) {
      setAuthError(res.error);
    } else {
      alert('Sovereign Creator Account deployed! Your profile is verified on the ENKI node.');
      onClose();
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({
      full_name: fullName,
      headline,
      bio,
      primary_discipline: primaryDisc
    });
    soundEngine.playHarmonicChime(528, 0.5);
    alert('Creator profile successfully synchronized across the node!');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in">
      <div className="glass-panel rounded-3xl p-6 sm:p-8 max-w-lg w-full border border-sky-500/40 space-y-6 max-h-[90vh] overflow-y-auto font-mono text-xs">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-sky-400" />
            <h3 className="text-lg font-bold text-white font-serif">
              Sovereign Creator Authentication
            </h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-2 bg-white/5 p-1 rounded-xl border border-white/10">
          {!user ? (
            <>
              <button
                onClick={() => { setActiveTab('signin'); setAuthError(null); }}
                className={`flex-1 py-2 rounded-lg font-bold transition-all flex items-center justify-center gap-1.5 ${
                  activeTab === 'signin' ? 'bg-sky-500 text-black' : 'text-slate-300 hover:text-white'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>SIGN IN</span>
              </button>
              <button
                onClick={() => { setActiveTab('signup'); setAuthError(null); }}
                className={`flex-1 py-2 rounded-lg font-bold transition-all flex items-center justify-center gap-1.5 ${
                  activeTab === 'signup' ? 'bg-sky-500 text-black' : 'text-slate-300 hover:text-white'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>CREATE PROFILE</span>
              </button>
            </>
          ) : (
            <button
              onClick={() => setActiveTab('edit')}
              className="flex-1 py-2 rounded-lg font-bold bg-sky-500 text-black transition-all"
            >
              EDIT CURRENT PROFILE ({user.full_name})
            </button>
          )}
        </div>

        {authError && (
          <div className="p-3.5 rounded-xl bg-red-500/20 border border-red-500/40 text-red-300 text-[11px] leading-relaxed">
            ⚡ Auth Error: {authError}
          </div>
        )}

        {/* TAB 1: SIGN IN */}
        {activeTab === 'signin' && (
          <form onSubmit={handleSignIn} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-slate-300 uppercase block">Creator Email Address</label>
              <input
                type="email"
                placeholder="e.g., creator@enki.institute"
                value={signInEmail}
                onChange={(e) => setSignInEmail(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl bg-black/60 border border-white/15 focus:border-sky-400 text-white focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-300 uppercase block">Password / Security Key</label>
              <input
                type="password"
                placeholder="••••••••••••"
                value={signInPass}
                onChange={(e) => setSignInPass(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl bg-black/60 border border-white/15 focus:border-sky-400 text-white focus:outline-none"
              />
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300"
              >
                CANCEL
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-black font-bold shadow-sm flex items-center gap-2"
              >
                <KeyRound className="w-4 h-4" />
                <span>{isSubmitting ? 'AUTHENTICATING...' : 'ENTER NODE'}</span>
              </button>
            </div>
          </form>
        )}

        {/* TAB 2: SIGN UP */}
        {activeTab === 'signup' && (
          <form onSubmit={handleSignUp} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-slate-300 uppercase block">Full Name</label>
                <input
                  type="text"
                  placeholder="e.g., Dario Rossi"
                  value={signUpFullName}
                  onChange={(e) => setSignUpFullName(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 rounded-xl bg-black/60 border border-white/15 focus:border-sky-400 text-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300 uppercase block">Unique Username</label>
                <input
                  type="text"
                  placeholder="e.g., dariorossi"
                  value={signUpUsername}
                  onChange={(e) => setSignUpUsername(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 rounded-xl bg-black/60 border border-white/15 focus:border-sky-400 text-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-slate-300 uppercase block">Email Address</label>
                <input
                  type="email"
                  placeholder="creator@domain.com"
                  value={signUpEmail}
                  onChange={(e) => setSignUpEmail(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 rounded-xl bg-black/60 border border-white/15 focus:border-sky-400 text-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300 uppercase block">Primary Discipline</label>
                <select
                  value={signUpDiscipline}
                  onChange={(e) => setSignUpDiscipline(e.target.value as CreatorCategory)}
                  className="w-full px-4 py-2.5 rounded-xl bg-black/60 border border-white/15 focus:border-sky-400 text-white focus:outline-none"
                >
                  {disciplines.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-300 uppercase block">Password / Passphrase (Min 6 chars)</label>
              <input
                type="password"
                placeholder="Create high-entropy passphrase..."
                value={signUpPass}
                onChange={(e) => setSignUpPass(e.target.value)}
                required
                minLength={6}
                className="w-full px-4 py-2.5 rounded-xl bg-black/60 border border-white/15 focus:border-sky-400 text-white focus:outline-none"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/30 text-[11px] text-sky-300">
              ⚡ Verified Node Grant: Creating your profile deposits an initial +500.00 $NKI units into your sovereign wallet.
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300"
              >
                CANCEL
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-black font-bold shadow-sm"
              >
                {isSubmitting ? 'CREATING...' : 'REGISTER VERIFIED ACCOUNT'}
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: EDIT PROFILE / SIGN OUT */}
        {activeTab === 'edit' && user && (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-slate-300 uppercase block">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl bg-black/60 border border-white/15 focus:border-sky-400 text-white focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-300 uppercase block">Primary Discipline</label>
              <select
                value={primaryDisc}
                onChange={(e) => setPrimaryDisc(e.target.value as CreatorCategory)}
                className="w-full px-4 py-2.5 rounded-xl bg-black/60 border border-white/15 focus:border-sky-400 text-white focus:outline-none"
              >
                {disciplines.map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-300 uppercase block">Headline</label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl bg-black/60 border border-white/15 focus:border-sky-400 text-white focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-300 uppercase block">Bio & Vision</label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl bg-black/60 border border-white/15 focus:border-sky-400 text-white focus:outline-none font-sans text-xs"
              />
            </div>

            <div className="flex justify-between items-center pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={async () => {
                  await signOutUser();
                  onClose();
                }}
                className="px-4 py-2 rounded-xl bg-red-500/20 text-red-300 hover:bg-red-500 hover:text-white border border-red-500/40 font-bold"
              >
                SIGN OUT
              </button>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-black font-bold shadow-sm"
                >
                  SAVE CHANGES
                </button>
              </div>
            </div>
          </form>
        )}

      </div>
    </div>
  );
};
