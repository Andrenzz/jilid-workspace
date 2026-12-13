const REPO_API = 'https://api.github.com/repos/Andrenzz/jilid-workspace/releases/latest';
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduce) {
  document.documentElement.classList.add('reduce-motion');
}

// 1. Mobile navigation toggle
const navToggle = document.getElementById('nav-toggle');
const mobilePanel = document.getElementById('mobile-nav-panel');
if (navToggle && mobilePanel) {
  const closeNav = () => {
    navToggle.setAttribute('aria-expanded', 'false');
    mobilePanel.hidden = true;
  };
  navToggle.addEventListener('click', () => {
    const isOpen = navToggle.getAttribute('aria-expanded') === 'true';
    navToggle.setAttribute('aria-expanded', String(!isOpen));
    mobilePanel.hidden = isOpen;
  });
  mobilePanel.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', closeNav);
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') {
      closeNav();
      navToggle.focus();
    }
  });
}

// 2. Hero headline word reveal
const heroTitle = document.querySelector('[data-hero-title]');
if (heroTitle && !reduce) {
  const fullText = (heroTitle.textContent || '').trim();
  heroTitle.setAttribute('aria-label', fullText);
  const words = fullText.split(/\s+/);
  heroTitle.innerHTML = words
    .map(
      (word, idx) =>
        `<span class="w" aria-hidden="true"><span style="--wi:${idx}">${word}</span></span>`
    )
    .join(' ');
}

// 3. Stagger index assignment for grouped children
document.querySelectorAll('[data-stagger]').forEach((group) => {
  Array.from(group.children).forEach((child, idx) => {
    child.style.setProperty('--i', String(idx));
  });
});

// 4. Counter animation (easeOutCubic once on first visibility)
const runCounter = (el) => {
  const target = Number(el.getAttribute('data-count') || '0');
  if (!target) return;
  if (reduce) {
    el.textContent = String(target);
    return;
  }
  const duration = 900;
  const start = performance.now();
  const step = (now) => {
    const t = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = String(Math.round(target * eased));
    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      el.textContent = String(target);
    }
  };
  requestAnimationFrame(step);
};

// 5. Scroll reveal observer
const revealNodes = document.querySelectorAll('[data-reveal]');
if (reduce || typeof IntersectionObserver === 'undefined') {
  revealNodes.forEach((el) => el.classList.add('is-visible'));
  document.querySelectorAll('[data-count]').forEach((el) => {
    el.textContent = el.getAttribute('data-count') || el.textContent;
  });
} else {
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const target = entry.target;
        target.classList.add('is-visible');
        target.querySelectorAll('[data-count]').forEach((numEl) => {
          if (!numEl.dataset.counted) {
            numEl.dataset.counted = '1';
            runCounter(numEl);
          }
        });
        io.unobserve(target);
      }
    },
    { threshold: 0.16, rootMargin: '0px 0px -8% 0px' }
  );
  revealNodes.forEach((el) => io.observe(el));
}

// 6. Sticky header state + hero scroll parallax (desktop >= 820px)
const header = document.getElementById('site-header');
const deskShot = document.querySelector('[data-parallax-desktop]');
const phoneShot = document.querySelector('[data-parallax-phone]');
const heroSection = document.getElementById('top');
let scrollTicking = false;

const applyScrollEffects = () => {
  scrollTicking = false;
  const y = window.scrollY || 0;
  if (header) {
    header.classList.toggle('is-scrolled', y > 12);
  }
  if (!reduce && deskShot && phoneShot && heroSection) {
    const isWide = window.innerWidth >= 820;
    const heroBottom = heroSection.offsetTop + heroSection.offsetHeight;
    if (isWide && y <= heroBottom) {
      const clampedY = Math.min(Math.max(y, 0), 520);
      deskShot.style.transform = `translateY(${(-0.06 * clampedY).toFixed(1)}px)`;
      phoneShot.style.transform = `translateY(${(-0.14 * clampedY).toFixed(1)}px)`;
    } else {
      deskShot.style.transform = '';
      phoneShot.style.transform = '';
    }
  }
};

window.addEventListener(
  'scroll',
  () => {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(applyScrollEffects);
    }
  },
  { passive: true }
);
applyScrollEffects();

// 7. Recommend matching platform card first
const ua = navigator.userAgent || '';
const detectedPlatform = /android/i.test(ua)
  ? 'android'
  : /windows/i.test(ua)
  ? 'windows'
  : 'browser';
document.querySelectorAll('[data-platform]').forEach((card) => {
  const isMatch = card.getAttribute('data-platform') === detectedPlatform;
  card.classList.toggle('is-recommended', isMatch);
  const badge = card.querySelector('.rec-badge');
  if (badge) badge.hidden = !isMatch;
});

// 8. Copy git clone command button
const copyBtn = document.getElementById('copy-clone-btn');
const copyStatus = document.getElementById('copy-status');
if (copyBtn) {
  copyBtn.addEventListener('click', async () => {
    const cmd = 'git clone https://github.com/Andrenzz/jilid-workspace.git';
    try {
      await navigator.clipboard.writeText(cmd);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = cmd;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // Abaikan jika clipboard ditolak lingkungan uji.
      }
      document.body.removeChild(ta);
    }
    copyBtn.textContent = 'Disalin';
    if (copyStatus) copyStatus.textContent = 'Perintah git clone disalin ke papan klip.';
    window.setTimeout(() => {
      copyBtn.textContent = 'Salin';
    }, 1600);
  });
}

// 10. Interactive animated feature preview switcher (#pratinjau)
const PREVIEW_ITEMS = [
  {
    tab: 'Beranda & Fitur Cepat AI',
    tag: '01 / 07 · Beranda & Cepat AI',
    src: '/shots/feat-home-ai.jpg',
    alt: 'Pratinjau Beranda Studio Jilid dengan Fitur Cepat AI untuk mengetik jadwal pengingat bahasa Indonesia.',
    title: 'Beranda Studio dengan Fitur Cepat AI',
    desc: 'Buka aplikasi langsung ke Beranda baru dengan Fitur Cepat AI. Ketik jadwal sehari-hari seperti besok jam 14:30 dan tanggal, jam, menit, serta WhatsApp tujuan langsung siap dijadwalkan.',
    bullets: [
      'Mengerti kata waktu alami seperti besok, Senin, 15 menit lagi, dan jam 14:30.',
      'Bisa langsung mengubah judul, hari, jam, pengulangan, atau nomor WA tujuan.',
      'Menyediakan pintasan cepat buat catatan baru, template, dan tutorial WhatsApp.',
    ],
  },
  {
    tab: 'Mode Baca & Editor',
    tag: '02 / 07 · Tulis & Baca',
    src: '/shots/app-desktop.jpg',
    alt: 'Pratinjau Mode Baca Jilid pada desktop yang menampilkan teks, checklist, tabel ringkas, dan gambar.',
    title: 'Mode Baca Simpel dengan Sampul, Ikon, Tabel Langsung & Galeri',
    desc: 'Setiap lembar tampil bersih seperti buku catatan dengan sampul foto, ikon halaman, pilihan latar, dan widget jam/fokus. Edit tabel pun tampil langsung seperti pratinjau tanpa kotak yang rumit.',
    bullets: [
      'Ubah ikon, foto sampul, dan 7 warna latar lembar langsung dalam 1 klik.',
      'Tambahkan blok lewat tombol ramah di bawah catatan: Tabel, Gambar, Galeri Kartu, dan Timer.',
      'Centang daftar tugas langsung dari Mode Baca atau ubah isi kapan saja.',
    ],
  },
  {
    tab: 'Papan & Basis Data',
    tag: '03 / 07 · Kelola Pekerjaan',
    src: '/shots/feat-database.jpg',
    alt: 'Pratinjau Basis Data Jilid dalam tampilan Papan Kanban dengan kolom status pekerjaan.',
    title: 'Tabel, Papan Kanban, dan Kalender dalam Satu Lembar',
    desc: 'Beralih bebas antar tiga tampilan pada basis data yang sama. Ubah status tugas langsung di papan kartu atau lihat jadwal harian di kalender bulanan.',
    bullets: [
      'Tiga mode tampilan aktif dalam satu basis data: Tabel, Papan, dan Kalender.',
      'Tambah properti teks, angka, status, tag, tanggal, atau tautan web.',
      'Pencarian baris dan pengelompokan kartu instan tanpa lag.',
    ],
  },
  {
    tab: '115 Template Visual',
    tag: '04 / 07 · Mulai Lebih Cepat',
    src: '/shots/feat-templates.jpg',
    alt: 'Pratinjau Galeri 115 Template Visual Jilid lengkap dengan foto sampul beasiswa, olahraga, dan pratinjau isi.',
    title: '115 Template Visual Siap Pakai dalam Bahasa Indonesia',
    desc: 'Setiap template kini hadir dengan foto sampul dan ikon yang sesuai tema, mulai dari tracker beasiswa, program olahraga, rencana kuliah, kas usaha, hingga perjalanan.',
    bullets: [
      'Filter berdasarkan kategori atau jenis lembar (Naskah maupun Basis Data).',
      'Pratinjau isi blok dan kolom template sebelum diterapkan ke ruang kerja.',
      'Semua template bebas disunting, digandakan, dan dipadukan sesuai kebutuhan.',
    ],
  },
  {
    tab: 'Peta Tautan',
    tag: '05 / 07 · Grafik Pengetahuan',
    src: '/shots/feat-graph.jpg',
    alt: 'Pratinjau Grafik Pengetahuan Jilid yang menampilkan simpul antar lembar catatan yang saling terhubung.',
    title: 'Grafik Pengetahuan dan Backlink Otomatis',
    desc: 'Setiap kata dalam kurung siku [[Judul]] menghubungkan dua catatan. Telusuri seluruh jaringan topik pada kanvas visual untuk menemukan ide yang berkaitan.',
    bullets: [
      'Klik simpul di peta tautan untuk langsung melompat ke lembar tujuan.',
      'Backlink di inspektor kanan menampilkan daftar lembar yang menyebut topik ini.',
      'Membantu menjaga catatan riset, kuliah, dan wiki tim tetap tersambung.',
    ],
  },
  {
    tab: 'Pengingat & Bot WA',
    tag: '06 / 07 · Jadwal & WhatsApp',
    src: '/shots/feat-reminders.jpg',
    alt: 'Pratinjau jendela Tugas Cepat, Pengingat, dan Pengaturan Bot WhatsApp pada aplikasi Jilid.',
    title: 'Pengingat Tugas Cepat dengan Peringatan WhatsApp',
    desc: 'Catat tenggat waktu lewat Beranda AI atau Ctrl+Shift+R. Saat jatuh tempo, Jilid memunculkan banner di aplikasi, notifikasi perangkat, dan mengirim chat ke WhatsApp Anda.',
    bullets: [
      'Tutorial awal memandu pengisian nomor WhatsApp tujuan dan tautan bot Denia.',
      'Terhubung ke Supabase Edge Function dan plugin Denia-MD atau webhook WA pribadi.',
      'Tombol kirim uji pesan dan kirim ulang langsung dari daftar pengingat.',
    ],
  },
  {
    tab: 'Timer Fokus',
    tag: '07 / 07 · Konsentrasi Menulis',
    src: '/shots/feat-focus.jpg',
    alt: 'Pratinjau Timer Fokus dan kontrol Mode Sunyi pada aplikasi Jilid.',
    title: 'Timer Fokus dan Mode Sunyi Bebas Gangguan',
    desc: 'Pasang sesi Pomodoro atau durasi kerja pilihan sendiri sambil mengaktifkan Mode Sunyi agar seluruh bilah navigasi tersembunyi selama Anda menulis.',
    bullets: [
      'Pilihan cepat durasi fokus dan jeda istirahat terukur.',
      'Catatan total menit fokus tersimpan langsung pada sesi kerja Anda.',
      'Keluar Mode Sunyi kapan saja lewat tombol ringkas di bagian atas.',
    ],
  },
];

const previewTabs = Array.from(document.querySelectorAll('.preview-tab'));
const previewViewport = document.getElementById('preview-viewport');
const previewImg = document.getElementById('preview-img');
const previewFrameLabel = document.getElementById('preview-frame-label');
const previewTag = document.getElementById('preview-tag');
const previewTitle = document.getElementById('preview-title');
const previewDesc = document.getElementById('preview-desc');
const previewBullets = document.getElementById('preview-bullets');
const previewPrev = document.getElementById('preview-prev');
const previewNext = document.getElementById('preview-next');
const previewAutoplay = document.getElementById('preview-autoplay');

let activePreviewIdx = 0;
let autoplayTimer = null;

function stopAutoplay() {
  if (autoplayTimer) {
    window.clearInterval(autoplayTimer);
    autoplayTimer = null;
  }
  if (previewAutoplay) {
    previewAutoplay.setAttribute('aria-pressed', 'false');
    previewAutoplay.textContent = 'Putar Pratinjau';
  }
}

function showPreview(nextIdx, animateSwap = true) {
  const count = PREVIEW_ITEMS.length;
  activePreviewIdx = ((nextIdx % count) + count) % count;
  const item = PREVIEW_ITEMS[activePreviewIdx];

  previewTabs.forEach((btn, idx) => {
    btn.setAttribute('aria-selected', String(idx === activePreviewIdx));
  });

  if (previewViewport && animateSwap && !reduce) {
    previewViewport.classList.remove('is-swapping');
    void previewViewport.offsetWidth;
    previewViewport.classList.add('is-swapping');
  }

  if (previewImg) {
    previewImg.setAttribute('src', item.src);
    previewImg.setAttribute('alt', item.alt);
  }
  if (previewFrameLabel) previewFrameLabel.textContent = `jilid-workspace.vercel.app · ${item.tab}`;
  if (previewTag) previewTag.textContent = item.tag;
  if (previewTitle) previewTitle.textContent = item.title;
  if (previewDesc) previewDesc.textContent = item.desc;
  if (previewBullets) {
    previewBullets.innerHTML = item.bullets.map((b) => `<li>${b}</li>`).join('');
  }
}

if (previewTabs.length === PREVIEW_ITEMS.length) {
  previewTabs.forEach((tabBtn, idx) => {
    tabBtn.addEventListener('click', () => {
      stopAutoplay();
      showPreview(idx, true);
    });
    tabBtn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stopAutoplay();
        const next = (idx + 1) % PREVIEW_ITEMS.length;
        showPreview(next, true);
        previewTabs[next].focus();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stopAutoplay();
        const prev = (idx - 1 + PREVIEW_ITEMS.length) % PREVIEW_ITEMS.length;
        showPreview(prev, true);
        previewTabs[prev].focus();
      }
    });
  });

  if (previewPrev) {
    previewPrev.addEventListener('click', () => {
      stopAutoplay();
      showPreview(activePreviewIdx - 1, true);
    });
  }

  if (previewNext) {
    previewNext.addEventListener('click', () => {
      stopAutoplay();
      showPreview(activePreviewIdx + 1, true);
    });
  }

  if (previewAutoplay) {
    previewAutoplay.addEventListener('click', () => {
      if (autoplayTimer) {
        stopAutoplay();
        return;
      }
      if (reduce) {
        showPreview(activePreviewIdx + 1, false);
        return;
      }
      previewAutoplay.setAttribute('aria-pressed', 'true');
      previewAutoplay.textContent = 'Jeda Pratinjau';
      autoplayTimer = window.setInterval(() => {
        showPreview(activePreviewIdx + 1, true);
      }, 4500);
    });
  }
}


// 9. Hydrate latest GitHub release tag and asset sizes quietly
(async () => {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(REPO_API, { signal: controller.signal });
    if (!res.ok) return;
    const release = await res.json();
    if (release && typeof release.tag_name === 'string') {
      document.querySelectorAll('[data-release-version]').forEach((el) => {
        el.textContent = `Versi ${release.tag_name}`;
      });
    }
    if (release && Array.isArray(release.assets)) {
      for (const asset of release.assets) {
        if (!asset || !asset.name || !asset.size) continue;
        const label = `${(asset.size / 1048576).toFixed(1)} MB`;
        document
          .querySelectorAll(`[data-asset-size="${asset.name}"]`)
          .forEach((el) => {
            el.textContent = label;
          });
      }
    }
  } catch {
    // Tetap pakai teks fallback saat API GitHub belum tersedia atau offline.
  } finally {
    window.clearTimeout(timer);
  }
})();
