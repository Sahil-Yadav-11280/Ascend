'use client';
import { useEffect, useState } from 'react';
import { createClient } from './supabase/client';

export const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/;
export type UsernameState = 'idle' | 'invalid' | 'checking' | 'ok' | 'taken';

export function useUsernameCheck(username: string, enabled = true): UsernameState {
  const [state, setState] = useState<UsernameState>('idle');

  useEffect(() => {
    if (!enabled || username === '') {
      setState('idle');
      return;
    }
    if (!USERNAME_RE.test(username)) {
      setState('invalid');
      return;
    }
    setState('checking');
    let cancelled = false;
    const supabase = createClient();
    const timer = setTimeout(async () => {
      const { data, error } = await supabase.rpc('username_available', { p_username: username });
      if (cancelled) return;
      setState(error ? 'idle' : data ? 'ok' : 'taken');
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, enabled]);

  return state;
}
