import React, { useEffect, useRef, useState } from 'react';
import { getLanguageLocale, t } from '../lib/i18n';
import {
  COVER_PRESETS,
  ICON_GROUPS,
  PAGE_BG_PRESETS,
  resolveCoverStyle,
} from '../lib/visualPresets';
import type { AppLanguage, PageBackgroundId, Sheet, SheetView } from '../types/workspace';

interface SheetHeaderProps {
  sheet: Sheet;
  allSheets: Sheet[];
  language?: AppLanguage;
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
  onOpenShareModal?: () => void;
  onOpenVersionHistory?: () => void;
  collaboratorCount?: number;
}

const VIEW_TABS: Array<{ id: SheetView; label: string }> = [
  { id: 'doc', label: 'Naskah' },
  { id: 'table', label: 'Tabel' },
  { id: 'board', label: 'Papan' },
  { id: 'calendar', label: 'Kalender' },
];

async function compressCoverFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas sampul.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const maxW = 1280;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const SheetHeader: React.FC<SheetHeaderProps> = ({
  sheet,
  allSheets,
  language = 'id',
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
  onOpenShareModal,
  onOpenVersionHistory,
  collaboratorCount = 0,
}) => {
  const [newTag, setNewTag] = useState('');
  const [pickerTab, setPickerTab] = useState<'icon' | 'cover' | 'bg' | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);

  const pickerRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isEditing) return;
    const adjustHeight = () => {
      const el = titleRef.current;
      if (!el) return;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    };
    adjustHeight();
    window.addEventListener('resize', adjustHeight);
    return () => window.removeEventListener('resize', adjustHeight);
  }, [sheet.title, isEditing, sheet.id]);

  useEffect(() => {
    if (!pickerTab && !moreOpen) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (pickerTab && pickerRef.current && !pickerRef.current.contains(target)) {
        setPickerTab(null);
      }
      if (moreOpen && moreRef.current && !moreRef.current.contains(target)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [pickerTab, moreOpen]);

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

  const hasCover = Boolean(sheet.coverUrl);
  const showViewTabs = sheet.kind === 'database';

  return (
    <header className="sheet-header">
      {hasCover && (
        <div
          className="sheet-cover-banner"
          style={resolveCoverStyle(sheet.coverUrl)}
          aria-hidden="true"
        />
      )}

      <div className={`sheet-identity-row ${hasCover ? 'has-cover' : ''}`} ref={pickerRef}>
        {sheet.icon && (
          <button
            type="button"
            className="sheet-page-icon-btn"
            aria-label="Ubah ikon halaman"
            title="Ubah ikon halaman"
            onClick={() => setPickerTab(pickerTab === 'icon' ? null : 'icon')}
          >
            <span>{sheet.icon}</span>
          </button>
        )}

        <div className="sheet-customize-bar">
          <button
            type="button"
            className={`sheet-customize-chip ${pickerTab === 'icon' ? 'is-active-chip' : ''}`}
            onClick={() => setPickerTab(pickerTab === 'icon' ? null : 'icon')}
          >
            {sheet.icon ? 'Ikon' : '+ Ikon'}
          </button>
          <button
            type="button"
            className={`sheet-customize-chip ${pickerTab === 'cover' ? 'is-active-chip' : ''}`}
            onClick={() => setPickerTab(pickerTab === 'cover' ? null : 'cover')}
          >
            {hasCover ? 'Sampul' : '+ Sampul'}
          </button>
          <button
            type="button"
            className={`sheet-customize-chip ${pickerTab === 'bg' ? 'is-active-chip' : ''}`}
            onClick={() => setPickerTab(pickerTab === 'bg' ? null : 'bg')}
          >
            Latar
          </button>

          {pickerTab && (
            <div className="sheet-customize-popover" role="dialog" aria-label="Kustomisasi tampilan lembar">
              <div className="customize-popover-tabs">
                <button
                  type="button"
                  className={`btn btn-sm ${pickerTab === 'icon' ? 'btn-primary' : ''}`}
                  onClick={() => setPickerTab('icon')}
                >
                  Ikon
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${pickerTab === 'cover' ? 'btn-primary' : ''}`}
                  onClick={() => setPickerTab('cover')}
                >
                  Sampul
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${pickerTab === 'bg' ? 'btn-primary' : ''}`}
                  onClick={() => setPickerTab('bg')}
                >
                  Latar
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  style={{ marginLeft: 'auto' }}
                  onClick={() => setPickerTab(null)}
                >
                  Tutup
                </button>
              </div>

              {pickerTab === 'icon' && (
                <div className="customize-popover-body">
                  {ICON_GROUPS.map((group) => (
                    <div key={group.label} className="icon-group-block">
                      <span className="customize-group-label">{group.label}</span>
                      <div className="icon-picker-grid">
                        {group.icons.map((ic) => (
                          <button
                            key={ic}
                            type="button"
                            className={`icon-choice-btn ${sheet.icon === ic ? 'is-selected' : ''}`}
                            onClick={() => {
                              onUpdateSheet({ icon: ic });
                              setPickerTab(null);
                            }}
                          >
                            {ic}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  {sheet.icon && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        onUpdateSheet({ icon: '' });
                        setPickerTab(null);
                      }}
                    >
                      Hapus Ikon
                    </button>
                  )}
                </div>
              )}

              {pickerTab === 'cover' && (
                <div className="customize-popover-body">
                  <div className="cover-picker-grid">
                    {COVER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        className={`cover-choice-btn ${sheet.coverUrl === preset.url ? 'is-selected' : ''}`}
                        onClick={() => {
                          onUpdateSheet({ coverUrl: preset.url });
                          setPickerTab(null);
                        }}
                      >
                        <span className="cover-choice-thumb" style={resolveCoverStyle(preset.url)} />
                        <span className="cover-choice-label">{preset.label}</span>
                      </button>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                    <label className="btn btn-sm block-upload-btn">
                      <span>Unggah Foto Sampul</span>
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const url = await compressCoverFile(f);
                          onUpdateSheet({ coverUrl: url });
                          setPickerTab(null);
                        }}
                      />
                    </label>
                    {sheet.coverUrl && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          onUpdateSheet({ coverUrl: '' });
                          setPickerTab(null);
                        }}
                      >
                        Hapus Sampul
                      </button>
                    )}
                  </div>
                </div>
              )}

              {pickerTab === 'bg' && (
                <div className="customize-popover-body">
                  <span className="customize-group-label">Warna Latar Lembar</span>
                  <div className="bg-picker-grid">
                    {PAGE_BG_PRESETS.map((bg) => {
                      const active = (sheet.pageBg || 'default') === bg.id;
                      return (
                        <button
                          key={bg.id}
                          type="button"
                          className={`bg-choice-btn ${active ? 'is-selected' : ''}`}
                          onClick={() => {
                            onUpdateSheet({ pageBg: bg.id as PageBackgroundId });
                            setPickerTab(null);
                          }}
                        >
                          <span
                            className="bg-choice-swatch"
                            style={{ backgroundColor: bg.swatchLight }}
                          />
                          <span>{bg.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {breadcrumbs.length > 0 && (
        <nav className="breadcrumb-nav" aria-label="Jalur induk lembar">
          {breadcrumbs.map((parent) => (
            <React.Fragment key={parent.id}>
              <button
                type="button"
                className="breadcrumb-link"
                onClick={() => onSelectSheet(parent.id)}
              >
                {parent.icon ? `${parent.icon} ` : ''}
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
            <textarea
              id="sheet-title-field"
              ref={titleRef}
              rows={1}
              className="sheet-title-input"
              value={sheet.title}
              placeholder="Judul lembar..."
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.preventDefault();
              }}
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
          <span>
            {sheet.kind === 'database' ? t(language, 'dbSheetLabel') : t(language, 'docSheetLabel')}
          </span>
          {sheet.isPublic && !hasEncryption && (
            <span className="sheet-public-pill">
              {t(language, 'publicBadge')}
            </span>
          )}
          {(Boolean(sheet.sharedRole) || collaboratorCount > 0) && (
            <span className="sheet-shared-pill">
              {sheet.sharedOwnerName
                ? `${t(language, 'sharedBadge')} · ${sheet.sharedOwnerName}`
                : `${t(language, 'sharedBadge')} (${collaboratorCount})`}
            </span>
          )}
          <span>{wordCount} {t(language, 'wordsLabel')}</span>
          <span>
            {new Date(sheet.updatedAt).toLocaleString(getLanguageLocale(language), {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </div>

        <div className="sheet-actions">
          <button
            type="button"
            className={`btn btn-sm ${isEditing ? '' : 'btn-primary'}`}
            onClick={onToggleEdit}
          >
            {isEditing ? t(language, 'doneEditBtn') : t(language, 'editSheetBtn')}
          </button>

          <div className="sheet-more-wrap" ref={moreRef}>
            <button
              type="button"
              className="btn btn-sm"
              aria-expanded={moreOpen}
              aria-haspopup="menu"
              onClick={() => setMoreOpen((v) => !v)}
            >
              {t(language, 'moreBtn')} ▾
            </button>
            {moreOpen && (
              <div className="sheet-more-menu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className="sheet-more-item"
                  onClick={() => {
                    onUpdateSheet({ pinned: !sheet.pinned });
                    setMoreOpen(false);
                  }}
                >
                  {sheet.pinned ? t(language, 'unpinSheet') : t(language, 'pinSheet')}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="sheet-more-item"
                  disabled={hasEncryption}
                  onClick={() => {
                    onUpdateSheet({ isPublic: !sheet.isPublic });
                    setMoreOpen(false);
                  }}
                >
                  {hasEncryption
                    ? 'Locked (Private)'
                    : sheet.isPublic
                    ? t(language, 'filterPinned').replace(/.*/, 'Private')
                    : t(language, 'publicBadge')}
                </button>
                {hasEncryption && (
                  <button
                    type="button"
                    role="menuitem"
                    className="sheet-more-item"
                    onClick={() => {
                      onLockNow();
                      setMoreOpen(false);
                    }}
                  >
                    {t(language, 'manageLock')}
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  className="sheet-more-item"
                  onClick={() => {
                    onOpenLockModal();
                    setMoreOpen(false);
                  }}
                >
                  {hasEncryption ? t(language, 'manageLock') : t(language, 'lockSheet')}
                </button>
                {onOpenShareModal && (
                  <button
                    type="button"
                    role="menuitem"
                    className="sheet-more-item"
                    disabled={hasEncryption}
                    onClick={() => {
                      onOpenShareModal();
                      setMoreOpen(false);
                    }}
                  >
                    {t(language, 'shareCollabWeb')}
                  </button>
                )}
                {onOpenVersionHistory && (
                  <button
                    type="button"
                    role="menuitem"
                    className="sheet-more-item"
                    onClick={() => {
                      onOpenVersionHistory();
                      setMoreOpen(false);
                    }}
                  >
                    {t(language, 'versionHistory')} ({sheet.snapshots?.length || 0})
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  className="sheet-more-item"
                  onClick={() => {
                    onDuplicate();
                    setMoreOpen(false);
                  }}
                >
                  {t(language, 'duplicateSheet')}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="sheet-more-item"
                  onClick={() => {
                    onExportMarkdown();
                    setMoreOpen(false);
                  }}
                >
                  {t(language, 'exportMd')}
                </button>
                {sheet.deletedAt === null && (
                  <button
                    type="button"
                    role="menuitem"
                    className="sheet-more-item is-danger"
                    onClick={() => {
                      onMoveToTrash();
                      setMoreOpen(false);
                    }}
                  >
                    {t(language, 'moveToTrash')}
                  </button>
                )}
              </div>
            )}
          </div>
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

      {showViewTabs && (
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
      )}
    </header>
  );
};
