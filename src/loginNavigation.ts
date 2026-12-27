export const SITE_ORIGIN = 'https://oi-debug.mywwzh.top';
export const AUTH_ORIGIN = 'https://auth.mywwzh.top';

export type LoginLocation = 'site' | 'auth' | 'callback' | 'external' | 'unsafe';

/** Classify a navigation without inspecting or storing authentication parameters. */
export function shouldCheckLoginSession(location: LoginLocation, loading: boolean, authSeen: boolean, callbackSeen: boolean, returnedFromLogin = false): boolean {
  return location === 'site' && !loading && (authSeen || callbackSeen || returnedFromLogin);
}

export function classifyLoginLocation(value: string): LoginLocation {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return 'unsafe';
    if (url.origin === SITE_ORIGIN) return url.pathname === '/auth/callback' ? 'callback' : 'site';
    if (url.origin === AUTH_ORIGIN) return 'auth';
    return 'external';
  } catch {
    return 'unsafe';
  }
}
