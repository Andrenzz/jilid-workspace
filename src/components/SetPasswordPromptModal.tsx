import React, { useEffect, useRef, useState } from 'react';
import { t } from '../lib/i18n';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';
import type { AppLanguage } from '../types/workspace';
import { CloseIcon, LockIcon } from './Icons';

interface SetPasswordPromptModalProps {
  open: boolean;
  userEmail: string;
  isGoogleOnly: boolean;
  language: AppLanguage;
  onSavePassword: (newPassword: string) => Promise<void>;
  onSkip: () => void;
  onClose: () => void;
}

export const SetPasswordPromptModal: React.FC<SetPasswordPromptModalProps> = ({
  open,
  userEmail,
  isGoogleOnly,
  language,
  onSavePassword,
  onSkip,
  onClose,
}) => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  useModalFocusTrap(open, dialogRef, onClose, inputRef);

  useEffect(() => {
    if (!open) {
      setPassword('');
      setConfirmPassword('');
      setErrorMsg('');
    }
  }, [open]);

  if (!open) return null;

  const isEn = language === 'en';
  const title = isGoogleOnly
    ? isEn
      ? 'Set Password for Email Sign-In'
      : 'Buat Kata Sandi untuk Login Email'
    : t(language, 'setChangePasswordBtn');

  const desc = isGoogleOnly
    ? isEn
      ? `Google does not share your Gmail password with third-party apps for security. Set a Jilid password for ${userEmail} so you can sign in anytime using either Google or Email + Password on the exact same account.`
      : `Demi keamanan, Google tidak membagikan kata sandi akun Gmail Anda ke aplikasi pihak ketiga. Buat kata sandi Jilid untuk ${userEmail} agar nanti bisa masuk memakai Google maupun Email + Kata Sandi ke akun dan catatan yang sama.`
    : isEn
    ? `Update your Jilid sign-in password for ${userEmail}.`
    : `Atur atau perbarui kata sandi masuk Jilid untuk ${userEmail}.`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (password.length < 6) {
      setErrorMsg(isEn ? 'Password must be at least 6 characters.' : 'Kata sandi minimal 6 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg(
        isEn ? 'Password confirmation does not match.' : 'Konfirmasi kata sandi tidak cocok.'
      );
      return;
    }
    setBusy(true);
    try {
      await onSavePassword(password);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan kata sandi.');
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
        aria-labelledby="set-pw-modal-title"
      >
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <LockIcon size={20} />
            <div>
              <h2 id="set-pw-modal-title">{title}</h2>
              <p className="modal-sub">{desc}</p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Tutup'}
          >
            <CloseIcon />
          </button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="field-group">
            <label htmlFor="set-pw-new">
              {isEn ? 'New Password (min. 6 characters)' : 'Kata Sandi Baru (min. 6 karakter)'}
            </label>
            <input
              ref={inputRef}
              id="set-pw-new"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              className="field-control"
              value={password}
              placeholder={isEn ? 'Enter new password' : 'Ketik kata sandi baru'}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label htmlFor="set-pw-confirm">
              {isEn ? 'Confirm Password' : 'Ulangi Kata Sandi'}
            </label>
            <input
              id="set-pw-confirm"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              className="field-control"
              value={confirmPassword}
              placeholder={isEn ? 'Repeat new password' : 'Ketik ulang kata sandi'}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          {errorMsg && (
            <div role="alert" className="alert-box alert-box--err">
              {errorMsg}
            </div>
          )}

          <div className="onboarding-footer">
            <button type="button" className="btn btn-sm" onClick={onSkip}>
              {isEn ? 'Later' : 'Nanti Saja'}
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy
                ? t(language, 'processingLabel')
                : isEn
                ? 'Save Email Password'
                : 'Simpan Kata Sandi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
