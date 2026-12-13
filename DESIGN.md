# DESIGN.md: Jilid (Editorial Studio)

Reading this as: Cross-platform personal and family workspace (Browser, Laptop, Android APK) for everyday all-age users, in an Editorial Studio binder-and-folio style, dial ENERGY 2 / RHYTHM 2 / MOTION 2.

Dial: ENERGY 2 / RHYTHM 2 / MOTION 2

## Brand & Identity
- **Product Name:** Jilid
- **Logo Mark:** Geometric bound-folio spine + open sheet mark (inline SVG, terracotta accent `#9E3B24` in light mode, `#E57A5E` in dark mode).
- **Identity Motif:** Binder spine index (left rail with terracotta active notch) paired with wide editorial folio sheet and right margin inspector, distinct from generic Notion clone shells (R-30).
- **Language:** Natural Indonesian UI copy, zero em dashes (R-02), zero buzzwords (R-16).

## Verified WCAG AA Palette (R-25, R-29)
2 core neutral ink/paper colors + 1 terracotta accent + semantic status colors.

### Light Mode (Default: Archival Paper)
- `--bg-canvas`: `#F6F1E9` (warm paper canvas)
- `--bg-surface`: `#FBF8F3` (elevated sheet / card / modal surface)
- `--bg-rail`: `#EFE8DC` (binder sidebar and inspector margin)
- `--bg-hover`: `#E6DDD0` (hover surface tint)
- `--ink-primary`: `#1B1917` (15.59:1 on canvas)
- `--ink-secondary`: `#575049` (7.05:1 on canvas, 6.51:1 on rail)
- `--accent`: `#9E3B24` (6.02:1 on canvas, 5.55:1 on rail)
- `--ink-on-accent`: `#FFFFFF` (6.76:1 on accent)
- `--border`: `#D4C9BA` (hairline structural divider)
- `--border-strong`: `#8A7F73` (3.48:1 on canvas, 3.22:1 on rail for interactive borders/focus)
- `--status-ok`: `#215A45` (7.15:1 on canvas)
- `--status-err`: `#9E2A2B` (6.62:1 on canvas)

### Dark Mode (Charcoal Studio)
- `--bg-canvas`: `#161412`
- `--bg-surface`: `#201D1A`
- `--bg-rail`: `#1B1815`
- `--bg-hover`: `#2A2521`
- `--ink-primary`: `#EDE7DC` (14.93:1 on canvas)
- `--ink-secondary`: `#B2A89C` (7.85:1 on canvas, 7.17:1 on surface)
- `--accent`: `#E57A5E` (6.37:1 on canvas, 5.81:1 on surface)
- `--ink-on-accent`: `#161412` (6.37:1 on accent)
- `--border`: `#36312C`
- `--border-strong`: `#786F66` (3.73:1 on canvas, 3.41:1 on surface)
- `--status-ok`: `#67C29C` (8.55:1 on canvas)
- `--status-err`: `#F28482` (7.35:1 on canvas)

## Typography (R-06)
- **Display / Headings (`--font-serif`):** `'Newsreader', Georgia, 'Times New Roman', serif`
- **Body / Controls (`--font-sans`):** `'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif`
- **Code / Metadata (`--font-mono`):** `'IBM Plex Mono', Consolas, monospace`

## Radii, Elevation & Motion (R-10, R-11, R-12, R-13, R-19)
- **Radii:** `2px` (tags, inputs, inline badges), `6px` (buttons, cards, blocks), `10px` (modals and mobile drawer). No uniform pill shapes everywhere.
- **Elevation:** Flat paper surfaces by default; subtle shadow (`0 12px 32px rgba(27, 25, 23, 0.14)`) reserved strictly for floating menus, command palette, modals, and mobile slide-over drawer.
- **Glass & Glow:** None (`0` blur glass, `0` glow).
- **Motion (MOTION 2):** Animasi berbasis tujuan memakai `transform` dan `opacity` saja dengan token `--ease-out: cubic-bezier(0.22, 1, 0.36, 1)`, `--dur-fast: 140ms`, `--dur-base: 220ms`, `--dur-slow: 320ms`. Tanpa loop tak berujung, dan seluruhnya dimatikan di bawah `@media (prefers-reduced-motion: reduce)`:
  - **Modal entry (`.modal-backdrop`, `.modal-card`):** menandai perpindahan fokus pengguna ke dialog aktif.
  - **Drawer slide (`.binder-rail` mobile):** menunjukkan asal spasial navigasi dari sisi kiri layar.
  - **Toast & banner (`.toast-banner`, `.update-banner`, `.due-banner`, `.trash-banner`):** menarik perhatian sekilas ke perubahan status atau pembaruan aplikasi.
  - **Sheet switch fade (`.sheet-enter`):** mengonfirmasi perpindahan konteks lembar catatan tanpa lompatan mendadak.
  - **Template stagger (`.tpl-item`):** memandu mata memindai daftar 112 template secara berurutan.
  - **Theme crossfade (`html.is-theme-switching`):** menghindari kilatan mendadak saat bertukar tema terang dan gelap.

- **Pembaruan v1.5.0:** ditambahkan layar masuk/daftar awal (`AuthGateView`), tutorial terpandu nomor WhatsApp tujuan (`OnboardingTutorialModal`), Beranda Studio dengan Fitur Cepat AI bahasa Indonesia (`HomeDashboard` + `smartReminderParser`), serta Mode Baca sebelum Edit lengkap dengan blok gambar dan tabel (`SheetViewMode`).

## Situs Promosi (site/)

Reading this as: Situs promosi dan pusat unduhan terbuka untuk calon pengguna lintas platform, dalam bahasa visual Editorial Studio yang sama, dial ENERGY 3 / RHYTHM 3 / MOTION 3.

Dial: ENERGY 3 / RHYTHM 3 / MOTION 3

- **Motion (MOTION 3):** Hanya menganimasikan `transform` dan `opacity`, dimatikan di bawah `prefers-reduced-motion: reduce`, tanpa loop tak berujung:
  - **Header scroll state (`.is-scrolled`):** memisahkan bar navigasi lengket ketika halaman mulai digulir.
  - **Hero word reveal:** memecah judul utama per kata secara berurutan agar mata mengikuti urutan baca dari kiri ke kanan, diikuti keterangan, tombol utama, dan baris versi rilis.
  - **Hero frame entry & scroll parallax:** bingkai pratinjau desktop dan ponsel masuk dengan kedalaman ruang lalu bergerak halus (`rAF` throttled pada lebar `>= 820px`) untuk memisahkan latar depan dari latar kertas.
  - **Section reveal & stagger (`[data-reveal]`, `[data-stagger]`):** hanya memunculkan kepala bagian, grup kartu, dan pita unduhan sekali saat masuk viewport agar fokus pembaca terarah.
  - **Interactive preview switcher (`#pratinjau`, `@keyframes preview-swap`):** transisi halus `opacity` + `translateX`/`scale` (`420ms var(--ease-out)`) ketika pengguna berpindah tab fitur atau menyalakan putar pratinjau manual.
  - **Stat count-up (`[data-count]`):** menghitung `112` template, `3` platform, dan `6` fitur unggulan sekali saat terlihat untuk menegaskan skala nyata produk.
  - **Card lift & arrow nudge:** memberi umpan balik taktil pada elemen interaktif saat hover atau fokus keyboard.

## One-Line Design Reasons (R-31)
- **Color:** Warm archival paper (`#F6F1E9`) and terracotta ink (`#9E3B24`) reduce glare during long writing sessions while keeping high WCAG AA contrast and a distinct editorial look.
- **Layout:** Binder spine + central folio + right margin inspector mimics physical bound notebooks instead of cloning Notion's floating-page sidebar layout.
- **Typography:** Editorial serif (`Newsreader`) for document headings paired with clean humanist sans (`Plus Jakarta Sans`) separates authorial voice from UI controls.
- **Spacing:** Fluid viewport scaling (`clamp()`) and three distinct layout breakpoints ensure desktop density, two-column tablet balance, and thumb-friendly mobile reach.
- **Elevation:** Flat surfaces keep reading calm; shadow is reserved for overlays so modal dialogs and slash menus clearly separate from the sheet.
- **Icons:** Bespoke geometric SVG icons replace generic thin-stroke library defaults and eliminate decorative emojis.
