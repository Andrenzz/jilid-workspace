import React, { useEffect, useRef, useState } from 'react';
import {
  applySwUpdateAndReload,
  checkForSwUpdate,
  CLIENT_APP_VERSION,
  CLIENT_BUILD_NUMBER,
  hasNewerUpdate,
} from '../lib/appVersion';
import {
  getInstalledNativeInfo,
  isAndroidNativeUpdaterAvailable,
  isElectronNativeUpdaterAvailable,
  needsNativeBinaryUpdate,
  startNativeInAppUpdate,
  type InstalledNativeInfo,
  type UpdateDownloadProgress,
} from '../lib/nativeUpdater';
import { fetchAppVersion } from '../lib/syncClient';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';
import { sendWelcomeEmail } from '../lib/welcomeEmail';
import type { AppVersionInfo } from '../types/workspace';
import { CloseIcon } from './Icons';

interface UpdateModalProps {
  open: boolean;
  onClose: () => void;
  serverUrl: string;
  userEmail?: string;
  userName?: string;
}

function formatMb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  open,
  onClose,
  serverUrl,
  userEmail,
  userName,
}) => {
  const [remoteInfo, setRemoteInfo] = useState<AppVersionInfo | null>(null);
  const [hasWaitingSw, setHasWaitingSw] = useState(false);
  const [installedNative, setInstalledNative] = useState<InstalledNativeInfo>({
    platform: 'web',
    versionName: CLIENT_APP_VERSION,
    versionCode: CLIENT_BUILD_NUMBER,
    canInstall: true,
  });
  const [checking, setChecking] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<UpdateDownloadProgress | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  useModalFocusTrap(open, dialogRef, onClose, closeBtnRef);

  const runCheck = async () => {
    setChecking(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const [info, swState, nativeInfo] = await Promise.all([
        fetchAppVersion(serverUrl),
        checkForSwUpdate(),
        getInstalledNativeInfo(),
      ]);
      setRemoteInfo(info);
      setHasWaitingSw(swState.hasWaitingSw);
      setInstalledNative(nativeInfo);

      const webUpdate = hasNewerUpdate(info) || swState.hasWaitingSw;
      const nativeUpdate = needsNativeBinaryUpdate(info, nativeInfo);

      if (nativeUpdate) {
        setStatusMsg(
          `Pembaruan aplikasi ${nativeInfo.platform === 'android' ? 'Android APK' : 'Windows Desktop'} v${info.version} tersedia. Unduh dan pasang langsung dari dalam aplikasi tanpa hapus data.`
        );
      } else if (webUpdate) {
        setStatusMsg(
          `Pembaruan versi ${info.version} (build ${info.buildNumber}) tersedia. Klik Perbarui Sekarang untuk menerapkannya tanpa menghapus data.`
        );
      } else {
        setStatusMsg(`Aplikasi sudah berada di versi terbaru (v${CLIENT_APP_VERSION}).`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memeriksa pembaruan ke server.');
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setProgress(null);
    runCheck();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, serverUrl]);

  if (!open) return null;

  const isWebUpdateAvailable = hasNewerUpdate(remoteInfo) || hasWaitingSw;
  const isNativeUpdateAvailable = needsNativeBinaryUpdate(remoteInfo, installedNative);
  const canAndroidNative = isAndroidNativeUpdaterAvailable() && Boolean(remoteInfo?.apkUrl);
  const canElectronNative = isElectronNativeUpdaterAvailable() && Boolean(remoteInfo?.desktopUrl);

  const handleNativeInstall = async () => {
    if (!remoteInfo) return;
    setDownloading(true);
    setErrorMsg('');
    setProgress({ percent: 0, downloadedBytes: 0, totalBytes: 0 });
    setStatusMsg('Mengunduh berkas pembaruan di dalam aplikasi...');
    try {
      const res = await startNativeInAppUpdate(remoteInfo, (p) => {
        setProgress(p);
      });
      if (res.status === 'permission_required') {
        setStatusMsg(
          res.message ||
            'Aktifkan izin pemasangan aplikasi lalu ketuk Unduh & Pasang lagi.'
        );
      } else {
        setStatusMsg(
          installedNative.platform === 'android'
            ? 'Unduhan selesai. Ketuk Perbarui pada jendela sistem Android tanpa menghapus aplikasi.'
            : 'Installer pembaruan dijalankan dan aplikasi akan menutup otomatis untuk menyelesaikan instalasi.'
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunduh pembaruan aplikasi.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-modal-title"
      >
        <div className="modal-head">
          <div>
            <h2 id="update-modal-title">
              {isNativeUpdateAvailable ? 'Pengumuman Pembaruan Aplikasi' : 'Pembaruan Langsung Aplikasi'}
            </h2>
            <p className="modal-sub">
              Perbarui versi web secara otomatis (OTA), atau unduh dan pasang pembaruan APK
              Android serta Windows Desktop langsung dari dalam aplikasi.
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Tutup jendela pembaruan"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="modal-form">
          {isNativeUpdateAvailable && remoteInfo && (
            <div role="alert" className="alert-box alert-box--ok">
              <strong>Pengumuman Pembaruan APK v{remoteInfo.version}:</strong> {remoteInfo.changelog}{' '}
              Ketuk tombol Unduh & Pasang di bawah untuk memperbarui langsung tanpa menghapus
              data.
            </div>
          )}

          {installedNative.platform === 'android' &&
            installedNative.versionCode > 0 &&
            installedNative.versionCode < 104 && (
              <div className="alert-box alert-box--err">
                Pembaruan kali ini mengganti tanda tangan resmi APK agar semua rilis berikutnya bisa
                diperbarui otomatis tanpa bentrok. Hapus instalan APK lama sekali saja terlebih
                dahulu sebelum memasang APK v1.7.2 (data tersimpan aman di akun sinkronisasi Anda).
              </div>
            )}

          <div className="account-box">
            <strong>
              Versi terpasang: v{CLIENT_APP_VERSION} (build {CLIENT_BUILD_NUMBER})
            </strong>
            {installedNative.platform !== 'web' && (
              <span className="account-sub">
                Runtime {installedNative.platform === 'android' ? 'Android APK' : 'Windows Desktop'}:
                {' '}v{installedNative.versionName}
                {installedNative.versionCode > 0 ? ` (build ${installedNative.versionCode})` : ''}
              </span>
            )}
            {remoteInfo ? (
              <>
                <span className="account-sub">
                  Versi server: v{remoteInfo.version} (build {remoteInfo.buildNumber}) | Rilis:{' '}
                  {remoteInfo.releaseDate}
                </span>
                <span style={{ fontSize: '0.85rem' }}>Catatan rilis: {remoteInfo.changelog}</span>
              </>
            ) : (
              <span className="account-sub">Menunggu informasi versi dari server...</span>
            )}
          </div>

          {progress && (
            <div className="account-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                <strong>Mengunduh pembaruan...</strong>
                <span>
                  {progress.percent}%
                  {progress.totalBytes > 0
                    ? ` (${formatMb(progress.downloadedBytes)} / ${formatMb(progress.totalBytes)} MB)`
                    : progress.downloadedBytes > 0
                    ? ` (${formatMb(progress.downloadedBytes)} MB)`
                    : ''}
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress.percent}
                style={{
                  width: '100%',
                  height: 8,
                  borderRadius: 999,
                  backgroundColor: 'var(--border)',
                  overflow: 'hidden',
                  marginTop: 6,
                }}
              >
                <div
                  style={{
                    width: `${progress.percent}%`,
                    height: '100%',
                    backgroundColor: 'var(--accent)',
                    transition: 'width 160ms ease',
                  }}
                />
              </div>
            </div>
          )}

          {statusMsg && (
            <div role="status" className="alert-box alert-box--ok">
              {statusMsg}
            </div>
          )}

          {errorMsg && (
            <div role="alert" className="alert-box alert-box--err">
              {errorMsg}
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {canAndroidNative && (
              <button
                type="button"
                className={`btn ${isNativeUpdateAvailable ? 'btn-primary' : ''}`}
                disabled={downloading}
                onClick={handleNativeInstall}
              >
                {downloading ? 'Mengunduh APK...' : 'Unduh & Pasang APK Otomatis'}
              </button>
            )}

            {canElectronNative && (
              <button
                type="button"
                className={`btn ${isNativeUpdateAvailable ? 'btn-primary' : ''}`}
                disabled={downloading}
                onClick={handleNativeInstall}
              >
                {downloading ? 'Mengunduh Installer...' : 'Unduh & Pasang Update Windows'}
              </button>
            )}

            <button
              type="button"
              className={`btn ${!isNativeUpdateAvailable ? 'btn-primary' : ''}`}
              disabled={downloading}
              onClick={() => applySwUpdateAndReload()}
            >
              {isWebUpdateAvailable
                ? 'Perbarui Sekarang (OTA Web)'
                : 'Muat Ulang Cache Terbaru'}
            </button>

            <button type="button" className="btn" disabled={checking || downloading} onClick={runCheck}>
              {checking ? 'Memeriksa...' : 'Cek Pembaruan Sekarang'}
            </button>

            {userEmail && (
              <button
                type="button"
                className="btn"
                disabled={checking || downloading}
                onClick={async () => {
                  setStatusMsg('Mengirim ringkasan pembaruan ke email Anda...');
                  setErrorMsg('');
                  const res = await sendWelcomeEmail({
                    email: userEmail,
                    name: userName || userEmail.split('@')[0],
                    type: 'release_update',
                    version: remoteInfo?.version || CLIENT_APP_VERSION,
                    highlights: [
                      remoteInfo?.changelog ||
                        'Pusat Notifikasi Lonceng, Perbaikan Bot WA & Alarm Android, Tabel/Checklist Mode Baca, Exit Popup Animasi & 60fps Smooth Scroll.',
                    ],
                    apkUrl: remoteInfo?.apkUrl,
                    desktopUrl: remoteInfo?.desktopUrl,
                  });
                  if (res.sent) {
                    setStatusMsg(`Ringkasan pembaruan dikirim ke ${userEmail} lewat Resend.`);
                  } else {
                    setErrorMsg(
                      res.reason ||
                        'Email belum dapat dikirim saat ini (periksa konfigurasi domain/Resend).'
                    );
                  }
                }}
              >
                Kirim Info Update ke Email
              </button>
            )}

            {remoteInfo?.apkUrl && !canAndroidNative && (
              <a
                href={remoteInfo.apkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn"
              >
                Unduh Rilis APK
              </a>
            )}

            {remoteInfo?.desktopUrl && !canElectronNative && (
              <a
                href={remoteInfo.desktopUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn"
              >
                Unduh Rilis Desktop
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
