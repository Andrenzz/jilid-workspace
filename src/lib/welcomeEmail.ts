import { Capacitor } from '@capacitor/core';

function detectDeviceLabel(): string {
  if (Capacitor.isNativePlatform()) {
    return Capacitor.getPlatform() === 'android' ? 'Aplikasi Android' : 'Aplikasi Mobile';
  }
  if (typeof navigator !== 'undefined' && /electron/i.test(navigator.userAgent)) {
    return 'Aplikasi Desktop Windows';
  }
  return 'Browser Web';
}

function getWelcomeEndpoint(): string | null {
  if (typeof window === 'undefined') return null;
  const { hostname, protocol } = window.location;
  if (hostname === 'jilid-workspace.vercel.app') {
    return '/api/email/welcome';
  }
  if (!Capacitor.isNativePlatform() && protocol === 'http:' && (hostname === '127.0.0.1' || hostname === 'localhost')) {
    return null;
  }
  return 'https://jilid-workspace.vercel.app/api/email/welcome';
}

export async function sendWelcomeEmail(params: {
  email: string;
  name: string;
  type: 'register' | 'login';
}): Promise<void> {
  const email = String(params.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) return;
  const endpoint = getWelcomeEndpoint();
  if (!endpoint) return;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), 8000) : 0;

  try {
    await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller?.signal,
      body: JSON.stringify({
        email,
        name: params.name,
        type: params.type,
        device: detectDeviceLabel(),
      }),
    });
  } catch {
    // Non-blocking welcome email notification.
  } finally {
    if (timer) window.clearTimeout(timer);
  }
}
