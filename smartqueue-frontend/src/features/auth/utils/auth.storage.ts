import type { LoginResponse } from '@/features/auth/types/auth.types';

const SESSION_KEY = 'smartqueue.auth.session';
export const authSessionEvent = 'smartqueue:auth-session';
export const isAuthStorageEvent = (event: StorageEvent) => event.key === SESSION_KEY || event.key === null;

export const authStorage = {
  getSession(): LoginResponse | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const session = JSON.parse(raw) as LoginResponse;
      if (!session.accessToken || Date.parse(session.refreshExpiresAt ?? session.expiresAt) <= Date.now()) {
        this.clear();
        return null;
      }
      return session;
    } catch {
      return null;
    }
  },
  getAccessToken(): string | null {
    return this.getSession()?.accessToken ?? null;
  },
  set(session: LoginResponse): void {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    sessionStorage.removeItem(SESSION_KEY);
    window.dispatchEvent(new Event(authSessionEvent));
  },
  clear(): void {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    window.dispatchEvent(new Event(authSessionEvent));
  },
};
