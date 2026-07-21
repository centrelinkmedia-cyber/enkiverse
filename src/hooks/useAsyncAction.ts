import { useState, useCallback, useRef } from 'react';
import { NotificationService } from '../modules/notifications';

export type AsyncStatus = 'idle' | 'loading' | 'success' | 'error' | 'timeout';

export interface UseAsyncActionOptions {
  loadingLabel?: string;
  successLabel?: string;
  timeoutMs?: number;
  onSuccess?: (result: any) => void;
  onError?: (friendlyError: string) => void;
}

/**
 * Converts any raw technical backend error (SQL, RLS, Postgres, LiveKit, JSON) into a friendly user message.
 * Logs raw technical data exclusively to browser console.
 */
export function convertTechnicalErrorToFriendly(error: any): string {
  if (!error) return 'An unexpected temporary issue occurred. Please try again.';

  const rawMsg: string = typeof error === 'string' ? error : (error.message || JSON.stringify(error) || 'Unknown technical error');
  console.error('🔒 Technical Backend Diagnostics (Strict Console Only):', error);

  const lower = rawMsg.toLowerCase();

  if (lower.includes('row-level security') || lower.includes('rls')) {
    return 'Your creator session needs to be verified before executing this action. Please sign in or refresh.';
  }
  if (lower.includes('foreign key constraint') || lower.includes('violates foreign key')) {
    return 'Your creator profile is currently synchronizing across the database. Please wait a second and retry.';
  }
  if (lower.includes('already registered') || lower.includes('unique constraint')) {
    return 'An identity with these details already exists. Please verify your username or email.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email address or password. Please verify your credentials and try again.';
  }
  if (lower.includes('email not confirmed') || lower.includes('not verified')) {
    return 'Your email address has not been confirmed yet. Please check your inbox for the verification link.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'System traffic is currently high. Please pause a moment before retrying.';
  }
  if (lower.includes('timeout') || lower.includes('network') || lower.includes('failed to fetch')) {
    return 'Network connection interrupted. Please verify your internet connectivity and try again.';
  }
  if (lower.includes('permission denied') || lower.includes('not allowed')) {
    return 'You do not have active permission to perform this specific action.';
  }
  if (lower.includes('token') || lower.includes('jwt') || lower.includes('unauthorized')) {
    return 'Your active authentication session has expired. Please sign in again.';
  }

  return 'We encountered a temporary processing issue. Please refresh or try again shortly.';
}

export function useAsyncAction<TArgs extends any[], TResult>(
  actionFn: (...args: TArgs) => Promise<TResult>,
  options: UseAsyncActionOptions = {}
) {
  const [status, setStatus] = useState<AsyncStatus>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const execute = useCallback(async (...args: TArgs): Promise<TResult | null> => {
    if (status === 'loading') {
      console.warn('Action currently active. Duplicate button click suppressed.');
      return null;
    }

    setStatus('loading');
    setErrorMsg(null);

    const timeoutMs = options.timeoutMs || 15000;
    let isTimedOut = false;

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      isTimedOut = true;
      setStatus('timeout');
      const friendlyTimeout = 'Connection timed out while waiting for server response.';
      setErrorMsg(friendlyTimeout);
      NotificationService.notify(
        'Request Timed Out',
        friendlyTimeout,
        'warning',
        () => { execute(...args); },
        0
      );
      if (options.onError) options.onError(friendlyTimeout);
    }, timeoutMs);

    try {
      const result = await actionFn(...args);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);

      if (!isTimedOut) {
        setStatus('success');
        if (options.successLabel) {
          NotificationService.notify('Success', options.successLabel, 'success', undefined, 4000);
        }
        if (options.onSuccess) options.onSuccess(result);
        return result;
      }
      return null;
    } catch (err: any) {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);

      if (!isTimedOut) {
        const friendly = convertTechnicalErrorToFriendly(err);
        setErrorMsg(friendly);
        setStatus('error');
        NotificationService.notify(
          'Action Notice',
          friendly,
          'error',
          () => { execute(...args); },
          8000
        );
        if (options.onError) options.onError(friendly);
      }
      return null;
    }
  }, [actionFn, status, options]);

  const reset = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setStatus('idle');
    setErrorMsg(null);
  }, []);

  return {
    execute,
    status,
    isLoading: status === 'loading',
    isError: status === 'error',
    isSuccess: status === 'success',
    isTimeout: status === 'timeout',
    errorMsg,
    reset,
  };
}
