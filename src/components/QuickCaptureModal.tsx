import React, { useEffect, useRef, useState } from 'react';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';
import type { BlockType, Sheet } from '../types/workspace';
import { CloseIcon } from './Icons';

interface QuickCaptureModalProps {
  open: boolean;
  activeSheet: Sheet | null;
  onCapture: (payload: {
    text: string;
    target: 'inbox' | 'active';
    blockType: BlockType;
  }) => void;
  onClose: () => void;
}

interface SpeechRecLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const QuickCaptureModal: React.FC<QuickCaptureModalProps> = ({
  open,
  activeSheet,
  onCapture,
  onClose,
}) => {
  const [text, setText] = useState('');
  const [target, setTarget] = useState<'inbox' | 'active'>('inbox');
  const [blockType, setBlockType] = useState<BlockType>('paragraph');
  const [listening, setListening] = useState(false);
  const [speechNotice, setSpeechNotice] = useState('');

  const dialogRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecLike | null>(null);
  useModalFocusTrap(open, dialogRef, onClose, textareaRef);

  const SpeechCtor =
    typeof window !== 'undefined'
      ? ((window as unknown as Record<string, unknown>).SpeechRecognition ||
          (window as unknown as Record<string, unknown>).webkitSpeechRecognition)
      : null;

  useEffect(() => {
    if (!open && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
    }
  }, [open]);

  if (!open) return null;

  const toggleVoice = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    if (typeof SpeechCtor !== 'function') {
      setSpeechNotice('Browser atau perangkat ini belum mendukung pengenalan suara Web Speech.');
      return;
    }

    const rec = new (SpeechCtor as new () => SpeechRecLike)();
    rec.lang = 'id-ID';
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (ev) => {
      const pieces: string[] = [];
      for (let i = 0; i < ev.results.length; i += 1) {
        const res = ev.results[i][0];
        if (res?.transcript) pieces.push(res.transcript.trim());
      }
      if (pieces.length > 0) {
        setText((prev) => (prev ? `${prev} ${pieces[pieces.length - 1]}` : pieces[pieces.length - 1]));
      }
    };
    rec.onerror = () => {
      setListening(false);
      setSpeechNotice('Mikrofon tidak dapat diakses atau izin suara ditolak.');
    };
    rec.onend = () => {
      setListening(false);
    };
    recognitionRef.current = rec;
    setSpeechNotice('');
    setListening(true);
    rec.start();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    onCapture({ text: clean, target, blockType });
    setText('');
    onClose();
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
        aria-labelledby="capture-modal-title"
      >
        <div className="modal-head">
          <div>
            <h2 id="capture-modal-title">Tangkap Cepat & Dikte Suara</h2>
            <p className="modal-sub">
              Catat ide atau tugas dalam hitungan detik ke Kotak Masuk atau lembar yang sedang dibuka.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Tutup tangkap cepat"
          >
            <CloseIcon />
          </button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="tpl-controls">
            <div className="field-group">
              <label htmlFor="capture-target">Simpan Ke</label>
              <select
                id="capture-target"
                className="field-control"
                value={target}
                onChange={(e) => setTarget(e.target.value as 'inbox' | 'active')}
              >
                <option value="inbox">Kotak Masuk Cepat</option>
                {activeSheet && !activeSheet.locked && (
                  <option value="active">Lembar Aktif ({activeSheet.title || 'Tanpa Judul'})</option>
                )}
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="capture-type">Bentuk Blok</label>
              <select
                id="capture-type"
                className="field-control"
                value={blockType}
                onChange={(e) => setBlockType(e.target.value as BlockType)}
              >
                <option value="paragraph">Paragraf</option>
                <option value="todo">Daftar Tugas</option>
                <option value="callout">Kotak Sorotan</option>
                <option value="bullet">Daftar Poin</option>
              </select>
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="capture-textarea">Catatan Cepat</label>
            <textarea
              ref={textareaRef}
              id="capture-textarea"
              rows={4}
              className="field-control"
              value={text}
              placeholder="Tulis ide, link, atau tugas cepat di sini..."
              required
              onChange={(e) => setText(e.target.value)}
            />
          </div>

          {speechNotice && (
            <div role="status" className="alert-box alert-box--err">
              {speechNotice}
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary">
              Simpan Catatan
            </button>
            <button
              type="button"
              className={`btn ${listening ? 'btn-danger' : ''}`}
              aria-pressed={listening}
              onClick={toggleVoice}
            >
              {listening ? 'Hentikan Dikte Suara' : 'Dikte Suara (id-ID)'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
