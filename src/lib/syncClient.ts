import type {
  ActiveSessionInfo,
  AppVersionInfo,
  AuthConfigInfo,
  AuthSession,
  AuthUser,
  ReminderItem,
  ReminderRepeat,
  Sheet,
  WaProvider,
  WaSettings,
} from '../types/workspace';

export function getDefaultServerUrl(): string {
  if (typeof window === 'undefined') return 'http://127.0.0.1:8787';
  const proto = window.location.protocol;
  if (proto === 'http:' || proto === 'https:') {
    return window.location.origin;
  }
  return 'http://127.0.0.1:8787';
}

export function normalizeServerUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return getDefaultServerUrl();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `http://${trimmed}`;
}

async function apiRequest<T>(
  serverUrl: string,
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
): Promise<T> {
  const base = normalizeServerUrl(serverUrl);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(`${base}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string } & T;
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `Permintaan gagal (${res.status}).`);
  }
  return data;
}

export async function checkServerHealth(serverUrl: string): Promise<{ ok: boolean; service: string }> {
  return apiRequest(serverUrl, '/api/health');
}

export async function fetchAuthConfig(serverUrl: string): Promise<AuthConfigInfo> {
  return apiRequest(serverUrl, '/api/auth/config');
}

export async function registerAccount(
  serverUrl: string,
  payload: { name: string; email: string; password: string }
): Promise<AuthSession> {
  return apiRequest(serverUrl, '/api/auth/register', { method: 'POST', body: payload });
}

export async function loginAccount(
  serverUrl: string,
  payload: { email: string; password: string }
): Promise<AuthSession> {
  return apiRequest(serverUrl, '/api/auth/login', { method: 'POST', body: payload });
}

export async function loginWithGoogleToken(
  serverUrl: string,
  idToken: string
): Promise<AuthSession & { isNewUser?: boolean }> {
  return apiRequest(serverUrl, '/api/auth/google', { method: 'POST', body: { idToken } });
}

export async function logoutAccount(serverUrl: string, token: string): Promise<void> {
  await apiRequest(serverUrl, '/api/auth/logout', { method: 'POST', token });
}

export async function fetchCurrentUser(
  serverUrl: string,
  token: string
): Promise<{ user: AuthUser }> {
  return apiRequest(serverUrl, '/api/auth/me', { token });
}

export async function updateUserProfile(
  serverUrl: string,
  token: string,
  name: string
): Promise<{ user: AuthUser }> {
  return apiRequest(serverUrl, '/api/auth/profile', {
    method: 'POST',
    token,
    body: { name },
  });
}

export async function changeUserPassword(
  serverUrl: string,
  token: string,
  payload: { currentPassword: string; newPassword: string }
): Promise<{ user: AuthUser }> {
  return apiRequest(serverUrl, '/api/auth/password', {
    method: 'POST',
    token,
    body: payload,
  });
}

export async function fetchActiveSessions(
  serverUrl: string,
  token: string
): Promise<{ sessions: ActiveSessionInfo[] }> {
  return apiRequest(serverUrl, '/api/auth/sessions', { token });
}

export async function revokeOtherSessions(
  serverUrl: string,
  token: string
): Promise<{ sessions: ActiveSessionInfo[] }> {
  return apiRequest(serverUrl, '/api/auth/sessions/revoke-others', {
    method: 'POST',
    token,
  });
}

export async function pullSheetsFromServer(
  serverUrl: string,
  token: string,
  since: number
): Promise<{ serverTime: number; items: Sheet[] }> {
  return apiRequest(serverUrl, `/api/sync/pull?since=${encodeURIComponent(String(since))}`, {
    token,
  });
}

export async function pushSheetsToServer(
  serverUrl: string,
  token: string,
  deviceId: string,
  items: Sheet[]
): Promise<{ serverTime: number; acceptedIds: string[]; conflicts: string[] }> {
  return apiRequest(serverUrl, '/api/sync/push', {
    method: 'POST',
    token,
    body: { deviceId, items },
  });
}

export async function fetchAppVersion(serverUrl: string): Promise<AppVersionInfo> {
  const base = normalizeServerUrl(serverUrl);
  const [apiRes, staticRes] = await Promise.all([
    fetch(`${base}/api/app/version`, { cache: 'no-store' })
      .then(async (res) => (res.ok ? ((await res.json()) as AppVersionInfo) : null))
      .catch(() => null),
    fetch('/version.json', { cache: 'no-store' })
      .then(async (res) => (res.ok ? ((await res.json()) as AppVersionInfo) : null))
      .catch(() => null),
  ]);

  const validApi = apiRes && apiRes.version ? apiRes : null;
  const validStatic = staticRes && staticRes.version ? staticRes : null;

  if (validApi && validStatic) {
    const apiBuild = Number(validApi.buildNumber) || 0;
    const staticBuild = Number(validStatic.buildNumber) || 0;
    return staticBuild >= apiBuild ? validStatic : validApi;
  }
  if (validStatic) return validStatic;
  if (validApi) return validApi;

  throw new Error('Gagal membaca versi aplikasi terbaru.');
}

export async function listRemindersApi(
  serverUrl: string,
  token: string
): Promise<{ reminders: ReminderItem[] }> {
  return apiRequest(serverUrl, '/api/reminders', { token });
}

export async function createReminderApi(
  serverUrl: string,
  token: string,
  payload: {
    id?: string;
    title: string;
    notes?: string;
    dueAt: number;
    repeatRule: ReminderRepeat;
    sendWhatsapp: boolean;
  }
): Promise<{ reminder: ReminderItem }> {
  return apiRequest(serverUrl, '/api/reminders', {
    method: 'POST',
    token,
    body: payload,
  });
}

export async function updateReminderApi(
  serverUrl: string,
  token: string,
  id: string,
  patch: Partial<ReminderItem>
): Promise<{ reminder: ReminderItem }> {
  return apiRequest(serverUrl, `/api/reminders/${encodeURIComponent(id)}/update`, {
    method: 'POST',
    token,
    body: patch,
  });
}

export async function deleteReminderApi(
  serverUrl: string,
  token: string,
  id: string
): Promise<void> {
  await apiRequest(serverUrl, `/api/reminders/${encodeURIComponent(id)}/delete`, {
    method: 'POST',
    token,
  });
}

export async function retryReminderWaApi(
  serverUrl: string,
  token: string,
  id: string
): Promise<{ reminder: ReminderItem }> {
  return apiRequest(serverUrl, `/api/reminders/${encodeURIComponent(id)}/retry-wa`, {
    method: 'POST',
    token,
  });
}

export async function getWaSettingsApi(
  serverUrl: string,
  token: string
): Promise<{ settings: WaSettings }> {
  return apiRequest(serverUrl, '/api/whatsapp/settings', { token });
}

export async function saveWaSettingsApi(
  serverUrl: string,
  token: string,
  payload: {
    enabled: boolean;
    provider: WaProvider;
    endpointUrl: string;
    apiToken?: string;
    clearToken?: boolean;
    targetPhone: string;
    sessionName?: string;
  }
): Promise<{ settings: WaSettings }> {
  return apiRequest(serverUrl, '/api/whatsapp/settings', {
    method: 'POST',
    token,
    body: payload,
  });
}

export async function testWaBotApi(
  serverUrl: string,
  token: string
): Promise<{ ok: boolean; status: number }> {
  return apiRequest(serverUrl, '/api/whatsapp/test', {
    method: 'POST',
    token,
  });
}

export function buildWsUrl(serverUrl: string, token: string, deviceId: string): string {
  const base = normalizeServerUrl(serverUrl);
  const wsBase = base.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:');
  return `${wsBase}/ws?token=${encodeURIComponent(token)}&deviceId=${encodeURIComponent(deviceId)}`;
}
