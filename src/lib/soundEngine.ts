import type { NotificationSoundId } from '../types/workspace';

export interface NotificationSoundOption {
  id: NotificationSoundId;
  label: string;
  description: string;
  file: string | null;
}

export const NOTIFICATION_SOUND_OPTIONS: NotificationSoundOption[] = [
  {
    id: 'signature',
    label: 'Ciri Khas Jilid (Default)',
    description: 'Ketukan kertas lembut dan akor hangat Fmaj9 khas Jilid.',
    file: '/sounds/jilid_signature.wav',
  },
  {
    id: 'kalimba',
    label: 'Kalimba Hangat',
    description: 'Petikan nada kayu alami yang ramah dan menenangkan.',
    file: '/sounds/jilid_kalimba.wav',
  },
  {
    id: 'crystal',
    label: 'Dentang Kristal',
    description: 'Lonceng dua nada jernih agar pengingat cepat terdengar.',
    file: '/sounds/jilid_crystal.wav',
  },
  {
    id: 'marimba',
    label: 'Ketukan Kayu',
    description: 'Dua ketukan marimba tegas untuk tugas penting.',
    file: '/sounds/jilid_marimba.wav',
  },
  {
    id: 'aurora',
    label: 'Nada Lembut',
    description: 'Alunan tiga nada ringan yang nyaman di malam hari.',
    file: '/sounds/jilid_aurora.wav',
  },
  {
    id: 'silent',
    label: 'Senyap',
    description: 'Hanya tampilkan banner notifikasi tanpa suara.',
    file: null,
  },
];

let sharedAudioCtx: AudioContext | null = null;
let activeAudio: HTMLAudioElement | null = null;
let lastIntroPlayedAt = 0;

function getWebAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playSynthFallback(soundId: NotificationSoundId): boolean {
  if (soundId === 'silent') return true;
  const ctx = getWebAudioContext();
  if (!ctx) return false;

  const patterns: Record<Exclude<NotificationSoundId, 'silent'>, Array<[number, number]>> = {
    signature: [
      [349.23, 0],
      [440.0, 0.1],
      [523.25, 0.2],
      [783.99, 0.31],
    ],
    kalimba: [
      [293.66, 0],
      [440.0, 0.12],
      [739.99, 0.24],
    ],
    crystal: [
      [659.25, 0],
      [987.77, 0.16],
    ],
    marimba: [
      [523.25, 0],
      [783.99, 0.15],
    ],
    aurora: [
      [392.0, 0],
      [587.33, 0.16],
      [880.0, 0.32],
    ],
  };

  try {
    const notes = patterns[soundId] || patterns.signature;
    const now = ctx.currentTime;
    for (const [freq, delay] of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.linearRampToValueAtTime(0.14, now + delay + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + 0.36);
    }
    return true;
  } catch {
    return false;
  }
}

export function getNotificationSoundLabel(soundId: NotificationSoundId): string {
  return (
    NOTIFICATION_SOUND_OPTIONS.find((opt) => opt.id === soundId)?.label ||
    'Ciri Khas Jilid (Default)'
  );
}

export async function playNotificationSound(
  soundId: NotificationSoundId = 'signature'
): Promise<boolean> {
  if (soundId === 'silent') return true;
  if (typeof Audio === 'undefined') return false;

  const opt =
    NOTIFICATION_SOUND_OPTIONS.find((item) => item.id === soundId) ||
    NOTIFICATION_SOUND_OPTIONS[0];
  if (!opt.file) return true;

  try {
    if (activeAudio) {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    }
    const audio = new Audio(opt.file);
    audio.volume = 0.85;
    activeAudio = audio;
    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null;
    };
    await audio.play();
    return true;
  } catch {
    return playSynthFallback(soundId);
  }
}

export async function playIntroSignatureSound(force = false): Promise<boolean> {
  const now = Date.now();
  if (!force && now - lastIntroPlayedAt < 2500) {
    return true;
  }
  lastIntroPlayedAt = now;
  return playNotificationSound('signature');
}
