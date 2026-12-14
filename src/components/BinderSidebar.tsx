import React, { useEffect, useRef } from 'react';
import { t } from '../lib/i18n';
import { TEMPLATES } from '../lib/templates';
import type { AppLanguage, Sheet } from '../types/workspace';
import {
  BellIcon,
  CaptureIcon,
  CardsIcon,
  CloseIcon,
  DocIcon,
  FriendsIcon,
  GraphIcon,
  HomeIcon,
  LockIcon,
  PlusIcon,
  TableIcon,
  TemplateIcon,
  TimerIcon,
  TrashIcon,
  UpdateIcon,
  UserProfileIcon,
} from './Icons';

interface BinderSidebarProps {
  sheets: Sheet[];
  activeSheetId: string | null;
  showHome: boolean;
  activeTab?: 'home' | 'doc' | 'create' | 'friends' | 'profile';
  language?: AppLanguage;
  pendingReminderCount: number;
  hasAppUpdate: boolean;
  collapsedDesktop: boolean;
  drawerOpenMobile: boolean;
  onCloseDrawerMobile: () => void;
  onGoHome: () => void;
  onOpenCreateTab?: () => void;
  onOpenFriendsTab?: () => void;
  onSelectSheet: (id: string) => void;
  onCreateDoc: (parentId?: string | null) => void;
  onCreateDatabase: () => void;
  onOpenTemplates: () => void;
  onOpenQuickCapture: () => void;
  onOpenReminders: () => void;
  onOpenGraph: () => void;
  onOpenFlashcards: () => void;
  onOpenFocus: () => void;
  onOpenUpdates: () => void;
  onOpenProfile: () => void;
  onOpenOnboarding?: () => void;
  pendingFriendCount?: number;
  onExportJson: () => void;
  onImportFiles: (files: FileList | null) => void;
}

export const BinderSidebar: React.FC<BinderSidebarProps> = ({
  sheets,
  activeSheetId,
  showHome,
  activeTab = showHome ? 'home' : 'doc',
  language = 'id',
  pendingReminderCount,
  hasAppUpdate,
  collapsedDesktop,
  drawerOpenMobile,
  onCloseDrawerMobile,
  onGoHome,
  onOpenCreateTab,
  onOpenFriendsTab,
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
  onOpenProfile,
  onOpenOnboarding,
  pendingFriendCount = 0,
  onExportJson,
  onImportFiles,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!drawerOpenMobile) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseDrawerMobile();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpenMobile, onCloseDrawerMobile]);

  const activeList = sheets.filter((s) => s.deletedAt === null);
  const pinnedSheets = activeList.filter((s) => s.pinned);
  const docSheets = activeList.filter((s) => s.kind === 'doc');
  const dbSheets = activeList.filter((s) => s.kind === 'database');
  const trashSheets = sheets.filter((s) => s.deletedAt !== null);

  const renderDocTree = (parentId: string | null, depth = 0): React.ReactNode => {
    const children = docSheets
      .filter((s) => s.parentId === parentId)
      .sort((a, b) => a.createdAt - b.createdAt);

    if (children.length === 0) return null;

    return (
      <ul className="binder-list" style={depth > 0 ? { paddingLeft: 14 } : undefined}>
        {children.map((sheet) => {
          const isActive = sheet.id === activeSheetId;
          return (
            <li key={sheet.id}>
              <div className="binder-item-row">
                <button
                  type="button"
                  className={`binder-item-btn ${isActive ? 'is-active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => {
                    onSelectSheet(sheet.id);
                    onCloseDrawerMobile();
                  }}
                >
                  {sheet.locked ? (
                    <LockIcon size={15} />
                  ) : sheet.icon ? (
                    <span className="binder-emoji-icon" aria-hidden="true">
                      {sheet.icon}
                    </span>
                  ) : (
                    <DocIcon size={16} />
                  )}
                  <span className="binder-item-title">{sheet.title || 'Tanpa Judul'}</span>
                </button>
                <button
                  type="button"
                  className="binder-sub-btn"
                  onClick={() => onCreateDoc(sheet.id)}
                  aria-label={`Tambah sub-lembar di dalam ${sheet.title || 'Tanpa Judul'}`}
                  title="Tambah sub-lembar"
                >
                  <PlusIcon size={15} />
                </button>
              </div>
              {renderDocTree(sheet.id, depth + 1)}
            </li>
          );
        })}
      </ul>
    );
  };

  if (collapsedDesktop && !drawerOpenMobile) {
    return (
      <aside id="binder-sidebar" className="binder-rail" aria-label="Indeks ringkas">
        <div className="binder-collapsed-stack">
          <button
            type="button"
            className="btn btn-primary btn-icon"
            onClick={() => onCreateDoc(null)}
            aria-label="Buat lembar baru"
            title="Buat lembar baru"
          >
            <PlusIcon />
          </button>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onOpenTemplates}
            aria-label="Buka galeri template"
            title="Galeri template"
          >
            <TemplateIcon />
          </button>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onOpenProfile}
            aria-label="Profil, teman, dan suara"
            title="Profil, Teman & Suara"
          >
            <UserProfileIcon />
          </button>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onOpenGraph}
            aria-label="Buka peta tautan"
            title="Peta tautan"
          >
            <GraphIcon />
          </button>
          {activeList.slice(0, 6).map((sheet) => {
            const isActive = sheet.id === activeSheetId;
            return (
              <button
                key={sheet.id}
                type="button"
                className={`binder-item-btn ${isActive ? 'is-active' : ''}`}
                style={{ justifyContent: 'center', padding: '6px' }}
                aria-current={isActive ? 'page' : undefined}
                aria-label={sheet.title || 'Tanpa Judul'}
                title={sheet.title || 'Tanpa Judul'}
                onClick={() => onSelectSheet(sheet.id)}
              >
                {sheet.kind === 'database' ? <TableIcon size={17} /> : <DocIcon size={17} />}
              </button>
            );
          })}
        </div>
      </aside>
    );
  }

  return (
    <>
      <div
        className={`mobile-drawer-backdrop ${drawerOpenMobile ? 'is-open' : ''}`}
        onClick={onCloseDrawerMobile}
        aria-hidden="true"
      />
      <aside
        id="binder-sidebar"
        className={`binder-rail ${drawerOpenMobile ? 'is-drawer-open' : ''}`}
        aria-label="Indeks lembar kerja"
      >
        <div className="binder-actions">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              onCreateDoc(null);
              onCloseDrawerMobile();
            }}
          >
            <PlusIcon size={15} />
            <span>{t(language, 'newNoteBtn')}</span>
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onCreateDatabase();
              onCloseDrawerMobile();
            }}
          >
            <TableIcon size={15} />
            <span>{t(language, 'newTableBtn')}</span>
          </button>
          <button
            ref={closeBtnRef}
            type="button"
            className="btn btn-ghost btn-icon binder-mobile-close"
            onClick={onCloseDrawerMobile}
            aria-label="Tutup indeks lembar"
          >
            <CloseIcon />
          </button>
        </div>

        <nav className="binder-scroll" aria-label="Navigasi binder">
          <div className="binder-section">
            <p className="binder-label">{t(language, 'studioTools')}</p>
            <ul className="binder-list">
              <li>
                <button
                  type="button"
                  data-tour="nav-home"
                  className={`binder-item-btn ${activeTab === 'home' ? 'is-active' : ''}`}
                  onClick={() => {
                    onGoHome();
                    onCloseDrawerMobile();
                  }}
                >
                  <HomeIcon />
                  <span className="binder-item-title">{t(language, 'sidebarHome')}</span>
                </button>
              </li>
              {onOpenCreateTab && (
                <li>
                  <button
                    type="button"
                    data-tour="nav-create"
                    className={`binder-item-btn ${activeTab === 'create' ? 'is-active' : ''}`}
                    onClick={() => {
                      onOpenCreateTab();
                      onCloseDrawerMobile();
                    }}
                  >
                    <PlusIcon />
                    <span className="binder-item-title">{t(language, 'sidebarCreateAi')}</span>
                  </button>
                </li>
              )}
              {onOpenFriendsTab && (
                <li>
                  <button
                    type="button"
                    data-tour="nav-friends"
                    className={`binder-item-btn ${activeTab === 'friends' ? 'is-active' : ''}`}
                    onClick={() => {
                      onOpenFriendsTab();
                      onCloseDrawerMobile();
                    }}
                  >
                    <FriendsIcon />
                    <span className="binder-item-title">
                      {t(language, 'sidebarFriendsShared')}
                      {pendingFriendCount > 0 ? ` (${pendingFriendCount})` : ''}
                    </span>
                  </button>
                </li>
              )}
              <li>
                <button
                  type="button"
                  data-tour="nav-profile"
                  className={`binder-item-btn ${activeTab === 'profile' ? 'is-active' : ''}`}
                  onClick={() => {
                    onOpenProfile();
                    onCloseDrawerMobile();
                  }}
                >
                  <UserProfileIcon />
                  <span className="binder-item-title">{t(language, 'sidebarProfileSettings')}</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="binder-item-btn"
                  onClick={() => {
                    onOpenTemplates();
                    onCloseDrawerMobile();
                  }}
                >
                  <TemplateIcon />
                  <span className="binder-item-title">{t(language, 'sidebarTemplateGallery')} ({TEMPLATES.length})</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="binder-item-btn"
                  onClick={() => {
                    onOpenQuickCapture();
                    onCloseDrawerMobile();
                  }}
                >
                  <CaptureIcon />
                  <span className="binder-item-title">{t(language, 'sidebarQuickCapture')}</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="binder-item-btn"
                  onClick={() => {
                    onOpenReminders();
                    onCloseDrawerMobile();
                  }}
                >
                  <BellIcon />
                  <span className="binder-item-title">
                    {t(language, 'sidebarRemindersWa')}{pendingReminderCount > 0 ? ` (${pendingReminderCount})` : ''}
                  </span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="binder-item-btn"
                  onClick={() => {
                    onOpenGraph();
                    onCloseDrawerMobile();
                  }}
                >
                  <GraphIcon />
                  <span className="binder-item-title">{t(language, 'sidebarGraph')}</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="binder-item-btn"
                  onClick={() => {
                    onOpenFlashcards();
                    onCloseDrawerMobile();
                  }}
                >
                  <CardsIcon />
                  <span className="binder-item-title">{t(language, 'sidebarFlashcards')}</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="binder-item-btn"
                  onClick={() => {
                    onOpenFocus();
                    onCloseDrawerMobile();
                  }}
                >
                  <TimerIcon />
                  <span className="binder-item-title">{t(language, 'sidebarFocus')}</span>
                </button>
              </li>
              {onOpenOnboarding && (
                <li>
                  <button
                    type="button"
                    className="binder-item-btn"
                    onClick={() => {
                      onOpenOnboarding();
                      onCloseDrawerMobile();
                    }}
                  >
                    <HomeIcon />
                    <span className="binder-item-title">{t(language, 'sidebarWelcomeSetup')}</span>
                  </button>
                </li>
              )}
              <li>
                <button
                  type="button"
                  className="binder-item-btn"
                  onClick={() => {
                    onOpenUpdates();
                    onCloseDrawerMobile();
                  }}
                >
                  <UpdateIcon />
                  <span className="binder-item-title">
                    {t(language, 'sidebarUpdates')}{hasAppUpdate ? ` ${t(language, 'sidebarUpdatesNew')}` : ''}
                  </span>
                </button>
              </li>
            </ul>
          </div>

          {pinnedSheets.length > 0 && (
            <div className="binder-section">
              <p className="binder-label">{t(language, 'pinnedSection')}</p>
              <ul className="binder-list">
                {pinnedSheets.map((sheet) => {
                  const isActive = sheet.id === activeSheetId;
                  return (
                    <li key={sheet.id}>
                      <button
                        type="button"
                        className={`binder-item-btn ${isActive ? 'is-active' : ''}`}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => {
                          onSelectSheet(sheet.id);
                          onCloseDrawerMobile();
                        }}
                      >
                        {sheet.icon ? (
                          <span className="binder-emoji-icon" aria-hidden="true">
                            {sheet.icon}
                          </span>
                        ) : sheet.kind === 'database' ? (
                          <TableIcon size={16} />
                        ) : (
                          <DocIcon size={16} />
                        )}
                        <span className="binder-item-title">{sheet.title || 'Tanpa Judul'}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="binder-section">
            <p className="binder-label">{t(language, 'notesSection')}</p>
            {docSheets.length === 0 ? (
              <p style={{ padding: '0 8px', fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                Belum ada lembar naskah.
              </p>
            ) : (
              renderDocTree(null, 0)
            )}
          </div>

          <div className="binder-section">
            <p className="binder-label">{t(language, 'databasesSection')}</p>
            {dbSheets.length === 0 ? (
              <p style={{ padding: '0 8px', fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                Belum ada basis data.
              </p>
            ) : (
              <ul className="binder-list">
                {dbSheets.map((sheet) => {
                  const isActive = sheet.id === activeSheetId;
                  return (
                    <li key={sheet.id}>
                      <button
                        type="button"
                        className={`binder-item-btn ${isActive ? 'is-active' : ''}`}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => {
                          onSelectSheet(sheet.id);
                          onCloseDrawerMobile();
                        }}
                      >
                        {sheet.locked ? (
                          <LockIcon size={15} />
                        ) : sheet.icon ? (
                          <span className="binder-emoji-icon" aria-hidden="true">
                            {sheet.icon}
                          </span>
                        ) : (
                          <TableIcon size={16} />
                        )}
                        <span className="binder-item-title">{sheet.title || 'Tanpa Judul'}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {trashSheets.length > 0 && (
            <div className="binder-section">
              <p className="binder-label">{t(language, 'trashSection')} ({trashSheets.length})</p>
              <ul className="binder-list">
                {trashSheets.map((sheet) => {
                  const isActive = sheet.id === activeSheetId;
                  return (
                    <li key={sheet.id}>
                      <button
                        type="button"
                        className={`binder-item-btn ${isActive ? 'is-active' : ''}`}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => {
                          onSelectSheet(sheet.id);
                          onCloseDrawerMobile();
                        }}
                      >
                        <TrashIcon size={15} />
                        <span className="binder-item-title">{sheet.title || 'Tanpa Judul'}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </nav>

        <div className="binder-footer">
          <div className="binder-footer-row">
            <button type="button" className="btn btn-sm" onClick={onExportJson}>
              {t(language, 'backupJson')}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              {t(language, 'importFiles')}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.md,.markdown,.txt"
              multiple
              className="sr-only"
              aria-label="Pilih berkas JSON atau Markdown untuk diimpor"
              onChange={(e) => {
                onImportFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </div>
        </div>
      </aside>
    </>
  );
};
