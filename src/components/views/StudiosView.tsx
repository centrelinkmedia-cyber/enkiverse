import React, { useState } from 'react';
import { 
  Radio, 
  Plus, 
  Volume2, 
  Search, 
  Headphones,
  LogIn,
  RefreshCw,
  AlertCircle,
  Trash2,
  ShieldAlert
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { useAuth } from '../../context/AuthContext';
import { ActiveStudioRoom } from './ActiveStudioRoom';
import { soundEngine } from '../../lib/sound-engine';
import { NotificationService } from '../../modules/notifications';

interface StudiosViewProps {
  onOpenCreateModal: () => void;
  onRequireAuth: () => void;
}

export const StudiosView: React.FC<StudiosViewProps> = ({ onOpenCreateModal, onRequireAuth }) => {
  const { activeStudio, allStudios, joinStudio, deleteStudioRoom, forceCloseStudioRoom } = useStudio();
  const { authStatus, sessionUser, user, profileError, retryProfileLoad } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDiscipline, setSelectedDiscipline] = useState<string>('All');
  const [connectingStudioId, setConnectingStudioId] = useState<string | null>(null);

  if (activeStudio) {
    return <ActiveStudioRoom />;
  }

  const disciplines = ['All', 'Music Production', 'Voice Acting Auditions', 'Writer Room', 'Creative Strategy', 'Listening Parties'];

  const filteredStudios = allStudios.filter(studio => {
    const matchesQuery = studio.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         studio.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         studio.discipline.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDisc = selectedDiscipline === 'All' || studio.discipline === selectedDiscipline;
    return matchesQuery && matchesDisc;
  });

  const handleCreateClick = () => {
    if (authStatus === 'loading') {
      NotificationService.notify('Please Wait', 'Synchronizing your creator authentication status across the node...', 'info');
      return;
    }
    if (authStatus === 'unauthenticated' || !sessionUser) {
      soundEngine.playHarmonicChime(528, 0.3);
      onRequireAuth();
      return;
    }
    soundEngine.playHarmonicChime(528, 0.4);
    onOpenCreateModal();
  };

  const handleJoinClick = async (studio: any) => {
    if (authStatus === 'loading') {
      NotificationService.notify('Please Wait', 'Your creator authentication session is currently initializing...', 'info');
      return;
    }
    if (authStatus === 'unauthenticated' || !sessionUser) {
      soundEngine.playHarmonicChime(528, 0.3);
      onRequireAuth();
      return;
    }
    if (connectingStudioId) return;

    setConnectingStudioId(studio.id);
    try {
      await joinStudio(studio);
    } finally {
      setConnectingStudioId(null);
    }
  };

  const handleDeleteRoomClick = async (studio: any) => {
    if (window.confirm('Delete this voice room permanently?\nAll participants will be disconnected.')) {
      await deleteStudioRoom(studio.id);
    }
  };

  const handleForceCloseClick = async (studio: any) => {
    if (window.confirm('Force close and purge this active voice room immediately?\nAll participants will be dropped.')) {
      await forceCloseStudioRoom(studio.id);
    }
  };

  const activeUserId = sessionUser?.id || user?.id;
  const isAdmin = user?.is_admin === true;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 animate-fade-in font-mono text-xs">
      
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/10 pb-8 font-sans">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-xs font-mono text-sky-400">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            <span>REAL-TIME COLLABORATIVE ROOMS (LIVEKIT ENGINE)</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold font-serif text-white">
            ENKI Studios
          </h1>
          <p className="text-sm sm:text-base text-slate-400 font-light max-w-2xl">
            Live creative rooms designed for professional feedback, voice auditions, transmedia writer roundtables, and executive strategy sessions. Calibrated for lossless acoustic clarity (432 Hz).
          </p>
        </div>

        <button
          onClick={handleCreateClick}
          className="px-6 py-4 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-black font-bold text-xs tracking-wider shadow-[0_0_25px_-5px_rgba(56,189,248,0.4)] transition-all flex items-center gap-2.5 self-start md:self-auto font-mono shrink-0"
        >
          {authStatus === 'loading' ? (
            <RefreshCw className="w-4 h-4 animate-spin text-black" />
          ) : authStatus === 'authenticated' ? (
            <Plus className="w-5 h-5 text-black" />
          ) : (
            <LogIn className="w-5 h-5 text-black" />
          )}
          <span>
            {authStatus === 'loading'
              ? 'INITIALIZING SESSION...'
              : authStatus === 'authenticated'
              ? 'CREATE A LIVE STUDIO ROOM'
              : 'SIGN IN TO CREATE STUDIO'}
          </span>
        </button>
      </div>

      {/* Recoverable Profile Warning State */}
      {authStatus === 'authenticated' && profileError && (
        <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 font-mono">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <span className="font-bold text-white block">Creator Dossier Notice:</span>
              <span className="text-slate-300 font-sans">{profileError}</span>
            </div>
          </div>
          <button
            onClick={retryProfileLoad}
            className="px-4 py-2 rounded-xl bg-amber-500 text-black font-bold uppercase shrink-0 transition-all hover:bg-amber-400"
          >
            Refresh Profile Data
          </button>
        </div>
      )}

      {/* FILTER & SEARCH BAR */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
          {disciplines.map(disc => (
            <button
              key={disc}
              onClick={() => setSelectedDiscipline(disc)}
              className={`px-4 py-2 rounded-xl text-xs font-mono transition-all whitespace-nowrap ${
                selectedDiscipline === disc
                  ? 'bg-sky-500 text-black font-bold shadow-sm'
                  : 'bg-white/5 text-slate-400 hover:text-white border border-white/10'
              }`}
            >
              {disc}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search live studio rooms..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/15 focus:border-sky-400 text-xs text-white placeholder:text-slate-500 focus:outline-none font-mono"
          />
        </div>
      </div>

      {/* STUDIOS DIRECTORY GRID */}
      {filteredStudios.length === 0 ? (
        <div className="p-16 rounded-3xl glass-panel text-center space-y-4 max-w-xl mx-auto border border-white/10 font-sans">
          <Headphones className="w-12 h-12 text-slate-600 mx-auto" />
          <h3 className="text-lg font-bold text-white font-serif">No Active Live Rooms in Database</h3>
          <p className="text-xs text-slate-400 font-light leading-relaxed">
            There are currently no active rooms operating on public.studios. Be the first verified creator to deploy and host a live acoustic room right now!
          </p>
          <button
            onClick={handleCreateClick}
            className="px-6 py-3 rounded-xl bg-sky-500 text-black font-bold text-xs font-mono hover:bg-sky-400 transition-all shadow-sm mt-2 flex items-center gap-2 mx-auto"
          >
            {authStatus === 'authenticated' ? <Plus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
            <span>{authStatus === 'authenticated' ? 'LAUNCH FIRST STUDIO ROOM' : 'SIGN IN TO LAUNCH ROOM'}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 font-sans">
          {filteredStudios.map(studio => {
            const isConnecting = connectingStudioId === studio.id;
            const studioOwnerId = studio.owner_id || studio.host_id;
            const isOwner = Boolean(activeUserId && studioOwnerId === activeUserId);

            return (
              <div
                key={studio.id}
                className="glass-panel p-6 sm:p-7 rounded-3xl glass-panel-hover flex flex-col justify-between border border-white/10 relative overflow-hidden group"
              >
                <div className="absolute top-0 right-0 w-36 h-36 bg-gradient-to-bl from-sky-500/10 to-transparent rounded-bl-full pointer-events-none group-hover:from-sky-500/20 transition-all" />

                <div className="space-y-4 relative z-10">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="px-3 py-1 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30 font-semibold">
                      {studio.discipline}
                    </span>
                    <div className="flex items-center gap-1.5 text-emerald-400">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                      <span>{studio.listener_count} PEERS</span>
                    </div>
                  </div>

                  <h3 className="text-xl font-bold text-white group-hover:text-sky-300 transition-colors leading-snug font-serif">
                    {studio.title}
                  </h3>

                  <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed font-light">
                    {studio.description}
                  </p>

                  {studio.active_asset_title && (
                    <div className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[11px] font-mono text-sky-300 truncate flex items-center gap-2">
                      <span>📄</span>
                      <span className="truncate">Spotlight: {studio.active_asset_title}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-3 border-t border-white/10 text-xs">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={studio.host?.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150'}
                        alt={studio.host?.full_name || 'Host'}
                        className="w-8 h-8 rounded-full object-cover border border-sky-400/50"
                      />
                      <div>
                        <span className="text-[10px] font-mono text-slate-400 block">HOST</span>
                        <span className="text-white font-semibold truncate block max-w-[140px]">
                          {studio.host?.full_name || 'Verified Creator'}
                        </span>
                      </div>
                    </div>

                    <span className="text-[10px] font-mono text-slate-400 bg-black/40 px-2 py-1 rounded border border-white/5">
                      {studio.room_mode}
                    </span>
                  </div>
                </div>

                <div className="pt-6 relative z-10 font-mono space-y-2">
                  <button
                    onClick={() => handleJoinClick(studio)}
                    disabled={isConnecting}
                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-sky-500/20 to-indigo-500/20 hover:from-sky-500 hover:to-indigo-500 text-sky-300 hover:text-black font-bold text-xs font-mono tracking-wider border border-sky-500/40 hover:border-transparent transition-all flex items-center justify-center gap-2 shadow-sm"
                  >
                    {isConnecting ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : authStatus === 'authenticated' ? (
                      <Radio className="w-4 h-4" />
                    ) : (
                      <LogIn className="w-4 h-4" />
                    )}
                    <span>
                      {isConnecting
                        ? 'Joining room...'
                        : authStatus === 'authenticated'
                        ? 'ENTER LIVE ROOM'
                        : 'SIGN IN TO JOIN'}
                    </span>
                  </button>

                  {/* Room Owner Delete Function */}
                  {isOwner && !isAdmin && (
                    <button
                      onClick={() => handleDeleteRoomClick(studio)}
                      className="w-full py-2 rounded-xl bg-red-500/15 hover:bg-red-500 text-red-300 hover:text-white border border-red-500/30 text-[11px] font-bold transition-all flex items-center justify-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Room</span>
                    </button>
                  )}

                  {/* Admin Room Management Overrides */}
                  {isAdmin && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        onClick={() => handleDeleteRoomClick(studio)}
                        className="py-2 rounded-xl bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white border border-red-500/40 text-[11px] font-bold transition-all flex items-center justify-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete Room</span>
                      </button>
                      <button
                        onClick={() => handleForceCloseClick(studio)}
                        className="py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-black border border-amber-500/40 text-[11px] font-bold transition-all flex items-center justify-center gap-1"
                      >
                        <ShieldAlert className="w-3 h-3" />
                        <span>Force Close</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* AUDIO SPECIFICATION NOTICE BOX */}
      <div className="glass-panel p-6 rounded-2xl border border-white/10 font-mono text-xs text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-4 font-sans">
        <div className="flex items-center gap-3">
          <Volume2 className="w-5 h-5 text-sky-400 shrink-0" />
          <div>
            <span className="text-white font-bold">ENKI Studio Acoustic Standard: </span>
            <span>All rooms process audio via low-latency WebRTC streams calibrated to mathematical harmonic balance (432 Hz).</span>
          </div>
        </div>
        <span className="text-emerald-400 border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 rounded font-mono shrink-0">
          UNCOMPRESSED 432HZ ACOUSTICS
        </span>
      </div>

    </div>
  );
};
