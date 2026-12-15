import React from 'react';
import { t } from '../lib/i18n';
import { TEMPLATES } from '../lib/templates';
import type { AppLanguage, SyncStatus, ThemeMode } from '../types/workspace';
import {
  BellIcon,
  InspectorIcon,
  JilidMark,
  MenuIcon,
  SearchIcon,
  SettingsIcon,
  SunMoonIcon,
  SyncIcon,
  TemplateIcon,
  TimerIcon,
} from './Icons';

interface TopBarProps {
  railOpen: boolean;
  onToggleRail: () => void;
  onGoHome: () => void;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  onOpenSearch: () => void;
  onOpenTemplates: () => void;
  onOpenNotifications: () => void;
  unreadNotifCount: number;
  pendingReminderCount: number;
  onOpenFocus: () => void;
  onOpenSync: () => void;
  syncStatus: SyncStatus;
  pendingCount: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenProfile: () => void;
  onOpenSettings?: () => void;
  profileName?: string;
  profileAvatarUrl?: string;
  pendingFriendCount?: number;
  language?: AppLanguage;
}

function getSyncLabel(status: SyncStatus, pendingCount: number, lang: AppLanguage): string {
  switch (status) {
    case 'syncing':
      return t(lang, 'syncSyncing');
    case 'synced':
      return t(lang, 'syncSynced');
    case 'offline_pending':
      return pendingCount > 0 ? `${t(lang, 'syncPending')} (${pendingCount})` : t(lang, 'syncOffline');
    case 'error':
      return t(lang, 'syncError');
    default:
      return t(lang, 'syncLocal');
  }
}

export const TopBar: React.FC<TopBarProps> = ({
  railOpen,
  onToggleRail,
  onGoHome,
  inspectorOpen,
  onToggleInspector,
  onOpenSearch,
  onOpenTemplates,
  onOpenNotifications,
  unreadNotifCount,
  pendingReminderCount,
  onOpenFocus,
  onOpenSync,
  syncStatus,
  pendingCount,
  theme,
  onToggleTheme,
  onOpenProfile,
  onOpenSettings,
  profileName,
  profileAvatarUrl,
  pendingFriendCount = 0,
  language = 'id',
}) => {
  const initial = (profileName || 'J').trim().charAt(0).toUpperCase() || 'J';
  const syncLabel = getSyncLabel(syncStatus, pendingCount, language);
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          data-tour="sidebar-toggle"
          className="btn btn-ghost btn-icon topbar-index-toggle"
          onClick={onToggleRail}
          aria-expanded={railOpen}
          aria-controls="binder-sidebar"
          aria-label={railOpen ? 'Tutup indeks lembar' : 'Buka indeks lembar'}
          title={railOpen ? 'Tutup indeks lembar' : 'Buka indeks lembar'}
        >
          <MenuIcon />
        </button>

        <button
          type="button"
          className="brand-btn"
          onClick={onGoHome}
          aria-label="Kembali ke Beranda Jilid"
          title="Kembali ke Beranda Jilid"
        >
          <JilidMark size={24} />
          <span className="brand-name">Jilid</span>
        </button>

        <button
          type="button"
          className="btn btn-sm topbar-hide-mobile"
          onClick={onOpenSearch}
          aria-label={t(language, 'searchShort')}
        >
          <SearchIcon size={16} />
          <span>{t(language, 'searchShort')}</span>
        </button>

        <button
          type="button"
          className="btn btn-sm topbar-hide-mobile"
          onClick={onOpenTemplates}
          aria-label={`${t(language, 'templatesShort')} (${TEMPLATES.length})`}
        >
          <TemplateIcon size={15} />
          <span>{t(language, 'templatesShort')} ({TEMPLATES.length})</span>
        </button>

        <button
          type="button"
          className="btn btn-sm topbar-hide-mobile"
          onClick={onOpenNotifications}
          aria-label={t(language, 'remindersLabel')}
        >
          <BellIcon size={15} />
          <span>
            Notifikasi{unreadNotifCount > 0 ? ` (${unreadNotifCount})` : pendingReminderCount > 0 ? ` (${pendingReminderCount})` : ''}
          </span>
        </button>

        <button
          type="button"
          className="btn btn-sm topbar-hide-mobile"
          onClick={onOpenFocus}
          aria-label={t(language, 'focusLabel')}
        >
          <TimerIcon size={15} />
          <span>{t(language, 'focusLabel')}</span>
        </button>
      </div>

      <div className="topbar-right">
        <button
          type="button"
          className="sync-pill"
          onClick={onOpenSync}
          aria-label={syncLabel}
          title={syncLabel}
        >
          <span className={`sync-dot sync-dot--${syncStatus}`} aria-hidden="true" />
          <SyncIcon size={15} />
          <span className="sync-pill-label">{syncLabel}</span>
        </button>

        <button
          type="button"
          className="btn btn-ghost btn-icon topbar-mobile-bell"
          onClick={onOpenNotifications}
          aria-label="Pusat Notifikasi"
          title="Pusat Notifikasi"
        >
          <BellIcon size={18} />
          {(unreadNotifCount > 0 || pendingReminderCount > 0) && (
            <span className="topbar-bell-badge" aria-hidden="true">
              {unreadNotifCount > 0
                ? unreadNotifCount > 9
                  ? '9+'
                  : unreadNotifCount
                : pendingReminderCount > 9
                ? '9+'
                : pendingReminderCount}
            </span>
          )}
        </button>

        <button
          type="button"
          className="btn btn-ghost btn-icon topbar-hide-mobile"
          onClick={onToggleInspector}
          aria-pressed={inspectorOpen}
          aria-label="Info"
          title="Info"
        >
          <InspectorIcon />
        </button>

        {onOpenSettings && (
          <button
            type="button"
            className="btn btn-ghost btn-icon topbar-hide-mobile"
            onClick={onOpenSettings}
            aria-label={t(language, 'settingsLabel')}
            title={t(language, 'settingsLabel')}
          >
            <SettingsIcon size={17} />
          </button>
        )}

        <button
          type="button"
          className="topbar-avatar-btn"
          onClick={onOpenProfile}
          aria-label={t(language, 'profileTabTitle')}
          title={t(language, 'profileTabTitle')}
        >
          {profileAvatarUrl ? (
            <img src={profileAvatarUrl} alt={profileName || 'Profil'} className="topbar-avatar-img" />
          ) : (
            <span className="topbar-avatar-fallback">{initial}</span>
          )}
          {pendingFriendCount > 0 && <span className="topbar-avatar-dot" aria-hidden="true" />}
        </button>

        <button
          type="button"
          className="btn btn-ghost btn-icon topbar-hide-mobile"
          onClick={onToggleTheme}
          aria-pressed={theme === 'dark'}
          aria-label={theme === 'dark' ? t(language, 'themeLight') : t(language, 'themeDark')}
          title={theme === 'dark' ? t(language, 'themeLight') : t(language, 'themeDark')}
        >
          <SunMoonIcon dark={theme === 'dark'} />
        </button>
      </div>
    </header>
  );
};
