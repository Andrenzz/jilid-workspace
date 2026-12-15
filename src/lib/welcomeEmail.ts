import { Capacitor } from '@capacitor/core';

export type EmailNotificationType = 'register' | 'new_device' | 'login' | 'release_update';

export interface OtpRequestResult {
  ok: boolean;
  sent: boolean;
  configured?: boolean;
  sandboxRestricted?: boolean;
  challengeToken?: string;
  reason?: string;
}

export interface EmailSendResult {
  ok: boolean;
  sent: boolean;
  configured?: boolean;
  sandboxRestricted?: boolean;
  provider?: string;
  id?: string | null;
  reason?: string;
}

function detectDeviceLabel(): string {
  if (Capacitor.isNativePlatform()) {
    return Capacitor.getPlatform() === 'android' ? 'Aplikasi Android' : 'Aplikasi Mobile';
  }
  if (typeof navigator !== 'undefined' && /electron/i.test(navigator.userAgent)) {
    return 'Aplikasi Desktop Windows';
  }
  if (typeof navigator !== 'undefined' && /android|iphone|ipad/i.test(navigator.userAgent)) {
    return 'Browser Seluler';
  }
  return 'Browser Web';
}

function resolveApiUrl(path: string): string | null {
  if (typeof window === 'undefined') return null;
  const { hostname, protocol } = window.location;
  if (hostname === 'jilid-workspace.vercel.app') {
    return path;
  }
  if (
    !Capacitor.isNativePlatform() &&
    protocol === 'http:' &&
    (hostname === '127.0.0.1' || hostname === 'localhost')
  ) {
    return null;
  }
  return `https://jilid-workspace.vercel.app${path}`;
}

export function isKnownDeviceForUser(userId: string, deviceId: string): boolean {
  if (typeof localStorage === 'undefined' || !userId || !deviceId) return true;
  try {
    const raw = localStorage.getItem(`jilid_known_dev_${userId}`);
    if (!raw) return false;
    const list = JSON.parse(raw);
    return Array.isArray(list) && list.includes(deviceId);
  } catch {
    return true;
  }
}

export function markDeviceKnownForUser(userId: string, deviceId: string): void {
  if (typeof localStorage === 'undefined' || !userId || !deviceId) return;
  try {
    const key = `jilid_known_dev_${userId}`;
    const raw = localStorage.getItem(key);
    const list: string[] = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) {
      localStorage.setItem(key, JSON.stringify([deviceId]));
      return;
    }
    if (!list.includes(deviceId)) {
      localStorage.setItem(key, JSON.stringify([...list.slice(-9), deviceId]));
    }
  } catch {
    // Abaikan error penyimpanan lokal.
  }
}

export async function requestEmailOtp(params: {
  email: string;
  purpose: 'login' | 'register';
  name?: string;
}): Promise<OtpRequestResult> {
  const email = String(params.email || '').trim().toLowerCase();
  const endpoint = resolveApiUrl('/api/email/otp');
  if (!endpoint || !email || !email.includes('@')) {
    return { ok: true, sent: false, configured: false };
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), 9000) : 0;

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller?.signal,
      body: JSON.stringify({
        action: 'send',
        email,
        purpose: params.purpose,
        name: params.name || '',
        device: detectDeviceLabel(),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as OtpRequestResult;
    return data;
  } catch {
    return { ok: true, sent: false, reason: 'network_error' };
  } finally {
    if (timer) window.clearTimeout(timer);
  }
}

export async function verifyEmailOtp(params: {
  email: string;
  purpose: 'login' | 'register';
  code: string;
  challengeToken: string;
}): Promise<{ ok: boolean; error?: string }> {
  const endpoint = resolveApiUrl('/api/email/otp');
  if (!endpoint) return { ok: true };
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'verify',
        email: params.email.trim().toLowerCase(),
        purpose: params.purpose,
        code: params.code.trim(),
        challengeToken: params.challengeToken,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.verified) {
      return {
        ok: false,
        error: String(data?.error || 'Kode verifikasi salah atau kedaluwarsa.'),
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Gagal menghubungi server verifikasi kode.' };
  }
}

export async function sendWelcomeEmail(params: {
  email: string;
  name: string;
  type: EmailNotificationType;
  version?: string;
  highlights?: string[];
  apkUrl?: string;
  desktopUrl?: string;
}): Promise<EmailSendResult> {
  const email = String(params.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) return { ok: false, sent: false };
  const endpoint = resolveApiUrl('/api/email/welcome');
  if (!endpoint) return { ok: true, sent: false, configured: false };

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), 8000) : 0;

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller?.signal,
      body: JSON.stringify({
        email,
        name: params.name,
        type: params.type,
        device: detectDeviceLabel(),
        version: params.version,
        highlights: params.highlights,
        apkUrl: params.apkUrl,
        desktopUrl: params.desktopUrl,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as EmailSendResult;
    return data;
  } catch {
    return { ok: false, sent: false };
  } finally {
    if (timer) window.clearTimeout(timer);
  }
}
