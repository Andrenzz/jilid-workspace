import type { Sheet } from '../types/workspace';
import { defaultDatabaseSchema, makeId } from './markdown';

export function createBlankDoc(parentId: string | null = null, title = 'Lembar Baru'): Sheet {
  const now = Date.now();
  return {
    id: makeId('sht'),
    parentId,
    title,
    kind: 'doc',
    activeView: 'doc',
    pinned: false,
    tags: [],
    blocks: [{ id: makeId('blk'), type: 'paragraph', content: '' }],
    database: defaultDatabaseSchema(),
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}

export function createBlankDatabase(
  parentId: string | null = null,
  title = 'Basis Data Baru'
): Sheet {
  const now = Date.now();
  const schema = defaultDatabaseSchema();
  return {
    id: makeId('sht'),
    parentId,
    title,
    kind: 'database',
    activeView: 'table',
    pinned: false,
    tags: [],
    blocks: [{ id: makeId('blk'), type: 'paragraph', content: '' }],
    database: schema,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}

export function createStarterGuideSheets(): Sheet[] {
  const now = Date.now();
  const guideId = makeId('sht');
  const dbId = makeId('sht');
  const schema = defaultDatabaseSchema();

  const guide: Sheet = {
    id: guideId,
    parentId: null,
    title: 'Panduan Singkat Jilid',
    kind: 'doc',
    activeView: 'doc',
    pinned: true,
    tags: ['panduan'],
    icon: '📖',
    coverUrl: '/covers/harian.jpg',
    pageBg: 'default',
    blocks: [
      {
        id: makeId('blk'),
        type: 'callout',
        content:
          'Semua perubahan tersimpan otomatis di perangkat Anda. Hubungkan ke server sinkronisasi lewat tombol Sinkron untuk menyamakan isi di HP, Laptop, dan Browser.',
      },
      {
        id: makeId('blk'),
        type: 'h2',
        content: 'Cara Menulis Cepat',
      },
      {
        id: makeId('blk'),
        type: 'bullet',
        content: 'Ketik / di awal baris atau tekan tombol Sisipkan Blok untuk memilih judul, daftar tugas, kutipan, kode, atau toggle.',
      },
      {
        id: makeId('blk'),
        type: 'bullet',
        content: 'Tulis [[Daftar Agenda Harian]] untuk membuat tautan antar lembar. Klik tautan yang muncul untuk melompat langsung.',
      },
      {
        id: makeId('blk'),
        type: 'bullet',
        content: 'Tekan Ctrl+K (atau tombol Cari di bilah atas) untuk mencari isi catatan dan baris basis data.',
      },
      {
        id: makeId('blk'),
        type: 'h2',
        content: 'Daftar Periksa Awal',
      },
      {
        id: makeId('blk'),
        type: 'todo',
        checked: false,
        content: 'Coba ubah teks ini atau tambah blok baru di bawah.',
      },
      {
        id: makeId('blk'),
        type: 'todo',
        checked: false,
        content: 'Buka lembar [[Daftar Agenda Harian]] dalam tampilan Tabel, Papan, atau Kalender.',
      },
      {
        id: makeId('blk'),
        type: 'toggle',
        collapsed: false,
        content: 'Cara menyinkronkan ke HP dan Laptop lain',
        detail:
          'Klik tombol status Sinkron di kanan atas, masuk dengan akun Anda (atau Google), lalu isi otomatis disamakan di HP, Laptop, dan Browser.',
      },
      {
        id: makeId('blk'),
        type: 'h2',
        content: 'Ringkasan Pintasan & Fitur',
      },
      {
        id: makeId('blk'),
        type: 'table',
        content: '',
        tableHeaders: ['Fitur', 'Pintasan / Letak', 'Kegunaan'],
        tableRows: [
          ['Fitur Cepat AI', 'Beranda Jilid', 'Buat pengingat WA dari kalimat alami'],
          ['Tangkap Cepat & Suara', 'Ctrl+Shift+N', 'Simpan ide atau dikte ke Kotak Masuk'],
          ['Pengingat & Bot WA', 'Ctrl+Shift+R', 'Jadwalkan notifikasi ke WhatsApp Anda'],
          ['Pencarian Global', 'Ctrl+K', 'Cari seluruh catatan, template, dan baris data'],
        ],
      },
      {
        id: makeId('blk'),
        type: 'image',
        content: '',
        imageUrl: '/icon.svg',
        imageCaption: 'Identitas visual Jilid Studio: jilid catatan dan basis data terstruktur.',
      },
      {
        id: makeId('blk'),
        type: 'gallery',
        content: '',
        galleryItems: [
          {
            id: makeId('crd'),
            icon: '🎓',
            title: 'Template Beasiswa & Kuliah',
            subtitle: 'Dilengkapi foto, tabel tenggat & checklist berkas',
            tag: 'Akademik',
            imageUrl: '/covers/beasiswa.jpg',
          },
          {
            id: makeId('crd'),
            icon: '🏃',
            title: 'Program Olahraga & Sehat',
            subtitle: 'Kartu cabang latihan dan jadwal mingguan',
            tag: 'Kebugaran',
            imageUrl: '/covers/olahraga.jpg',
          },
          {
            id: makeId('crd'),
            icon: '✨',
            title: 'Widget Jam & Timer Fokus',
            subtitle: 'Tambahkan langsung di lembar mana pun',
            tag: 'Produktivitas',
            imageUrl: '/covers/kerja.jpg',
          },
        ],
      },
    ],
    database: defaultDatabaseSchema(),
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  const todayStr = new Date(now).toISOString().slice(0, 10);
  const planner: Sheet = {
    id: dbId,
    parentId: guideId,
    title: 'Daftar Agenda Harian',
    kind: 'database',
    activeView: 'table',
    pinned: false,
    tags: ['rencana'],
    icon: '📅',
    coverUrl: '/covers/kerja.jpg',
    pageBg: 'sand',
    blocks: [
      {
        id: makeId('blk'),
        type: 'paragraph',
        content: 'Catatan tambahan untuk basis data ini dapat ditulis di tab Naskah.',
      },
    ],
    database: {
      columns: schema.columns,
      rows: [
        {
          id: makeId('row'),
          cells: {
            col_title: 'Coba geser atau ubah status kartu ini di Papan',
            col_status: 'Berjalan',
            col_priority: 'Sedang',
            col_date: todayStr,
            col_done: false,
          },
          createdAt: now,
          updatedAt: now,
        },
        {
          id: makeId('row'),
          cells: {
            col_title: 'Ekspor cadangan JSON atau Markdown lewat menu',
            col_status: 'Rencana',
            col_priority: 'Rendah',
            col_date: todayStr,
            col_done: false,
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
    },
    createdAt: now,
    updatedAt: now + 1,
    deletedAt: null,
  };

  return [guide, planner];
}
