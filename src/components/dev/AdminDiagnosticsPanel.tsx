import React, { useState, useEffect } from 'react';
import { X, ShieldAlert, Activity } from 'lucide-react';
import { livekitEngine } from '../../lib/livekit';
import { Track } from 'livekit-client';
import { useAuth } from '../../context/AuthContext';

export const AdminDiagnosticsPanel: React.FC = () => {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  if (user?.is_admin !== true) return null;

  const room = livekitEngine.getRoom();
  const micStatus = livekitEngine.micPermissionStatus.toUpperCase();

  let localPublishedTracks = 'none';
  if (room?.localParticipant) {
    const pubs = Array.from(room.localParticipant.trackPublications.values());
    if (pubs.some(p => p.source === Track.Source.Microphone)) {
      localPublishedTracks = 'Microphone';
    }
  }

  let remoteSubscribedTracks = 'none';
  if (room) {
    const remotePubs: any[] = [];
    room.remoteParticipants.forEach(rp => {
      Array.from(rp.trackPublications.values()).forEach(p => {
        if (p.isSubscribed && p.source === Track.Source.Microphone) {
          remotePubs.push(p);
        }
      });
    });
    if (remotePubs.length > 0) {
      remoteSubscribedTracks = `Microphone (${remotePubs.length} active tracks)`;
    }
  }

  const participantsList = livekitEngine.getParticipantsList();

  return (
    <div className="fixed bottom-6 right-6 z-50 font-mono text-xs">
      {!isOpen ? (
        <button
          onClick={() => setIsOpen(true)}
          className="px-4 py-2 rounded-2xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 text-red-300 font-bold transition-all shadow-2xl flex items-center gap-2"
        >
          <Activity className="w-4 h-4 text-red-400 animate-pulse" />
          <span>[ADMIN AUDIO DEBUG PANEL]</span>
        </button>
      ) : (
        <div className="glass-panel p-6 rounded-3xl border border-red-500/50 w-96 max-h-[80vh] overflow-y-auto space-y-4 shadow-2xl bg-[#12080a]/95">
          <div className="flex items-center justify-between border-b border-white/10 pb-3 text-red-400">
            <div className="flex items-center gap-2 font-bold">
              <ShieldAlert className="w-4 h-4" />
              <span>ADMIN AUDIO DEBUG PANEL</span>
            </div>
            <button onClick={() => setIsOpen(false)} className="text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-3 pt-1">
            <div className="p-3 rounded-xl bg-black/60 border border-white/10 space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-400">Local microphone:</span>
                <span className="text-emerald-400 font-bold">{micStatus}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Local published tracks:</span>
                <span className="text-white font-bold">{localPublishedTracks}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Remote subscribed tracks:</span>
                <span className="text-white font-bold">{remoteSubscribedTracks}</span>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-[11px] text-slate-300 font-bold block">PARTICIPANTS CONNECTED LIST ({participantsList.length})</span>
              {participantsList.length === 0 ? (
                <div className="text-[10px] text-slate-500">No participants registered in engine map.</div>
              ) : (
                participantsList.map(p => (
                  <div key={p.identity} className="p-2.5 rounded-lg bg-black/40 border border-white/5 flex items-center justify-between text-[11px]">
                    <div>
                      <span className="text-white font-bold block truncate max-w-[150px]">{p.name} {p.isLocal ? '(You)' : ''}</span>
                      <span className="text-[10px] text-slate-400 block">{p.identity}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-sky-300 font-bold block uppercase text-[10px]">{p.role}</span>
                      <span className={p.isMuted ? 'text-red-400 text-[10px]' : 'text-emerald-400 text-[10px]'}>
                        {p.isMuted ? 'Muted' : 'Speaking/Live'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
