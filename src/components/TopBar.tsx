import React from 'react';
import { TEMPLATES } from '../lib/templates';
import type { SyncStatus, ThemeMode } from '../types/workspace';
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
  onOpenReminders: () => void;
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
}

function getSyncLabel(status: SyncStatus, pendingCount: number): string {
  switch (status) {
    case 'syncing':
      return 'Menyinkronkan...';
    case 'synced':
      return 'Tersinkron';
    case 'offline_pending':
      return pendingCount > 0 ? `Tertunda (${pendingCount})` : 'Offline';
    case 'error':
      return 'Sinkron gagal';
    default:
      return 'Lokal';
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
  onOpenReminders,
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
}) => {
  const initial = (profileName || 'J').trim().charAt(0).toUpperCase() || 'J';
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
          aria-label="Cari catatan dan basis data (Ctrl+K)"
        >
          <SearchIcon size={16} />
          <span>Cari... (Ctrl+K)</span>
        </button>

        <button
          type="button"
          className="btn btn-sm topbar-hide-mobile"
          onClick={onOpenTemplates}
          aria-label={`Buka galeri ${TEMPLATES.length} template`}
        >
          <TemplateIcon size={15} />
          <span>Template ({TEMPLATES.length})</span>
        </button>

        <button
          type="button"
          className="btn btn-sm topbar-hide-mobile"
          onClick={onOpenReminders}
          aria-label="Buka tugas dan pengingat WhatsApp"
        >
          <BellIcon size={15} />
          <span>Pengingat{pendingReminderCount > 0 ? ` (${pendingReminderCount})` : ''}</span>
        </button>

        <button
          type="button"
          className="btn btn-sm topbar-hide-mobile"
          onClick={onOpenFocus}
          aria-label="Buka timer fokus"
        >
          <TimerIcon size={15} />
          <span>Fokus</span>
        </button>
      </div>

      <div className="topbar-right">
        <button
          type="button"
          className="sync-pill"
          onClick={onOpenSync}
          aria-label={`Status sinkronisasi: ${getSyncLabel(syncStatus, pendingCount)}`}
          title={getSyncLabel(syncStatus, pendingCount)}
        >
          <span className={`sync-dot sync-dot--${syncStatus}`} aria-hidden="true" />
          <SyncIcon size={15} />
          <span className="sync-pill-label">{getSyncLabel(syncStatus, pendingCount)}</span>
        </button>

        <button
          type="button"
          className="btn btn-ghost btn-icon topbar-mobile-bell"
          onClick={onOpenReminders}
          aria-label="Pengingat dan Bot WhatsApp"
          title="Pengingat & Bot WA"
        >
          <BellIcon size={18} />
          {pendingReminderCount > 0 && (
            <span className="topbar-bell-badge" aria-hidden="true">
              {pendingReminderCount > 9 ? '9+' : pendingReminderCount}
            </span>
          )}
        </button>

        <button
          type="button"
          className="btn btn-ghost btn-icon topbar-hide-mobile"
          onClick={onToggleInspector}
          aria-pressed={inspectorOpen}
          aria-label={inspectorOpen ? 'Tutup panel informasi' : 'Buka panel informasi'}
          title={inspectorOpen ? 'Tutup panel informasi' : 'Buka panel informasi'}
        >
          <InspectorIcon />
        </button>

        {onOpenSettings && (
          <button
            type="button"
            className="btn btn-ghost btn-icon topbar-hide-mobile"
            onClick={onOpenSettings}
            aria-label="Pengaturan tampilan dan suara"
            title="Pengaturan"
          >
            <SettingsIcon size={17} />
          </button>
        )}

        <button
          type="button"
          className="topbar-avatar-btn"
          onClick={onOpenProfile}
          aria-label="Buka profil, teman, dan pengaturan suara"
          title="Profil, Teman & Suara"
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
          aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          title={theme === 'dark' ? 'Mode terang' : 'Mode gelap'}
        >
          <SunMoonIcon dark={theme === 'dark'} />
        </button>
      </div>
    </header>
  );
};
