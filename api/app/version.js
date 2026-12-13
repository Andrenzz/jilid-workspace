import fs from 'node:fs';
import path from 'node:path';

export default function handler(req, res) {
  let version = '1.3.0';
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
    buildNumber: Number(process.env.JILID_BUILD_NUMBER || 3),
    releaseDate: process.env.JILID_RELEASE_DATE || '2026-12-13',
    changelog:
      process.env.JILID_RELEASE_NOTES ||
      'Sinkronisasi cloud Supabase (Postgres + Realtime + Login Google), pembaruan langsung tanpa hapus aplikasi, dan WhatsApp Bot.',
    apkUrl: process.env.JILID_APK_URL || '',
    desktopUrl: process.env.JILID_DESKTOP_URL || '',
    otaWebSupported: true,
  });
}
