import { Capacitor, registerPlugin } from '@capacitor/core';
import { getLanguageLocale } from './i18n';
import type { AppLanguage } from '../types/workspace';

export interface JilidVoiceAvailability {
  available: boolean;
  permissionGranted: boolean;
}

interface JilidVoicePlugin {
  isAvailable(): Promise<JilidVoiceAvailability>;
  startDictation(options: { language: string; prompt?: string }): Promise<{ text: string }>;
}

const JilidVoice = registerPlugin<JilidVoicePlugin>('JilidVoice');

export interface SpeechRecLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev?: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function getSpeechRecognitionCtor(): (new () => SpeechRecLike) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as Record<string, unknown>;
  const ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  return typeof ctor === 'function' ? (ctor as new () => SpeechRecLike) : null;
}

export function isNativeVoicePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

export async function startNativeDictation(
  language: AppLanguage,
  prompt = 'Silakan berbicara untuk mencatat...'
): Promise<string> {
  const res = await JilidVoice.startDictation({
    language: getLanguageLocale(language),
    prompt,
  });
  return (res?.text || '').trim();
}

export async function ensureBrowserMicPermission(): Promise<{ ok: boolean; error?: string }> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return { ok: true };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    return { ok: true };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return {
        ok: false,
        error: 'Izin mikrofon ditolak. Aktifkan izin mikrofon di pengaturan browser atau aplikasi lalu coba lagi.',
      };
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return {
        ok: false,
        error: 'Mikrofon tidak ditemukan pada perangkat ini.',
      };
    }
    return {
      ok: false,
      error: 'Mikrofon sedang dipakai aplikasi lain atau tidak dapat diakses.',
    };
  }
}

export function translateSpeechError(code: string): string {
  const normalized = (code || '').toLowerCase();
  if (normalized.includes('canceled') || normalized.includes('aborted')) {
    return '';
  }
  if (
    normalized.includes('not-allowed') ||
    normalized.includes('service-not-allowed') ||
    normalized.includes('permission')
  ) {
    return 'Izin mikrofon ditolak. Aktifkan akses mikrofon untuk Jilid di Setelan Perangkat lalu coba lagi.';
  }
  if (normalized.includes('unavailable')) {
    return 'Layanan pengenalan suara Google/Android belum tersedia di perangkat ini.';
  }
  if (normalized.includes('audio-capture')) {
    return 'Mikrofon tidak terdeteksi atau sedang dipakai aplikasi lain.';
  }
  if (normalized.includes('no-speech') || normalized.includes('no_match')) {
    return 'Tidak ada suara yang terdeteksi. Coba bicara lebih jelas dekat mikrofon.';
  }
  if (normalized.includes('network')) {
    return 'Koneksi internet dibutuhkan oleh layanan dikte suara perangkat Anda.';
  }
  return 'Mikrofon tidak dapat diakses atau izin suara ditolak.';
}
