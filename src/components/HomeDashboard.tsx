import React, { useMemo, useState } from 'react';
import { t } from '../lib/i18n';
import { resolveCoverStyle } from '../lib/visualPresets';
import type { AppLanguage, Sheet } from '../types/workspace';
import { PlusIcon, SearchIcon } from './Icons';

interface HomeDashboardProps {
  language: AppLanguage;
  userName: string | null;
  sheets: Sheet[];
  sharedSheets: Sheet[];
  onOpenSheet: (id: string) => void;
  onGoCreateTab: () => void;
  onLoadStarter: () => void;
}

function getTimeGreeting(lang: AppLanguage): string {
  const hr = new Date().getHours();
  if (hr < 11) return t(lang, 'greetingMorning');
  if (hr < 15) return t(lang, 'greetingAfternoon');
  if (hr < 19) return t(lang, 'greetingEvening');
  return t(lang, 'greetingNight');
}

function getSheetExcerpt(sheet: Sheet): string {
  const parts = sheet.blocks
    .map((b) => (b.content || b.imageCaption || '').trim())
    .filter(Boolean);
  if (parts.length > 0) {
    return parts.slice(0, 2).join(' · ').slice(0, 125);
  }
  if (sheet.database.rows.length > 0) {
    return `${sheet.database.rows.length} baris basis data siap dikelola.`;
  }
  return 'Lembar catatan Jilid siap ditulis atau dibagikan.';
}

function formatRelativeTime(ts: number, lang: AppLanguage): string {
  const diffMin = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (diffMin < 1) return lang === 'en' ? 'Just now' : 'Baru saja';
  if (diffMin < 60) return lang === 'en' ? `${diffMin}m ago` : `${diffMin} menit lalu`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return lang === 'en' ? `${diffHr} jam lalu`.replace(' jam lalu', 'h ago') : `${diffHr} jam lalu`;
  return new Date(ts).toLocaleDateString(lang === 'en' ? 'en-US' : 'id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  language,
  sheets,
  sharedSheets,
  onOpenSheet,
  onGoCreateTab,
  onLoadStarter,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<string>('all');

  const allActiveSheets = useMemo(() => {
    const owned = sheets.filter((s) => s.deletedAt === null);
    const seen = new Set(owned.map((s) => s.id));
    const extras = sharedSheets.filter((s) => s.deletedAt === null && !seen.has(s.id));
    return [...owned, ...extras].sort((a, b) => {
      if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
      return b.updatedAt - a.updatedAt;
    });
  }, [sheets, sharedSheets]);

  const topTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of allActiveSheets) {
      for (const tag of s.tags) {
        const clean = tag.trim();
        if (clean) counts.set(clean, (counts.get(clean) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([tag]) => tag);
  }, [allActiveSheets]);

  const filteredSheets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allActiveSheets.filter((s) => {
      if (activeFilter === 'pinned' && !s.pinned) return false;
      if (activeFilter === 'public' && !s.isPublic) return false;
      if (activeFilter === 'shared' && !s.sharedRole) return false;
      if (
        activeFilter !== 'all' &&
        activeFilter !== 'pinned' &&
        activeFilter !== 'public' &&
        activeFilter !== 'shared' &&
        !s.tags.includes(activeFilter)
      ) {
        return false;
      }

      if (!q) return true;
      const inTitle = (s.title || '').toLowerCase().includes(q);
      const inTags = s.tags.some((tag) => tag.toLowerCase().includes(q));
      const inBody = s.blocks.some((b) => (b.content || '').toLowerCase().includes(q));
      return inTitle || inTags || inBody;
    });
  }, [allActiveSheets, activeFilter, searchQuery]);

  return (
    <section className="home-feed-studio" aria-labelledby="home-greeting-title">
      <div className="home-feed-head">
        <h1 id="home-greeting-title">{getTimeGreeting(language)}</h1>
        <p className="home-feed-sub">
          {t(language, 'homeSubtitle')} · {allActiveSheets.length} {t(language, 'notesCount')}
        </p>
      </div>

      <div className="home-search-bar">
        <SearchIcon size={17} />
        <input
          type="search"
          aria-label={t(language, 'searchNotesPlaceholder')}
          placeholder={t(language, 'searchNotesPlaceholder')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      <div className="home-filter-chips" role="tablist" aria-label="Filter daftar catatan">
        <button
          type="button"
          role="tab"
          aria-selected={activeFilter === 'all'}
          className={`home-chip-pill ${activeFilter === 'all' ? 'is-selected' : ''}`}
          onClick={() => setActiveFilter('all')}
        >
          {t(language, 'filterAll')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeFilter === 'pinned'}
          className={`home-chip-pill ${activeFilter === 'pinned' ? 'is-selected' : ''}`}
          onClick={() => setActiveFilter('pinned')}
        >
          📌 {t(language, 'filterPinned')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeFilter === 'public'}
          className={`home-chip-pill ${activeFilter === 'public' ? 'is-selected' : ''}`}
          onClick={() => setActiveFilter('public')}
        >
          {t(language, 'filterPublic')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeFilter === 'shared'}
          className={`home-chip-pill ${activeFilter === 'shared' ? 'is-selected' : ''}`}
          onClick={() => setActiveFilter('shared')}
        >
          {t(language, 'filterShared')}
        </button>
        {topTags.map((tag) => (
          <button
            key={tag}
            type="button"
            role="tab"
            aria-selected={activeFilter === tag}
            className={`home-chip-pill ${activeFilter === tag ? 'is-selected' : ''}`}
            onClick={() => setActiveFilter(tag)}
          >
            #{tag}
          </button>
        ))}
      </div>

      <div className="home-feed-section-row">
        <h2>{t(language, 'allNotesTitle')}</h2>
        <button type="button" className="btn btn-sm btn-primary" onClick={onGoCreateTab}>
          <PlusIcon size={15} />
          <span>{t(language, 'navCreate')}</span>
        </button>
      </div>

      {filteredSheets.length === 0 ? (
        <div className="home-empty-feed">
          <p>{t(language, 'noNotesYet')}</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" className="btn btn-primary" onClick={onGoCreateTab}>
              {t(language, 'createFirstNote')}
            </button>
            <button type="button" className="btn" onClick={onLoadStarter}>
              Muat Panduan Singkat
            </button>
          </div>
        </div>
      ) : (
        <div className="home-visual-grid">
          {filteredSheets.map((sheet) => {
            const coverStyle = sheet.coverUrl
              ? resolveCoverStyle(sheet.coverUrl)
              : resolveCoverStyle('grad:terracotta');
            const badgeText = sheet.tags[0] ? `#${sheet.tags[0]}` : sheet.kind === 'database' ? 'Basis Data' : 'Catatan';
            return (
              <button
                key={sheet.id}
                type="button"
                className="home-note-card"
                onClick={() => onOpenSheet(sheet.id)}
              >
                <div className="home-note-cover" style={coverStyle}>
                  <div className="home-note-cover-pills">
                    {sheet.pinned && <span className="home-cover-pill">📌 Disematkan</span>}
                    {sheet.sharedRole && <span className="home-cover-pill">Bersama</span>}
                    {sheet.isPublic && <span className="home-cover-pill">Publik</span>}
                    <span className="home-cover-pill">{badgeText}</span>
                  </div>
                  <span className="home-note-icon-badge">
                    {sheet.icon || (sheet.kind === 'database' ? '📊' : '📄')}
                  </span>
                </div>

                <div className="home-note-body">
                  <h3>{sheet.title || 'Tanpa Judul'}</h3>
                  <p>{getSheetExcerpt(sheet)}</p>
                  <div className="home-note-foot">
                    <span>{formatRelativeTime(sheet.updatedAt, language)}</span>
                    <span>{sheet.blocks.length} blok</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
