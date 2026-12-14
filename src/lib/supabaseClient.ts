import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AuthSession,
  AuthUser,
  BlockComment,
  ChatMessage,
  ChatRoom,
  FriendshipRecord,
  NotificationSoundId,
  ReminderItem,
  ReminderRepeat,
  Sheet,
  SheetCollaborator,
  UserProfile,
  WaProvider,
  WaSettings,
} from '../types/workspace';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const SUPABASE_KEY = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();

let clientInstance: SupabaseClient | null = null;

export function isSupabaseEnabled(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

export function isNativeApkWithOAuthBridge(): boolean {
  return (
    Capacitor.isNativePlatform() &&
    Capacitor.isPluginAvailable('App') &&
    Capacitor.isPluginAvailable('Browser')
  );
}

export interface EmailAuthState {
  exists: boolean;
  hasPassword: boolean;
  hasGoogle: boolean;
}

function makeCodedError(message: string, code?: string): Error & { code?: string } {
  const err = new Error(message) as Error & { code?: string };
  if (code) err.code = code;
  return err;
}

const REMEMBER_ME_KEY = 'jilid_remember_me';
const SAVED_EMAIL_KEY = 'jilid_saved_email';
const EPHEMERAL_MARKER_KEY = 'jilid_ephemeral_active';

export function getRememberMe(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(REMEMBER_ME_KEY) !== '0';
  } catch {
    return true;
  }
}

export function setRememberMe(remember: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REMEMBER_ME_KEY, remember ? '1' : '0');
    if (!remember) {
      window.sessionStorage.setItem(EPHEMERAL_MARKER_KEY, '1');
      window.localStorage.removeItem(SAVED_EMAIL_KEY);
    } else {
      window.sessionStorage.removeItem(EPHEMERAL_MARKER_KEY);
    }
  } catch {
    // Ignore storage quota errors.
  }
}

export function getSavedLoginEmail(): string {
  if (typeof window === 'undefined') return '';
  try {
    if (!getRememberMe()) return '';
    return window.localStorage.getItem(SAVED_EMAIL_KEY) || '';
  } catch {
    return '';
  }
}

export function saveLoginEmail(email: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (getRememberMe() && email.trim()) {
      window.localStorage.setItem(SAVED_EMAIL_KEY, email.trim().toLowerCase());
    }
  } catch {
    // Ignore storage errors.
  }
}

export function markEphemeralSessionActive(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(EPHEMERAL_MARKER_KEY, '1');
  } catch {
    // Ignore storage errors.
  }
}

export function clearEphemeralSessionMarker(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(EPHEMERAL_MARKER_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function isEphemeralSessionExpired(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return !getRememberMe() && window.sessionStorage.getItem(EPHEMERAL_MARKER_KEY) !== '1';
  } catch {
    return false;
  }
}

const adaptiveAuthStorage = {
  getItem(key: string): string | null {
    if (typeof window === 'undefined') return null;
    try {
      if (getRememberMe()) {
        return window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
      }
      return window.sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    if (typeof window === 'undefined') return;
    try {
      if (getRememberMe()) {
        window.localStorage.setItem(key, value);
        window.sessionStorage.removeItem(key);
      } else {
        window.sessionStorage.setItem(key, value);
        window.localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage quota errors.
    }
  },
  removeItem(key: string): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    } catch {
      // Ignore storage errors.
    }
  },
};

export function getSupabase(): SupabaseClient {
  if (!isSupabaseEnabled()) {
    throw new Error('Konfigurasi Supabase belum tersedia pada build ini.');
  }
  if (!clientInstance) {
    clientInstance = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: adaptiveAuthStorage,
      },
    });
  }
  return clientInstance;
}

function mapSbUser(user: {
  id: string;
  email?: string;
  created_at?: string;
  user_metadata?: Record<string, unknown>;
  app_metadata?: Record<string, unknown>;
}): AuthUser {
  const providerRaw = String(user.app_metadata?.provider || 'email');
  const providers = Array.isArray(user.app_metadata?.providers)
    ? (user.app_metadata?.providers as string[])
    : [providerRaw];
  const hasGoogle = providers.includes('google');
  const hasEmail = providers.includes('email');

  return {
    id: user.id,
    email: user.email || '',
    name:
      String(user.user_metadata?.full_name || user.user_metadata?.name || '').trim() ||
      (user.email ? user.email.split('@')[0] : 'Pengguna Jilid'),
    createdAt: user.created_at ? Date.parse(user.created_at) : Date.now(),
    authProvider: hasGoogle && hasEmail ? 'both' : hasGoogle ? 'google' : 'local',
    avatarUrl: String(user.user_metadata?.avatar_url || ''),
  };
}

function translateAuthError(raw: string): string {
  const msg = String(raw || '').trim();
  if (/invalid login credentials/i.test(msg)) {
    return 'Email atau kata sandi salah.';
  }
  if (/already been registered|already registered|already exists/i.test(msg)) {
    return 'Email sudah terdaftar. Silakan masuk lewat tab Masuk.';
  }
  if (/email not confirmed/i.test(msg)) {
    return 'Email belum dikonfirmasi. Daftar ulang lewat tab Daftar atau hubungi admin.';
  }
  if (/unsupported provider|provider is not enabled/i.test(msg)) {
    return 'Login Google belum diaktifkan di proyek Supabase. Gunakan Daftar atau Masuk lewat Email.';
  }
  if (/password should be at least|at least 6 characters/i.test(msg)) {
    return 'Kata sandi minimal 6 karakter.';
  }
  if (/unable to validate email|invalid email/i.test(msg)) {
    return 'Format alamat email tidak valid.';
  }
  return msg || 'Gagal memproses autentikasi akun.';
}

export async function sbFetchAuthProviders(): Promise<{ email: boolean; google: boolean }> {
  if (!isSupabaseEnabled()) return { email: false, google: false };
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_KEY },
    });
    if (!res.ok) return { email: true, google: false };
    const data = (await res.json()) as { external?: { email?: boolean; google?: boolean } };
    return {
      email: Boolean(data.external?.email ?? true),
      google: Boolean(data.external?.google),
    };
  } catch {
    return { email: true, google: false };
  }
}

export function sbSessionToAuthSession(
  sbSession: {
    access_token: string;
    user: Parameters<typeof mapSbUser>[0];
  } | null
): AuthSession | null {
  if (!sbSession || !sbSession.user || !sbSession.access_token) return null;
  return {
    token: sbSession.access_token,
    user: mapSbUser(sbSession.user),
  };
}

export async function sbGetSession(): Promise<AuthSession | null> {
  if (!isSupabaseEnabled()) return null;
  const sb = getSupabase();
  const { data } = await sb.auth.getSession();
  if (!data.session) return null;
  return sbSessionToAuthSession(data.session);
}

export async function sbRegister(
  name: string,
  email: string,
  password: string
): Promise<{ session: AuthSession | null; needsEmailConfirm: boolean }> {
  if (!isSupabaseEnabled()) {
    throw new Error('Konfigurasi Supabase belum tersedia pada build ini.');
  }
  const normalizedEmail = email.trim().toLowerCase();
  const res = await fetch(`${SUPABASE_URL}/functions/v1/auth-register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
    body: JSON.stringify({
      name: name.trim(),
      email: normalizedEmail,
      password,
    }),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    code?: string;
    error?: string;
  };
  if (!res.ok || payload.ok === false) {
    throw makeCodedError(
      translateAuthError(payload.error || 'Gagal membuat akun baru.'),
      payload.code
    );
  }

  const session = await sbLogin(normalizedEmail, password);
  return {
    session,
    needsEmailConfirm: false,
  };
}

export async function sbCheckEmailState(email: string): Promise<EmailAuthState> {
  if (!isSupabaseEnabled()) {
    return { exists: false, hasPassword: false, hasGoogle: false };
  }
  const normalizedEmail = email.trim().toLowerCase();
  const res = await fetch(`${SUPABASE_URL}/functions/v1/auth-register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
    body: JSON.stringify({
      action: 'check_email',
      email: normalizedEmail,
    }),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    exists?: boolean;
    has_password?: boolean;
    has_google?: boolean;
  };
  if (!res.ok || payload.ok === false) {
    return { exists: false, hasPassword: false, hasGoogle: false };
  }
  return {
    exists: Boolean(payload.exists),
    hasPassword: Boolean(payload.has_password),
    hasGoogle: Boolean(payload.has_google),
  };
}

export async function sbSendEmailMagicLink(email: string): Promise<void> {
  if (!isSupabaseEnabled()) {
    throw new Error('Konfigurasi Supabase belum tersedia pada build ini.');
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('Masukkan alamat email yang valid terlebih dahulu.');
  }
  const sb = getSupabase();
  const redirectTo = isNativeApkWithOAuthBridge()
    ? 'https://jilid-workspace.vercel.app/?apk_callback=1'
    : window.location.origin;
  const { error } = await sb.auth.signInWithOtp({
    email: normalizedEmail,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: redirectTo,
    },
  });
  if (error) {
    if (/signups not allowed|user not found/i.test(error.message)) {
      throw new Error('Email ini belum terdaftar. Gunakan tab Daftar Akun Baru.');
    }
    if (/rate limit|too many|security purposes/i.test(error.message)) {
      throw new Error('Tunggu sebentar sebelum meminta tautan masuk berikutnya.');
    }
    throw new Error(translateAuthError(error.message));
  }
}

export async function sbLogin(email: string, password: string): Promise<AuthSession> {
  const sb = getSupabase();
  const normalizedEmail = email.trim().toLowerCase();
  const { data, error } = await sb.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  });
  if (error || !data.session || !data.user) {
    if (!error || /invalid login credentials/i.test(error.message)) {
      const state = await sbCheckEmailState(normalizedEmail).catch(() => null);
      if (state?.exists && state.hasGoogle && !state.hasPassword) {
        throw makeCodedError(
          'Email ini terdaftar lewat Google dan belum memiliki kata sandi email. Gunakan Masuk lewat Google, kirim Tautan Masuk ke Email, atau tambahkan kata sandi di menu Sinkron -> Profil & Sandi (tetap terhubung satu akun).',
          'google_no_password'
        );
      }
    }
    throw new Error(translateAuthError(error?.message || 'Email atau kata sandi salah.'));
  }
  return { token: data.session.access_token, user: mapSbUser(data.user) };
}

export async function sbLoginGoogle(): Promise<void> {
  const providers = await sbFetchAuthProviders();
  if (!providers.google) {
    throw new Error(
      'Login Google belum diaktifkan di proyek Supabase (butuh Google Client ID & Secret). Gunakan Daftar atau Masuk dengan Email di atas, langsung aktif tanpa verifikasi email.'
    );
  }
  const sb = getSupabase();
  if (Capacitor.isNativePlatform()) {
    if (!isNativeApkWithOAuthBridge()) {
      throw new Error(
        'Aplikasi Android Anda masih versi lama. Perbarui APK ke v1.5.3 lewat menu Pembaruan Aplikasi / jilid-site.vercel.app agar login Google otomatis kembali ke aplikasi, atau masuk memakai Email Google Anda + Kata Sandi / Tautan Email di atas.'
      );
    }
    const { data, error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: 'https://jilid-workspace.vercel.app/?apk_callback=1',
        skipBrowserRedirect: true,
      },
    });
    if (error || !data?.url) {
      throw new Error(translateAuthError(error?.message || 'Gagal membuka login Google.'));
    }
    await Browser.open({ url: data.url, presentationStyle: 'popover' });
    return;
  }

  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  });
  if (error) throw new Error(translateAuthError(error.message));
}

export async function sbHandleNativeAuthCallbackUrl(rawUrl: string): Promise<AuthSession | null> {
  await Browser.close().catch(() => {});
  const hashIdx = rawUrl.indexOf('#');
  const beforeHash = hashIdx >= 0 ? rawUrl.slice(0, hashIdx) : rawUrl;
  const hashPart = hashIdx >= 0 ? rawUrl.slice(hashIdx + 1) : '';
  const queryIdx = beforeHash.indexOf('?');
  const queryPart = queryIdx >= 0 ? beforeHash.slice(queryIdx + 1) : '';

  const queryParams = new URLSearchParams(queryPart);
  const hashParams = new URLSearchParams(hashPart);

  const errDesc =
    queryParams.get('error_description') ||
    hashParams.get('error_description') ||
    queryParams.get('error') ||
    hashParams.get('error');
  if (errDesc) {
    throw new Error(translateAuthError(errDesc));
  }

  const sb = getSupabase();
  const code = queryParams.get('code');
  const accessToken = hashParams.get('access_token') || queryParams.get('access_token');
  const refreshToken = hashParams.get('refresh_token') || queryParams.get('refresh_token');

  if (code) {
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (error) throw new Error(translateAuthError(error.message));
  } else if (accessToken && refreshToken) {
    const { error } = await sb.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) throw new Error(translateAuthError(error.message));
  } else {
    return null;
  }

  return sbGetSession();
}

export async function sbLogout(): Promise<void> {
  clearEphemeralSessionMarker();
  const sb = getSupabase();
  await sb.auth.signOut();
}

export async function sbSendPasswordReset(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Masukkan alamat email yang valid terlebih dahulu.');
  }
  const sb = getSupabase();
  const redirectTo = isNativeApkWithOAuthBridge()
    ? 'https://jilid-workspace.vercel.app/?apk_callback=1'
    : window.location.origin;
  const { error } = await sb.auth.resetPasswordForEmail(cleanEmail, { redirectTo });
  if (error) throw new Error(translateAuthError(error.message));
}

export async function sbUpdateProfile(name: string): Promise<AuthUser> {
  const sb = getSupabase();
  const { data, error } = await sb.auth.updateUser({
    data: { full_name: name.trim() },
  });
  if (error || !data.user) throw new Error(error?.message || 'Gagal memperbarui profil.');
  return mapSbUser(data.user);
}

export async function sbChangePassword(newPassword: string): Promise<AuthUser> {
  const sb = getSupabase();
  const { data, error } = await sb.auth.updateUser({ password: newPassword });
  if (error || !data.user) throw new Error(error?.message || 'Gagal mengubah kata sandi.');
  const mapped = mapSbUser(data.user);
  return {
    ...mapped,
    authProvider: mapped.authProvider === 'google' ? 'both' : mapped.authProvider,
  };
}

export async function sbPullSheets(userId: string): Promise<Sheet[]> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('sheets')
    .select('payload_json')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []).map((row) => row.payload_json as Sheet);
}


export async function sbPushSheets(userId: string, sheets: Sheet[]): Promise<string[]> {
  if (sheets.length === 0) return [];
  const sb = getSupabase();
  const rows = sheets.map((s) => ({
    id: s.id,
    user_id: userId,
    parent_id: s.parentId,
    title: s.title || 'Tanpa Judul',
    kind: s.kind,
    pinned: Boolean(s.pinned),
    is_public: Boolean(s.isPublic && !s.locked),
    public_slug: s.isPublic && !s.locked ? s.publicSlug || null : null,
    deleted_at: s.deletedAt,
    payload_json: s,
    updated_at: s.updatedAt,
    server_updated_at: new Date().toISOString(),
  }));

  const { error } = await sb.from('sheets').upsert(rows, { onConflict: 'id' });
  if (error) throw new Error(error.message);
  return sheets.map((s) => s.id);
}

function mapSbReminderRow(row: Record<string, unknown>): ReminderItem {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title || ''),
    notes: String(row.notes || ''),
    dueAt: Number(row.due_at),
    repeatRule: (row.repeat_rule as ReminderRepeat) || 'none',
    status: (row.status as ReminderItem['status']) || 'pending',
    sendWhatsapp: Boolean(row.send_whatsapp),
    waStatus: (row.wa_status as ReminderItem['waStatus']) || 'none',
    waError: String(row.wa_error || ''),
    notifiedAt: row.notified_at ? Number(row.notified_at) : null,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

export async function sbListReminders(userId: string): Promise<ReminderItem[]> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('reminders')
    .select('*')
    .eq('user_id', userId)
    .order('due_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data || []).map((r) => mapSbReminderRow(r as Record<string, unknown>));
}

export async function sbCreateReminder(
  userId: string,
  item: ReminderItem
): Promise<ReminderItem> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('reminders')
    .insert({
      id: item.id,
      user_id: userId,
      title: item.title,
      notes: item.notes,
      due_at: item.dueAt,
      repeat_rule: item.repeatRule,
      status: item.status,
      send_whatsapp: item.sendWhatsapp,
      wa_status: item.waStatus,
      wa_error: item.waError,
      notified_at: item.notifiedAt,
      created_at: item.createdAt,
      updated_at: item.updatedAt,
    })
    .select('*')
    .single();
  if (error || !data) throw new Error(error?.message || 'Gagal menyimpan pengingat.');
  return mapSbReminderRow(data as Record<string, unknown>);
}

export async function sbUpdateReminder(
  userId: string,
  id: string,
  patch: Partial<ReminderItem>
): Promise<ReminderItem> {
  const sb = getSupabase();
  const updateBody: Record<string, unknown> = { updated_at: Date.now() };
  if (patch.title !== undefined) updateBody.title = patch.title;
  if (patch.notes !== undefined) updateBody.notes = patch.notes;
  if (patch.dueAt !== undefined) updateBody.due_at = patch.dueAt;
  if (patch.repeatRule !== undefined) updateBody.repeat_rule = patch.repeatRule;
  if (patch.status !== undefined) updateBody.status = patch.status;
  if (patch.sendWhatsapp !== undefined) updateBody.send_whatsapp = patch.sendWhatsapp;
  if (patch.waStatus !== undefined) updateBody.wa_status = patch.waStatus;
  if (patch.waError !== undefined) updateBody.wa_error = patch.waError;
  if (patch.notifiedAt !== undefined) updateBody.notified_at = patch.notifiedAt;

  const { data, error } = await sb
    .from('reminders')
    .update(updateBody)
    .eq('id', id)
    .eq('user_id', userId)
    .select('*')
    .single();
  if (error || !data) throw new Error(error?.message || 'Gagal memperbarui pengingat.');
  return mapSbReminderRow(data as Record<string, unknown>);
}

export async function sbDeleteReminder(userId: string, id: string): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb.from('reminders').delete().eq('id', id).eq('user_id', userId);
  if (error) throw new Error(error.message);
}

function maskToken(token: string): string {
  if (!token) return '';
  if (token.length <= 4) return '****';
  return `****${token.slice(-4)}`;
}

export async function sbGetWaSettings(userId: string): Promise<WaSettings> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('wa_settings')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) {
    return {
      enabled: false,
      provider: 'custom_webhook',
      endpointUrl: '',
      hasToken: false,
      maskedToken: '',
      targetPhone: '',
      sessionName: 'default',
      updatedAt: 0,
    };
  }
  const rawToken = String(data.api_token || '');
  return {
    enabled: Boolean(data.enabled),
    provider: (data.provider as WaProvider) || 'custom_webhook',
    endpointUrl: String(data.endpoint_url || ''),
    hasToken: Boolean(rawToken),
    maskedToken: maskToken(rawToken),
    targetPhone: String(data.target_phone || ''),
    sessionName: String(data.session_name || 'default'),
    updatedAt: Number(data.updated_at || 0),
  };
}

export async function sbSaveWaSettings(
  userId: string,
  payload: {
    enabled: boolean;
    provider: WaProvider;
    endpointUrl: string;
    apiToken?: string;
    clearToken?: boolean;
    targetPhone: string;
    sessionName?: string;
  }
): Promise<WaSettings> {
  const sb = getSupabase();
  const { data: existing } = await sb
    .from('wa_settings')
    .select('api_token')
    .eq('user_id', userId)
    .maybeSingle();

  let nextToken = String(existing?.api_token || '');
  if (payload.clearToken) nextToken = '';
  else if (payload.apiToken && payload.apiToken.trim()) nextToken = payload.apiToken.trim();

  const { error } = await sb.from('wa_settings').upsert(
    {
      user_id: userId,
      enabled: payload.enabled,
      provider: payload.provider,
      endpoint_url: payload.endpointUrl.trim(),
      api_token: nextToken,
      target_phone: payload.targetPhone.trim(),
      session_name: (payload.sessionName || 'default').trim() || 'default',
      updated_at: Date.now(),
    },
    { onConflict: 'user_id' }
  );
  if (error) throw new Error(error.message);
  return sbGetWaSettings(userId);
}

export async function sbInvokeWhatsappDispatch(
  action: 'test' | 'send_reminder',
  reminderId?: string
): Promise<{
  ok: boolean;
  mode?: string;
  queued?: boolean;
  alreadySent?: boolean;
  message?: string;
}> {
  const sb = getSupabase();
  const { data, error } = await sb.functions.invoke('whatsapp-dispatch', {
    body: { action, reminderId },
  });
  if (error) {
    let detailedMsg = error.message || 'Gagal memanggil fungsi WhatsApp Bot.';
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === 'function') {
      try {
        const errBody = (await ctx.json()) as { error?: string; message?: string };
        if (errBody?.error || errBody?.message) {
          detailedMsg = String(errBody.error || errBody.message);
        }
      } catch {
        // Pertahankan pesan fallback jika body gagal diparsing.
      }
    }
    throw new Error(detailedMsg);
  }
  if (data && data.ok === false) {
    throw new Error(String(data.error || 'Bot WhatsApp mengembalikan galat.'));
  }
  return {
    ok: true,
    mode: data?.mode ? String(data.mode) : undefined,
    queued: Boolean(data?.queued),
    alreadySent: Boolean(data?.alreadySent),
    message: data?.message ? String(data.message) : undefined,
  };
}

export function sbSubscribeRealtime(
  userId: string,
  onSheetUpsert: (sheet: Sheet) => void,
  onReminderUpsert: (rem: ReminderItem) => void
): () => void {
  const sb = getSupabase();
  const channel = sb
    .channel(`jilid-sync-${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'sheets', filter: `user_id=eq.${userId}` },
      (payload) => {
        const rec = payload.new as { payload_json?: Sheet } | null;
        if (rec?.payload_json) {
          onSheetUpsert(rec.payload_json);
        }
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'reminders', filter: `user_id=eq.${userId}` },
      (payload) => {
        const rec = payload.new as Record<string, unknown> | null;
        if (rec && rec.id) {
          onReminderUpsert(mapSbReminderRow(rec));
        }
      }
    )
    .subscribe();

  return () => {
    sb.removeChannel(channel);
  };
}

function mapSbUserProfile(row: Record<string, unknown>): UserProfile {
  return {
    userId: String(row.user_id || ''),
    username: String(row.username || ''),
    displayName: String(row.display_name || 'Pengguna Jilid'),
    bio: String(row.bio || ''),
    statusText: String(row.status_text || ''),
    location: String(row.location || ''),
    website: String(row.website || ''),
    avatarUrl: String(row.avatar_url || ''),
    bannerUrl: String(row.banner_url || ''),
    notifSound: (String(row.notif_sound || 'signature') as NotificationSoundId) || 'signature',
    introSoundEnabled: row.intro_sound_enabled !== false,
    joinedAt: String(row.joined_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function makeDefaultUsername(email: string, userId: string): string {
  const localPart = (email || 'jilid')
    .split('@')[0]
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 14);
  const base = localPart.length >= 3 ? localPart : 'jilid';
  const suffix = userId.replace(/-/g, '').slice(0, 5) || 'user';
  return `${base}_${suffix}`;
}

export async function sbGetMyProfile(user: AuthUser): Promise<UserProfile> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('user_profiles')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (data) return mapSbUserProfile(data as Record<string, unknown>);

  const seed = {
    user_id: user.id,
    username: makeDefaultUsername(user.email, user.id),
    display_name: user.name || 'Pengguna Jilid',
    avatar_url: user.avatarUrl || '',
    joined_at: new Date(user.createdAt || Date.now()).toISOString(),
  };
  const { data: inserted, error: insertErr } = await sb
    .from('user_profiles')
    .upsert(seed, { onConflict: 'user_id' })
    .select('*')
    .single();
  if (insertErr || !inserted) {
    throw new Error(insertErr?.message || 'Gagal menyiapkan profil akun.');
  }
  return mapSbUserProfile(inserted as Record<string, unknown>);
}

export async function sbSaveMyProfile(
  userId: string,
  patch: Partial<UserProfile>
): Promise<UserProfile> {
  const sb = getSupabase();
  const updateBody: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (patch.username !== undefined) {
    const clean = patch.username.trim().toLowerCase().replace(/^@+/, '');
    if (!/^[a-z0-9_]{3,24}$/.test(clean)) {
      throw new Error('Username harus 3-24 karakter huruf kecil, angka, atau garis bawah.');
    }
    updateBody.username = clean;
  }
  if (patch.displayName !== undefined) {
    const cleanName = patch.displayName.trim();
    if (!cleanName) throw new Error('Nama tampilan tidak boleh kosong.');
    updateBody.display_name = cleanName;
  }
  if (patch.bio !== undefined) updateBody.bio = patch.bio.trim().slice(0, 320);
  if (patch.statusText !== undefined) updateBody.status_text = patch.statusText.trim().slice(0, 80);
  if (patch.location !== undefined) updateBody.location = patch.location.trim().slice(0, 80);
  if (patch.website !== undefined) updateBody.website = patch.website.trim().slice(0, 160);
  if (patch.avatarUrl !== undefined) updateBody.avatar_url = patch.avatarUrl;
  if (patch.bannerUrl !== undefined) updateBody.banner_url = patch.bannerUrl;
  if (patch.notifSound !== undefined) updateBody.notif_sound = patch.notifSound;
  if (patch.introSoundEnabled !== undefined) {
    updateBody.intro_sound_enabled = Boolean(patch.introSoundEnabled);
  }

  const { data, error } = await sb
    .from('user_profiles')
    .update(updateBody)
    .eq('user_id', userId)
    .select('*')
    .single();
  if (error || !data) {
    if (/duplicate key|unique/i.test(error?.message || '')) {
      throw new Error('Username sudah digunakan orang lain. Pilih username lain.');
    }
    throw new Error(error?.message || 'Gagal menyimpan profil.');
  }

  if (patch.displayName !== undefined) {
    await sb.auth.updateUser({ data: { full_name: String(updateBody.display_name) } }).catch(() => {});
  }

  return mapSbUserProfile(data as Record<string, unknown>);
}

export async function sbSearchProfiles(
  query: string,
  currentUserId: string
): Promise<UserProfile[]> {
  const sb = getSupabase();
  const clean = query.trim().replace(/^@+/, '').replace(/[%_]/g, '');
  let req = sb
    .from('user_profiles')
    .select('*')
    .neq('user_id', currentUserId)
    .order('updated_at', { ascending: false })
    .limit(24);

  if (clean) {
    req = req.or(`username.ilike.%${clean}%,display_name.ilike.%${clean}%`);
  }

  const { data, error } = await req;
  if (error) throw new Error(error.message);
  return (data || []).map((row) => mapSbUserProfile(row as Record<string, unknown>));
}

export async function sbGetProfilesByIds(userIds: string[]): Promise<UserProfile[]> {
  if (userIds.length === 0) return [];
  const sb = getSupabase();
  const { data, error } = await sb
    .from('user_profiles')
    .select('*')
    .in('user_id', userIds);
  if (error) throw new Error(error.message);
  return (data || []).map((row) => mapSbUserProfile(row as Record<string, unknown>));
}

function mapSbFriendship(row: Record<string, unknown>): FriendshipRecord {
  return {
    id: String(row.id),
    requesterId: String(row.requester_id),
    addresseeId: String(row.addressee_id),
    status: String(row.status) === 'accepted' ? 'accepted' : 'pending',
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

export async function sbListFriendships(userId: string): Promise<FriendshipRecord[]> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('friendships')
    .select('*')
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []).map((row) => mapSbFriendship(row as Record<string, unknown>));
}

export async function sbSendFriendRequest(
  requesterId: string,
  addresseeId: string
): Promise<FriendshipRecord> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('friendships')
    .insert({
      requester_id: requesterId,
      addressee_id: addresseeId,
      status: 'pending',
    })
    .select('*')
    .single();
  if (error || !data) {
    throw new Error(error?.message || 'Gagal mengirim permintaan teman.');
  }
  return mapSbFriendship(data as Record<string, unknown>);
}

export async function sbAcceptFriendRequest(friendshipId: string): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb
    .from('friendships')
    .update({ status: 'accepted', updated_at: new Date().toISOString() })
    .eq('id', friendshipId);
  if (error) throw new Error(error.message);
}

export async function sbDeleteFriendship(friendshipId: string): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb.from('friendships').delete().eq('id', friendshipId);
  if (error) throw new Error(error.message);
}

export async function sbListPublicSheetsByUser(targetUserId: string): Promise<Sheet[]> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('sheets')
    .select('payload_json')
    .eq('user_id', targetUserId)
    .eq('is_public', true)
    .is('deleted_at', null)
    .order('updated_at', { ascending: false })
    .limit(40);
  if (error) throw new Error(error.message);
  return (data || []).map((row) => row.payload_json as Sheet);
}

export async function sbGetPublicSheetBySlug(
  slug: string
): Promise<{ sheet: Sheet; author: UserProfile | null } | null> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('sheets')
    .select('user_id, payload_json, public_slug')
    .eq('public_slug', slug)
    .eq('is_public', true)
    .is('deleted_at', null)
    .maybeSingle();
  if (error || !data) return null;

  const sheet: Sheet = {
    ...(data.payload_json as Sheet),
    isPublic: true,
    publicSlug: String(data.public_slug || slug),
  };

  let author: UserProfile | null = null;
  if (data.user_id) {
    const { data: prof } = await sb
      .from('user_profiles')
      .select('*')
      .eq('user_id', String(data.user_id))
      .maybeSingle();
    if (prof) {
      author = mapSbUserProfile(prof as Record<string, unknown>);
    }
  }
  return { sheet, author };
}

export async function sbListCollaborators(sheetId: string): Promise<SheetCollaborator[]> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('sheet_collaborators')
    .select('*')
    .eq('sheet_id', sheetId)
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  const rows = (data || []) as Array<Record<string, unknown>>;
  const ids = rows.map((r) => String(r.collaborator_id));
  const profiles = await sbGetProfilesByIds(ids).catch(() => []);
  const pMap = new Map(profiles.map((p) => [p.userId, p]));
  return rows.map((r) => ({
    id: String(r.id),
    sheetId: String(r.sheet_id),
    ownerId: String(r.owner_id),
    collaboratorId: String(r.collaborator_id),
    role: String(r.role) === 'viewer' ? 'viewer' : 'editor',
    createdAt: String(r.created_at || new Date().toISOString()),
    profile: pMap.get(String(r.collaborator_id)),
  }));
}

export async function sbInviteCollaborator(
  sheetId: string,
  ownerId: string,
  collaboratorId: string,
  role: 'editor' | 'viewer'
): Promise<SheetCollaborator> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('sheet_collaborators')
    .upsert(
      {
        sheet_id: sheetId,
        owner_id: ownerId,
        collaborator_id: collaboratorId,
        role,
      },
      { onConflict: 'sheet_id,collaborator_id' }
    )
    .select('*')
    .single();
  if (error || !data) throw new Error(error?.message || 'Gagal mengundang teman ke catatan.');
  return {
    id: String(data.id),
    sheetId: String(data.sheet_id),
    ownerId: String(data.owner_id),
    collaboratorId: String(data.collaborator_id),
    role: String(data.role) === 'viewer' ? 'viewer' : 'editor',
    createdAt: String(data.created_at || new Date().toISOString()),
  };
}

export async function sbRemoveCollaborator(collabId: string): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb.from('sheet_collaborators').delete().eq('id', collabId);
  if (error) throw new Error(error.message);
}

export async function sbListSharedSheetsWithMe(userId: string): Promise<Sheet[]> {
  const sb = getSupabase();
  const { data: invites, error: invErr } = await sb
    .from('sheet_collaborators')
    .select('sheet_id, owner_id, role')
    .eq('collaborator_id', userId);
  if (invErr || !invites || invites.length === 0) return [];

  const sheetIds = invites.map((i) => String(i.sheet_id));
  const ownerIds = Array.from(new Set(invites.map((i) => String(i.owner_id))));
  const [sheetsRes, owners] = await Promise.all([
    sb
      .from('sheets')
      .select('id, user_id, payload_json')
      .in('id', sheetIds)
      .is('deleted_at', null),
    sbGetProfilesByIds(ownerIds).catch(() => []),
  ]);

  if (sheetsRes.error || !sheetsRes.data) return [];
  const ownerMap = new Map(owners.map((o) => [o.userId, o.displayName]));
  const roleMap = new Map(
    invites.map((i) => [String(i.sheet_id), String(i.role) === 'viewer' ? 'viewer' : 'editor'] as const)
  );

  return sheetsRes.data.map((row) => ({
    ...(row.payload_json as Sheet),
    sharedOwnerId: String(row.user_id),
    sharedOwnerName: ownerMap.get(String(row.user_id)) || 'Teman Jilid',
    sharedRole: roleMap.get(String(row.id)) || 'viewer',
  }));
}

export async function sbUpdateSharedSheet(sheet: Sheet): Promise<void> {
  const sb = getSupabase();
  const cleanPayload: Sheet = {
    ...sheet,
    sharedOwnerId: undefined,
    sharedOwnerName: undefined,
    sharedRole: undefined,
  };
  const { error } = await sb
    .from('sheets')
    .update({
      title: sheet.title || 'Tanpa Judul',
      payload_json: cleanPayload,
      updated_at: sheet.updatedAt,
      server_updated_at: new Date().toISOString(),
    })
    .eq('id', sheet.id);
  if (error) throw new Error(error.message);
}

function mapSbComment(row: Record<string, unknown>): BlockComment {
  return {
    id: String(row.id),
    sheetId: String(row.sheet_id),
    blockId: String(row.block_id),
    authorId: String(row.author_id),
    authorName: String(row.author_name || 'Pengguna'),
    authorAvatar: String(row.author_avatar || ''),
    content: String(row.content || ''),
    resolved: Boolean(row.resolved),
    createdAt: row.created_at ? Date.parse(String(row.created_at)) : Date.now(),
  };
}

export async function sbListSheetComments(sheetId: string): Promise<BlockComment[]> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('sheet_comments')
    .select('*')
    .eq('sheet_id', sheetId)
    .order('created_at', { ascending: true });
  if (error) return [];
  return (data || []).map((r) => mapSbComment(r as Record<string, unknown>));
}

export async function sbAddSheetComment(payload: {
  sheetId: string;
  blockId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  content: string;
}): Promise<BlockComment> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('sheet_comments')
    .insert({
      sheet_id: payload.sheetId,
      block_id: payload.blockId,
      author_id: payload.authorId,
      author_name: payload.authorName,
      author_avatar: payload.authorAvatar || '',
      content: payload.content.trim(),
    })
    .select('*')
    .single();
  if (error || !data) throw new Error(error?.message || 'Gagal menambah komentar.');
  return mapSbComment(data as Record<string, unknown>);
}

export async function sbResolveSheetComment(
  commentId: string,
  resolved: boolean
): Promise<void> {
  const sb = getSupabase();
  await sb.from('sheet_comments').update({ resolved }).eq('id', commentId);
}

export async function sbDeleteSheetComment(commentId: string): Promise<void> {
  const sb = getSupabase();
  await sb.from('sheet_comments').delete().eq('id', commentId);
}

export async function sbListChatRooms(userId: string): Promise<ChatRoom[]> {
  const sb = getSupabase();
  const { data: memberships, error: mErr } = await sb
    .from('chat_members')
    .select('room_id')
    .eq('user_id', userId);
  if (mErr || !memberships || memberships.length === 0) return [];

  const roomIds = memberships.map((m) => String(m.room_id));
  const [roomsRes, allMembersRes] = await Promise.all([
    sb.from('chat_rooms').select('*').in('id', roomIds).order('updated_at', { ascending: false }),
    sb.from('chat_members').select('room_id, user_id').in('room_id', roomIds),
  ]);
  if (roomsRes.error || !roomsRes.data) return [];

  const userIds = Array.from(
    new Set((allMembersRes.data || []).map((m) => String(m.user_id)))
  );
  const profiles = await sbGetProfilesByIds(userIds).catch(() => []);
  const pMap = new Map(profiles.map((p) => [p.userId, p]));

  return roomsRes.data.map((r) => {
    const rId = String(r.id);
    const memberProfiles = (allMembersRes.data || [])
      .filter((m) => String(m.room_id) === rId)
      .map((m) => pMap.get(String(m.user_id)))
      .filter((p): p is UserProfile => Boolean(p));
    return {
      id: rId,
      isGroup: Boolean(r.is_group),
      name: String(r.name || ''),
      createdBy: String(r.created_by),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      members: memberProfiles,
    };
  });
}

export async function sbOpenOrCreateDirectChat(
  userId: string,
  peerId: string
): Promise<ChatRoom> {
  const rooms = await sbListChatRooms(userId);
  const existing = rooms.find(
    (r) =>
      !r.isGroup &&
      (r.members || []).length === 2 &&
      (r.members || []).some((m) => m.userId === peerId)
  );
  if (existing) return existing;

  const sb = getSupabase();
  const { data: created, error } = await sb
    .from('chat_rooms')
    .insert({ is_group: false, name: '', created_by: userId })
    .select('*')
    .single();
  if (error || !created) throw new Error(error?.message || 'Gagal membuka obrolan.');

  const roomId = String(created.id);
  await sb.from('chat_members').insert([
    { room_id: roomId, user_id: userId, role: 'admin' },
    { room_id: roomId, user_id: peerId, role: 'member' },
  ]);

  const refreshed = await sbListChatRooms(userId);
  return (
    refreshed.find((r) => r.id === roomId) || {
      id: roomId,
      isGroup: false,
      name: '',
      createdBy: userId,
      createdAt: String(created.created_at),
      updatedAt: String(created.updated_at),
      members: [],
    }
  );
}

export async function sbCreateGroupChat(
  userId: string,
  name: string,
  memberIds: string[]
): Promise<ChatRoom> {
  const cleanName = name.trim();
  if (!cleanName) throw new Error('Nama grup obrolan wajib diisi.');
  const sb = getSupabase();
  const { data: created, error } = await sb
    .from('chat_rooms')
    .insert({ is_group: true, name: cleanName, created_by: userId })
    .select('*')
    .single();
  if (error || !created) throw new Error(error?.message || 'Gagal membuat grup.');

  const roomId = String(created.id);
  const uniqueOthers = Array.from(new Set(memberIds.filter((id) => id && id !== userId)));
  await sb.from('chat_members').insert([
    { room_id: roomId, user_id: userId, role: 'admin' },
    ...uniqueOthers.map((id) => ({ room_id: roomId, user_id: id, role: 'member' })),
  ]);

  const refreshed = await sbListChatRooms(userId);
  return (
    refreshed.find((r) => r.id === roomId) || {
      id: roomId,
      isGroup: true,
      name: cleanName,
      createdBy: userId,
      createdAt: String(created.created_at),
      updatedAt: String(created.updated_at),
      members: [],
    }
  );
}

function mapChatMessage(row: Record<string, unknown>): ChatMessage {
  return {
    id: String(row.id),
    roomId: String(row.room_id),
    senderId: String(row.sender_id),
    content: String(row.content || ''),
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

export async function sbListChatMessages(roomId: string): Promise<ChatMessage[]> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('chat_messages')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at', { ascending: true })
    .limit(120);
  if (error) throw new Error(error.message);
  return (data || []).map((r) => mapChatMessage(r as Record<string, unknown>));
}

export async function sbSendChatMessage(
  roomId: string,
  senderId: string,
  content: string
): Promise<ChatMessage> {
  const clean = content.trim();
  if (!clean) throw new Error('Pesan tidak boleh kosong.');
  const sb = getSupabase();
  const { data, error } = await sb
    .from('chat_messages')
    .insert({ room_id: roomId, sender_id: senderId, content: clean })
    .select('*')
    .single();
  if (error || !data) throw new Error(error?.message || 'Gagal mengirim pesan.');
  await sb
    .from('chat_rooms')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', roomId);
  return mapChatMessage(data as Record<string, unknown>);
}

export function sbSubscribeChatRoom(
  roomId: string,
  onNewMessage: (msg: ChatMessage) => void
): () => void {
  const sb = getSupabase();
  const ch = sb
    .channel(`chat-room-${roomId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `room_id=eq.${roomId}` },
      (payload) => {
        if (payload.new && (payload.new as Record<string, unknown>).id) {
          onNewMessage(mapChatMessage(payload.new as Record<string, unknown>));
        }
      }
    )
    .subscribe();

  return () => {
    sb.removeChannel(ch);
  };
}
