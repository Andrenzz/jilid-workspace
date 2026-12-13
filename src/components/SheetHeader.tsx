import React, { useState } from 'react';
import type { Sheet, SheetView } from '../types/workspace';

interface SheetHeaderProps {
  sheet: Sheet;
  allSheets: Sheet[];
  hasEncryption: boolean;
  isEditing: boolean;
  onToggleEdit: () => void;
  onSelectSheet: (id: string) => void;
  onUpdateSheet: (patch: Partial<Sheet>) => void;
  onDuplicate: () => void;
  onExportMarkdown: () => void;
  onMoveToTrash: () => void;
  onOpenLockModal: () => void;
  onLockNow: () => void;
}

const VIEW_TABS: Array<{ id: SheetView; label: string }> = [
  { id: 'doc', label: 'Naskah' },
  { id: 'table', label: 'Tabel' },
  { id: 'board', label: 'Papan' },
  { id: 'calendar', label: 'Kalender' },
];

export const SheetHeader: React.FC<SheetHeaderProps> = ({
  sheet,
  allSheets,
  hasEncryption,
  isEditing,
  onToggleEdit,
  onSelectSheet,
  onUpdateSheet,
  onDuplicate,
  onExportMarkdown,
  onMoveToTrash,
  onOpenLockModal,
  onLockNow,
}) => {
  const [newTag, setNewTag] = useState('');

  const breadcrumbs: Sheet[] = [];
  let cursorParentId = sheet.parentId;
  const visited = new Set<string>([sheet.id]);
  while (cursorParentId && !visited.has(cursorParentId)) {
    visited.add(cursorParentId);
    const parent = allSheets.find((s) => s.id === cursorParentId && s.deletedAt === null);
    if (!parent) break;
    breadcrumbs.unshift(parent);
    cursorParentId = parent.parentId;
  }

  const wordCount = sheet.blocks
    .map((b) => b.content.trim())
    .filter(Boolean)
    .join(' ')
    .split(/\s+/)
    .filter(Boolean).length;

  const formattedUpdated = new Date(sheet.updatedAt).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTag.trim().toLowerCase();
    if (!cleaned || sheet.tags.includes(cleaned)) {
      setNewTag('');
      return;
    }
    onUpdateSheet({ tags: [...sheet.tags, cleaned] });
    setNewTag('');
  };

  return (
    <header className="sheet-header">
      {breadcrumbs.length > 0 && (
        <nav className="breadcrumb-nav" aria-label="Jalur induk lembar">
          {breadcrumbs.map((parent) => (
            <React.Fragment key={parent.id}>
              <button
                type="button"
                className="breadcrumb-link"
                onClick={() => onSelectSheet(parent.id)}
              >
                {parent.title || 'Tanpa Judul'}
              </button>
              <span aria-hidden="true">/</span>
            </React.Fragment>
          ))}
          <span>{sheet.title || 'Tanpa Judul'}</span>
        </nav>
      )}

      <div className="sheet-title-row">
        {isEditing ? (
          <h1 className="sheet-title-heading">
            <label htmlFor="sheet-title-field" className="sr-only">
              Judul lembar
            </label>
            <input
              id="sheet-title-field"
              type="text"
              className="sheet-title-input"
              value={sheet.title}
              placeholder="Judul lembar..."
              onChange={(e) => onUpdateSheet({ title: e.target.value })}
            />
          </h1>
        ) : (
          <h1 id="sheet-title-field" className="sheet-title-read">
            {sheet.title || 'Tanpa Judul'}
          </h1>
        )}
      </div>

      <div className="sheet-meta-bar">
        <div className="sheet-meta-facts">
          <span>{sheet.kind === 'database' ? 'Basis Data' : 'Lembar Naskah'}</span>
          <span>{wordCount} kata</span>
          <span>{sheet.database.rows.length} baris data</span>
          <span>Diubah {formattedUpdated}</span>
        </div>

        <div className="sheet-actions">
          <button
            type="button"
            className={`btn btn-sm ${isEditing ? '' : 'btn-primary'}`}
            onClick={onToggleEdit}
          >
            {isEditing ? 'Selesai Edit (Mode Baca)' : 'Edit Lembar'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            aria-pressed={sheet.pinned}
            onClick={() => onUpdateSheet({ pinned: !sheet.pinned })}
          >
            {sheet.pinned ? 'Lepas Sematan' : 'Sematkan'}
          </button>
          {hasEncryption ? (
            <button type="button" className="btn btn-sm" onClick={onLockNow}>
              Tutup Kunci
            </button>
          ) : null}
          <button type="button" className="btn btn-sm" onClick={onOpenLockModal}>
            {hasEncryption ? 'Atur Kunci' : 'Kunci'}
          </button>
          <button type="button" className="btn btn-sm" onClick={onDuplicate}>
            Duplikat
          </button>
          <button type="button" className="btn btn-sm" onClick={onExportMarkdown}>
            Ekspor .md
          </button>
          {sheet.deletedAt === null && (
            <button type="button" className="btn btn-sm btn-danger" onClick={onMoveToTrash}>
              Hapus
            </button>
          )}
        </div>
      </div>

      {(sheet.tags.length > 0 || isEditing) && (
        <div className="tag-row">
          {sheet.tags.map((tag) => (
            <span key={tag} className="tag-chip">
              #{tag}
              {isEditing && (
                <button
                  type="button"
                  className="tag-remove"
                  aria-label={`Hapus tag ${tag}`}
                  onClick={() => onUpdateSheet({ tags: sheet.tags.filter((t) => t !== tag) })}
                >
                  ×
                </button>
              )}
            </span>
          ))}
          {isEditing && (
            <form onSubmit={handleAddTag}>
              <label htmlFor="add-tag-input" className="sr-only">
                Tambah tag lembar
              </label>
              <input
                id="add-tag-input"
                type="text"
                className="tag-input"
                value={newTag}
                placeholder="+ Tambah tag"
                onChange={(e) => setNewTag(e.target.value)}
              />
            </form>
          )}
        </div>
      )}

      <div className="view-tabs" role="tablist" aria-label="Mode tampilan lembar">
        {VIEW_TABS.map((tab) => {
          const selected = sheet.activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              className="view-tab"
              onClick={() => onUpdateSheet({ activeView: tab.id })}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </header>
  );
};
