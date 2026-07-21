import React, { createContext, useContext, useState, useEffect } from 'react';
import type { NkiTransaction } from '../types';
import { supabase } from '../lib/supabase';
import { soundEngine } from '../lib/sound-engine';
import { useAuth } from './AuthContext';

interface EconomyContextType {
  balance: number;
  transactions: NkiTransaction[];
  sendTip: (recipientId: string, recipientName: string, amount: number, memo: string) => Promise<boolean>;
  purchaseService: (creatorId: string, creatorName: string, amount: number, serviceTitle: string) => Promise<boolean>;
  claimDailyNodeReward: () => Promise<void>;
  canClaimDaily: boolean;
}

const EconomyContext = createContext<EconomyContextType | undefined>(undefined);

export const EconomyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, updateProfile } = useAuth();
  const [balance, setBalance] = useState<number>(user?.nki_balance || 500.00);
  const [transactions, setTransactions] = useState<NkiTransaction[]>([]);
  const [canClaimDaily, setCanClaimDaily] = useState<boolean>(true);

  const loadEconomy = async () => {
    if (user) {
      setBalance(user.nki_balance || 500.00);
      try {
        const { data } = await supabase
          .from('nki_transactions')
          .select('*')
          .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
          .order('created_at', { ascending: false });

        if (data) {
          setTransactions(data as NkiTransaction[]);
        } else {
          setTransactions([]);
        }
      } catch (err) {
        console.error('Error loading economy transactions:', err);
        setTransactions([]);
      }
    } else {
      setBalance(0);
      setTransactions([]);
    }
  };

  useEffect(() => {
    loadEconomy();

    if (user) {
      const txSub = supabase
        .channel('public:nki_transactions')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'nki_transactions' }, () => {
          loadEconomy();
        })
        .subscribe();

      return () => {
        txSub.unsubscribe();
      };
    }
  }, [user]);

  const sendTip = async (recipientId: string, recipientName: string, amount: number, memo: string): Promise<boolean> => {
    if (!user || balance < amount || amount <= 0) return false;

    const { error } = await supabase.from('nki_transactions').insert({
      sender_id: user.id,
      receiver_id: recipientId,
      amount,
      transaction_type: 'tip',
      memo: memo || `Peer verification tip to ${recipientName} from ${user.full_name}`,
    });

    if (error) {
      console.error('Send tip error:', error);
      return false;
    }

    await updateProfile({ nki_balance: balance - amount });
    soundEngine.playNkiTransaction();
    await loadEconomy();
    return true;
  };

  const purchaseService = async (creatorId: string, creatorName: string, amount: number, serviceTitle: string): Promise<boolean> => {
    if (!user || balance < amount) return false;

    const { error } = await supabase.from('nki_transactions').insert({
      sender_id: user.id,
      receiver_id: creatorId,
      amount,
      transaction_type: 'purchase',
      memo: `Nexus Exchange License from ${creatorName}: ${serviceTitle}`,
    });

    if (error) {
      console.error('Purchase service error:', error);
      return false;
    }

    await updateProfile({ nki_balance: balance - amount });
    soundEngine.playNkiTransaction();
    await loadEconomy();
    return true;
  };

  const claimDailyNodeReward = async (): Promise<void> => {
    if (!canClaimDaily || !user) return;
    
    await supabase.from('nki_transactions').insert({
      sender_id: null,
      receiver_id: user.id,
      amount: 108.00,
      transaction_type: 'reward',
      memo: 'ENKI Daily 432Hz Node Synchrony Grant'
    });

    await updateProfile({ nki_balance: balance + 108.00 });
    setCanClaimDaily(false);
    soundEngine.playNkiTransaction();
    await loadEconomy();
  };

  return (
    <EconomyContext.Provider value={{ balance, transactions, sendTip, purchaseService, claimDailyNodeReward, canClaimDaily }}>
      {children}
    </EconomyContext.Provider>
  );
};

export const useEconomy = () => {
  const context = useContext(EconomyContext);
  if (!context) throw new Error('useEconomy must be used within an EconomyProvider');
  return context;
};
