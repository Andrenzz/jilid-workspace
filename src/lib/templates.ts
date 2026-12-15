import type {
  Block,
  BlockType,
  DbColumn,
  DbColumnType,
  DbRow,
  GalleryCardItem,
  PageBackgroundId,
  Sheet,
} from '../types/workspace';
import { makeId } from './markdown';
import { getUniqueVisualForTemplate } from './visualPresets';

export const TEMPLATE_CATEGORIES = [
  'Produktif & Harian',
  'Sekolah & Kuliah',
  'Keuangan & Anggaran',
  'Keluarga & Rumah',
  'Kesehatan & Lansia',
  'Pekerjaan & Proyek',
  'UMKM & Bisnis',
  'Konten & Kreatif',
  'Pengembangan Diri',
  'Perjalanan & Acara',
] as const;

export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export interface TemplateBlockSeed {
  type: BlockType;
  content: string;
  checked?: boolean;
  language?: string;
  detail?: string;
  imageUrl?: string;
  imageCaption?: string;
  tableHeaders?: string[];
  tableRows?: string[][];
  galleryItems?: GalleryCardItem[];
  widgetType?: 'clock' | 'pomodoro';
}

export interface TemplateColSeed {
  name: string;
  type: DbColumnType;
  options?: string[];
}

export interface WorkspaceTemplate {
  id: string;
  title: string;
  category: TemplateCategory;
  kind: 'doc' | 'database';
  summary: string;
  tags: string[];
  icon?: string;
  coverUrl?: string;
  fallbackCoverUrl?: string;
  pageBg?: PageBackgroundId;
  blocks?: TemplateBlockSeed[];
  columns?: TemplateColSeed[];
  sampleRow?: Record<string, string | boolean | number>;
}

function buildDefaultTableForCategory(category: TemplateCategory): TemplateBlockSeed {
  if (category === 'Sekolah & Kuliah') {
    return {
      type: 'table',
      content: '',
      tableHeaders: ['Mata Kuliah / Materi', 'Target', 'Tenggat', 'Status'],
      tableRows: [
        ['Ringkasan Bab 1', 'Selesai dibaca', 'Minggu ini', 'Berjalan'],
        ['Latihan Soal', '15 nomor', 'Besok', 'Rencana'],
      ],
    };
  }
  if (category === 'Keuangan & Anggaran' || category === 'UMKM & Bisnis') {
    return {
      type: 'table',
      content: '',
      tableHeaders: ['Pos / Item', 'Anggaran', 'Realisasi', 'Status'],
      tableRows: [
        ['Kebutuhan Utama', 'Rp 500.000', 'Rp 0', 'Direncanakan'],
        ['Cadangan / Operasional', 'Rp 250.000', 'Rp 0', 'Menunggu'],
      ],
    };
  }
  if (category === 'Kesehatan & Lansia') {
    return {
      type: 'table',
      content: '',
      tableHeaders: ['Waktu', 'Aktivitas / Asupan', 'Takaran / Durasi', 'Selesai'],
      tableRows: [
        ['Pagi', 'Air putih & peregangan', '15 menit', 'Belum'],
        ['Sore', 'Jalan santai / olahraga ringan', '30 menit', 'Belum'],
      ],
    };
  }
  if (category === 'Perjalanan & Acara') {
    return {
      type: 'table',
      content: '',
      tableHeaders: ['Hari / Sesi', 'Lokasi / Agenda', 'Jam', 'Catatan'],
      tableRows: [
        ['Hari 1', 'Kedatangan & check-in', '09:00', 'Siapkan tiket'],
        ['Hari 2', 'Kunjungan utama', '10:00', 'Konfirmasi ulang'],
      ],
    };
  }
  return {
    type: 'table',
    content: '',
    tableHeaders: ['Langkah / Agenda', 'Prioritas', 'Jadwal', 'Status'],
    tableRows: [
      ['Tugas utama', 'Tinggi', 'Hari ini', 'Berjalan'],
      ['Tindak lanjut', 'Sedang', 'Besok', 'Rencana'],
    ],
  };
}

function doc(
  id: string,
  category: TemplateCategory,
  title: string,
  summary: string,
  tags: string[],
  sections: [string, string[]][],
  extras: TemplateBlockSeed[] = []
): WorkspaceTemplate {
  const blocks: TemplateBlockSeed[] = [
    { type: 'callout', content: summary },
  ];
  for (const [heading, items] of sections) {
    blocks.push({ type: 'h2', content: heading });
    for (const item of items) {
      if (item.startsWith('[ ] ')) {
        blocks.push({ type: 'todo', checked: false, content: item.slice(4) });
      } else if (item.startsWith('- ')) {
        blocks.push({ type: 'bullet', content: item.slice(2) });
      } else {
        blocks.push({ type: 'paragraph', content: item });
      }
    }
  }
  const hasTable = extras.some((b) => b.type === 'table');
  if (!hasTable) {
    blocks.push(buildDefaultTableForCategory(category));
  }
  blocks.push(...extras);
  return { id, title, category, kind: 'doc', summary, tags, blocks };
}

function db(
  id: string,
  category: TemplateCategory,
  title: string,
  summary: string,
  tags: string[],
  columns: TemplateColSeed[],
  sampleRow?: Record<string, string | boolean | number>
): WorkspaceTemplate {
  return { id, title, category, kind: 'database', summary, tags, columns, sampleRow };
}

const C_STD_STATUS: TemplateColSeed = {
  name: 'Status',
  type: 'status',
  options: ['Rencana', 'Berjalan', 'Selesai'],
};
const C_PRIO: TemplateColSeed = {
  name: 'Prioritas',
  type: 'priority',
  options: ['Rendah', 'Sedang', 'Tinggi'],
};

export const TEMPLATES: WorkspaceTemplate[] = ([
  {
    id: 'tpl_p13',
    category: 'Produktif & Harian',
    kind: 'doc',
    title: 'Dashboard Personal Ala Notion',
    summary: 'Halaman beranda pribadi dengan jam langsung, timer fokus, galeri kartu cepat, daftar tugas, dan tabel jadwal harian.',
    tags: ['dashboard', 'notion', 'widget', 'harian'],
    icon: '✨',
    coverUrl: '/covers/harian.jpg',
    pageBg: 'default',
    blocks: [
      { type: 'callout', content: 'Mulai hari dengan tenang: pilih 3 prioritas utama, nyalakan Timer Fokus, dan centang saat selesai.' },
      { type: 'widget', content: '', widgetType: 'clock' },
      { type: 'widget', content: '', widgetType: 'pomodoro' },
      { type: 'h2', content: 'Akses Cepat Ruang Kerja' },
      {
        type: 'gallery',
        content: '',
        galleryItems: [
          { id: 'c1', icon: '🎓', title: 'Rencana Beasiswa & Kuliah', subtitle: 'Target kampus & dokumen', tag: 'Akademik', imageUrl: '/covers/beasiswa.jpg' },
          { id: 'c2', icon: '🏃', title: 'Jurnal Olahraga Mingguan', subtitle: 'Lari, gym & hidrasi', tag: 'Kebugaran', imageUrl: '/covers/olahraga.jpg' },
          { id: 'c3', icon: '💰', title: 'Catatan Keuangan Bulanan', subtitle: 'Pemasukan & tabungan', tag: 'Finansial', imageUrl: '/covers/keuangan.jpg' },
        ],
      },
      { type: 'h2', content: 'Prioritas Hari Ini' },
      { type: 'todo', checked: false, content: 'Selesaikan satu tugas paling penting sebelum jam 11.00' },
      { type: 'todo', checked: false, content: 'Cek jadwal pengingat otomatis Bot WhatsApp' },
      { type: 'todo', checked: false, content: 'Luangkan 25 menit fokus tanpa gangguan notifikasi' },
      { type: 'h2', content: 'Tabel Blok Waktu Harian' },
      {
        type: 'table',
        content: '',
        tableHeaders: ['Jam', 'Kegiatan', 'Fokus', 'Status'],
        tableRows: [
          ['08:00 - 10:00', 'Kerja / belajar mendalam', 'Tinggi', 'Berjalan'],
          ['13:00 - 15:00', 'Koordinasi & pesan penting', 'Sedang', 'Rencana'],
          ['17:00 - 18:00', 'Olahraga ringan & minum cukup', 'Sehat', 'Rencana'],
        ],
      },
    ],
  },
  {
    id: 'tpl_s13',
    category: 'Sekolah & Kuliah',
    kind: 'doc',
    title: 'Tracker Beasiswa & Kuliah (LPDP / IISMA)',
    summary: 'Pantau pilihan beasiswa, syarat IELTS/TOEFL, dokumen esai, dan tenggat pendaftaran lengkap dengan foto & tabel.',
    tags: ['beasiswa', 'lpdp', 'iisma', 'kuliah', 'sekolah'],
    icon: '🎓',
    coverUrl: '/covers/beasiswa.jpg',
    pageBg: 'sky',
    blocks: [
      { type: 'callout', content: 'Kumpulkan seluruh target beasiswa impian Anda, lengkapi sertifikat bahasa, dan jadwalkan pengingat H-7 sebelum tenggat.' },
      { type: 'image', content: '', imageUrl: '/covers/beasiswa.jpg', imageCaption: 'Kampus dan persiapan berkas beasiswa dalam satu jilid rapi.' },
      { type: 'h2', content: 'Daftar Jalur Beasiswa Pilihan' },
      {
        type: 'gallery',
        content: '',
        galleryItems: [
          { id: 'b1', icon: '🎓', title: 'LPDP Dalam & Luar Negeri', subtitle: 'S2 / S3 · Reguler & Afirmasi', tag: 'Prioritas 1', imageUrl: '/covers/beasiswa.jpg' },
          { id: 'b2', icon: '✈️', title: 'IISMA Pertukaran Mahasiswa', subtitle: '1 Semester di Kampus Mitra', tag: 'S1 / Vokasi', imageUrl: '/covers/travel.jpg' },
          { id: 'b3', icon: '🏆', title: 'Beasiswa Unggulan & MEXT', subtitle: 'Kurasi esai & surat rekomendasi', tag: 'Internasional', imageUrl: '/covers/kuliah.jpg' },
        ],
      },
      { type: 'h2', content: 'Tabel Perbandingan & Tenggat Beasiswa' },
      {
        type: 'table',
        content: '',
        tableHeaders: ['Program Beasiswa', 'Negara / Kampus', 'Syarat Bahasa', 'Tenggat', 'Status'],
        tableRows: [
          ['LPDP Tahap 1', 'Indonesia / UK / AU', 'IELTS 6.5+', 'Februari', 'Siapkan Esai'],
          ['IISMA Sarjana', 'Eropa / Asia', 'IELTS 6.0 / Duolingo', 'Maret', 'Riset Kampus'],
          ['MEXT Research', 'Jepang', 'JLPT / Inggris', 'Mei', 'Daftar'],
        ],
      },
      { type: 'h2', content: 'Checklist Berkas Wajib' },
      { type: 'todo', checked: false, content: 'KTP, Ijazah, dan Transkrip Nilai terlegalisir (PDF siap unggah)' },
      { type: 'todo', checked: false, content: 'Sertifikat TOEFL ITP / IELTS resmi masih berlaku' },
      { type: 'todo', checked: false, content: 'Dua surat rekomendasi dosen atau pimpinan kerja' },
      { type: 'todo', checked: false, content: 'Draft Personal Statement & Rencana Kontribusi untuk Indonesia' },
    ],
  },
  {
    id: 'tpl_h13',
    category: 'Kesehatan & Lansia',
    kind: 'doc',
    title: 'Program Latihan & Jurnal Olahraga',
    summary: 'Jadwal latihan fisik mingguan dengan kartu visual cabang olahraga, tabel durasi, dan checklist pemanasan.',
    tags: ['olahraga', 'lari', 'gym', 'workout', 'kebugaran', 'kesehatan'],
    icon: '🏃',
    coverUrl: '/covers/olahraga.jpg',
    pageBg: 'sage',
    blocks: [
      { type: 'callout', content: 'Konsistensi lebih penting daripada intensitas sesaat. Catat latihan Anda agar progres terasa tiap minggu.' },
      { type: 'image', content: '', imageUrl: '/covers/olahraga.jpg', imageCaption: 'Target kebugaran: lari, latihan kekuatan, dan pemulihan teratur.' },
      { type: 'h2', content: 'Cabang & Fokus Latihan' },
      {
        type: 'gallery',
        content: '',
        galleryItems: [
          { id: 'o1', icon: '🏃', title: 'Lari Kardio & Napas', subtitle: 'Zona 2 pace santai 30-40 menit', tag: 'Kardio', imageUrl: '/covers/olahraga.jpg' },
          { id: 'o2', icon: '🏋️', title: 'Latihan Kekuatan Otot', subtitle: 'Push-up, squat, dumbbell 3 set', tag: 'Kekuatan', imageUrl: '/covers/kesehatan.jpg' },
          { id: 'o3', icon: '🧘', title: 'Mobilitas, Core & Yoga', subtitle: 'Peregangan punggung & plank', tag: 'Pemulihan', imageUrl: '/covers/harian.jpg' },
        ],
      },
      { type: 'h2', content: 'Jadwal Olahraga Mingguan' },
      {
        type: 'table',
        content: '',
        tableHeaders: ['Hari', 'Jenis Latihan', 'Durasi', 'Target Utama', 'Selesai'],
        tableRows: [
          ['Senin', 'Lari Pagi / Jalan Cepat', '35 menit', '4 km santai', 'Belum'],
          ['Rabu', 'Latihan Kekuatan Tubuh', '40 menit', '3 set full body', 'Belum'],
          ['Jumat', 'Bersepeda / Futsal / Renang', '45 menit', 'Jaga detak jantung', 'Belum'],
          ['Minggu', 'Peregangan & Jalan Sore', '25 menit', 'Pemulihan otot', 'Belum'],
        ],
      },
      { type: 'h2', content: 'Checklist Sebelum & Sesudah Latihan' },
      { type: 'todo', checked: false, content: 'Pemanasan dinamis 5 menit sebelum mulai' },
      { type: 'todo', checked: false, content: 'Minum minimal 500 ml air setelah selesai olahraga' },
      { type: 'todo', checked: false, content: 'Pendinginan dan catat progres minggu ini' },
    ],
  },
  // 1. Produktif & Harian (12)
  db('tpl_p01', 'Produktif & Harian', 'Agenda Tugas Harian', 'Daftar prioritas harian dengan status dan tenggat.', ['harian', 'tugas'], [
    { name: 'Tugas', type: 'text' }, C_STD_STATUS, C_PRIO, { name: 'Tanggal', type: 'date' }, { name: 'Tuntas', type: 'checkbox' },
  ], { Tugas: 'Tulis satu tugas terpenting hari ini' }),
  doc('tpl_p02', 'Produktif & Harian', 'Rencana Mingguan', 'Susun fokus tiga sasaran utama selama tujuh hari.', ['mingguan', 'rencana'], [
    ['Sasaran Utama Pekan Ini', ['[ ] Sasaran 1: tuliskan hasil terukur', '[ ] Sasaran 2: tuliskan hasil terukur', '[ ] Sasaran 3: tuliskan hasil terukur']],
    ['Evaluasi Akhir Pekan', ['- Apa yang berjalan lancar:', '- Apa yang perlu diubah pekan depan:']],
  ]),
  doc('tpl_p03', 'Produktif & Harian', 'Blok Waktu Harian', 'Atur pembagian jam kerja mendalam, rapat, dan istirahat.', ['jadwal', 'fokus'], [
    ['Sesi Pagi', ['[ ] 08:00 - 10:00 Pekerjaan utama tanpa distraksi', '[ ] 10:00 - 10:15 Jeda minum dan gerak']],
    ['Sesi Siang & Sore', ['[ ] 13:00 - 15:00 Tindak lanjut pesan dan tugas kecil', '[ ] 16:30 Rapikan daftar untuk besok']],
  ]),
  db('tpl_p04', 'Produktif & Harian', 'Pelacak Kebiasaan 30 Hari', 'Pantau konsistensi kebiasaan harian lewat ceklis dan frekuensi.', ['kebiasaan'], [
    { name: 'Kebiasaan', type: 'text' },
    { name: 'Waktu', type: 'status', options: ['Pagi', 'Siang', 'Malam'] },
    { name: 'Target Hari', type: 'number' },
    { name: 'Tanggal Mulai', type: 'date' },
    { name: 'Aktif', type: 'checkbox' },
  ], { Kebiasaan: 'Membaca 15 menit sebelum tidur', 'Target Hari': 30, Aktif: true }),
  doc('tpl_p05', 'Produktif & Harian', 'Kotak Masuk Ide Cepat', 'Tampung semua pikiran sekilas sebelum dipilah ke lembar kerja.', ['ide', 'inbox'], [
    ['Gagasan Baru', ['- Tulis ide mentah di sini tanpa menyunting', '- Kaitkan ke lembar lain dengan [[Judul Lembar]]']],
    ['Tindakan Berikutnya', ['[ ] Pilah daftar ini setiap Jumat sore']],
  ]),
  doc('tpl_p06', 'Produktif & Harian', 'Tinjauan Akhir Bulan', 'Refleksi bulanan untuk melihat pencapaian dan kebocoran waktu.', ['bulanan', 'refleksi'], [
    ['Pencapaian Bulan Ini', ['- Tulis hal yang tuntas bulan ini:']],
    ['Hambatan yang Ditemui', ['- Tulis kendala berulang dan solusinya:']],
    ['Fokus Bulan Depan', ['[ ] Tentukan satu tema utama bulan depan']],
  ]),
  db('tpl_p07', 'Produktif & Harian', 'Daftar Baca & Tonton Nanti', 'Arsip artikel, video, dan buku yang ingin disimak.', ['bacaan', 'arsip'], [
    { name: 'Judul', type: 'text' },
    { name: 'Format', type: 'status', options: ['Artikel', 'Video', 'Buku'] },
    C_STD_STATUS,
    { name: 'Sumber atau Tautan', type: 'text' },
    { name: 'Selesai', type: 'checkbox' },
  ]),
  doc('tpl_p08', 'Produktif & Harian', 'Checklist Pagi & Malam', 'Rutinitas ringkas membuka dan menutup hari kerja.', ['rutinitas'], [
    ['Rutinitas Pagi', ['[ ] Minum air putih', '[ ] Cek 3 prioritas hari ini', '[ ] Buka [[Agenda Tugas Harian]]']],
    ['Rutinitas Malam', ['[ ] Catat hal yang selesai', '[ ] Siapkan meja untuk besok']],
  ]),
  db('tpl_p09', 'Produktif & Harian', 'Sasaran Kuartalan (90 Hari)', 'Pecah target besar 3 bulan menjadi langkah terukur.', ['kuartal', 'target'], [
    { name: 'Sasaran', type: 'text' }, C_STD_STATUS, C_PRIO, { name: 'Batas Waktu', type: 'date' }, { name: 'Progres (%)', type: 'number' },
  ]),
  doc('tpl_p10', 'Produktif & Harian', 'Matriks Prioritas Eisenhower', 'Pisahkan pekerjaan mendesak dari yang sekadar ramai.', ['prioritas'], [
    ['Penting dan Mendesak (Kerjakan Sekarang)', ['[ ] Tugas dengan tenggat hari ini']],
    ['Penting tapi Tidak Mendesak (Jadwalkan)', ['[ ] Rencana jangka panjang dan belajar']],
    ['Kurang Penting (Delegasikan atau Tunda)', ['- Permintaan yang bisa dijadwalkan ulang']],
  ]),
  doc('tpl_p11', 'Produktif & Harian', 'Catatan Daftar Keinginan', 'Kumpulkan tujuan jangka panjang yang ingin diwujudkan.', ['tujuan'], [
    ['Keterampilan & Belajar', ['[ ] Tulis keterampilan yang ingin dikuasai']],
    ['Pengalaman & Karya', ['[ ] Tulis karya atau perjalanan yang diinginkan']],
  ]),
  db('tpl_p12', 'Produktif & Harian', 'Log Perbaikan Perangkat & Alat', 'Catat riwayat servis elektronik, kendaraan, atau alat kerja.', ['perawatan', 'aset'], [
    { name: 'Nama Barang', type: 'text' },
    { name: 'Tindakan', type: 'text' },
    { name: 'Biaya', type: 'number' },
    { name: 'Tanggal', type: 'date' },
    { name: 'Garansi Aktif', type: 'checkbox' },
  ]),

  // 2. Sekolah & Kuliah (12)
  doc('tpl_s01', 'Sekolah & Kuliah', 'Catatan Kuliah Cornell', 'Format dua tahap: inti materi, pertanyaan uji, dan ringkasan.', ['kuliah', 'cornell'], [
    ['Pokok Bahasan', ['- Tulis poin penting materi kelas di sini']],
    ['Pertanyaan Uji Diri', ['- Tulis pertanyaan untuk menguji pemahaman']],
    ['Ringkasan 3 Kalimat', ['Tulis ulang inti materi dengan bahasa sendiri.']],
  ], [{ type: 'toggle', content: 'Contoh pertanyaan latihan', detail: 'Tulis jawaban singkat di dalam bagian lipat ini agar bisa dipakai di Kartu Hafalan.' }]),
  db('tpl_s02', 'Sekolah & Kuliah', 'Jadwal Ujian & Tugas Kuliah', 'Pantau semua tenggat tugas, kuis, UTS, dan UAS.', ['ujian', 'kuliah'], [
    { name: 'Mata Kuliah / Mapel', type: 'text' },
    { name: 'Jenis', type: 'status', options: ['Tugas', 'Kuis', 'Ujian'] },
    C_STD_STATUS,
    { name: 'Tanggal Tenggat', type: 'date' },
    { name: 'Selesai', type: 'checkbox' },
  ]),
  doc('tpl_s03', 'Sekolah & Kuliah', 'Kerangka Skripsi / Karya Ilmiah', 'Struktur bab 1 sampai daftar pustaka yang rapi.', ['skripsi', 'riset'], [
    ['Bab 1 Pendahuluan', ['- Latar belakang masalah:', '- Rumusan masalah:', '- Batasan penelitian:']],
    ['Bab 2 & 3 Tinjauan dan Metode', ['[ ] Kumpulkan minimal 10 rujukan utama', '[ ] Tetapkan instrumen dan teknik analisis']],
    ['Bab 4 & 5 Hasil dan Simpulan', ['[ ] Verifikasi tabel dan grafik data']],
  ]),
  db('tpl_s04', 'Sekolah & Kuliah', 'Bank Sumber Referensi & Jurnal', 'Catat kutipan, penulis, tahun, dan inti temuan jurnal.', ['jurnal', 'referensi'], [
    { name: 'Judul Artikel / Buku', type: 'text' },
    { name: 'Penulis & Tahun', type: 'text' },
    { name: 'Status Baca', type: 'status', options: ['Belum', 'Sedang', 'Selesai'] },
    { name: 'Inti Temuan', type: 'text' },
    { name: 'Disitir', type: 'checkbox' },
  ]),
  doc('tpl_s05', 'Sekolah & Kuliah', 'Deck Kartu Hafalan Belajar', 'Gunakan blok Toggle di bawah untuk berlatih di fitur Kartu Hafalan.', ['hafalan', 'flashcard'], [
    ['Daftar Pertanyaan & Jawaban', ['Tambahkan blok Lipat (Toggle) untuk setiap konsep yang ingin dihafalkan.']],
  ], [
    { type: 'toggle', content: 'Apa tujuan metode pengulangan berjarak (spaced repetition)?', detail: 'Mengulang materi tepat sebelum lupa agar ingatan jangka panjang lebih kuat.' },
    { type: 'toggle', content: 'Bagaimana cara mengubah catatan menjadi kartu di Jilid?', detail: 'Pakai blok Toggle: judul blok menjadi pertanyaan, isi lipatan menjadi jawaban.' },
  ]),
  db('tpl_s06', 'Sekolah & Kuliah', 'Pelacak Nilai & IPK Semester', 'Rekap bobot SKS dan nilai per mata kuliah tiap semester.', ['nilai', 'ipk'], [
    { name: 'Mata Kuliah', type: 'text' },
    { name: 'SKS', type: 'number' },
    { name: 'Nilai Angka', type: 'number' },
    { name: 'Status', type: 'status', options: ['Berjalan', 'Lulus', 'Ulang'] },
    { name: 'Lulus', type: 'checkbox' },
  ]),
  doc('tpl_s07', 'Sekolah & Kuliah', 'Rencana Belajar UTBK / SNBT', 'Pembagian materi TPS, literasi, dan tryout berkala.', ['utbk', 'belajar'], [
    ['Fokus Materi Pekan Ini', ['[ ] Penalaran umum 2 paket latihan', '[ ] Literasi bahasa Indonesia dan Inggris', '[ ] Penalaran matematika']],
    ['Evaluasi Tryout', ['- Skor terakhir dan topik yang paling sering salah:']],
  ]),
  doc('tpl_s08', 'Sekolah & Kuliah', 'Notulensi Kerja Kelompok', 'Bagian tugas yang jelas agar kerja kelompok tidak macet.', ['kelompok', 'tugas'], [
    ['Tujuan Pertemuan', ['Catat kesepakatan topik dan pembagian bagian.']],
    ['Pembagian Tugas', ['[ ] Bagian A (tulis nama dan tenggat)', '[ ] Bagian B (tulis nama dan tenggat)']],
  ]),
  db('tpl_s09', 'Sekolah & Kuliah', 'Daftar Kosakata Bahasa Asing', 'Catat kata baru, arti, dan contoh kalimat.', ['bahasa', 'kosakata'], [
    { name: 'Kata / Frasa', type: 'text' },
    { name: 'Arti', type: 'text' },
    { name: 'Penguasaan', type: 'status', options: ['Baru', 'Latihan', 'Hafal'] },
    { name: 'Contoh Kalimat', type: 'text' },
  ]),
  doc('tpl_s10', 'Sekolah & Kuliah', 'Laporan Praktikum Lab', 'Format judul, tujuan, alat bahan, pengamatan, dan kesimpulan.', ['praktikum', 'lab'], [
    ['Tujuan & Alat Bahan', ['- Tujuan percobaan:', '- Alat dan bahan yang dipakai:']],
    ['Data Pengamatan & Simpulan', ['- Hasil pengamatan mentah:', '- Simpulan sesuai data:']],
  ]),
  db('tpl_s11', 'Sekolah & Kuliah', 'Pelacak Daftar Beasiswa', 'Pantau syarat berkas, esai, dan tenggat beasiswa.', ['beasiswa'], [
    { name: 'Nama Beasiswa', type: 'text' }, C_STD_STATUS, C_PRIO, { name: 'Batas Daftar', type: 'date' }, { name: 'Berkas Lengkap', type: 'checkbox' },
  ]),
  doc('tpl_s12', 'Sekolah & Kuliah', 'Checklist Masuk Semester Baru', 'Persiapan KRS, buku ajar, dan jadwal kelas baru.', ['semester'], [
    ['Administrasi & KRS', ['[ ] Cek jadwal bimbingan dosen wali', '[ ] Kunci KRS sebelum batas akhir']],
    ['Perlengkapan Belajar', ['[ ] Buat lembar catatan per mata kuliah']],
  ]),

  // 3. Keuangan & Anggaran (11)
  db('tpl_k01', 'Keuangan & Anggaran', 'Catatan Pengeluaran Harian', 'Catat setiap pemasukan dan pengeluaran harian agar arus kas jelas.', ['keuangan', 'harian'], [
    { name: 'Keterangan', type: 'text' },
    { name: 'Kategori', type: 'status', options: ['Makan', 'Transport', 'Tagihan'] },
    { name: 'Nominal (Rp)', type: 'number' },
    { name: 'Tanggal', type: 'date' },
    { name: 'Wajib', type: 'checkbox' },
  ]),
  db('tpl_k02', 'Keuangan & Anggaran', 'Pelacak Langganan Bulanan', 'Cegah tagihan otomatis lupa mati pada aplikasi atau layanan.', ['langganan', 'tagihan'], [
    { name: 'Nama Layanan', type: 'text' },
    { name: 'Status', type: 'status', options: ['Aktif', 'Jeda', 'Berhenti'] },
    { name: 'Biaya Bulanan', type: 'number' },
    { name: 'Tanggal Tagih', type: 'date' },
    { name: 'Perlu Dipertahankan', type: 'checkbox' },
  ]),
  doc('tpl_k03', 'Keuangan & Anggaran', 'Rencana Anggaran 50/30/20', 'Pembagian pos kebutuhan pokok, keinginan, dan tabungan.', ['anggaran'], [
    ['Pos Kebutuhan Pokok (50%)', ['- Sewa/cicilan rumah, makan harian, listrik, transport']],
    ['Pos Keinginan (30%)', ['- Hiburan, makan di luar, hobi']],
    ['Pos Tabungan & Dana Darurat (20%)', ['[ ] Pisahkan di awal gajian sebelum belanja']],
  ]),
  db('tpl_k04', 'Keuangan & Anggaran', 'Target Dana Darurat & Tabungan', 'Lacak progres tabungan per pos tujuan keuangan.', ['tabungan'], [
    { name: 'Tujuan Tabungan', type: 'text' },
    { name: 'Status', type: 'status', options: ['Mulai', 'Berjalan', 'Tercapai'] },
    { name: 'Target (Rp)', type: 'number' },
    { name: 'Terkumpul (Rp)', type: 'number' },
    { name: 'Tanggal Target', type: 'date' },
  ]),
  db('tpl_k05', 'Keuangan & Anggaran', 'Daftar Cicilan & Pelunasan Utang', 'Urutkan cicilan berdasarkan tenor dan bunga untuk strategi lunas.', ['cicilan', 'utang'], [
    { name: 'Nama Pinjaman', type: 'text' },
    { name: 'Status', type: 'status', options: ['Berjalan', 'Lunas', 'Jatuh Tempo'] },
    { name: 'Sisa Pokok', type: 'number' },
    { name: 'Jatuh Tempo', type: 'date' },
    { name: 'Lunas Bulan Ini', type: 'checkbox' },
  ]),
  db('tpl_k06', 'Keuangan & Anggaran', 'Patungan & Split Bill Kos / Acara', 'Catat siapa menalangi apa dan status pengembaliannya.', ['patungan', 'split'], [
    { name: 'Item Patungan', type: 'text' },
    { name: 'Penanggung Sementara', type: 'text' },
    { name: 'Total (Rp)', type: 'number' },
    { name: 'Status', type: 'status', options: ['Belum Lunas', 'Sebagian', 'Lunas'] },
    { name: 'Selesai', type: 'checkbox' },
  ]),
  doc('tpl_k07', 'Keuangan & Anggaran', 'Checklist Pajak Tahunan Pribadi', 'Persiapan bukti potong, daftar harta, dan pelaporan SPT.', ['pajak', 'tahunan'], [
    ['Berkas yang Disiapkan', ['[ ] Bukti potong pajak dari pemberi kerja', '[ ] Rekap saldo rekening akhir tahun', '[ ] Daftar aset dan kewajiban']],
    ['Pelaporan', ['[ ] Simpan bukti penerimaan elektronik di arsip']],
  ]),
  db('tpl_k08', 'Keuangan & Anggaran', 'Catatan Arus Kas Freelance', 'Pisahkan pendapatan proyek dan modal kerja pekerja lepas.', ['freelance', 'kas'], [
    { name: 'Proyek / Klien', type: 'text' },
    { name: 'Status Bayar', type: 'status', options: ['Penawaran', 'DP Masuk', 'Lunas'] },
    { name: 'Nilai Kontrak', type: 'number' },
    { name: 'Tanggal Jatuh Tempo', type: 'date' },
    { name: 'Faktur Terkirim', type: 'checkbox' },
  ]),
  doc('tpl_k09', 'Keuangan & Anggaran', 'Anggaran Anak Kos Bulanan', 'Rencana pengeluaran makan, kuota, listrik, dan laundry kos.', ['kos', 'anggaran'], [
    ['Biaya Tetap Kos', ['- Sewa kamar, listrik/token, air, internet']],
    ['Biaya Harian', ['[ ] Tetapkan batas jajan mingguan agar aman hingga akhir bulan']],
  ]),
  db('tpl_k10', 'Keuangan & Anggaran', 'Perbandingan Belanja Barang Besar', 'Bandingkan harga, garansi, dan ongkir sebelum membeli.', ['belanja', 'riset'], [
    { name: 'Toko / Opsi', type: 'text' }, C_PRIO, { name: 'Harga Total', type: 'number' }, { name: 'Catatan Garansi', type: 'text' }, { name: 'Dipilih', type: 'checkbox' },
  ]),
  doc('tpl_k11', 'Keuangan & Anggaran', 'Audit Pengeluaran Akhir Bulan', 'Cek pos pengeluaran terbesar dan langganan yang jarang dipakai.', ['audit', 'keuangan'], [
    ['Tiga Pengeluaran Terbesar', ['- Tulis tiga pos terbesar bulan ini:']],
    ['Tindakan Penghematan', ['[ ] Hentikan layanan yang tidak dipakai 30 hari terakhir']],
  ]),

  // 4. Keluarga & Rumah (11)
  db('tpl_r01', 'Keluarga & Rumah', 'Daftar Belanja & Stok Dapur', 'Cegah bahan makanan kedaluwarsa atau beli barang dobel.', ['dapur', 'belanja'], [
    { name: 'Nama Bahan', type: 'text' },
    { name: 'Lokasi', type: 'status', options: ['Kulkas', 'Freezer', 'Lemari'] },
    { name: 'Jumlah', type: 'number' },
    { name: 'Perkiraan Habis', type: 'date' },
    { name: 'Perlu Beli', type: 'checkbox' },
  ]),
  db('tpl_r02', 'Keluarga & Rumah', 'Rencana Menu Masak Mingguan', 'Rencanakan menu pagi, siang, dan malam untuk sepekan.', ['menu', 'masak'], [
    { name: 'Hari & Menu', type: 'text' },
    { name: 'Waktu', type: 'status', options: ['Pagi', 'Siang', 'Malam'] },
    { name: 'Tanggal', type: 'date' },
    { name: 'Bahan Utama', type: 'text' },
    { name: 'Sudah Belanja', type: 'checkbox' },
  ]),
  db('tpl_r03', 'Keluarga & Rumah', 'Jadwal Tugas Rumah Bersama', 'Bagi tugas bersih-bersih rumah atau kos secara adil.', ['rumah', 'tugas'], [
    { name: 'Pekerjaan', type: 'text' },
    { name: 'Penanggung Jawab', type: 'text' },
    C_STD_STATUS,
    { name: 'Tanggal', type: 'date' },
    { name: 'Selesai', type: 'checkbox' },
  ]),
  db('tpl_r04', 'Keluarga & Rumah', 'Brankas Masa Berlaku Dokumen', 'Pantau jatuh tempo KTP, SIM, STNK, paspor, dan asuransi.', ['dokumen', 'pajak'], [
    { name: 'Nama Dokumen', type: 'text' },
    { name: 'Pemilik', type: 'text' },
    { name: 'Status', type: 'status', options: ['Aman', 'Segera Perpanjang', 'Diproses'] },
    { name: 'Berlaku Hingga', type: 'date' },
    { name: 'Arsip Tersimpan', type: 'checkbox' },
  ]),
  doc('tpl_r05', 'Keluarga & Rumah', 'Panduan Darurat Rumah & Kontak Penting', 'Nomor listrik, air, dokter keluarga, RT/RW, dan keamanan lingkungan.', ['darurat', 'keluarga'], [
    ['Kontak Darurat Terdekat', ['- Nomor ketua RT/RW:', '- Klinik / IGD terdekat:', '- Kontak anggota keluarga cadangan:']],
    ['Lokasi Sakelar & Keran Utama', ['- Lokasi MCB listrik:', '- Lokasi stop-kran air utama:']],
  ]),
  db('tpl_r06', 'Keluarga & Rumah', 'Jadwal Antar-Jemput & Agenda Anak', 'Koordinasi jam sekolah, les, dan siapa yang menjemput.', ['anak', 'keluarga'], [
    { name: 'Kegiatan', type: 'text' },
    { name: 'Penjemput', type: 'text' },
    C_STD_STATUS,
    { name: 'Tanggal', type: 'date' },
    { name: 'Terkonfirmasi', type: 'checkbox' },
  ]),
  doc('tpl_r07', 'Keluarga & Rumah', 'Checklist Pindah Rumah / Kos', 'Daftar urut sebelum hari pindahan agar barang penting tidak tertinggal.', ['pindahan'], [
    ['H-7 Sebelum Pindah', ['[ ] Pilah barang yang disumbangkan atau dibuang', '[ ] Siapkan kardus berlabel isi per ruangan']],
    ['Hari H Pindahan', ['[ ] Foto meteran listrik dan air terakhir', '[ ] Bawa kotak dokumen penting bersama diri sendiri']],
  ]),
  db('tpl_r08', 'Keluarga & Rumah', 'Perawatan Rutin Rumah & Kendaraan', 'Jadwal servis AC, ganti oli, kuras tandon, dan cek atap.', ['perawatan', 'rumah'], [
    { name: 'Objek Perawatan', type: 'text' }, C_STD_STATUS, { name: 'Biaya Estimasi', type: 'number' }, { name: 'Jadwal Berikutnya', type: 'date' }, { name: 'Selesai', type: 'checkbox' },
  ]),
  doc('tpl_r09', 'Keluarga & Rumah', 'Resep Masakan Favorit Keluarga', 'Simpan takaran bumbu dan langkah masak agar konsisten.', ['resep', 'dapur'], [
    ['Bahan & Takaran', ['- Tulis daftar bahan lengkap beserta ukurannya']],
    ['Langkah Memasak', ['1. Langkah persiapan bahan', '2. Langkah memasak hingga matang']],
  ]),
  db('tpl_r10', 'Keluarga & Rumah', 'Daftar Barang Dipinjam / Dipinjamkan', 'Catat barang rumah atau uang yang sedang dipinjam orang lain.', ['pinjaman', 'barang'], [
    { name: 'Nama Barang', type: 'text' },
    { name: 'Nama Pihak', type: 'text' },
    { name: 'Status', type: 'status', options: ['Dipinjamkan', 'Meminjam', 'Kembali'] },
    { name: 'Tanggal Pinjam', type: 'date' },
    { name: 'Sudah Kembali', type: 'checkbox' },
  ]),
  doc('tpl_r11', 'Keluarga & Rumah', 'Rencana Renovasi Rumah Ringkas', 'Catat ruang yang diperbaiki, bahan, dan perkiraan upah tukang.', ['renovasi', 'rumah'], [
    ['Bagian yang Diperbaiki', ['- Deskripsi kerusakan dan ukuran area']],
    ['Daftar Bahan & Tukang', ['[ ] Bandingkan minimal 2 toko bahan bangunan', '[ ] Sepakati rincian kerja sebelum mulai']],
  ]),

  // 5. Kesehatan & Lansia (11)
  db('tpl_h01', 'Kesehatan & Lansia', 'Jadwal Minum Obat Harian', 'Pantau dosis pagi, siang, malam serta sisa stok obat keluarga.', ['obat', 'lansia'], [
    { name: 'Nama Obat', type: 'text' },
    { name: 'Waktu Minum', type: 'status', options: ['Pagi', 'Siang', 'Malam'] },
    { name: 'Dosis / Aturan', type: 'text' },
    { name: 'Stok Tersisa', type: 'number' },
    { name: 'Sudah Diminum', type: 'checkbox' },
  ]),
  db('tpl_h02', 'Kesehatan & Lansia', 'Log Tekanan Darah & Gula Darah', 'Catat hasil cek rutin sebelum dibawa ke dokter kontrol.', ['kesehatan', 'lab'], [
    { name: 'Tanggal Cek', type: 'date' },
    { name: 'Tensi (Sistol/Diastol)', type: 'text' },
    { name: 'Gula Darah (mg/dL)', type: 'number' },
    { name: 'Kondisi', type: 'status', options: ['Puasa', 'Setelah Makan', 'Istirahat'] },
    { name: 'Perlu Konsultasi', type: 'checkbox' },
  ]),
  doc('tpl_h03', 'Kesehatan & Lansia', 'Kartu Profil Medis Darurat', 'Ringkasan golongan darah, alergi, obat rutin, dan riwayat operasi.', ['darurat', 'medis'], [
    ['Identitas Medis', ['- Golongan darah:', '- Alergi obat atau makanan:', '- Riwayat penyakit utama:']],
    ['Daftar Obat yang Sedang Diminum', ['- Tulis nama obat, dosis, dan dokter penulis resep']],
  ]),
  db('tpl_h04', 'Kesehatan & Lansia', 'Jadwal Kontrol Dokter & Imunisasi', 'Catat jadwal temu poli, rumah sakit, dan pertanyaan ke dokter.', ['dokter', 'kontrol'], [
    { name: 'Dokter / Poli', type: 'text' },
    { name: 'Status', type: 'status', options: ['Terjadwal', 'Selesai', 'Tunda'] },
    { name: 'Tanggal Kontrol', type: 'date' },
    { name: 'Keluhan / Pertanyaan', type: 'text' },
    { name: 'Hasil Dibawa', type: 'checkbox' },
  ]),
  doc('tpl_h05', 'Kesehatan & Lansia', 'Jurnal Tidur & Energi Harian', 'Lacak jam tidur, bangun, kafein, dan tingkat lelah.', ['tidur', 'energi'], [
    ['Pola Hari Ini', ['- Jam tidur & jam bangun:', '- Jam konsumsi kafein terakhir:']],
    ['Evaluasi Singkat', ['- Apa yang membantu tidur lebih nyenyak?']],
  ]),
  db('tpl_h06', 'Kesehatan & Lansia', 'Program Olahraga & Jalan Kaki', 'Catat durasi gerak harian tanpa target berlebihan.', ['olahraga'], [
    { name: 'Jenis Aktivitas', type: 'text' },
    { name: 'Durasi (Menit)', type: 'number' },
    { name: 'Intensitas', type: 'status', options: ['Ringan', 'Sedang', 'Berat'] },
    { name: 'Tanggal', type: 'date' },
    { name: 'Selesai', type: 'checkbox' },
  ]),
  doc('tpl_h07', 'Kesehatan & Lansia', 'Catatan Asupan Air & Pola Makan', 'Pantau hidrasi dan reaksi tubuh terhadap makanan tertentu.', ['nutrisi'], [
    ['Catatan Hari Ini', ['[ ] Minum air bertahap sejak bangun tidur', '[ ] Catat makanan yang memicu keluhan lambung atau alergi']],
  ]),
  doc('tpl_h08', 'Kesehatan & Lansia', 'Checklist Kotak P3K Rumah', 'Periksa tanggal kedaluwarsa obat luka, plester, dan termometer.', ['p3k', 'rumah'], [
    ['Isi Dasar P3K', ['[ ] Cairan pembersih luka dan kasa steril', '[ ] Plester berbagai ukuran', '[ ] Termometer dengan baterai berfungsi', '[ ] Obat demam sesuai anjuran']],
  ]),
  doc('tpl_h09', 'Kesehatan & Lansia', 'Persiapan Sebelum Berangkat ke IGD', 'Daftar barang wajib saat menemani anggota keluarga ke rumah sakit.', ['igd', 'keluarga'], [
    ['Dokumen Wajib', ['[ ] KTP, Kartu BPJS / asuransi', '[ ] Daftar obat terakhir dan alergi (lihat [[Kartu Profil Medis Darurat]])']],
    ['Barang Pendamping', ['[ ] Pengisi daya HP, air minum, baju ganti']],
  ]),
  doc('tpl_h10', 'Kesehatan & Lansia', 'Jurnal Keluhan Gejala Sakit', 'Catat kapan gejala muncul, pemicu, dan hal yang meringankan.', ['gejala', 'dokter'], [
    ['Kronologi Gejala', ['- Mulai dirasakan sejak:', '- Ciri rasa sakit atau keluhan:', '- Hal yang memperberat atau meringankan:']],
  ]),
  doc('tpl_h11', 'Kesehatan & Lansia', 'Panduan Jeda Mata & Postur Layar', 'Pengingat istirahat singkat bagi pekerja depan laptop.', ['postur', 'kerja'], [
    ['Aturan 20-20-20', ['[ ] Setiap 20 menit melihat jarak 6 meter selama 20 detik']],
    ['Peregangan Meja', ['[ ] Luruskan punggung dan putar bahu tiap 1 jam']],
  ]),

  // 6. Pekerjaan & Proyek (12)
  db('tpl_w01', 'Pekerjaan & Proyek', 'Papan Tugas Proyek (Kanban)', 'Kelola alur kerja proyek dari rencana hingga selesai.', ['proyek', 'kanban'], [
    { name: 'Judul Tugas', type: 'text' }, C_STD_STATUS, C_PRIO, { name: 'Tenggat', type: 'date' }, { name: 'Terverifikasi', type: 'checkbox' },
  ], { 'Judul Tugas': 'Siapkan ruang lingkup awal proyek' }),
  doc('tpl_w02', 'Pekerjaan & Proyek', 'Notulensi Rapat & Keputusan', 'Catat peserta, pokok bahasan, keputusan final, dan pemilik aksi.', ['rapat', 'notulen'], [
    ['Ringkasan Rapat', ['- Agenda utama:', '- Keputusan yang disepakati:']],
    ['Daftar Tindak Lanjut', ['[ ] Aksi 1 (pemilik dan tenggat)', '[ ] Aksi 2 (pemilik dan tenggat)']],
  ]),
  doc('tpl_w03', 'Pekerjaan & Proyek', 'Dokumen Spesifikasi Fitur (PRD)', 'Jelaskan masalah pengguna, ruang lingkup, dan kriteria selesai.', ['prd', 'produk'], [
    ['Masalah & Tujuan', ['- Masalah yang diselesaikan:', '- Siapa pengguna utamanya:']],
    ['Ruang Lingkup & Kriteria Uji', ['[ ] Kriteria lulus uji 1', '[ ] Hal yang sengaja tidak dibangun di versi ini']],
  ]),
  db('tpl_w04', 'Pekerjaan & Proyek', 'Pelacak Bug & Isu Aplikasi', 'Catat langkah reproduksi, tingkat keparahan, dan status perbaikan.', ['bug', 'teknis'], [
    { name: 'Judul Bug', type: 'text' },
    { name: 'Status', type: 'status', options: ['Baru', 'Dikerjakan', 'Selesai'] },
    C_PRIO,
    { name: 'Tanggal Lapor', type: 'date' },
    { name: 'Lolos Uji', type: 'checkbox' },
  ]),
  doc('tpl_w05', 'Pekerjaan & Proyek', 'Standar Operasional Prosedur (SOP)', 'Langkah baku berulang agar hasil kerja tetap konsisten.', ['sop', 'panduan'], [
    ['Tujuan & Prasyarat', ['- Kapan SOP ini dijalankan:', '- Akses atau alat yang dibutuhkan:']],
    ['Urutan Langkah', ['[ ] Langkah 1', '[ ] Langkah 2', '[ ] Verifikasi akhir']],
  ]),
  doc('tpl_w06', 'Pekerjaan & Proyek', 'Catatan Kerja 1-on-1', 'Persiapan agenda diskusi perkembangan kerja dengan atasan atau rekan.', ['diskusi', 'kerja'], [
    ['Hal yang Berjalan Baik', ['- Catat kemajuan minggu ini']],
    ['Kendala & Bantuan yang Dibutuhkan', ['- Masalah yang perlu keputusan cepat']],
  ]),
  doc('tpl_w07', 'Pekerjaan & Proyek', 'Postmortem Insiden Sistem', 'Evaluasi akar masalah tanpa menyalahkan orang agar tidak terulang.', ['insiden', 'teknis'], [
    ['Kronologi Singkat', ['- Waktu mulai dan waktu pulih:', '- Dampak yang dirasakan pengguna:']],
    ['Akar Masalah & Perbaikan', ['[ ] Tindakan pencegahan jangka pendek', '[ ] Tindakan pencegahan permanen']],
  ]),
  db('tpl_w08', 'Pekerjaan & Proyek', 'Daftar Lamaran Kerja & Wawancara', 'Pantau posisi yang dilamar, tahap seleksi, dan tanggal tindak lanjut.', ['karier', 'lamaran'], [
    { name: 'Perusahaan & Posisi', type: 'text' },
    { name: 'Tahap', type: 'status', options: ['Kirim CV', 'Wawancara', 'Penawaran'] },
    { name: 'Tanggal Kirim', type: 'date' },
    { name: 'Catatan Kontak', type: 'text' },
    { name: 'Aktif', type: 'checkbox' },
  ]),
  doc('tpl_w09', 'Pekerjaan & Proyek', 'Checklist Rilis Produk', 'Verifikasi build, cadangan data, dan catatan perubahan sebelum rilis.', ['rilis', 'qa'], [
    ['Pra-Rilis', ['[ ] Uji seluruh fitur utama', '[ ] Pastikan cadangan database aman']],
    ['Pasca-Rilis', ['[ ] Pantau log galat selama 1 jam pertama']],
  ]),
  doc('tpl_w10', 'Pekerjaan & Proyek', 'Proposal Penawaran Proyek', 'Susun latar belakang, rencana kerja, jadwal, dan rincian biaya.', ['proposal', 'klien'], [
    ['Ringkasan Kebutuhan Klien', ['- Tujuan proyek dan hasil yang diharapkan']],
    ['Tahapan & Biaya', ['- Tahap 1, 2, 3 beserta estimasi waktu']],
  ]),
  db('tpl_w11', 'Pekerjaan & Proyek', 'Daftar Inventaris Akun & Domain', 'Catat nama layanan, email terdaftar, dan tanggal perpanjangan domain.', ['domain', 'aset'], [
    { name: 'Layanan / Domain', type: 'text' },
    { name: 'Email Pemilik', type: 'text' },
    { name: 'Status', type: 'status', options: ['Aktif', 'Perlu Perpanjang', 'Nonaktif'] },
    { name: 'Jatuh Tempo', type: 'date' },
    { name: '2FA Aktif', type: 'checkbox' },
  ]),
  doc('tpl_w12', 'Pekerjaan & Proyek', 'Cuplikan Dokumentasi API & Perintah', 'Simpan contoh endpoint dan perintah terminal yang sering dipakai.', ['api', 'dev'], [
    ['Contoh Permintaan', ['Catat endpoint penting proyek di blok kode bawah ini.']],
  ], [{ type: 'code', language: 'bash', content: 'curl -s http://localhost:8787/api/health' }]),

  // 7. UMKM & Bisnis (11)
  db('tpl_u01', 'UMKM & Bisnis', 'Buku Kas Harian Usaha', 'Catat omzet masuk dan biaya operasional harian toko.', ['umkm', 'kas'], [
    { name: 'Transaksi', type: 'text' },
    { name: 'Jenis', type: 'status', options: ['Pemasukan', 'Modal Bahan', 'Operasional'] },
    { name: 'Nominal (Rp)', type: 'number' },
    { name: 'Tanggal', type: 'date' },
    { name: 'Ada Bukti', type: 'checkbox' },
  ]),
  db('tpl_u02', 'UMKM & Bisnis', 'Pelacak Pesanan Pelanggan', 'Pantau pesanan dari masuk, diproses, dikirim, hingga diterima.', ['pesanan', 'toko'], [
    { name: 'Kode / Nama Pembeli', type: 'text' },
    { name: 'Status', type: 'status', options: ['Baru', 'Dikemas', 'Dikirim'] },
    { name: 'Total (Rp)', type: 'number' },
    { name: 'Tanggal Kirim', type: 'date' },
    { name: 'Lunas', type: 'checkbox' },
  ]),
  db('tpl_u03', 'UMKM & Bisnis', 'Stok Barang & Bahan Baku', 'Pantau jumlah stok saat ini dan batas minimum pemesanan ulang.', ['stok', 'gudang'], [
    { name: 'Nama Barang', type: 'text' },
    { name: 'Stok Tersisa', type: 'number' },
    { name: 'Status', type: 'status', options: ['Aman', 'Menipis', 'Habis'] },
    { name: 'Pemasok', type: 'text' },
    { name: 'Perlu Restock', type: 'checkbox' },
  ]),
  db('tpl_u04', 'UMKM & Bisnis', 'Daftar Pemasok (Supplier)', 'Simpan kontak pemasok, waktu antar, dan syarat pembayaran.', ['supplier', 'umkm'], [
    { name: 'Nama Pemasok', type: 'text' },
    { name: 'Barang Dipasok', type: 'text' },
    { name: 'Kontak', type: 'text' },
    { name: 'Kualitas', type: 'priority', options: ['Cukup', 'Baik', 'Utama'] },
    { name: 'Aktif', type: 'checkbox' },
  ]),
  doc('tpl_u05', 'UMKM & Bisnis', 'Hitungan Harga Pokok Penjualan (HPP)', 'Hitung modal bahan, kemasan, tenaga, dan margin keuntungan.', ['hpp', 'harga'], [
    ['Komponen Biaya per Unit', ['- Bahan baku utama:', '- Kemasan dan label:', '- Biaya kirim/platform:', '- Target margin bersih:']],
  ]),
  doc('tpl_u06', 'UMKM & Bisnis', 'Rencana Promosi Bulanan', 'Susun promo tanggal kembar, paket hemat, dan evaluasi hasilnya.', ['promo', 'jualan'], [
    ['Penawaran Bulan Ini', ['- Bentuk promo dan syarat minimal belanja']],
    ['Checklist Siap Tayang', ['[ ] Siapkan foto produk asli', '[ ] Cek ketersediaan stok sebelum promo dibuka']],
  ]),
  db('tpl_u07', 'UMKM & Bisnis', 'Log Komplain & Retur Pembeli', 'Tangani kendala pengiriman atau produk cacat dengan bukti lengkap.', ['komplain', 'cs'], [
    { name: 'Nomor Pesanan', type: 'text' },
    { name: 'Status', type: 'status', options: ['Masuk', 'Investigasi', 'Selesai'] },
    { name: 'Kendala', type: 'text' },
    { name: 'Batas Waktu', type: 'date' },
    { name: 'Selesai', type: 'checkbox' },
  ]),
  doc('tpl_u08', 'UMKM & Bisnis', 'Checklist Buka & Tutup Toko', 'Urutan kerja harian sebelum membuka pintu hingga tutup kasir.', ['toko', 'operasional'], [
    ['Buka Toko', ['[ ] Siapkan uang kembalian kasir', '[ ] Cek kebersihan etalase dan stok display']],
    ['Tutup Toko', ['[ ] Cocokkan total kas tunai dan transfer ke [[Buku Kas Harian Usaha]]', '[ ] Matikan alat listrik non-pendingin']],
  ]),
  doc('tpl_u09', 'UMKM & Bisnis', 'Profil Usaha & Katalog Ringkas', 'Ringkasan produk unggulan, jam layanan, dan cara pesan.', ['profil', 'bisnis'], [
    ['Informasi Utama', ['- Nama usaha dan lokasi:', '- Jam operasional:', '- Produk utama dan kisaran harga:']],
  ]),
  db('tpl_u10', 'UMKM & Bisnis', 'Pelacak Piutang Pelanggan', 'Catat nota tempo pelanggan agar penagihan sopan dan tepat waktu.', ['piutang', 'kas'], [
    { name: 'Nama Pelanggan', type: 'text' },
    { name: 'Nominal (Rp)', type: 'number' },
    { name: 'Status', type: 'status', options: ['Belum Jatuh Tempo', 'Diingatkan', 'Lunas'] },
    { name: 'Jatuh Tempo', type: 'date' },
    { name: 'Lunas', type: 'checkbox' },
  ]),
  doc('tpl_u11', 'UMKM & Bisnis', 'Evaluasi Penjualan Mingguan', 'Catat produk paling laris dan barang yang lambat berputar.', ['evaluasi', 'umkm'], [
    ['Produk Terlaris & Lambat', ['- 3 produk paling laku:', '- Barang yang perlu diskon atau kurangi stok:']],
  ]),

  // 8. Konten & Kreatif (11)
  db('tpl_c01', 'Konten & Kreatif', 'Kalender Editorial Konten', 'Jadwalkan ide, naskah, produksi, hingga tanggal tayang.', ['konten', 'kalender'], [
    { name: 'Judul Konten', type: 'text' },
    { name: 'Status', type: 'status', options: ['Ide', 'Produksi', 'Terbit'] },
    { name: 'Kanal', type: 'text' },
    { name: 'Tanggal Tayang', type: 'date' },
    { name: 'Terbit', type: 'checkbox' },
  ]),
  doc('tpl_c02', 'Konten & Kreatif', 'Naskah Video Pendek (15-60 Detik)', 'Format pembuka 3 detik, isi inti, dan ajakan tindakan.', ['video', 'naskah'], [
    ['Pembuka (0-3 Detik)', ['Tulis kalimat atau visual pembuka yang langsung menyebut topik.']],
    ['Isi & Penutup', ['- Poin 1 & 2 demonstrasi nyata', '- Ajakan tindakan spesifik di akhir']],
  ]),
  doc('tpl_c03', 'Konten & Kreatif', 'Draf Artikel Blog / Buletin', 'Susun sudut pandang, garis besar, dan pengecekan fakta.', ['artikel', 'tulis'], [
    ['Ide Utama', ['Tuliskan satu hal paling berguna yang dibawa pembaca.']],
    ['Pengecekan Sebelum Terbit', ['[ ] Verifikasi semua angka dan tautan rujukan', '[ ] Baca keras untuk cek alur kalimat']],
  ]),
  doc('tpl_c04', 'Konten & Kreatif', 'Brief Desain Grafis', 'Jelaskan ukuran kanvas, pesan teks, warna merek, dan tenggat.', ['desain', 'brief'], [
    ['Spesifikasi Teknis', ['- Ukuran dan format berkas:', '- Teks wajib di gambar:', '- Tenggat selesai:']],
  ]),
  db('tpl_c05', 'Konten & Kreatif', 'Bank Judul & Pembuka Konten', 'Simpan ide kalimat pembuka yang efektif per kategori topik.', ['ide', 'copy'], [
    { name: 'Kalimat Pembuka', type: 'text' },
    { name: 'Topik', type: 'text' },
    { name: 'Status', type: 'status', options: ['Mentah', 'Siap Pakai', 'Sudah Dipakai'] },
    { name: 'Sudah Dipakai', type: 'checkbox' },
  ]),
  doc('tpl_c06', 'Konten & Kreatif', 'Alur Produksi Podcast / Audio', 'Dari riset narasumber, daftar pertanyaan, hingga sunting audio.', ['audio', 'podcast'], [
    ['Persiapan Rekaman', ['[ ] Kirim garis besar topik ke narasumber', '[ ] Uji mikrofon dan ruang bebas gema']],
    ['Pasca-Rekaman', ['[ ] Sunting jeda panjang dan catat timestamp bahasan']],
  ]),
  doc('tpl_c07', 'Konten & Kreatif', 'Papan Rencana Fotografi Produk', 'Daftar sudut foto wajib dan properti latar sebelum pemotretan.', ['foto', 'produk'], [
    ['Daftar Bidikan', ['[ ] Foto tampak depan pencahayaan rata', '[ ] Foto detail tekstur bahan', '[ ] Foto perbandingan ukuran saat dipakai']],
  ]),
  doc('tpl_c08', 'Konten & Kreatif', 'Ringkasan Cerita / Draf Fiksi', 'Catat premis cerita, latar waktu, dan perkembangan bab.', ['cerita', 'fiksi'], [
    ['Premis & Latar', ['- Tokoh utama dan konflik inti:', '- Latar tempat dan suasana:']],
    ['Urutan Bab', ['- Bab 1:', '- Bab 2:']],
  ]),
  db('tpl_c09', 'Konten & Kreatif', 'Daftar Kolaborasi & Sponsor', 'Catat tawaran kerja sama konten, nilai kesepakatan, dan tenggat.', ['kolaborasi'], [
    { name: 'Nama Mitra', type: 'text' }, C_STD_STATUS, { name: 'Nilai (Rp)', type: 'number' }, { name: 'Tanggal Tayang', type: 'date' }, { name: 'Lunas', type: 'checkbox' },
  ]),
  doc('tpl_c10', 'Konten & Kreatif', 'Rencana Portofolio Karya', 'Pilih 3-5 karya terbaik lengkap dengan masalah dan hasil nyatanya.', ['portofolio'], [
    ['Daftar Proyek Pilihan', ['[ ] Proyek 1: jelaskan tantangan dan peran Anda', '[ ] Proyek 2: jelaskan tantangan dan peran Anda']],
  ]),
  doc('tpl_c11', 'Konten & Kreatif', 'Checklist Sebelum Tayang Konten', 'Cek audio, takarir, ejaan teks layar, dan tautan deskripsi.', ['checklist', 'terbit'], [
    ['Pemeriksaan Akhir', ['[ ] Takarir (subtitle) akurat dan mudah dibaca', '[ ] Tautan deskripsi sudah diuji klik']],
  ]),

  // 9. Pengembangan Diri (11)
  doc('tpl_d01', 'Pengembangan Diri', 'Jurnal Pagi & Syukur Harian', 'Mulai pagi dengan fokus tenang dan catatan hal yang disyukuri.', ['jurnal', 'harian'], [
    ['Hal yang Disyukuri Hari Ini', ['- 1.', '- 2.']],
    ['Satu Fokus Utama', ['Apa satu hal yang membuat hari ini terasa bermakna?']],
  ]),
  db('tpl_d02', 'Pengembangan Diri', 'Pelacak Buku yang Dibaca', 'Catat progres halaman, kutipan berkesan, dan ulasan singkat.', ['buku', 'baca'], [
    { name: 'Judul Buku', type: 'text' },
    { name: 'Penulis', type: 'text' },
    { name: 'Status', type: 'status', options: ['Antrean', 'Sedang Baca', 'Selesai'] },
    { name: 'Halaman Terakhir', type: 'number' },
    { name: 'Rekomendasi', type: 'checkbox' },
  ]),
  doc('tpl_d03', 'Pengembangan Diri', 'Catatan Ringkas dari Buku', 'Simpan gagasan inti buku dan satu hal yang langsung dipraktikkan.', ['buku', 'catatan'], [
    ['Tiga Gagasan Inti', ['- Gagasan 1:', '- Gagasan 2:', '- Gagasan 3:']],
    ['Aksi Nyata', ['[ ] Terapkan satu prinsip buku ini dalam minggu ini']],
  ]),
  db('tpl_d04', 'Pengembangan Diri', 'Peta Keterampilan yang Dipelajari', 'Lacak kursus, proyek latihan, dan tingkat kemahiran.', ['skill', 'belajar'], [
    { name: 'Keterampilan', type: 'text' },
    { name: 'Tahap', type: 'status', options: ['Dasar', 'Menengah', 'Lancar'] },
    { name: 'Sumber Belajar', type: 'text' },
    { name: 'Jam Latihan', type: 'number' },
    { name: 'Ada Proyek Bukti', type: 'checkbox' },
  ]),
  doc('tpl_d05', 'Pengembangan Diri', 'Jurnal Pengambil Keputusan Penting', 'Tulis opsi, konsekuensi, dan alasan saat mengambil keputusan besar.', ['keputusan', 'refleksi'], [
    ['Situasi & Pilihan', ['- Pilihan A beserta risikonya:', '- Pilihan B beserta risikonya:']],
    ['Keputusan & Tinjauan 6 Bulan', ['Catat alasan memilih opsi akhir dan tinjau hasilnya nanti.']],
  ]),
  doc('tpl_d06', 'Pengembangan Diri', 'Inventaris Nilai & Batas Diri', 'Tulis prinsip pribadi dan hal yang tidak ingin dikorbankan.', ['prinsip'], [
    ['Prinsip Utama', ['- Tuliskan 3-5 prinsip pegangan hidup dan kerja']],
  ]),
  db('tpl_d07', 'Pengembangan Diri', 'Daftar Kursus & Pelatihan', 'Pantau progres modul pelatihan daring maupun luring.', ['kursus'], [
    { name: 'Nama Kursus', type: 'text' }, C_STD_STATUS, { name: 'Progres (%)', type: 'number' }, { name: 'Tanggal Target', type: 'date' }, { name: 'Sertifikat Ada', type: 'checkbox' },
  ]),
  doc('tpl_d08', 'Pengembangan Diri', 'Evaluasi Tahunan Pribadi', 'Rekap pelajaran terbesar, kesehatan, karya, dan relasi sepanjang tahun.', ['tahunan', 'refleksi'], [
    ['Pertanyaan Tahunan', ['- Hal terbaik yang terjadi tahun ini:', '- Kebiasaan yang ingin ditinggalkan:', '- Prioritas tahun mendatang:']],
  ]),
  doc('tpl_d09', 'Pengembangan Diri', 'Pelacak Puasa / Ibadah Harian', 'Catatan pribadi ibadah, tilawah, dan jadwal amal harian.', ['ibadah', 'harian'], [
    ['Amalan Harian', ['[ ] Catat target bacaan harian', '[ ] Catat evaluasi konsistensi pekan ini']],
  ]),
  doc('tpl_d10', 'Pengembangan Diri', 'Jurnal Detoks Gawai Akhir Pekan', 'Rencana aktivitas luring agar mata dan pikiran beristirahat.', ['detoks', 'istirahat'], [
    ['Aktivitas Tanpa Layar', ['[ ] Jalan pagi atau olahraga luar ruang', '[ ] Membaca buku fisik atau berkumpul keluarga']],
  ]),
  doc('tpl_d11', 'Pengembangan Diri', 'Catatan Emosi & Pemicu Stres', 'Kenali pola pemicu kelelahan mental dan langkah pemulihannya.', ['mental', 'jurnal'], [
    ['Pengamatan Singkat', ['- Situasi yang memicu stres:', '- Langkah yang membantu tenang:']],
  ]),

  // 10. Perjalanan & Acara (10)
  doc('tpl_t01', 'Perjalanan & Acara', 'Itinerary Perjalanan Lengkap', 'Susun jadwal hari per hari, nomor tiket, dan alamat penginapan.', ['liburan', 'travel'], [
    ['Informasi Tiket & Menginap', ['- Kode booking transportasi:', '- Alamat penginapan dan jam check-in:']],
    ['Rencana Hari 1 - 3', ['- Hari 1:', '- Hari 2:', '- Hari 3:']],
  ]),
  doc('tpl_t02', 'Perjalanan & Acara', 'Checklist Barang Bawaan Tas (Packing)', 'Daftar ceklis pakaian, dokumen, obat, dan pengisi daya.', ['packing', 'travel'], [
    ['Dokumen & Elektronik', ['[ ] KTP / Paspor dan tiket', '[ ] Pengisi daya, kabel, dan powerbank']],
    ['Pakaian & Obat Pribadi', ['[ ] Obat rutin dan P3K ringkas', '[ ] Pakaian sesuai cuaca tujuan']],
  ]),
  db('tpl_t03', 'Perjalanan & Acara', 'Anggaran Biaya Liburan', 'Bandingkan estimasi dan biaya aktual selama perjalanan.', ['travel', 'anggaran'], [
    { name: 'Pos Biaya', type: 'text' },
    { name: 'Kategori', type: 'status', options: ['Transport', 'Penginapan', 'Makan'] },
    { name: 'Estimasi (Rp)', type: 'number' },
    { name: 'Aktual (Rp)', type: 'number' },
    { name: 'Sudah Dibayar', type: 'checkbox' },
  ]),
  db('tpl_t04', 'Perjalanan & Acara', 'Daftar Tamu & Undangan Acara', 'Kelola daftar undangan, konfirmasi hadir, dan jumlah kursi.', ['acara', 'tamu'], [
    { name: 'Nama Tamu / Keluarga', type: 'text' },
    { name: 'Konfirmasi', type: 'status', options: ['Belum Konfirmasi', 'Hadir', 'Berhalangan'] },
    { name: 'Jumlah Orang', type: 'number' },
    { name: 'Catatan', type: 'text' },
    { name: 'Undangan Terkirim', type: 'checkbox' },
  ]),
  doc('tpl_t05', 'Perjalanan & Acara', 'Rencana Persiapan Pernikahan', 'Daftar panitia, vendor utama, berkas KUA/sipil, dan jadwal gladi.', ['pernikahan', 'acara'], [
    ['Berkas Administrasi', ['[ ] Urus surat pengantar dan berkas pencatatan resmi']],
    ['Koordinasi Vendor & Hari H', ['[ ] Konfirmasi ulang jadwal seluruh vendor H-7']],
  ]),
  doc('tpl_t06', 'Perjalanan & Acara', 'Checklist Persiapan Mudik Keluarga', 'Pastikan rumah aman sebelum ditinggal dan kendaraan layak jalan.', ['mudik', 'keluarga'], [
    ['Keamanan Rumah Sebelum Berangkat', ['[ ] Cabut regulator gas dan peralatan listrik non-esensial', '[ ] Titip pesan ke tetangga atau petugas keamanan']],
    ['Kesiapan Kendaraan', ['[ ] Cek ban, rem, oli, dan isi saldo tol']],
  ]),
  db('tpl_t07', 'Perjalanan & Acara', 'Jadwal Susunan Acara (Rundown)', 'Susun jam, durasi, sesi acara, dan penanggung jawab.', ['rundown', 'acara'], [
    { name: 'Sesi Acara', type: 'text' },
    { name: 'Jam Mulai', type: 'text' },
    { name: 'Durasi (Menit)', type: 'number' },
    { name: 'Penanggung Jawab', type: 'text' },
    { name: 'Siap', type: 'checkbox' },
  ]),
  doc('tpl_t08', 'Perjalanan & Acara', 'Rencana Kumpul Keluarga / Arisan', 'Atur lokasi, pembagian hidangan, dan iuran acara.', ['kumpul', 'keluarga'], [
    ['Detail Pertemuan', ['- Hari, tanggal, jam, dan lokasi:', '- Pembagian bawaan makanan atau tugas:']],
  ]),
  db('tpl_t09', 'Perjalanan & Acara', 'Daftar Oleh-Oleh & Titipan', 'Catat pesanan titipan keluarga atau teman agar tidak tertukar.', ['travel', 'belanja'], [
    { name: 'Nama Penerima', type: 'text' },
    { name: 'Barang Oleh-Oleh', type: 'text' },
    { name: 'Anggaran (Rp)', type: 'number' },
    { name: 'Sudah Dibeli', type: 'checkbox' },
  ]),
  doc('tpl_t10', 'Perjalanan & Acara', 'Jurnal Kenangan Perjalanan', 'Catat momen berkesan, tempat makan enak, dan rute favorit.', ['jurnal', 'travel'], [
    ['Tempat & Momen Berkesan', ['- Lokasi favorit:', '- Tempat makan yang ingin dikunjungi lagi:']],
  ]),
] as WorkspaceTemplate[]).map((tpl, idx) => {
  const vis = getUniqueVisualForTemplate(tpl.id, idx, tpl.category, tpl.title, tpl.tags);
  return {
    ...tpl,
    icon: vis.icon,
    coverUrl: vis.coverUrl,
    fallbackCoverUrl: vis.fallbackCoverUrl,
    pageBg: tpl.pageBg || vis.pageBg,
  };
});

export function instantiateTemplate(tpl: WorkspaceTemplate): Sheet {
  const now = Date.now();
  const blocks: Block[] = (tpl.blocks || [{ type: 'paragraph', content: '' }]).map((b) => ({
    id: makeId('blk'),
    type: b.type,
    content: b.content,
    checked: b.type === 'todo' ? Boolean(b.checked) : undefined,
    language: b.type === 'code' ? b.language || 'text' : undefined,
    collapsed: b.type === 'toggle' ? false : undefined,
    detail: b.type === 'toggle' ? b.detail || '' : undefined,
    imageUrl: b.imageUrl,
    imageCaption: b.imageCaption,
    tableHeaders: b.tableHeaders ? [...b.tableHeaders] : undefined,
    tableRows: b.tableRows ? b.tableRows.map((r) => [...r]) : undefined,
    galleryItems: b.galleryItems
      ? b.galleryItems.map((g) => ({ ...g, id: makeId('crd') }))
      : undefined,
    widgetType: b.widgetType,
  }));

  const columns: DbColumn[] = (
    tpl.columns || [
      { name: 'Judul Item', type: 'text' },
      { name: 'Status', type: 'status', options: ['Rencana', 'Berjalan', 'Selesai'] },
      { name: 'Tanggal', type: 'date' },
      { name: 'Tuntas', type: 'checkbox' },
    ]
  ).map((c) => ({
    id: makeId('col'),
    name: c.name,
    type: c.type,
    options: c.options,
  }));

  const rows: DbRow[] = [];
  if (tpl.kind === 'database' && tpl.sampleRow) {
    const cells: Record<string, string | boolean | number> = {};
    for (const col of columns) {
      if (tpl.sampleRow[col.name] !== undefined) {
        cells[col.id] = tpl.sampleRow[col.name];
      } else if (col.type === 'checkbox') {
        cells[col.id] = false;
      } else if (col.type === 'status') {
        cells[col.id] = col.options?.[0] || 'Rencana';
      } else if (col.type === 'priority') {
        cells[col.id] = col.options?.[1] || 'Sedang';
      } else if (col.type === 'number') {
        cells[col.id] = 0;
      } else {
        cells[col.id] = '';
      }
    }
    rows.push({
      id: makeId('row'),
      cells,
      createdAt: now,
      updatedAt: now,
    });
  }

  return {
    id: makeId('sht'),
    parentId: null,
    title: tpl.title,
    kind: tpl.kind,
    activeView: tpl.kind === 'database' ? 'table' : 'doc',
    pinned: false,
    tags: [...tpl.tags],
    icon: tpl.icon,
    coverUrl: tpl.coverUrl,
    pageBg: tpl.pageBg || 'default',
    blocks,
    database: { columns, rows },
    snapshots: [],
    focusMinutes: 0,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}
