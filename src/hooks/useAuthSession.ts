import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export function useAuthSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setSession(data.session ?? null);
        setLoading(false);
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      if (!active) return;
      setSession(next);
      // Clear browser-local workspace state on sign-out / user switch to prevent
      // one account's drafts, threads or preferences leaking into another session.
      if (event === 'SIGNED_OUT') {
        try { localStorage.removeItem('xyero_workspace_v1'); } catch { /* ignore */ }
        window.dispatchEvent(new Event('xyero:auth-signed-out'));
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) throw new Error('Supabase is not configured');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) throw error;
  }, []);

  const sendEmailCode = useCallback(async (email: string) => {
    if (!supabase) throw new Error('Supabase is not configured');
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true, emailRedirectTo: window.location.origin },
    });
    if (error) throw error;
  }, []);

  const verifyEmailCode = useCallback(async (email: string, token: string) => {
    if (!supabase) throw new Error('Supabase is not configured');
    const { data, error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
    if (error) throw error;
    setSession(data.session ?? null);
  }, []);

  /** Request a Brevo-delivered 6-digit sign-in code (no auth required). */
  const requestBrevoCode = useCallback(async (email: string) => {
    const r = await fetch('/api/auth/request-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = (await r.json().catch(() => ({}))) as { error?: string; detail?: string };
    if (!r.ok) throw new Error(data.error ?? `Could not send code (${r.status})`);
  }, []);

  /** Verify Brevo code and establish a real Supabase Auth session. */
  const verifyBrevoCode = useCallback(async (email: string, code: string) => {
    const r = await fetch('/api/auth/verify-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code }),
    });
    const data = (await r.json().catch(() => ({}))) as {
      access_token?: string; refresh_token?: string; error?: string;
    };
    if (!r.ok || !data.access_token || !data.refresh_token) {
      throw new Error(data.error ?? `Could not verify code (${r.status})`);
    }
    if (!supabase) throw new Error('Supabase is not configured');
    const { error } = await supabase.auth.setSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
    });
    if (error) throw error;
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
  }, []);

  return {
    configured: isSupabaseConfigured,
    session,
    userId: session?.user.id ?? null,
    accessToken: session?.access_token ?? null,
    loading,
    signInWithGoogle,
    sendEmailCode,
    verifyEmailCode,
    requestBrevoCode,
    verifyBrevoCode,
    signOut,
  };
}
