import type React from 'react';
import {
  EXTRA_CURATED_PHOTO_COVERS,
  getCategoryFallbackCover,
  getCategoryPageBg,
  UNIQUE_TEMPLATE_COVERS,
  UNIQUE_TEMPLATE_ICONS,
} from './templateVisualCatalog';
import type { PageBackgroundId } from '../types/workspace';

export interface CoverPreset {
  id: string;
  label: string;
  url: string;
  group: 'Foto Editorial' | 'Gradien';
}

export interface PageBgPreset {
  id: PageBackgroundId;
  label: string;
  swatchLight: string;
  swatchDark: string;
}

export interface IconGroup {
  label: string;
  icons: string[];
}

export const GRADIENT_MAP: Record<string, string> = {
  'grad:sunset': 'linear-gradient(135deg, #d46542 0%, #e9a368 55%, #f3d7b6 100%)',
  'grad:forest': 'linear-gradient(135deg, #215a45 0%, #4e8b6f 55%, #b9d7c5 100%)',
  'grad:ocean': 'linear-gradient(135deg, #24577a 0%, #4b8bb0 55%, #bed9e8 100%)',
  'grad:terracotta': 'linear-gradient(135deg, #9e3b24 0%, #cb6b4f 58%, #f1ccb8 100%)',
  'grad:ink': 'linear-gradient(135deg, #1b1917 0%, #463f38 55%, #8f8479 100%)',
  'grad:lavender': 'linear-gradient(135deg, #5d4a7a 0%, #8c75a8 55%, #dfd5eb 100%)',
  'grad:emerald': 'linear-gradient(135deg, #0f766e 0%, #2dd4bf 58%, #ccfbf1 100%)',
  'grad:amber': 'linear-gradient(135deg, #b45309 0%, #f59e0b 55%, #fef3c7 100%)',
  'grad:rose': 'linear-gradient(135deg, #9f1239 0%, #f43f5e 55%, #ffe4e6 100%)',
  'grad:midnight': 'linear-gradient(135deg, #1e1b4b 0%, #4338ca 55%, #c7d2fe 100%)',
};

export const COVER_PRESETS: CoverPreset[] = [
  { id: 'harian', label: 'Daun & Kertas', url: '/covers/harian.jpg', group: 'Foto Editorial' },
  { id: 'beasiswa', label: 'Kampus & Beasiswa', url: '/covers/beasiswa.jpg', group: 'Foto Editorial' },
  { id: 'olahraga', label: 'Trek & Olahraga', url: '/covers/olahraga.jpg', group: 'Foto Editorial' },
  { id: 'kuliah', label: 'Meja Belajar', url: '/covers/kuliah.jpg', group: 'Foto Editorial' },
  { id: 'kerja', label: 'Studio Kerja', url: '/covers/kerja.jpg', group: 'Foto Editorial' },
  { id: 'keuangan', label: 'Catatan Keuangan', url: '/covers/keuangan.jpg', group: 'Foto Editorial' },
  { id: 'konten', label: 'Studio Konten', url: '/covers/konten.jpg', group: 'Foto Editorial' },
  { id: 'kesehatan', label: 'Pagi & Kesehatan', url: '/covers/kesehatan.jpg', group: 'Foto Editorial' },
  { id: 'keluarga', label: 'Rumah & Keluarga', url: '/covers/keluarga.jpg', group: 'Foto Editorial' },
  { id: 'travel', label: 'Perjalanan', url: '/covers/travel.jpg', group: 'Foto Editorial' },
  ...EXTRA_CURATED_PHOTO_COVERS.map((item) => ({
    id: item.id,
    label: item.label,
    url: item.url,
    group: 'Foto Editorial' as const,
  })),
  { id: 'grad-terracotta', label: 'Terakota Hangat', url: 'grad:terracotta', group: 'Gradien' },
  { id: 'grad-forest', label: 'Hijau Hutan', url: 'grad:forest', group: 'Gradien' },
  { id: 'grad-ocean', label: 'Biru Samudra', url: 'grad:ocean', group: 'Gradien' },
  { id: 'grad-sunset', label: 'Senja Emas', url: 'grad:sunset', group: 'Gradien' },
  { id: 'grad-lavender', label: 'Ungu Lembut', url: 'grad:lavender', group: 'Gradien' },
  { id: 'grad-ink', label: 'Tinta Minimalis', url: 'grad:ink', group: 'Gradien' },
  { id: 'grad-emerald', label: 'Zamrud Cerah', url: 'grad:emerald', group: 'Gradien' },
  { id: 'grad-amber', label: 'Kuning Hangat', url: 'grad:amber', group: 'Gradien' },
  { id: 'grad-rose', label: 'Mawar Senja', url: 'grad:rose', group: 'Gradien' },
  { id: 'grad-midnight', label: 'Biru Malam', url: 'grad:midnight', group: 'Gradien' },
];

export const PAGE_BG_PRESETS: PageBgPreset[] = [
  { id: 'default', label: 'Kertas Hangat', swatchLight: '#f6f1e9', swatchDark: '#161412' },
  { id: 'clean', label: 'Putih Bersih', swatchLight: '#ffffff', swatchDark: '#1d1b19' },
  { id: 'sage', label: 'Hijau Tenang', swatchLight: '#eef4ef', swatchDark: '#141d18' },
  { id: 'sky', label: 'Biru Sejuk', swatchLight: '#eef3f8', swatchDark: '#141a21' },
  { id: 'sand', label: 'Pasir Gading', swatchLight: '#f6efe0', swatchDark: '#1e1a14' },
  { id: 'rose', label: 'Mawar Halus', swatchLight: '#f8eeee', swatchDark: '#201616' },
  { id: 'slate', label: 'Abu Modern', swatchLight: '#eff1f4', swatchDark: '#181a1d' },
];

export const ICON_GROUPS: IconGroup[] = [
  {
    label: 'Sekolah & Beasiswa',
    icons: ['🎓', '📚', '🏫', '📝', '🔬', '🌍', '🏆', '📖', '📐', '🧮', '📑', '🖋️'],
  },
  {
    label: 'Olahraga & Kebugaran',
    icons: ['🏃', '🏋️', '⚽', '🚴', '🧘', '🏊', '🥾', '🥊', '🏸', '⛳', '🧗', '🚴‍♂️'],
  },
  {
    label: 'Kesehatan & Nutrisi',
    icons: ['🩺', '💊', '🥗', '💧', '🫀', '😴', '🍎', '🥑', '🍵', '🥕', '🥦', '🧼'],
  },
  {
    label: 'Produktivitas',
    icons: ['✨', '✅', '📅', '⏱️', '📌', '🗂️', '💡', '🎯', '🔔', '⏳', '🗓️', '🌟'],
  },
  {
    label: 'Keuangan & Bisnis',
    icons: ['💰', '💳', '💵', '🪙', '📊', '💼', '🧾', '🏪', '📈', '🛠️', '🏦', '📦'],
  },
  {
    label: 'Kerja & Teknologi',
    icons: ['💻', '🖥️', '📋', '🤝', '🚀', '⚙️', '📣', '📞', '🔑', '🔒', '💾', '🖨️'],
  },
  {
    label: 'Konten & Kreatif',
    icons: ['🎬', '📸', '🎙️', '🎨', '✍️', '🎵', '📱', '🎧', '🎞️', '🎹', '🎭', '🎻'],
  },
  {
    label: 'Perjalanan & Acara',
    icons: ['✈️', '🗺️', '🧳', '🚗', '🏖️', '🚂', '💒', '🎉', '🎟️', '⛺', '⛵', '🌅'],
  },
  {
    label: 'Rumah & Keluarga',
    icons: ['🏠', '🛒', '🍲', '🌱', '🎁', '🛋️', '🧺', '🪴', '👶', '🧰', '💐', '🍽️'],
  },
  {
    label: 'Alam & Refleksi',
    icons: ['🌿', '🌻', '🌸', '🍀', '🏔️', '🏝️', '🌊', '🔥', '🦋', '🧭', '🕯️', '🕊️'],
  },
];

export function resolveCoverStyle(
  coverUrl?: string,
  fallbackUrl?: string
): React.CSSProperties {
  if (!coverUrl) return {};
  if (GRADIENT_MAP[coverUrl]) {
    return { backgroundImage: GRADIENT_MAP[coverUrl] };
  }
  if (/^https?:\/\//i.test(coverUrl)) {
    const localFallback = fallbackUrl || '/covers/harian.jpg';
    return {
      backgroundImage: `url("${coverUrl}"), url("${localFallback}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    };
  }
  return {
    backgroundImage: `url("${coverUrl}")`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  };
}

export function getUniqueVisualForTemplate(
  id: string,
  _index: number,
  category: string,
  title: string,
  tags: string[]
): { icon: string; coverUrl: string; fallbackCoverUrl: string; pageBg: PageBackgroundId } {
  const hay = `${category} ${title} ${tags.join(' ')}`.toLowerCase();
  const fallbackCoverUrl = /beasiswa|lpdp|iisma|chevening|mext|prestasi/.test(hay)
    ? '/covers/beasiswa.jpg'
    : /olahraga|lari|gym|workout|kebugaran|latihan|futsal|sepeda|renang/.test(hay)
    ? '/covers/olahraga.jpg'
    : getCategoryFallbackCover(category);

  const coverUrl = UNIQUE_TEMPLATE_COVERS[id] || fallbackCoverUrl;
  const icon = UNIQUE_TEMPLATE_ICONS[id] || '✨';
  const pageBg = getCategoryPageBg(category);

  return {
    icon,
    coverUrl,
    fallbackCoverUrl,
    pageBg,
  };
}

export function getDefaultVisualForTemplate(
  category: string,
  title: string,
  tags: string[]
): { icon: string; coverUrl: string; pageBg: PageBackgroundId } {
  const hay = `${category} ${title} ${tags.join(' ')}`.toLowerCase();

  if (/beasiswa|lpdp|iisma|chevening|mext|prestasi/.test(hay)) {
    return { icon: '🎓', coverUrl: '/covers/beasiswa.jpg', pageBg: 'sky' };
  }
  if (/olahraga|lari|gym|workout|kebugaran|latihan|futsal|sepeda|renang/.test(hay)) {
    return { icon: '🏃', coverUrl: '/covers/olahraga.jpg', pageBg: 'sage' };
  }
  if (/kuliah|skripsi|ujian|belajar|jurnal|sekolah|mapel|kampus/.test(hay)) {
    return { icon: '📚', coverUrl: '/covers/kuliah.jpg', pageBg: 'clean' };
  }
  if (/wisata|travel|liburan|perjalanan|mudik|koper|penerbangan|acara|nikah/.test(hay)) {
    return { icon: '✈️', coverUrl: '/covers/travel.jpg', pageBg: 'sky' };
  }
  if (/uang|anggaran|tabungan|utang|kas|gaji|belanja|pajak|investasi|umkm|toko|stok|penjualan/.test(hay)) {
    return { icon: '💰', coverUrl: '/covers/keuangan.jpg', pageBg: 'sand' };
  }
  if (/obat|sehat|medis|lansia|diet|kalori|tidur|minum|mental/.test(hay)) {
    return { icon: '🩺', coverUrl: '/covers/kesehatan.jpg', pageBg: 'sage' };
  }
  if (/konten|video|foto|podcast|naskah|youtube|tiktok|desain|kreatif|musik/.test(hay)) {
    return { icon: '🎬', coverUrl: '/covers/konten.jpg', pageBg: 'rose' };
  }
  if (/rumah|keluarga|makan|resep|dapur|anak|orang tua|pindahan|perbaikan/.test(hay)) {
    return { icon: '🏠', coverUrl: '/covers/keluarga.jpg', pageBg: 'sand' };
  }
  if (/proyek|kerja|rapat|klien|tim|sprint|produk|karier|lamaran|cv/.test(hay)) {
    return { icon: '💼', coverUrl: '/covers/kerja.jpg', pageBg: 'slate' };
  }
  return {
    icon: '✨',
    coverUrl: getCategoryFallbackCover(category),
    pageBg: getCategoryPageBg(category),
  };
}
