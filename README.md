# Jilid

Jilid adalah ruang kerja catatan, wiki, dan basis data bebas pakai untuk Browser (PWA), Android (APK), dan Desktop Windows. Seluruh data tersimpan lebih dulu di perangkat pengguna lewat IndexedDB, lalu ikut tersinkron ke cloud saat pengguna masuk akun.

## Tautan Resmi

- **Aplikasi Web / PWA:** https://jilid-workspace.vercel.app
- **Situs Promosi & Unduhan:** https://jilid-site.vercel.app
- **Halaman Rilis GitHub:** https://github.com/Andrenzz/jilid-workspace/releases
- **Unduh Langsung Android APK:** https://github.com/Andrenzz/jilid-workspace/releases/latest/download/Jilid-Android.apk
- **Unduh Langsung Windows Installer (.exe):** https://github.com/Andrenzz/jilid-workspace/releases/latest/download/Jilid-Setup-Windows.exe
- **Unduh Langsung Windows Portable (.exe):** https://github.com/Andrenzz/jilid-workspace/releases/latest/download/Jilid-Portable-Windows.exe

## Fitur Utama

- **Layar Masuk Awal & Tutorial WhatsApp:** pengguna baru langsung disambut layar daftar/masuk (email atau Google) dan tutorial singkat mengisi nomor WhatsApp tujuan; pengguna yang sudah masuk langsung membuka Beranda.
- **Beranda Studio & Fitur Cepat AI:** ketik jadwal sehari-hari (hari, tanggal, jam, menit, dan topik) agar pengingat WhatsApp serta catatan baru dibuat otomatis langsung dari Beranda.
- **Mode Baca Rapi & Editor Blok Lengkap:** setiap catatan terbuka dalam Mode Baca untuk meninjau teks, checklist, tabel ringkas, kode, dan gambar sebelum menekan Edit Lembar.
- **112 Template Siap Pakai:** meliputi catatan kuliah, skripsi, proyek tim, keuangan rumah tangga, agenda keluarga, dan basis data kerja dalam bahasa Indonesia.
- **Grafik Pengetahuan:** memetakan keterhubungan antar lembar lewat tautan `[[Judul]]` dan backlink.
- **Timer Fokus & Mode Sunyi:** menjaga konsentrasi menulis lengkap dengan penghitung sesi fokus.
- **Snapshot Versi Tanpa Batas:** menyimpan salinan titik waktu lembar agar isi lama bisa dipulihkan kapan saja.
- **Flashcard SM-2:** mengubah blok tanya-jawab dan toggle menjadi kartu belajar dengan penjadwalan ulang otomatis.
- **Kunci Lembar AES-GCM:** mengunci lembar sensitif memakai frasa sandi dan enkripsi sisi klien.
- **Tangkap Cepat & Dikte Suara:** mencatat ide mendadak lewat pintasan `Ctrl+Shift+N` atau suara langsung ke Kotak Masuk Cepat.
- **Pengingat Tugas & Bot WhatsApp:** menjadwalkan pengingat (`Ctrl+Shift+R`) dengan notifikasi perangkat serta pengiriman peringatan lewat webhook WhatsApp Bot atau plugin Denia-MD.
- **Offline-First & Sinkronisasi Supabase:** tetap bisa menulis saat offline di IndexedDB dan sinkron otomatis via Postgres + Realtime setelah masuk akun (email/sandi atau Google OAuth jika diaktifkan di proyek Supabase).
- **Pembaruan Langsung:** versi Web memperbarui lewat Service Worker, sedangkan APK Android dan Desktop Windows memuat aplikasi live dan memberi notifikasi versi baru.

## Teknologi yang Dipakai

- **Frontend Aplikasi:** React 19, TypeScript, Vite 6
- **Cloud Sync & Auth:** Supabase (Auth, Postgres RLS, Realtime, Edge Functions)
- **Android Wrapper:** Capacitor 7 (`app.jilid.workspace`)
- **Windows Desktop Wrapper:** Electron 35 & `electron-builder`
- **Hosting Web & API:** Vercel Functions (`api/`)
- **Situs Promosi (`site/`):** HTML, CSS, JavaScript murni berbasis Vite

## Peta Folder

- `src/` : kode sumber aplikasi Jilid (komponen React, utilitas enkripsi/IDB/markdown/template, CSS Editorial Studio)
- `server/` : server sinkronisasi Node.js + SQLite lokal dan penjadwal pengingat WhatsApp opsional
- `api/` : endpoint serverless Vercel (`/api/health`, `/api/app/version`)
- `electron/` : pembungkus Desktop Windows dengan fallback server lokal tersemat
- `android/` : proyek Capacitor Android + konfigurasi Gradle
- `site/` : situs promosi dan halaman unduhan resmi
- `bot-plugin/` : plugin tambahan opsional untuk bot WhatsApp Denia-MD (`jilid-reminder.js`)

## Pengembangan Lokal

```bash
npm install
npm run dev
```

Perintah tambahan:

```bash
npm run server    # Menjalankan server sinkronisasi lokal (port 8787)
npm run build     # Build aplikasi Web (dist/)
npm run desktop   # Menjalankan pembungkus Electron secara lokal
```

## Cara Rilis Dibangun

Setiap push ke branch `main` memicu GitHub Actions:
- `.github/workflows/build-apk.yml` membangun `Jilid-Android.apk` (Java 21 + Capacitor + Gradle) lalu mengunggahnya ke GitHub Release terbaru.
- `.github/workflows/build-desktop.yml` membangun `Jilid-Setup-Windows.exe` dan `Jilid-Portable-Windows.exe` pada runner `windows-latest` lalu mengunggahnya ke GitHub Release terbaru.

## Catatan Pemasangan

- **Android APK:** karena APK dari CI memakai debug-signing atau kunci rilis kustom Anda, aktifkan izin "Instal aplikasi dari sumber tidak dikenal" saat pertama kali memasang. Bila sebelumnya sudah memasang APK dengan kunci tanda tangan berbeda, hapus instalasi lama terlebih dahulu sebelum memasang build dengan kunci lain.
- **Windows (.exe):** installer belum bertanda tangan sertifikat kode berbayar, sehingga Windows SmartScreen dapat menampilkan peringatan awal. Klik "Info lainnya" ("More info") lalu "Tetap jalankan" ("Run anyway") apabila Anda memercayai sumber rilis ini.

## Lisensi

Proyek ini dirilis dengan lisensi [MIT](LICENSE).
