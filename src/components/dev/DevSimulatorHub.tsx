import React, { useState } from 'react';
import { Terminal, X, Play } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useStudio } from '../../context/StudioContext';

export const DevSimulatorHub: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeSessions, setActiveSessions] = useState<{ id: string; name: string; role: 'host' | 'speaker' | 'listener'; handRaised: boolean }[]>([
    { id: 'sess-1', name: 'Dev Host Node (Elena V.)', role: 'host', handRaised: false },
    { id: 'sess-2', name: 'Dev Speaker Node (Marcus K.)', role: 'speaker', handRaised: false },
    { id: 'sess-3', name: 'Dev Audience Node (Sylvia C.)', role: 'listener', handRaised: true },
  ]);

  const { user } = useAuth();
  const { allStudios, joinStudio, promoteSpeaker, demoteSpeaker } = useStudio();

  if (!import.meta.env.DEV) return null;

  const toggleHand = (id: string) => {
    setActiveSessions(prev => prev.map(s => s.id === id ? { ...s, handRaised: !s.handRaised } : s));
  };

  const switchRole = (id: string, role: 'host' | 'speaker' | 'listener') => {
    setActiveSessions(prev => prev.map(s => s.id === id ? { ...s, role, handRaised: false } : s));
  };

  return (
    <div className="fixed bottom-6 left-6 z-50 font-mono text-xs">
      {!isOpen ? (
        <button
          onClick={() => setIsOpen(true)}
          className="px-4 py-2.5 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/50 text-emerald-300 font-bold transition-all shadow-2xl flex items-center gap-2"
        >
          <Terminal className="w-4 h-4 text-emerald-400 animate-pulse" />
          <span>[DEV SIMULATOR HUB: MULTI-SESSION]</span>
        </button>
      ) : (
        <div className="glass-panel p-6 rounded-3xl border border-emerald-500/50 w-96 max-h-[80vh] overflow-y-auto space-y-4 shadow-2xl bg-[#08100c]/95">
          <div className="flex items-center justify-between border-b border-white/10 pb-3 text-emerald-400">
            <div className="flex items-center gap-2 font-bold">
              <Terminal className="w-4 h-4" />
              <span>DEV MULTI-SESSION SIMULATOR</span>
            </div>
            <button onClick={() => setIsOpen(false)} className="text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[10px] text-emerald-200 font-sans leading-relaxed">
            ⚡ <strong>Development-Only Mode:</strong> This panel allows local multi-session simulation to test real-time studio updates, speaker promotions, and raised hands without launching multiple physical browser profiles.
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-[11px] text-slate-300 font-bold">
              <span>LOCAL SIMULATED CLIENT SESSIONS</span>
              <button
                onClick={() => {
                  const newId = `sess-${Date.now()}`;
                  setActiveSessions(prev => [...prev, { id: newId, name: `Dev Node ${prev.length + 1}`, role: 'listener', handRaised: false }]);
                }}
                className="text-emerald-400 hover:underline"
              >
                + ADD SESSION
              </button>
            </div>

            {activeSessions.map(sess => (
              <div key={sess.id} className="p-3 rounded-xl bg-black/60 border border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white truncate max-w-[150px]">{sess.name}</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] uppercase font-bold">
                    {sess.role}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-white/10 text-[10px]">
                  <button
                    onClick={() => toggleHand(sess.id)}
                    className={`px-2 py-1 rounded transition-all ${
                      sess.handRaised ? 'bg-amber-500 text-black font-bold animate-pulse' : 'bg-white/5 text-slate-400'
                    }`}
                  >
                    {sess.handRaised ? '✋ Hand Raised' : 'Raise Hand'}
                  </button>

                  <div className="flex gap-1">
                    {sess.role === 'listener' && (
                      <button
                        onClick={() => {
                          switchRole(sess.id, 'speaker');
                          if (user) promoteSpeaker(sess.id);
                        }}
                        className="px-2 py-1 rounded bg-sky-500/20 text-sky-300 hover:bg-sky-500 hover:text-black"
                      >
                        Promote
                      </button>
                    )}
                    {sess.role === 'speaker' && (
                      <button
                        onClick={() => {
                          switchRole(sess.id, 'listener');
                          if (user) demoteSpeaker(sess.id);
                        }}
                        className="px-2 py-1 rounded bg-red-500/20 text-red-300 hover:bg-red-500 hover:text-white"
                      >
                        Demote
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {allStudios.length > 0 && (
            <div className="pt-3 border-t border-white/10 space-y-2">
              <span className="text-[10px] text-slate-400 uppercase font-bold block">TEST STUDIO JOIN ACTION</span>
              <button
                onClick={() => joinStudio(allStudios[0], 'listener')}
                className="w-full py-2 rounded-xl bg-emerald-500 text-black font-bold text-[11px] flex items-center justify-center gap-1.5"
              >
                <Play className="w-3 h-3 fill-black" />
                <span>Join Studio ({allStudios[0].title.slice(0, 18)}...)</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
