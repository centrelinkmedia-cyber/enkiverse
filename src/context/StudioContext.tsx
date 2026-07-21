import React, { createContext, useContext, useState, useEffect } from 'react';
import type { Studio, StudioMessage } from '../types';
import { livekitEngine, type LiveKitParticipant } from '../lib/livekit';
import { supabase } from '../lib/supabase';
import { soundEngine } from '../lib/sound-engine';
import { useAuth } from './AuthContext';
import { NotificationService } from '../modules/notifications';

interface StudioContextType {
  activeStudio: Studio | null;
  allStudios: Studio[];
  participants: LiveKitParticipant[];
  messages: StudioMessage[];
  isMicOn: boolean;
  activeTab: 'stage' | 'chat' | 'assets' | 'settings';
  setActiveTab: (tab: 'stage' | 'chat' | 'assets' | 'settings') => void;
  joinStudio: (studio: Studio, role?: 'host' | 'speaker' | 'listener') => Promise<void>;
  leaveStudio: () => Promise<void>;
  toggleMic: () => Promise<void>;
  requestMic: () => Promise<void>;
  promoteSpeaker: (identity: string) => Promise<void>;
  demoteSpeaker: (identity: string) => Promise<void>;
  muteUser: (identity: string) => Promise<void>;
  sendMessage: (content: string, type?: 'text' | 'asset' | 'system' | 'tip', assetTitle?: string, assetUrl?: string) => Promise<void>;
  createAndJoinStudio: (title: string, discipline: string, audioPreset: string, roomMode: any) => Promise<void>;
  deleteStudioRoom: (id: string) => Promise<void>;
  forceCloseStudioRoom: (id: string) => Promise<void>;
  purgeAllAbandonedRooms: () => Promise<void>;
}

const StudioContext = createContext<StudioContextType | undefined>(undefined);

export const StudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { authStatus, sessionUser, user } = useAuth();
  const [activeStudio, setActiveStudio] = useState<Studio | null>(null);
  const [allStudios, setAllStudios] = useState<Studio[]>([]);
  const [participants, setParticipants] = useState<LiveKitParticipant[]>([]);
  const [messages, setMessages] = useState<StudioMessage[]>([]);
  const [isMicOn, setIsMicOn] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'stage' | 'chat' | 'assets' | 'settings'>('stage');

  /**
   * Fetch all live studios exclusively from Supabase
   */
  const refreshStudios = async () => {
    try {
      const { data: studiosData, error: studiosErr } = await supabase
        .from('studios')
        .select('*')
        .eq('status', 'live')
        .order('created_at', { ascending: false });

      if (studiosErr) {
        console.error('Technical Supabase Studio Query Error:', studiosErr);
        return;
      }

      if (studiosData && studiosData.length > 0) {
        const hostIds = Array.from(new Set(studiosData.map(s => s.owner_id || s.host_id).filter(Boolean)));
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('*')
          .in('id', hostIds);

        const profileMap = new Map((profilesData || []).map(p => [p.id, p]));

        const enrichedStudios: Studio[] = studiosData.map(s => {
          const ownerId = s.owner_id || s.host_id;
          return {
            ...s,
            owner_id: ownerId,
            host: profileMap.get(ownerId) || {
              id: ownerId,
              username: 'verified_host',
              full_name: 'Studio Host',
              headline: 'Verified Creator',
              primary_discipline: s.discipline || 'Music',
              avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200',
            } as any,
          };
        });

        setAllStudios(enrichedStudios);
      } else {
        setAllStudios([]);
      }
    } catch (err) {
      console.error('Technical Error fetching live studios:', err);
      setAllStudios([]);
    }
  };

  const refreshMessages = async (studioId: string) => {
    try {
      const { data, error } = await supabase
        .from('studio_messages')
        .select('*')
        .eq('studio_id', studioId)
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Technical Studio Messages Query Error:', error);
        return;
      }

      if (data && data.length > 0) {
        const senderIds = Array.from(new Set(data.map(m => m.sender_id).filter(Boolean)));
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('*')
          .in('id', senderIds);
        const profileMap = new Map((profilesData || []).map(p => [p.id, p]));

        const enrichedMessages: StudioMessage[] = data.map(m => ({
          ...m,
          sender: profileMap.get(m.sender_id) || {
            id: m.sender_id,
            full_name: 'Creator',
            avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150',
          } as any,
        }));
        setMessages(enrichedMessages);
      } else {
        setMessages([]);
      }
    } catch (err) {
      console.error('Technical Error fetching studio messages:', err);
      setMessages([]);
    }
  };

  useEffect(() => {
    refreshStudios();

    const studiosSub = supabase
      .channel('public:studios_realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'studios' }, (payload) => {
        // If the room the current user is in gets deleted by the owner or admin, disconnect them immediately!
        if (payload.eventType === 'DELETE' && activeStudio && payload.old && (payload.old as any).id === activeStudio.id) {
          livekitEngine.disconnect();
          setActiveStudio(null);
          setIsMicOn(false);
          soundEngine.playMicClick(false);
          NotificationService.notify('Voice Room Closed', 'This voice room has been permanently closed by the owner or moderator.', 'warning', undefined, 8000);
        }
        refreshStudios();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'studio_members' }, () => {
        refreshStudios();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'studio_messages' }, (payload) => {
        if (activeStudio && payload.new && (payload.new as any).studio_id === activeStudio.id) {
          refreshMessages(activeStudio.id);
        }
      })
      .subscribe();

    return () => {
      studiosSub.unsubscribe();
    };
  }, [activeStudio]);

  useEffect(() => {
    const unsubParticipants = livekitEngine.onParticipantsChange((list) => {
      setParticipants([...list]);
    });
    return () => {
      unsubParticipants();
    };
  }, []);

  /**
   * Join an ENKI Studio Room
   */
  const joinStudio = async (studio: Studio, role: 'host' | 'speaker' | 'listener' = 'listener') => {
    const activeUserId = sessionUser?.id || user?.id;
    const activeUserName = user?.full_name || sessionUser?.user_metadata?.full_name || sessionUser?.email?.split('@')[0] || 'Creator';
    const activeAvatar = user?.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200';
    const activeDiscipline = user?.primary_discipline || sessionUser?.user_metadata?.primary_discipline || 'Music';

    if (authStatus === 'unauthenticated' || !activeUserId) {
      alert('Please sign in to your creator account before joining a live studio room.');
      return;
    }
    
    try {
      if (activeStudio) {
        await leaveStudio();
      }

      const roomOwnerId = studio.owner_id || studio.host_id;
      const actualRole = roomOwnerId === activeUserId || studio.host?.username === user?.username ? 'host' : role;

      await livekitEngine.connect({
        roomName: studio.livekit_room_name || `room_${studio.id}`,
        userName: activeUserName,
        userRole: actualRole,
        avatarUrl: activeAvatar,
        discipline: activeDiscipline,
      });

      setActiveStudio(studio);
      await refreshMessages(studio.id);
      setIsMicOn(false);
      setActiveTab('stage');

      await supabase.from('profiles').upsert({
        id: activeUserId,
        username: user?.username || `creator_${activeUserId.substring(0, 8)}`,
        full_name: activeUserName,
        primary_discipline: activeDiscipline,
        creator_categories: user?.creator_categories || [activeDiscipline],
        is_verified: true,
      }, { onConflict: 'id' });

      await supabase.from('studio_members').upsert({
        studio_id: studio.id,
        user_id: activeUserId,
        role: actualRole,
        is_muted: true,
        hand_raised: false,
      });

      await supabase.from('studios').update({ listener_count: (studio.listener_count || 1) + 1 }).eq('id', studio.id);
      await refreshStudios();
    } catch (err: any) {
      console.error('Technical Join Studio Error:', err);
      alert(
        'Unable to join Studio right now.\n\nPlease verify your network connection and try again.\n\nIf the issue continues, contact support.'
      );
    }
  };

  const leaveStudio = async () => {
    const activeUserId = sessionUser?.id || user?.id;
    try {
      if (activeStudio && activeUserId) {
        await supabase.from('studio_members').delete().match({ studio_id: activeStudio.id, user_id: activeUserId });
        await supabase.from('studios').update({ listener_count: Math.max(1, activeStudio.listener_count - 1) }).eq('id', activeStudio.id);
      }
    } catch (err) {
      console.error('Technical Leave Studio Error:', err);
    } finally {
      livekitEngine.disconnect();
      setActiveStudio(null);
      setIsMicOn(false);
      await refreshStudios();
      soundEngine.playMicClick(false);
    }
  };

  const toggleMic = async () => {
    const activeUserId = sessionUser?.id || user?.id;
    try {
      const newState = await livekitEngine.toggleMicrophone();
      setIsMicOn(newState);

      if (activeStudio && activeUserId) {
        await supabase.from('studio_members').update({ is_muted: !newState }).match({ studio_id: activeStudio.id, user_id: activeUserId });
      }
    } catch (err) {
      console.error('Technical Toggle Microphone Error:', err);
    }
  };

  const requestMic = async () => {
    const activeUserId = sessionUser?.id || user?.id;
    try {
      livekitEngine.requestSpeakingPermission();
      await sendMessage('🎙️ Requested speaking permission on Stage from the Host.', 'system');

      if (activeStudio && activeUserId) {
        await supabase.from('studio_members').update({ hand_raised: true }).match({ studio_id: activeStudio.id, user_id: activeUserId });
      }
    } catch (err) {
      console.error('Technical Request Mic Error:', err);
    }
  };

  const promoteSpeaker = async (identity: string) => {
    try {
      livekitEngine.promoteToSpeaker(identity);
      await sendMessage(`Promoted ${identity} to On Stage Speaker.`, 'system');

      if (activeStudio) {
        await supabase.from('studio_members').update({ role: 'speaker', is_muted: false, hand_raised: false }).eq('studio_id', activeStudio.id);
      }
    } catch (err) {
      console.error('Technical Promote Speaker Error:', err);
    }
  };

  const demoteSpeaker = async (identity: string) => {
    try {
      livekitEngine.demoteToListener(identity);

      if (activeStudio) {
        await supabase.from('studio_members').update({ role: 'listener', is_muted: true }).eq('studio_id', activeStudio.id);
      }
    } catch (err) {
      console.error('Technical Demote Speaker Error:', err);
    }
  };

  const muteUser = async (identity: string) => {
    try {
      livekitEngine.muteParticipant(identity);

      if (activeStudio) {
        await supabase.from('studio_members').update({ is_muted: true }).eq('studio_id', activeStudio.id);
      }
    } catch (err) {
      console.error('Technical Mute User Error:', err);
    }
  };

  const sendMessage = async (content: string, type: 'text' | 'asset' | 'system' | 'tip' = 'text', assetTitle?: string, assetUrl?: string) => {
    const activeUserId = sessionUser?.id || user?.id;
    if (!activeStudio || !activeUserId) return;
    try {
      const { data, error } = await supabase.from('studio_messages').insert({
        studio_id: activeStudio.id,
        sender_id: activeUserId,
        content,
        message_type: type,
        asset_title: assetTitle,
        asset_url: assetUrl,
      }).select('*').single();

      if (error) {
        console.error('Technical Send Message Error:', error);
        return;
      }

      if (data) {
        const enriched: StudioMessage = {
          ...(data as StudioMessage),
          sender: user || { id: activeUserId, full_name: sessionUser?.email?.split('@')[0] || 'Creator' } as any,
        };
        setMessages(prev => [...prev, enriched]);
      }
    } catch (err) {
      console.error('Technical Send Message Exception:', err);
    }
  };

  /**
   * Create and Deploy a new Studio Room directly in Supabase
   */
  const createAndJoinStudio = async (title: string, discipline: string, audioPreset: string, roomMode: any) => {
    const activeUserId = sessionUser?.id || user?.id;
    const activeUserName = user?.full_name || sessionUser?.user_metadata?.full_name || sessionUser?.email?.split('@')[0] || 'Creator';
    const activeDiscipline = user?.primary_discipline || sessionUser?.user_metadata?.primary_discipline || discipline;

    if (authStatus === 'unauthenticated' || !activeUserId) {
      alert('Please sign in to your creator account before launching a studio room.');
      return;
    }
    
    try {
      const livekitRoomName = `enki_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

      await supabase.from('profiles').upsert({
        id: activeUserId,
        username: user?.username || `creator_${activeUserId.substring(0, 8)}`,
        full_name: activeUserName,
        primary_discipline: activeDiscipline,
        creator_categories: user?.creator_categories || [activeDiscipline],
        is_verified: true,
      }, { onConflict: 'id' });

      const { data, error } = await supabase.from('studios').insert({
        title,
        description: `Live ${discipline} room hosted by ${activeUserName}. Calibrated to ${audioPreset}.`,
        host_id: activeUserId,
        owner_id: activeUserId,
        discipline,
        audio_preset: audioPreset,
        room_mode: roomMode,
        recording_enabled: true,
        status: 'live',
        listener_count: 1,
        livekit_room_name: livekitRoomName,
      }).select('*').single();

      if (error || !data) {
        console.error('Technical Supabase Studio Insert Error:', error);
        alert(
          'Unable to create Studio right now.\n\nPlease verify your network connection or retry in a moment.'
        );
        return;
      }

      const created = {
        ...(data as Studio),
        owner_id: activeUserId,
        host: user || { id: activeUserId, full_name: activeUserName, primary_discipline: activeDiscipline } as any,
      };

      await supabase.from('nki_transactions').insert({
        sender_id: null,
        receiver_id: activeUserId,
        amount: 100.00,
        transaction_type: 'bounty',
        memo: `ENKI Live Studio Host Verification: ${title}`
      });

      await joinStudio(created, 'host');
    } catch (err: any) {
      console.error('Technical Studio Creation Exception:', err);
      alert(
        'Unable to create Studio right now.\n\nPlease verify your network connection and try again shortly.'
      );
    }
  };

  /**
   * Room Owner Delete Function & Admin Delete Override
   */
  const deleteStudioRoom = async (id: string) => {
    const activeUserId = sessionUser?.id || user?.id;
    const activeStudioOwner = allStudios.find(s => s.id === id)?.owner_id || allStudios.find(s => s.id === id)?.host_id;
    const isOwner = activeUserId && activeStudioOwner === activeUserId;
    const isAdmin = user?.is_admin === true;

    if (!isOwner && !isAdmin) {
      alert('You can only permanently delete voice rooms where you are the verified creator/owner.');
      return;
    }

    try {
      if (activeStudio?.id === id) {
        livekitEngine.disconnect();
        setActiveStudio(null);
        setIsMicOn(false);
      }
      await supabase.from('studio_messages').delete().eq('studio_id', id);
      await supabase.from('studio_members').delete().eq('studio_id', id);
      await supabase.from('studios').delete().eq('id', id);
      
      setAllStudios(prev => prev.filter(s => s.id !== id));
      soundEngine.playMicClick(false);
      NotificationService.notify('Room Deleted', 'The voice room and all associated records have been permanently removed.', 'info');
    } catch (err) {
      console.error('Technical Delete Studio Error:', err);
      alert('Unable to delete this room right now. Please try again shortly.');
    }
  };

  const forceCloseStudioRoom = async (id: string) => {
    await deleteStudioRoom(id);
  };

  const purgeAllAbandonedRooms = async () => {
    if (!user?.is_admin) return;
    try {
      await leaveStudio();
      await supabase.from('studio_messages').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('studio_members').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('studios').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      setAllStudios([]);
      NotificationService.notify('Complete Purge Successful', 'All existing voice rooms, members, and channels have been cleared.', 'success');
    } catch (err) {
      console.error('Technical Purge Rooms Error:', err);
    }
  };

  return (
    <StudioContext.Provider value={{
      activeStudio,
      allStudios,
      participants,
      messages,
      isMicOn,
      activeTab,
      setActiveTab,
      joinStudio,
      leaveStudio,
      toggleMic,
      requestMic,
      promoteSpeaker,
      demoteSpeaker,
      muteUser,
      sendMessage,
      createAndJoinStudio,
      deleteStudioRoom,
      forceCloseStudioRoom,
      purgeAllAbandonedRooms
    }}>
      {children}
    </StudioContext.Provider>
  );
};

export const useStudio = () => {
  const context = useContext(StudioContext);
  if (!context) throw new Error('useStudio must be used within a StudioProvider');
  return context;
};
