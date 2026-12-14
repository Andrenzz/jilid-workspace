import React from 'react';
import { t } from '../lib/i18n';
import type { AppLanguage, MainTabId } from '../types/workspace';
import {
  DocIcon,
  FriendsIcon,
  HomeIcon,
  PlusIcon,
  UserProfileIcon,
} from './Icons';

interface MobileBottomNavProps {
  activeTab: MainTabId;
  language: AppLanguage;
  pendingFriendCount?: number;
  onSelectTab: (tab: MainTabId) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  language,
  pendingFriendCount = 0,
  onSelectTab,
}) => {
  return (
    <nav className="mobile-bottom-nav" aria-label="Navigasi utama ponsel">
      <button
        type="button"
        data-tour="nav-home"
        className={`mobile-nav-btn ${activeTab === 'home' ? 'is-active' : ''}`}
        onClick={() => onSelectTab('home')}
      >
        <HomeIcon size={18} />
        <span>{t(language, 'navHome')}</span>
      </button>

      <button
        type="button"
        data-tour="nav-doc"
        className={`mobile-nav-btn ${activeTab === 'doc' ? 'is-active' : ''}`}
        onClick={() => onSelectTab('doc')}
      >
        <DocIcon size={18} />
        <span>{t(language, 'navDoc')}</span>
      </button>

      <button
        type="button"
        data-tour="nav-create"
        className={`mobile-nav-btn is-center-create ${activeTab === 'create' ? 'is-active' : ''}`}
        aria-label={t(language, 'navCreate')}
        onClick={() => onSelectTab('create')}
      >
        <span className="mobile-center-fab" aria-hidden="true">
          <PlusIcon size={20} />
        </span>
        <span>{t(language, 'navCreate')}</span>
      </button>

      <button
        type="button"
        data-tour="nav-friends"
        className={`mobile-nav-btn ${activeTab === 'friends' ? 'is-active' : ''}`}
        onClick={() => onSelectTab('friends')}
      >
        <span style={{ position: 'relative', display: 'inline-flex' }}>
          <FriendsIcon size={18} />
          {pendingFriendCount > 0 && (
            <span className="mobile-nav-badge" aria-label={`${pendingFriendCount} permintaan baru`}>
              {pendingFriendCount}
            </span>
          )}
        </span>
        <span>{t(language, 'navFriends')}</span>
      </button>

      <button
        type="button"
        data-tour="nav-profile"
        className={`mobile-nav-btn ${activeTab === 'profile' ? 'is-active' : ''}`}
        onClick={() => onSelectTab('profile')}
      >
        <UserProfileIcon size={18} />
        <span>{t(language, 'navProfile')}</span>
      </button>
    </nav>
  );
};
