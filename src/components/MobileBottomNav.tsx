import React from 'react';
import { DocIcon, MenuIcon, PlusIcon, SyncIcon } from './Icons';

interface MobileBottomNavProps {
  drawerOpen: boolean;
  syncOpen: boolean;
  onOpenDrawer: () => void;
  onFocusCanvas: () => void;
  onQuickCreate: () => void;
  onOpenSync: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  drawerOpen,
  syncOpen,
  onOpenDrawer,
  onFocusCanvas,
  onQuickCreate,
  onOpenSync,
}) => {
  return (
    <nav className="mobile-bottom-nav" aria-label="Navigasi utama ponsel">
      <button
        type="button"
        className={`mobile-nav-btn ${drawerOpen ? 'is-active' : ''}`}
        onClick={onOpenDrawer}
      >
        <MenuIcon size={18} />
        <span>Indeks</span>
      </button>
      <button
        type="button"
        className={`mobile-nav-btn ${!drawerOpen && !syncOpen ? 'is-active' : ''}`}
        onClick={onFocusCanvas}
      >
        <DocIcon size={18} />
        <span>Naskah</span>
      </button>
      <button type="button" className="mobile-nav-btn" onClick={onQuickCreate}>
        <PlusIcon size={18} />
        <span>Tambah</span>
      </button>
      <button
        type="button"
        className={`mobile-nav-btn ${syncOpen ? 'is-active' : ''}`}
        onClick={onOpenSync}
      >
        <SyncIcon size={18} />
        <span>Sinkron</span>
      </button>
    </nav>
  );
};
