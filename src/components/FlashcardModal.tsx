import React, { useMemo, useRef, useState } from 'react';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';
import type { FlashcardReviewState, Sheet } from '../types/workspace';
import { CloseIcon } from './Icons';

interface FlashcardModalProps {
  open: boolean;
  sheets: Sheet[];
  activeSheet: Sheet | null;
  reviews: Record<string, FlashcardReviewState>;
  onUpdateReview: (state: FlashcardReviewState) => void;
  onAddSampleToggle: () => void;
  onClose: () => void;
}

interface CardItem {
  key: string;
  question: string;
  answer: string;
  sourceTitle: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function extractCardsFromSheet(sheet: Sheet): CardItem[] {
  const out: CardItem[] = [];
  const sourceTitle = sheet.title || 'Tanpa Judul';
  for (const b of sheet.blocks) {
    if (b.type === 'toggle' && b.content.trim() && (b.detail || '').trim()) {
      out.push({
        key: `${sheet.id}:${b.id}`,
        question: b.content.trim(),
        answer: (b.detail || '').trim(),
        sourceTitle,
      });
    } else if (b.type === 'paragraph' && b.content.includes('Q:') && b.content.includes('A:')) {
      const [qPart, aPart] = b.content.split('A:');
      const q = qPart.replace(/^Q:/i, '').trim();
      const a = (aPart || '').trim();
      if (q && a) {
        out.push({
          key: `${sheet.id}:${b.id}`,
          question: q,
          answer: a,
          sourceTitle,
        });
      }
    }
  }
  return out;
}

export const FlashcardModal: React.FC<FlashcardModalProps> = ({
  open,
  sheets,
  activeSheet,
  reviews,
  onUpdateReview,
  onAddSampleToggle,
  onClose,
}) => {
  const [scope, setScope] = useState<'active' | 'all'>('all');
  const [showAnswer, setShowAnswer] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  useModalFocusTrap(open, dialogRef, onClose, closeBtnRef);

  const cards = useMemo(() => {
    const pool =
      scope === 'active' && activeSheet
        ? [activeSheet]
        : sheets.filter((s) => s.deletedAt === null && !s.locked);
    return pool.flatMap(extractCardsFromSheet);
  }, [scope, activeSheet, sheets]);

  const now = Date.now();
  const dueCards = cards.filter((card) => {
    const rev = reviews[card.key];
    return !rev || rev.nextReviewAt <= now;
  });

  const currentCard = dueCards[0] || cards[0] || null;

  const gradeCard = (quality: 'again' | 'hard' | 'good' | 'easy') => {
    if (!currentCard) return;
    const prev = reviews[currentCard.key] || {
      cardKey: currentCard.key,
      intervalDays: 0,
      ease: 2.5,
      reps: 0,
      nextReviewAt: now,
    };

    let nextInterval = 1;
    let nextEase = prev.ease;
    let nextReps = prev.reps + 1;

    if (quality === 'again') {
      nextReps = 0;
      nextInterval = 0;
      nextEase = Math.max(1.3, prev.ease - 0.2);
    } else if (quality === 'hard') {
      nextInterval = Math.max(1, Math.round((prev.intervalDays || 1) * 1.2));
      nextEase = Math.max(1.3, prev.ease - 0.15);
    } else if (quality === 'good') {
      nextInterval = prev.reps === 0 ? 1 : prev.reps === 1 ? 3 : Math.round(prev.intervalDays * prev.ease);
    } else {
      nextInterval = prev.reps === 0 ? 3 : Math.round(Math.max(2, prev.intervalDays) * (prev.ease + 0.3));
      nextEase = prev.ease + 0.15;
    }

    onUpdateReview({
      cardKey: currentCard.key,
      intervalDays: nextInterval,
      ease: nextEase,
      reps: nextReps,
      nextReviewAt: now + nextInterval * DAY_MS,
    });
    setShowAnswer(false);
  };

  if (!open) return null;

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
        aria-labelledby="flashcard-modal-title"
      >
        <div className="modal-head">
          <div>
            <h2 id="flashcard-modal-title">Kartu Hafalan Otomatis</h2>
            <p className="modal-sub">
              Mengambil pertanyaan dan jawaban dari blok Lipat (Toggle) dan format Q:/A:.
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Tutup kartu hafalan"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="view-tabs" role="tablist" aria-label="Cakupan kartu hafalan" style={{ marginTop: 0 }}>
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'all'}
            className="view-tab"
            onClick={() => {
              setScope('all');
              setShowAnswer(false);
            }}
          >
            Seluruh Ruang Kerja
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'active'}
            className="view-tab"
            disabled={!activeSheet}
            onClick={() => {
              setScope('active');
              setShowAnswer(false);
            }}
          >
            Lembar Aktif
          </button>
        </div>

        <div className="todo-summary" style={{ marginTop: 12 }}>
          <span>Total kartu tersedia: {cards.length}</span>
          <strong>{dueCards.length} kartu jatuh tempo</strong>
        </div>

        {cards.length === 0 ? (
          <div className="db-empty-state">
            <h3>Belum ada kartu hafalan</h3>
            <p>
              Tambahkan blok Lipat (Toggle) di lembar mana saja (judul = pertanyaan, isi lipatan =
              jawaban) untuk mulai berlatih.
            </p>
            {activeSheet && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onAddSampleToggle();
                  onClose();
                }}
              >
                Tambah Contoh Blok Toggle di Lembar Ini
              </button>
            )}
          </div>
        ) : currentCard ? (
          <div className="flashcard-stage">
            <div className="flashcard-source">Sumber: {currentCard.sourceTitle}</div>
            <p className="flashcard-question">{currentCard.question}</p>

            {showAnswer ? (
              <div className="flashcard-answer-box">
                <p>{currentCard.answer}</p>
              </div>
            ) : null}

            <div className="flashcard-actions">
              {!showAnswer ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setShowAnswer(true)}
                >
                  Lihat Jawaban
                </button>
              ) : (
                <>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => gradeCard('again')}>
                    Ulangi (Hari Ini)
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => gradeCard('hard')}>
                    Sulit (1h+)
                  </button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => gradeCard('good')}>
                    Baik (3h+)
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => gradeCard('easy')}>
                    Mudah (5h+)
                  </button>
                </>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
