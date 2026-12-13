import React, { useEffect, useRef, useState } from 'react';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';
import type { Sheet } from '../types/workspace';
import { CloseIcon } from './Icons';

interface FocusTimerModalProps {
  open: boolean;
  activeSheet: Sheet | null;
  zenMode: boolean;
  onToggleZenMode: () => void;
  onRecordMinutes: (minutes: number) => void;
  onClose: () => void;
}

function countSheetWords(sheet: Sheet | null): number {
  if (!sheet) return 0;
  return sheet.blocks
    .map((b) => b.content.trim())
    .filter(Boolean)
    .join(' ')
    .split(/\s+/)
    .filter(Boolean).length;
}

export const FocusTimerModal: React.FC<FocusTimerModalProps> = ({
  open,
  activeSheet,
  zenMode,
  onToggleZenMode,
  onRecordMinutes,
  onClose,
}) => {
  const [durationMinutes, setDurationMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [wordGoal, setWordGoal] = useState(150);
  const [startWords, setStartWords] = useState(() => countSheetWords(activeSheet));
  const [completedNote, setCompletedNote] = useState('');

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  useModalFocusTrap(open, dialogRef, onClose, closeBtnRef);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setRunning(false);
          onRecordMinutes(durationMinutes);
          setCompletedNote(`Sesi fokus ${durationMinutes} menit selesai dan tercatat.`);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, durationMinutes, onRecordMinutes]);

  if (!open) return null;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const currentWords = countSheetWords(activeSheet);
  const wordsDelta = Math.max(0, currentWords - startWords);

  const selectPreset = (m: number) => {
    setRunning(false);
    setDurationMinutes(m);
    setSecondsLeft(m * 60);
    setCompletedNote('');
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
        aria-labelledby="focus-modal-title"
      >
        <div className="modal-head">
          <h2 id="focus-modal-title">Timer Fokus & Mode Sunyi</h2>
          <button
            ref={closeBtnRef}
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Tutup timer fokus"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="focus-clock" aria-live="off">
          <span className="focus-clock-digits">
            {mins}:{secs}
          </span>
          <span className="focus-clock-meta">
            {activeSheet
              ? `Lembar: ${activeSheet.title || 'Tanpa Judul'} (${activeSheet.focusMinutes || 0} menit tercatat)`
              : 'Belum ada lembar aktif'}
          </span>
        </div>

        <div className="focus-presets" role="group" aria-label="Pilih durasi sesi">
          <button type="button" className="btn btn-sm" onClick={() => selectPreset(25)}>
            25m Fokus
          </button>
          <button type="button" className="btn btn-sm" onClick={() => selectPreset(15)}>
            15m Sprint
          </button>
          <button type="button" className="btn btn-sm" onClick={() => selectPreset(5)}>
            5m Istirahat
          </button>
        </div>

        <div className="tpl-controls" style={{ marginTop: 12 }}>
          <div className="field-group">
            <label htmlFor="focus-custom-min">Durasi Kustom (Menit)</label>
            <input
              id="focus-custom-min"
              type="number"
              min={1}
              max={180}
              className="field-control"
              value={durationMinutes}
              onChange={(e) => {
                const val = Math.max(1, Math.min(180, Number(e.target.value) || 1));
                selectPreset(val);
              }}
            />
          </div>

          <div className="field-group">
            <label htmlFor="focus-word-goal">Target Tambahan Kata</label>
            <input
              id="focus-word-goal"
              type="number"
              min={0}
              max={10000}
              className="field-control"
              value={wordGoal}
              onChange={(e) => setWordGoal(Math.max(0, Number(e.target.value) || 0))}
            />
          </div>
        </div>

        {activeSheet && wordGoal > 0 && (
          <div className="todo-summary" style={{ marginTop: 12, marginBottom: 0 }}>
            <span>Progres kata sesi ini</span>
            <strong>
              +{wordsDelta} dari {wordGoal} kata
            </strong>
          </div>
        )}

        {completedNote && (
          <div role="status" className="alert-box alert-box--ok" style={{ marginTop: 12 }}>
            {completedNote}
          </div>
        )}

        <div className="focus-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              if (!running && secondsLeft === durationMinutes * 60) {
                setStartWords(countSheetWords(activeSheet));
              }
              setCompletedNote('');
              setRunning((v) => !v);
            }}
          >
            {running ? 'Jeda Timer' : 'Mulai Timer'}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setRunning(false);
              setSecondsLeft(durationMinutes * 60);
              setStartWords(countSheetWords(activeSheet));
              setCompletedNote('');
            }}
          >
            Reset
          </button>
          <button
            type="button"
            className={`btn ${zenMode ? 'btn-primary' : ''}`}
            aria-pressed={zenMode}
            onClick={onToggleZenMode}
          >
            {zenMode ? 'Keluar Mode Sunyi' : 'Mode Sunyi'}
          </button>
        </div>
      </div>
    </div>
  );
};
