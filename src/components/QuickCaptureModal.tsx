import React, { useEffect, useRef, useState } from 'react';
import { getLanguageLocale } from '../lib/i18n';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';
import {
  ensureBrowserMicPermission,
  getSpeechRecognitionCtor,
  isNativeVoicePlatform,
  startNativeDictation,
  translateSpeechError,
  type SpeechRecLike,
} from '../lib/voiceDictation';
import type { AppLanguage, BlockType, Sheet } from '../types/workspace';
import { CloseIcon, MicIcon } from './Icons';

interface QuickCaptureModalProps {
  open: boolean;
  language?: AppLanguage;
  activeSheet: Sheet | null;
  onCapture: (payload: {
    text: string;
    target: 'inbox' | 'active';
    blockType: BlockType;
  }) => void;
  onClose: () => void;
}

export const QuickCaptureModal: React.FC<QuickCaptureModalProps> = ({
  open,
  language = 'id',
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

  const locale = getLanguageLocale(language);

  useEffect(() => {
    if (!open && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
    }
  }, [open]);

  if (!open) return null;

  const appendTranscript = (piece: string) => {
    const clean = piece.trim();
    if (!clean) return;
    setText((prev) => (prev ? `${prev} ${clean}` : clean));
  };

  const toggleVoice = async () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    if (isNativeVoicePlatform()) {
      setSpeechNotice('');
      setListening(true);
      try {
        const spoken = await startNativeDictation(language, 'Ucapkan catatan cepat...');
        appendTranscript(spoken);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const translated = translateSpeechError(msg);
        if (translated) setSpeechNotice(translated);
      } finally {
        setListening(false);
      }
      return;
    }

    const SpeechCtor = getSpeechRecognitionCtor();
    if (!SpeechCtor) {
      setSpeechNotice('Browser ini belum mendukung dikte suara. Gunakan Chrome, Edge, atau aplikasi Android Jilid.');
      return;
    }

    const perm = await ensureBrowserMicPermission();
    if (!perm.ok) {
      setSpeechNotice(perm.error || 'Izin mikrofon ditolak.');
      return;
    }

    const rec = new SpeechCtor();
    rec.lang = locale;
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (ev) => {
      const pieces: string[] = [];
      for (let i = 0; i < ev.results.length; i += 1) {
        const res = ev.results[i][0];
        if (res?.transcript) pieces.push(res.transcript.trim());
      }
      if (pieces.length > 0) {
        appendTranscript(pieces[pieces.length - 1]);
      }
    };
    rec.onerror = (ev) => {
      setListening(false);
      const translated = translateSpeechError(ev?.error || '');
      if (translated) setSpeechNotice(translated);
    };
    rec.onend = () => {
      setListening(false);
    };
    recognitionRef.current = rec;
    setSpeechNotice('');
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
      setSpeechNotice('Gagal memulai perekaman suara. Pastikan mikrofon tidak sedang digunakan aplikasi lain.');
    }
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
              onClick={() => void toggleVoice()}
            >
              <MicIcon size={15} />
              <span>{listening ? 'Hentikan Dikte Suara' : `Dikte Suara (${locale})`}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
