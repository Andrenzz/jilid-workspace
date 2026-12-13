import React, { useRef, useState } from 'react';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';
import { CloseIcon } from './Icons';

interface SheetLockViewProps {
  title: string;
  onUnlock: (passphrase: string) => Promise<void>;
}

export const SheetLockView: React.FC<SheetLockViewProps> = ({ title, onUnlock }) => {
  const [passphrase, setPassphrase] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setBusy(true);
    try {
      await onUnlock(passphrase);
      setPassphrase('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuka kunci lembar.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="empty-studio" aria-labelledby="locked-sheet-title">
      <h1 id="locked-sheet-title">{title || 'Lembar Terkunci'}</h1>
      <p>
        Isi lembar ini dienkripsi di perangkat dengan AES-GCM 256-bit. Server sinkronisasi hanya
        menyimpan data terenkripsi dan tidak memiliki kunci Anda.
      </p>

      <form className="modal-form" onSubmit={handleSubmit}>
        <div className="field-group">
          <label htmlFor="unlock-passphrase">PIN atau Frasa Sandi Lembar</label>
          <input
            id="unlock-passphrase"
            type="password"
            className="field-control"
            value={passphrase}
            placeholder="Masukkan PIN atau frasa sandi..."
            required
            onChange={(e) => setPassphrase(e.target.value)}
          />
        </div>

        {errorMsg && (
          <div role="alert" className="alert-box alert-box--err">
            {errorMsg}
          </div>
        )}

        <div>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Membuka kunci...' : 'Buka Kunci Lembar'}
          </button>
        </div>
      </form>
    </section>
  );
};

interface LockSetupModalProps {
  open: boolean;
  isCurrentlyEncrypted: boolean;
  onClose: () => void;
  onEncryptWithPassphrase: (passphrase: string) => Promise<void>;
  onRemoveLock: () => Promise<void>;
}

export const LockSetupModal: React.FC<LockSetupModalProps> = ({
  open,
  isCurrentlyEncrypted,
  onClose,
  onEncryptWithPassphrase,
  onRemoveLock,
}) => {
  const [passphrase, setPassphrase] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  useModalFocusTrap(open, dialogRef, onClose, inputRef);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (passphrase.trim().length < 4) {
      setErrorMsg('PIN atau frasa sandi minimal 4 karakter.');
      return;
    }
    if (passphrase !== confirm) {
      setErrorMsg('Konfirmasi frasa sandi tidak sama.');
      return;
    }
    setBusy(true);
    try {
      await onEncryptWithPassphrase(passphrase);
      setPassphrase('');
      setConfirm('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengenkripsi lembar.');
    } finally {
      setBusy(false);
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
        aria-labelledby="lock-modal-title"
      >
        <div className="modal-head">
          <div>
            <h2 id="lock-modal-title">Kunci Privasi Lembar (AES-GCM)</h2>
            <p className="modal-sub">
              Jika kunci ini hilang atau lupa, isi lembar tidak dapat dipulihkan oleh siapa pun.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Tutup pengaturan kunci"
          >
            <CloseIcon />
          </button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="field-group">
            <label htmlFor="lock-pass-1">PIN atau Frasa Sandi Baru (min. 4 karakter)</label>
            <input
              ref={inputRef}
              id="lock-pass-1"
              type="password"
              className="field-control"
              value={passphrase}
              required
              minLength={4}
              onChange={(e) => setPassphrase(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label htmlFor="lock-pass-2">Ulangi PIN atau Frasa Sandi</label>
            <input
              id="lock-pass-2"
              type="password"
              className="field-control"
              value={confirm}
              required
              minLength={4}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </div>

          {errorMsg && (
            <div role="alert" className="alert-box alert-box--err">
              {errorMsg}
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Mengenkripsi...' : 'Kunci Lembar Sekarang'}
            </button>
            {isCurrentlyEncrypted && (
              <button
                type="button"
                className="btn btn-danger"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await onRemoveLock();
                  setBusy(false);
                  onClose();
                }}
              >
                Cabut Kunci Permanen
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
