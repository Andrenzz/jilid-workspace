import fs from 'node:fs';
import path from 'node:path';

export default function handler(req, res) {
  let version = '1.5.0';
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf-8'));
    if (pkg.version) version = pkg.version;
  } catch {
    // Keep fallback version string.
  }

  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.status(200).json({
    ok: true,
    version: process.env.JILID_APP_VERSION || version,
    buildNumber: Number(process.env.JILID_BUILD_NUMBER || 5),
    releaseDate: process.env.JILID_RELEASE_DATE || '2026-12-13',
    changelog:
      process.env.JILID_RELEASE_NOTES ||
      'Beranda studio baru dengan Fitur Cepat AI untuk pengingat jadwal, layar masuk/daftar awal, dan tutorial nomor WhatsApp.',
    apkUrl:
      process.env.JILID_APK_URL ||
      'https://github.com/Andrenzz/jilid-workspace/releases/latest/download/Jilid-Android.apk',
    desktopUrl:
      process.env.JILID_DESKTOP_URL ||
      'https://github.com/Andrenzz/jilid-workspace/releases/latest/download/Jilid-Setup-Windows.exe',
    otaWebSupported: true,
  });
}
