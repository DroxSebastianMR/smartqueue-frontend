import { useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import { AuthContext } from '@/app/providers/auth/auth-context';
import { authService } from '@/features/auth/services/auth.service';
import type { LoginValues } from '@/features/auth/schemas/login.schema';
import type { LoginResponse } from '@/features/auth/types/auth.types';
import { authSessionEvent, authStorage, isAuthStorageEvent } from '@/features/auth/utils/auth.storage';

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<LoginResponse | null>(() => authStorage.getSession());
  const [isLoading, setIsLoading] = useState(Boolean(session));

  useEffect(() => {
    if (!session) return undefined;
    let active = true;
    void authService.me().catch(() => undefined).finally(() => {
      if (active) setIsLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const sync = () => setSession(authStorage.getSession());
    const syncTab = (event: StorageEvent) => { if (isAuthStorageEvent(event)) sync(); };
    window.addEventListener(authSessionEvent, sync);
    window.addEventListener('storage', syncTab);
    return () => {
      window.removeEventListener(authSessionEvent, sync);
      window.removeEventListener('storage', syncTab);
    };
  }, []);

  const value = useMemo(() => ({
    user: session?.user ?? null,
    isAuthenticated: Boolean(session),
    isLoading,
    login: async (values: LoginValues) => {
      const next = await authService.login(values);
      authStorage.set(next);
      setSession(next);
    },
    logout: () => {
      const token = authStorage.getAccessToken();
      if (token) void authService.logout(token).catch(() => undefined);
      authStorage.clear();
      setSession(null);
    },
  }), [session, isLoading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
