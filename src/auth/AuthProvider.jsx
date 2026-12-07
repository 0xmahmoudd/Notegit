import { useCallback, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';
import { AuthContext } from './useAuth.js';

function isSameSession(prev, next) {
  if (prev === next) return true;
  if (!prev || !next) return false;
  return (
    prev.access_token === next.access_token &&
    prev.refresh_token === next.refresh_token &&
    prev.expires_at === next.expires_at &&
    prev.user?.id === next.user?.id
  );
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(Boolean(isSupabaseConfigured));

  useEffect(() => {
    if (!supabase) return;

    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        const nextSession = data?.session ?? null;
        setSession((prev) => (isSameSession(prev, nextSession) ? prev : nextSession));
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      // Supabase re-emits SIGNED_IN on browser tab focus/visibilitychange; skip redundant updates
      setSession((prev) => (isSameSession(prev, nextSession) ? prev : nextSession));
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  }, []);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      signOut,
      isConfigured: isSupabaseConfigured,
    }),
    [loading, session, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
