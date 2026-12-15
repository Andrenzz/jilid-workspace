import React, { useMemo, useRef, useState } from 'react';
import {
  TEMPLATE_CATEGORIES,
  TEMPLATES,
  type WorkspaceTemplate,
} from '../lib/templates';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';
import { resolveCoverStyle } from '../lib/visualPresets';
import { CloseIcon } from './Icons';

interface TemplateGalleryModalProps {
  open: boolean;
  onClose: () => void;
  onUseTemplate: (template: WorkspaceTemplate) => void;
}

export const TemplateGalleryModal: React.FC<TemplateGalleryModalProps> = ({
  open,
  onClose,
  onUseTemplate,
}) => {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedKind, setSelectedKind] = useState<'ALL' | 'doc' | 'database'>('ALL');
  const [previewId, setPreviewId] = useState<string>(TEMPLATES[0].id);

  const dialogRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  useModalFocusTrap(open, dialogRef, onClose, searchRef);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TEMPLATES.filter((t) => {
      if (selectedCategory !== 'ALL' && t.category !== selectedCategory) return false;
      if (selectedKind !== 'ALL' && t.kind !== selectedKind) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.summary.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [query, selectedCategory, selectedKind]);

  const activePreview =
    filtered.find((t) => t.id === previewId) || filtered[0] || null;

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
        className="modal-card modal-card--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tpl-gallery-title"
      >
        <div className="modal-head">
          <div>
            <h2 id="tpl-gallery-title">Galeri Template ({TEMPLATES.length} Template)</h2>
            <p className="modal-sub">
              {TEMPLATES.length} template visual dengan foto sampul dan ikon unik di setiap
              template, lengkap dengan tabel dan ceklis siap isi.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Tutup galeri template"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="tpl-controls">
          <div className="field-group" style={{ flex: '2 1 220px' }}>
            <label htmlFor="tpl-search-input">Cari template</label>
            <input
              ref={searchRef}
              id="tpl-search-input"
              type="search"
              className="field-control"
              value={query}
              placeholder="Mis. beasiswa, olahraga, skripsi, kas..."
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="field-group" style={{ flex: '1 1 160px' }}>
            <label htmlFor="tpl-kind-select">Jenis</label>
            <select
              id="tpl-kind-select"
              className="field-control"
              value={selectedKind}
              onChange={(e) => setSelectedKind(e.target.value as 'ALL' | 'doc' | 'database')}
            >
              <option value="ALL">Semua jenis ({TEMPLATES.length})</option>
              <option value="doc">
                Naskah ({TEMPLATES.filter((t) => t.kind === 'doc').length})
              </option>
              <option value="database">
                Basis Data ({TEMPLATES.filter((t) => t.kind === 'database').length})
              </option>
            </select>
          </div>
        </div>

        <div className="tpl-category-bar" role="group" aria-label="Kategori template">
          <button
            type="button"
            className={`btn btn-sm ${selectedCategory === 'ALL' ? 'btn-primary' : ''}`}
            onClick={() => setSelectedCategory('ALL')}
          >
            Semua ({TEMPLATES.length})
          </button>
          {TEMPLATE_CATEGORIES.map((cat) => {
            const count = TEMPLATES.filter((t) => t.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                className={`btn btn-sm ${selectedCategory === cat ? 'btn-primary' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="db-empty-state" style={{ marginTop: 16 }}>
            <h3>Tidak ada template yang cocok</h3>
            <p>Coba kata kunci lain atau tampilkan semua kategori.</p>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setQuery('');
                setSelectedCategory('ALL');
                setSelectedKind('ALL');
              }}
            >
              Reset Pencarian Template
            </button>
          </div>
        ) : (
          <div className="tpl-split">
            <div className="tpl-list" role="list" aria-label="Daftar template">
              {filtered.map((tpl, index) => {
                const isSelected = activePreview?.id === tpl.id;
                return (
                  <div
                    key={tpl.id}
                    role="listitem"
                    className={`tpl-item ${isSelected ? 'is-selected' : ''}`}
                    style={{ '--i': index } as React.CSSProperties}
                  >
                    <span
                      className="tpl-item-thumb"
                      style={resolveCoverStyle(tpl.coverUrl, tpl.fallbackCoverUrl)}
                      aria-hidden="true"
                    >
                      <span className="tpl-item-icon">{tpl.icon || '📄'}</span>
                    </span>
                    <button
                      type="button"
                      className="tpl-item-select"
                      onClick={() => setPreviewId(tpl.id)}
                    >
                      <span className="tpl-item-title">{tpl.title}</span>
                      <span className="tpl-item-meta">
                        {tpl.category} | {tpl.kind === 'database' ? 'Basis Data' : 'Naskah'}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        onUseTemplate(tpl);
                        onClose();
                      }}
                    >
                      Pakai
                    </button>
                  </div>
                );
              })}
            </div>

            {activePreview && (
              <aside className="tpl-preview" aria-label="Pratinjau template">
                {activePreview.coverUrl && (
                  <div
                    className="tpl-preview-cover"
                    style={resolveCoverStyle(activePreview.coverUrl, activePreview.fallbackCoverUrl)}
                  >
                    <span className="tpl-preview-icon-badge">{activePreview.icon || '📄'}</span>
                  </div>
                )}
                <div className="tpl-preview-meta">
                  <span>{activePreview.category}</span>
                  <span>{activePreview.kind === 'database' ? 'Basis Data' : 'Lembar Naskah'}</span>
                </div>
                <h3>
                  {activePreview.icon ? `${activePreview.icon} ` : ''}
                  {activePreview.title}
                </h3>
                <p>{activePreview.summary}</p>

                {activePreview.tags.length > 0 && (
                  <div className="tag-row">
                    {activePreview.tags.map((tag) => (
                      <span key={tag} className="tag-chip">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                {activePreview.kind === 'database' && activePreview.columns ? (
                  <div className="tpl-preview-box">
                    <p className="binder-label" style={{ padding: 0 }}>
                      Kolom Basis Data
                    </p>
                    <ul className="tpl-preview-list">
                      {activePreview.columns.map((col) => (
                        <li key={col.name}>
                          <strong>{col.name}</strong> ({col.type})
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="tpl-preview-box">
                    <p className="binder-label" style={{ padding: 0 }}>
                      Struktur Isi
                    </p>
                    <ul className="tpl-preview-list">
                      {(activePreview.blocks || []).slice(0, 8).map((b, i) => (
                        <li key={i}>
                          <span className="slash-hint">[{b.type}]</span>{' '}
                          {b.content ||
                            (b.type === 'gallery'
                              ? `${b.galleryItems?.length || 0} kartu galeri`
                              : b.type === 'table'
                              ? `Tabel ${(b.tableHeaders || []).join(', ')}`
                              : b.type === 'widget'
                              ? b.widgetType === 'pomodoro'
                                ? 'Timer Fokus 25:00'
                                : 'Jam Langsung'
                              : b.imageCaption || 'Gambar')}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    onUseTemplate(activePreview);
                    onClose();
                  }}
                >
                  Gunakan Template Ini
                </button>
              </aside>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
