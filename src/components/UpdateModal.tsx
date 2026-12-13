import React, { useEffect, useRef, useState } from 'react';
import {
  applySwUpdateAndReload,
  checkForSwUpdate,
  CLIENT_APP_VERSION,
  CLIENT_BUILD_NUMBER,
  hasNewerUpdate,
} from '../lib/appVersion';
import { fetchAppVersion } from '../lib/syncClient';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';
import type { AppVersionInfo } from '../types/workspace';
import { CloseIcon } from './Icons';

interface UpdateModalProps {
  open: boolean;
  onClose: () => void;
  serverUrl: string;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({ open, onClose, serverUrl }) => {
  const [remoteInfo, setRemoteInfo] = useState<AppVersionInfo | null>(null);
  const [hasWaitingSw, setHasWaitingSw] = useState(false);
  const [checking, setChecking] = useState(false);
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
      const [info, swState] = await Promise.all([
        fetchAppVersion(serverUrl),
        checkForSwUpdate(),
      ]);
      setRemoteInfo(info);
      setHasWaitingSw(swState.hasWaitingSw);
      if (hasNewerUpdate(info) || swState.hasWaitingSw) {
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
    runCheck();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, serverUrl]);

  if (!open) return null;

  const isUpdateAvailable = hasNewerUpdate(remoteInfo) || hasWaitingSw;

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
            <h2 id="update-modal-title">Pembaruan Langsung Aplikasi</h2>
            <p className="modal-sub">
              Perbarui versi web, aplikasi Desktop, dan APK Android langsung tanpa menghapus data
              lokal.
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
          <div className="account-box">
            <strong>
              Versi terpasang: v{CLIENT_APP_VERSION} (build {CLIENT_BUILD_NUMBER})
            </strong>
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
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => applySwUpdateAndReload()}
            >
              {isUpdateAvailable
                ? 'Perbarui Sekarang (Tanpa Hapus Aplikasi)'
                : 'Muat Ulang Cache Terbaru'}
            </button>

            <button type="button" className="btn" disabled={checking} onClick={runCheck}>
              {checking ? 'Memeriksa...' : 'Cek Pembaruan Sekarang'}
            </button>

            {remoteInfo?.apkUrl && (
              <a
                href={remoteInfo.apkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn"
              >
                Unduh Rilis APK
              </a>
            )}

            {remoteInfo?.desktopUrl && (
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
