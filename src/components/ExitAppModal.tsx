import React, { useRef } from 'react';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';
import { JilidMark } from './Icons';

interface ExitAppModalProps {
  open: boolean;
  savedCount: number;
  onStay: () => void;
  onExit: () => void;
}

export const ExitAppModal: React.FC<ExitAppModalProps> = ({
  open,
  savedCount,
  onStay,
  onExit,
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const stayBtnRef = useRef<HTMLButtonElement>(null);
  useModalFocusTrap(open, dialogRef, onStay, stayBtnRef);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop exit-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onStay();
      }}
    >
      <div
        ref={dialogRef}
        className="modal-card exit-modal-card"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="exit-app-title"
      >
        <div className="exit-emblem-stage" aria-hidden="true">
          <div className="exit-emblem-ring" />
          <div className="exit-emblem-ring is-second" />
          <div className="exit-emblem-core">
            <JilidMark size={34} />
          </div>
        </div>

        <h2 id="exit-app-title" className="exit-modal-title">
          Apakah Anda yakin ingin keluar?
        </h2>
        <p className="exit-modal-sub">
          Semua {savedCount} lembar catatan dan pengingat Anda sudah tersimpan aman di ruang kerja
          Jilid.
        </p>

        <div className="exit-modal-actions">
          <button
            ref={stayBtnRef}
            type="button"
            className="btn btn-primary exit-btn-stay"
            onClick={onStay}
          >
            Tetap di Jilid
          </button>
          <button
            type="button"
            className="btn exit-btn-leave"
            onClick={onExit}
          >
            Keluar Aplikasi
          </button>
        </div>
      </div>
    </div>
  );
};
