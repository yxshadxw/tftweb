export interface AccountUser {
  name: string;
  createdAt: number;
  level: number;
  xp: number;
  games: number;
  top4s: number;
  wins: number;
  bestPlacement: number;
  guest?: boolean;
}

export interface AccountSession {
  token: string;
  user: AccountUser;
}

export interface MatchResultPayload {
  placement: number;
  top4: boolean;
  victory: boolean;
}

const STORAGE_KEY = 'tft_account_session';

function parseSession(raw: string | null): AccountSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as AccountSession;
    if (!parsed || typeof parsed.token !== 'string' || !parsed.user || typeof parsed.user.name !== 'string') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function loadSession(): AccountSession | null {
  try {
    return parseSession(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

export function saveSession(session: AccountSession): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Storage can be unavailable in private mode; the in-memory session still works.
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

async function request<T>(path: string, init: RequestInit, token?: string): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(init.headers as Record<string, string>) };
  if (token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers });
  } catch {
    throw new Error('서버에 연결할 수 없습니다. 잠시 후 다시 시도하세요.');
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // Non-JSON response
  }
  if (!res.ok) {
    const message = (data as { error?: string } | null)?.error;
    throw new Error(message || `요청에 실패했습니다. (${res.status})`);
  }
  return data as T;
}

export async function apiSignup(name: string, password: string): Promise<AccountSession> {
  return request<AccountSession>('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ name, password }),
  });
}

export async function apiLogin(name: string, password: string): Promise<AccountSession> {
  return request<AccountSession>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ name, password }),
  });
}

export async function apiGuest(name: string): Promise<AccountSession> {
  return request<AccountSession>('/api/auth/guest', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export async function apiMe(token: string): Promise<AccountUser> {
  const data = await request<{ user: AccountUser }>('/api/auth/me', { method: 'GET' }, token);
  return data.user;
}

export async function apiLogout(token: string): Promise<void> {
  try {
    await request<{ ok: boolean }>('/api/auth/logout', { method: 'POST', body: '{}' }, token);
  } catch {
    // The local session is cleared either way.
  }
}

export async function apiRecordResult(token: string, payload: MatchResultPayload): Promise<AccountUser> {
  const data = await request<{ user: AccountUser }>(
    '/api/auth/result',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
  return data.user;
}
