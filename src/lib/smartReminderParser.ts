import type { Block, ReminderRepeat } from '../types/workspace';
import { makeId } from './markdown';

export interface ParsedReminderDraft {
  title: string;
  dueAt: number;
  dateStr: string;
  timeStr: string;
  dayLabel: string;
  repeatRule: ReminderRepeat;
  detectedParts: string[];
}

const WEEKDAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const WEEKDAY_MAP: Record<string, number> = {
  minggu: 0,
  ahad: 0,
  senin: 1,
  selasa: 2,
  rabu: 3,
  kamis: 4,
  jumat: 5,
  "jum'at": 5,
  sabtu: 6,
};

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  januari: 0,
  feb: 1,
  februari: 1,
  mar: 2,
  maret: 2,
  apr: 3,
  april: 3,
  mei: 4,
  jun: 5,
  juni: 5,
  jul: 6,
  juli: 6,
  agu: 7,
  agustus: 7,
  ags: 7,
  sep: 8,
  sept: 8,
  september: 8,
  okt: 9,
  oktober: 9,
  nov: 10,
  november: 10,
  des: 11,
  desember: 11,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toDateInputStr(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function toTimeInputStr(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function formatIndonesianDayDate(dateStr: string): string {
  const parts = dateStr.split('-').map((v) => Number(v));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return `${WEEKDAY_NAMES[d.getDay()]}, ${d.getDate()} ${MONTH_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

export function combineDateTimeMs(dateStr: string, timeStr: string): number {
  const dp = dateStr.split('-').map((n) => Number(n));
  const tp = timeStr.split(':').map((n) => Number(n));
  if (dp.length !== 3 || tp.length < 2) return Date.now() + 15 * 60 * 1000;
  return new Date(dp[0], dp[1] - 1, dp[2], tp[0] || 0, tp[1] || 0, 0, 0).getTime();
}

export function parseIndonesianReminder(raw: string, now: Date = new Date()): ParsedReminderDraft {
  let working = ` ${String(raw || '').trim()} `;
  const detectedParts: string[] = [];

  // Default: 30 minutes from now rounded cleanly
  const target = new Date(now.getTime() + 30 * 60 * 1000);
  target.setSeconds(0, 0);

  let repeatRule: ReminderRepeat = 'none';
  let explicitDateSet = false;
  let explicitTimeSet = false;

  // 1. Repeat hints
  if (/\b(setiap|tiap)\s+hari\b|\bharian\b/i.test(working)) {
    repeatRule = 'daily';
    detectedParts.push('Ulang: Harian');
    working = working.replace(/\b(setiap|tiap)\s+hari\b|\bharian\b/gi, ' ');
  } else if (/\b(setiap|tiap)\s+minggu\b|\bmingguan\b/i.test(working)) {
    repeatRule = 'weekly';
    detectedParts.push('Ulang: Mingguan');
    working = working.replace(/\b(setiap|tiap)\s+minggu\b|\bmingguan\b/gi, ' ');
  }

  // 2. Relative duration ("10 menit lagi", "dalam 2 jam")
  const relMatch = working.match(/\b(?:dalam\s+)?(\d{1,3})\s*(menit|mnt|jam)\s*(?:lagi|mendatang)?\b/i);
  if (relMatch) {
    const qty = Math.max(1, Number(relMatch[1]));
    const unit = relMatch[2].toLowerCase();
    const deltaMs = unit === 'jam' ? qty * 60 * 60 * 1000 : qty * 60 * 1000;
    target.setTime(now.getTime() + deltaMs);
    target.setSeconds(0, 0);
    explicitDateSet = true;
    explicitTimeSet = true;
    detectedParts.push(`+${qty} ${unit === 'jam' ? 'jam' : 'menit'}`);
    working = working.replace(relMatch[0], ' ');
  }

  // 3. Relative days ("lusa", "besok", "hari ini")
  if (!explicitDateSet) {
    if (/\blusa\b/i.test(working)) {
      target.setFullYear(now.getFullYear(), now.getMonth(), now.getDate() + 2);
      explicitDateSet = true;
      detectedParts.push('Lusa');
      working = working.replace(/\blusa\b/gi, ' ');
    } else if (/\bbesok\b/i.test(working)) {
      target.setFullYear(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      explicitDateSet = true;
      detectedParts.push('Besok');
      working = working.replace(/\bbesok\b/gi, ' ');
    } else if (/\bhari\s+ini\b/i.test(working)) {
      target.setFullYear(now.getFullYear(), now.getMonth(), now.getDate());
      explicitDateSet = true;
      detectedParts.push('Hari ini');
      working = working.replace(/\bhari\s+ini\b/gi, ' ');
    }
  }

  // 4. Weekday name ("senin", "rabu", "jum'at", etc.)
  const dayMatch = working.match(
    /\b(?:hari\s+)?(minggu|ahad|senin|selasa|rabu|kamis|jumat|jum'at|sabtu)\b/i
  );
  if (dayMatch) {
    const wanted = WEEKDAY_MAP[dayMatch[1].toLowerCase()];
    if (wanted !== undefined) {
      let diff = (wanted - now.getDay() + 7) % 7;
      if (diff === 0 && !/\bhari\s+ini\b/i.test(raw)) {
        diff = 7;
      }
      target.setFullYear(now.getFullYear(), now.getMonth(), now.getDate() + diff);
      explicitDateSet = true;
      detectedParts.push(WEEKDAY_NAMES[wanted]);
    }
    working = working.replace(dayMatch[0], ' ');
  }

  // 5. Explicit date ("tgl 15", "tanggal 20 des", "20 desember")
  const tglMonthMatch = working.match(
    /\b(?:tgl|tanggal)?\s*(\d{1,2})\s+(januari|jan|februari|feb|maret|mar|april|apr|mei|juni|jun|juli|jul|agustus|agu|ags|september|sept|sep|oktober|okt|november|nov|desember|des)\b/i
  );
  if (tglMonthMatch) {
    const dayNum = Math.min(31, Math.max(1, Number(tglMonthMatch[1])));
    const monNum = MONTH_MAP[tglMonthMatch[2].toLowerCase()];
    if (monNum !== undefined) {
      let yr = now.getFullYear();
      const cand = new Date(yr, monNum, dayNum);
      if (cand.getTime() < new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) {
        yr += 1;
      }
      target.setFullYear(yr, monNum, dayNum);
      explicitDateSet = true;
      detectedParts.push(`${dayNum} ${MONTH_SHORT[monNum]}`);
    }
    working = working.replace(tglMonthMatch[0], ' ');
  } else {
    const tglOnlyMatch = working.match(/\b(?:tgl|tanggal)\s*(\d{1,2})\b/i);
    if (tglOnlyMatch) {
      const dayNum = Math.min(31, Math.max(1, Number(tglOnlyMatch[1])));
      let mon = now.getMonth();
      let yr = now.getFullYear();
      if (dayNum < now.getDate()) {
        mon += 1;
        if (mon > 11) {
          mon = 0;
          yr += 1;
        }
      }
      target.setFullYear(yr, mon, dayNum);
      explicitDateSet = true;
      detectedParts.push(`Tgl ${dayNum}`);
      working = working.replace(tglOnlyMatch[0], ' ');
    }
  }

  // 6. Special Indonesian time idioms ("setengah 9", "jam 7 lewat 15")
  const halfMatch = working.match(
    /\b(?:jam|pukul)?\s*setengah\s+(\d{1,2})(?:\s*(pagi|siang|sore|malam))?\b/i
  );
  const lewatMatch = working.match(
    /\b(?:jam|pukul)?\s*(\d{1,2})\s+lewat\s+(\d{1,2})(?:\s*(pagi|siang|sore|malam))?\b/i
  );
  const stdTimeMatch = working.match(
    /\b(?:(?:jam|pukul)\s*)?(\d{1,2})(?:[:.](\d{1,2}))?(?:\s*(pagi|siang|sore|malam))?\b/i
  );

  const applyPeriod = (hourRaw: number, period?: string): number => {
    let h = hourRaw;
    const p = (period || '').toLowerCase();
    if (p === 'siang' && h < 11) h += 12;
    else if (p === 'sore' && h < 12) h += 12;
    else if (p === 'malam' && h < 12) h += 12;
    else if (p === 'pagi' && h === 12) h = 0;
    return Math.min(23, Math.max(0, h));
  };

  if (halfMatch && !explicitTimeSet) {
    const baseHour = Number(halfMatch[1]);
    let hour = baseHour - 1;
    if (hour < 0) hour = 23;
    hour = applyPeriod(hour, halfMatch[2]);
    target.setHours(hour, 30, 0, 0);
    explicitTimeSet = true;
    detectedParts.push(`${pad2(hour)}:30`);
    working = working.replace(halfMatch[0], ' ');
  } else if (lewatMatch && !explicitTimeSet) {
    const hour = applyPeriod(Number(lewatMatch[1]), lewatMatch[3]);
    const minute = Math.min(59, Math.max(0, Number(lewatMatch[2])));
    target.setHours(hour, minute, 0, 0);
    explicitTimeSet = true;
    detectedParts.push(`${pad2(hour)}:${pad2(minute)}`);
    working = working.replace(lewatMatch[0], ' ');
  } else if (stdTimeMatch && !explicitTimeSet) {
    const hasPrefix = /\b(?:jam|pukul)\b/i.test(stdTimeMatch[0]);
    const hasSep = stdTimeMatch[2] !== undefined;
    const hasPeriod = Boolean(stdTimeMatch[3]);
    if (hasPrefix || hasSep || hasPeriod) {
      const hRaw = Number(stdTimeMatch[1]);
      if (hRaw >= 0 && hRaw <= 23) {
        const hour = applyPeriod(hRaw, stdTimeMatch[3]);
        const minute = hasSep ? Math.min(59, Math.max(0, Number(stdTimeMatch[2]))) : 0;
        target.setHours(hour, minute, 0, 0);
        explicitTimeSet = true;
        detectedParts.push(`${pad2(hour)}:${pad2(minute)}`);
        working = working.replace(stdTimeMatch[0], ' ');
      }
    }
  } else if (!explicitTimeSet) {
    if (/\bpagi\b/i.test(working)) {
      target.setHours(8, 0, 0, 0);
      explicitTimeSet = true;
      detectedParts.push('08:00');
      working = working.replace(/\bpagi\b/gi, ' ');
    } else if (/\bsiang\b/i.test(working)) {
      target.setHours(13, 0, 0, 0);
      explicitTimeSet = true;
      detectedParts.push('13:00');
      working = working.replace(/\bsiang\b/gi, ' ');
    } else if (/\bsore\b/i.test(working)) {
      target.setHours(16, 30, 0, 0);
      explicitTimeSet = true;
      detectedParts.push('16:30');
      working = working.replace(/\bsore\b/gi, ' ');
    } else if (/\bmalam\b/i.test(working)) {
      target.setHours(20, 0, 0, 0);
      explicitTimeSet = true;
      detectedParts.push('20:00');
      working = working.replace(/\bmalam\b/gi, ' ');
    }
  }

  // Push to tomorrow if only time was specified and that time already passed today
  if (!explicitDateSet && explicitTimeSet && target.getTime() <= now.getTime()) {
    target.setFullYear(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  }

  // 7. Extract clean title
  let cleanTitle = working
    .replace(
      /\b(tolong|ingatkan saya|ingatkan aku|ingatkan|ingetin saya|ingetin|buatkan pengingat|buat pengingat|jadwalkan|jadwal|reminder|untuk|pada)\b/gi,
      ' '
    )
    .replace(/\s+/g, ' ')
    .replace(/^[,.\-:\s]+|[,.\-:\s]+$/g, '')
    .trim();

  if (!cleanTitle) {
    cleanTitle = raw.trim() || 'Pengingat Baru';
  } else {
    cleanTitle = cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1);
  }

  const dateStr = toDateInputStr(target);
  const timeStr = toTimeInputStr(target);

  return {
    title: cleanTitle,
    dueAt: target.getTime(),
    dateStr,
    timeStr,
    dayLabel: formatIndonesianDayDate(dateStr),
    repeatRule,
    detectedParts,
  };
}

export function createQuickAiNoteBlocks(prompt: string): { title: string; blocks: Block[] } {
  const clean = prompt.trim();
  const segments = clean
    .split(/[\n,;]+|\s+dan\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const rawTitle = segments[0] || clean || 'Catatan Cepat AI';
  const title = rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1, 70);

  const todoItems = (segments.length > 1 ? segments : [clean]).filter(Boolean);
  const blocks: Block[] = [
    {
      id: makeId('blk'),
      type: 'h2',
      content: 'Ringkasan Rencana',
    },
    {
      id: makeId('blk'),
      type: 'paragraph',
      content: clean || 'Catatan dibuat lewat Fitur Cepat AI di Beranda Jilid.',
    },
    {
      id: makeId('blk'),
      type: 'h2',
      content: 'Daftar Langkah',
    },
    ...todoItems.map<Block>((item) => ({
      id: makeId('blk'),
      type: 'todo',
      checked: false,
      content: item.charAt(0).toUpperCase() + item.slice(1),
    })),
  ];

  return { title, blocks };
}
