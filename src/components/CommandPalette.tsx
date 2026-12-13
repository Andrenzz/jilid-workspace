import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TEMPLATES } from '../lib/templates';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';
import type { Sheet } from '../types/workspace';
import { CloseIcon } from './Icons';

interface CommandPaletteProps {
  open: boolean;
  sheets: Sheet[];
  onClose: () => void;
  onSelectSheet: (id: string) => void;
  onCreateDoc: () => void;
  onCreateDatabase: () => void;
  onOpenTemplates: () => void;
  onOpenQuickCapture: () => void;
  onOpenReminders: () => void;
  onOpenGraph: () => void;
  onOpenFlashcards: () => void;
  onOpenFocus: () => void;
  onOpenUpdates: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  sheets,
  onClose,
  onSelectSheet,
  onCreateDoc,
  onCreateDatabase,
  onOpenTemplates,
  onOpenQuickCapture,
  onOpenReminders,
  onOpenGraph,
  onOpenFlashcards,
  onOpenFocus,
  onOpenUpdates,
}) => {
  const [query, setQuery] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useModalFocusTrap(open, dialogRef, onClose, inputRef);

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const matches = useMemo(() => {
    const active = sheets.filter((s) => s.deletedAt === null);
    const q = query.trim().toLowerCase();
    if (!q) return active.slice(0, 12);

    return active.filter((sheet) => {
      if (sheet.title.toLowerCase().includes(q)) return true;
      if (sheet.tags.some((t) => t.toLowerCase().includes(q))) return true;
      if (!sheet.locked && sheet.blocks.some((b) => b.content.toLowerCase().includes(q))) return true;
      if (
        !sheet.locked &&
        sheet.database.rows.some((r) =>
          Object.values(r.cells).some((v) => String(v).toLowerCase().includes(q))
        )
      ) {
        return true;
      }
      return false;
    });
  }, [sheets, query]);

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
        aria-labelledby="palette-title"
      >
        <div className="modal-head">
          <h2 id="palette-title">Cari & Perintah Cepat</h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Tutup pencarian"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="field-group">
          <label htmlFor="palette-search-input">Kata kunci judul, isi naskah, tag, atau baris data</label>
          <input
            ref={inputRef}
            id="palette-search-input"
            type="search"
            className="field-control"
            value={query}
            placeholder="Ketik kata kunci..."
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: 6, marginTop: 12, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => {
              onCreateDoc();
              onClose();
            }}
          >
            + Lembar
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onCreateDatabase();
              onClose();
            }}
          >
            + Tabel
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onClose();
              onOpenTemplates();
            }}
          >
            {TEMPLATES.length} Template
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onClose();
              onOpenQuickCapture();
            }}
          >
            Tangkap Cepat
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onClose();
              onOpenReminders();
            }}
          >
            Pengingat WA
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onClose();
              onOpenGraph();
            }}
          >
            Peta Tautan
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onClose();
              onOpenFlashcards();
            }}
          >
            Kartu Hafalan
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onClose();
              onOpenFocus();
            }}
          >
            Timer Fokus
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onClose();
              onOpenUpdates();
            }}
          >
            Cek Pembaruan
          </button>
        </div>

        {matches.length === 0 ? (
          <p style={{ marginTop: 16, fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
            Tidak ada lembar yang cocok dengan kata kunci tersebut.
          </p>
        ) : (
          <ul className="palette-results">
            {matches.map((sheet) => (
              <li key={sheet.id}>
                <button
                  type="button"
                  className="palette-item"
                  onClick={() => {
                    onSelectSheet(sheet.id);
                    onClose();
                  }}
                >
                  <strong>{sheet.title || 'Tanpa Judul'}</strong>
                  <span className="palette-item-sub">
                    {sheet.kind === 'database' ? 'Basis Data' : 'Naskah'} |{' '}
                    {sheet.locked ? 'Terkunci AES-GCM' : `${sheet.blocks.length} blok | ${sheet.database.rows.length} baris`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
