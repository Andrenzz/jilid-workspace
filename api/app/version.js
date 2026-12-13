import fs from 'node:fs';
import path from 'node:path';

function readVersionJson() {
  const candidates = [
    new URL('../../public/version.json', import.meta.url),
    path.join(process.cwd(), 'public', 'version.json'),
  ];
  for (const target of candidates) {
    try {
      const parsed = JSON.parse(fs.readFileSync(target, 'utf-8'));
      if (parsed && parsed.version) {
        return parsed;
      }
    } catch {
      // Try next location.
    }
  }
  return {};
}

export default function handler(req, res) {
  const baseInfo = readVersionJson();
  let pkgVersion = '';
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf-8'));
    if (pkg.version) pkgVersion = pkg.version;
  } catch {
    // Keep fallback version string.
  }

  const version = process.env.JILID_APP_VERSION || baseInfo.version || pkgVersion || '1.7.2';
  const buildNumber = Number(process.env.JILID_BUILD_NUMBER || baseInfo.buildNumber || 104);
  const nativeApkBuild = Number(
    process.env.JILID_NATIVE_APK_BUILD || baseInfo.nativeApkBuild || buildNumber
  );

  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.status(200).json({
    ok: true,
    version,
    buildNumber,
    nativeApkBuild,
    releaseDate: process.env.JILID_RELEASE_DATE || baseInfo.releaseDate || '2026-12-14',
    changelog:
      process.env.JILID_RELEASE_NOTES ||
      baseInfo.changelog ||
      'Pembaruan resmi Jilid dengan sinkronisasi otomatis.',
    apkUrl:
      process.env.JILID_APK_URL ||
      baseInfo.apkUrl ||
      'https://github.com/Andrenzz/jilid-workspace/releases/latest/download/Jilid-Android.apk',
    desktopUrl:
      process.env.JILID_DESKTOP_URL ||
      baseInfo.desktopUrl ||
      'https://github.com/Andrenzz/jilid-workspace/releases/latest/download/Jilid-Setup-Windows.exe',
    otaWebSupported: baseInfo.otaWebSupported ?? true,
  });
}
