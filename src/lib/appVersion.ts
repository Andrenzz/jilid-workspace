import type { AppVersionInfo } from '../types/workspace';

export const CLIENT_APP_VERSION = '1.6.1';
export const CLIENT_BUILD_NUMBER = 101;

export function compareSemver(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number(n.replace(/[^\d]/g, '')) || 0);
  const pb = b.split('.').map((n) => Number(n.replace(/[^\d]/g, '')) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export function hasNewerUpdate(remote: AppVersionInfo | null): boolean {
  if (!remote) return false;
  const sem = compareSemver(remote.version, CLIENT_APP_VERSION);
  if (sem > 0) return true;
  if (sem === 0 && remote.buildNumber > CLIENT_BUILD_NUMBER) return true;
  return false;
}

export async function checkForSwUpdate(): Promise<{ hasWaitingSw: boolean }> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return { hasWaitingSw: false };
  }
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return { hasWaitingSw: false };
    await reg.update();
    return { hasWaitingSw: Boolean(reg.waiting) };
  } catch {
    return { hasWaitingSw: false };
  }
}

export async function applySwUpdateAndReload(): Promise<void> {
  if (typeof caches !== 'undefined') {
    try {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k.startsWith('jilid-shell-')).map((k) => caches.delete(k))
      );
    } catch {
      // Ignore cache clear failure and proceed to reload.
    }
  }

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg?.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
    } catch {
      // Ignore SW skipWaiting error.
    }
  }
  window.location.reload();
}
