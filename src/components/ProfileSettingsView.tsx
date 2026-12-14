import React, { useEffect, useState } from 'react';
import { getLanguageLocale, LANGUAGE_OPTIONS, t } from '../lib/i18n';
import {
  NOTIFICATION_SOUND_OPTIONS,
  playIntroSignatureSound,
  playNotificationSound,
} from '../lib/soundEngine';
import { COVER_PRESETS, resolveCoverStyle } from '../lib/visualPresets';
import type {
  AppAccentId,
  AppFontId,
  AppFontSize,
  AppLanguage,
  AppPreferences,
  AuthUser,
  NotificationSoundId,
  Sheet,
  ThemeMode,
  UserProfile,
} from '../types/workspace';

export type ProfileSettingsSubTab = 'profile' | 'appearance' | 'sound';

interface ProfileSettingsViewProps {
  user: AuthUser | null;
  profile: UserProfile;
  sheets: Sheet[];
  theme: ThemeMode;
  prefs: AppPreferences;
  notifSound: NotificationSoundId;
  introSoundEnabled: boolean;
  initialSubTab?: ProfileSettingsSubTab;
  onSaveProfile: (patch: Partial<UserProfile>) => Promise<UserProfile>;
  onUpdatePrefs: (patch: Partial<AppPreferences>) => void;
  onToggleTheme: () => void;
  onChangeNotifSound: (sound: NotificationSoundId) => Promise<void>;
  onChangeIntroSoundEnabled: (enabled: boolean) => Promise<void>;
  onReplayIntro: () => void;
  onStartGuidedTour: () => void;
  onOpenSheet: (sheetId: string) => void;
  onToggleSheetPublic: (sheetId: string, isPublic: boolean) => void;
  onOpenReminders: () => void;
  onOpenSync: () => void;
  onOpenUpdates: () => void;
  onOpenOnboarding?: () => void;
  onOpenSetPassword?: () => void;
}

const WALLPAPERS = [
  { id: 'none', label: 'Polos Standar', bg: '' },
  { id: 'paper-dots', label: 'Titik Kertas', bg: 'radial-gradient(rgba(27,25,23,0.09) 1px, transparent 1px)' },
  { id: 'paper-grid', label: 'Kotak Halus', bg: 'linear-gradient(to right, rgba(27,25,23,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(27,25,23,0.05) 1px, transparent 1px)' },
  { id: 'warm-wash', label: 'Gradasi Hangat', bg: 'linear-gradient(155deg, rgba(158,59,36,0.07) 0%, transparent 55%, rgba(212,163,104,0.08) 100%)' },
  { id: 'sage-wash', label: 'Daun Tenang', bg: 'linear-gradient(155deg, rgba(33,90,69,0.08) 0%, transparent 60%)' },
  { id: 'sky-wash', label: 'Langit Pagi', bg: 'linear-gradient(155deg, rgba(36,87,122,0.08) 0%, transparent 60%)' },
];

const ACCENTS: Array<{ id: AppAccentId; label: string; hex: string }> = [
  { id: 'terracotta', label: 'Terakota', hex: '#9e3b24' },
  { id: 'forest', label: 'Hutan', hex: '#215a45' },
  { id: 'ocean', label: 'Samudra', hex: '#24577a' },
  { id: 'plum', label: 'Plum', hex: '#634375' },
  { id: 'ink', label: 'Tinta', hex: '#2d2926' },
];

async function compressProfileImage(file: File, maxW: number, maxH: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const ratio = Math.min(maxW / Math.max(1, img.width), maxH / Math.max(1, img.height), 1);
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function makeInitials(name: string): string {
  const parts = (name || 'J').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0] || 'J').slice(0, 2).toUpperCase();
}

function formatJoinedDate(iso: string, lang: AppLanguage): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return t(lang, 'justNow');
  return new Date(ts).toLocaleDateString(getLanguageLocale(lang), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export const ProfileSettingsView: React.FC<ProfileSettingsViewProps> = ({
  user,
  profile,
  sheets,
  theme,
  prefs,
  notifSound,
  introSoundEnabled,
  initialSubTab = 'profile',
  onSaveProfile,
  onUpdatePrefs,
  onToggleTheme,
  onChangeNotifSound,
  onChangeIntroSoundEnabled,
  onReplayIntro,
  onStartGuidedTour,
  onOpenSheet,
  onToggleSheetPublic,
  onOpenReminders,
  onOpenSync,
  onOpenUpdates,
  onOpenOnboarding,
  onOpenSetPassword,
}) => {
  const [subTab, setSubTab] = useState<ProfileSettingsSubTab>(initialSubTab);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username);
  const [statusText, setStatusText] = useState(profile.statusText);
  const [bio, setBio] = useState(profile.bio);
  const [location, setLocation] = useState(profile.location);
  const [website, setWebsite] = useState(profile.website);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [bannerUrl, setBannerUrl] = useState(profile.bannerUrl);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setDisplayName(profile.displayName);
    setUsername(profile.username);
    setStatusText(profile.statusText);
    setBio(profile.bio);
    setLocation(profile.location);
    setWebsite(profile.website);
    setAvatarUrl(profile.avatarUrl);
    setBannerUrl(profile.bannerUrl);
  }, [profile]);

  const myPublicSheets = sheets.filter((s) => s.deletedAt === null && s.isPublic && !s.locked);

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await onSaveProfile({
        displayName,
        username,
        statusText,
        bio,
        location,
        website,
        avatarUrl,
        bannerUrl,
      });
      setStatusMsg('Profil berhasil disimpan dan diperbarui.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan profil.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="page-hub-studio" aria-labelledby="profile-settings-title">
      <div className="home-feed-head">
        <h1 id="profile-settings-title">{t(prefs.language, 'profileTabTitle')}</h1>
        <p className="home-feed-sub">
          {user ? `${user.email}` : t(prefs.language, 'syncLocal')} ·{' '}
          {formatJoinedDate(profile.joinedAt, prefs.language)}
        </p>
      </div>

      <div className="auth-tabs" role="tablist" aria-label={t(prefs.language, 'profileTabTitle')}>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'profile'}
          className="view-tab"
          onClick={() => setSubTab('profile')}
        >
          {t(prefs.language, 'profileSubProfile')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'appearance'}
          className="view-tab"
          onClick={() => setSubTab('appearance')}
        >
          {t(prefs.language, 'profileSubAppearance')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'sound'}
          className="view-tab"
          onClick={() => setSubTab('sound')}
        >
          {t(prefs.language, 'profileSubSound')}
        </button>
      </div>

      {statusMsg && (
        <div role="status" className="alert-box alert-box--ok">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="alert-box alert-box--err">
          {errorMsg}
        </div>
      )}

      {subTab === 'profile' && (
        <div className="modal-form">
          <section className="profile-showcase-card">
            <div
              className="profile-banner"
              style={resolveCoverStyle(bannerUrl || 'grad:terracotta')}
            />
            <div className="profile-showcase-body">
              <div className="profile-avatar-row">
                <div className="profile-avatar-circle">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt={displayName || 'Foto profil'} />
                  ) : (
                    <span>{makeInitials(displayName || 'Jilid')}</span>
                  )}
                </div>
                <span className="profile-stat-pill">
                  {myPublicSheets.length} Catatan Publik
                </span>
              </div>
              <div className="profile-identity-text">
                <div className="profile-name-line">
                  <h3>{displayName || 'Pengguna Jilid'}</h3>
                  {username && <span className="profile-handle">@{username}</span>}
                </div>
                {statusText && <p className="profile-status-badge">{statusText}</p>}
                {bio && <p className="profile-bio-text">{bio}</p>}
                <div className="profile-meta-chips">
                  <span>{formatJoinedDate(profile.joinedAt, prefs.language)}</span>
                  {location && <span>Lokasi: {location}</span>}
                  {website && <span>{website}</span>}
                </div>
              </div>
            </div>
          </section>

          <form className="home-panel modal-form" onSubmit={handleSaveSubmit}>
            <div className="profile-media-controls">
              <label className="btn btn-sm block-upload-btn">
                <span>Unggah Foto Profil</span>
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setAvatarUrl(await compressProfileImage(f, 320, 320));
                  }}
                />
              </label>
              <label className="btn btn-sm block-upload-btn">
                <span>Unggah Banner Profil</span>
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setBannerUrl(await compressProfileImage(f, 1200, 420));
                  }}
                />
              </label>
            </div>

            <div className="profile-banner-presets">
              <span className="customize-group-label">Atau pilih banner cepat:</span>
              <div className="profile-banner-preset-row">
                {COVER_PRESETS.slice(0, 8).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`profile-mini-banner ${bannerUrl === preset.url ? 'is-selected' : ''}`}
                    style={resolveCoverStyle(preset.url)}
                    title={preset.label}
                    aria-label={`Pilih banner ${preset.label}`}
                    onClick={() => setBannerUrl(preset.url)}
                  />
                ))}
              </div>
            </div>

            <div className="tpl-controls" style={{ marginBottom: 0 }}>
              <div className="field-group" style={{ flex: '1 1 200px' }}>
                <label htmlFor="prof-display-name">Nama Tampilan</label>
                <input
                  id="prof-display-name"
                  type="text"
                  className="field-control"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />
              </div>
              <div className="field-group" style={{ flex: '1 1 180px' }}>
                <label htmlFor="prof-username">Username (@)</label>
                <input
                  id="prof-username"
                  type="text"
                  className="field-control"
                  value={username}
                  onChange={(e) =>
                    setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))
                  }
                  required
                />
              </div>
            </div>

            <div className="tpl-controls" style={{ marginBottom: 0 }}>
              <div className="field-group" style={{ flex: '1 1 200px' }}>
                <label htmlFor="prof-status">Status / Aktivitas</label>
                <input
                  id="prof-status"
                  type="text"
                  className="field-control"
                  value={statusText}
                  placeholder="Mis. Menulis catatan kuliah & proyek baru"
                  onChange={(e) => setStatusText(e.target.value)}
                />
              </div>
              <div className="field-group" style={{ flex: '1 1 160px' }}>
                <label htmlFor="prof-location">Lokasi</label>
                <input
                  id="prof-location"
                  type="text"
                  className="field-control"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="prof-bio">Biodata</label>
              <textarea
                id="prof-bio"
                rows={3}
                className="field-control"
                style={{ height: 'auto', paddingTop: 10, paddingBottom: 10 }}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="prof-website">Tautan Web / Portofolio</label>
              <input
                id="prof-website"
                type="text"
                className="field-control"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

            <div>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Menyimpan...' : t(prefs.language, 'saveProfile')}
              </button>
            </div>
          </form>

          {myPublicSheets.length > 0 && (
            <div className="home-panel">
              <h2>Catatan Publik Saya ({myPublicSheets.length})</h2>
              <ul className="social-public-list">
                {myPublicSheets.map((s) => (
                  <li key={s.id} className="social-public-item">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ flex: 1, justifyContent: 'flex-start' }}
                      onClick={() => onOpenSheet(s.id)}
                    >
                      <span>{s.icon || '📄'}</span>
                      <span>{s.title || 'Tanpa Judul'}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onToggleSheetPublic(s.id, false)}
                    >
                      Ubah ke Privat
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {subTab === 'appearance' && (
        <div className="modal-form">
          <div className="home-panel modal-form">
            <h2>Tema, Warna Aksen &amp; Bahasa</h2>
            <div className="settings-option-row">
              <div>
                <strong>Mode Tampilan</strong>
                <div className="account-sub">Saat ini: {theme === 'dark' ? 'Gelap' : 'Terang'}</div>
              </div>
              <button type="button" className="btn btn-sm" onClick={onToggleTheme}>
                Ganti ke Mode {theme === 'dark' ? 'Terang' : 'Gelap'}
              </button>
            </div>

            <div>
              <strong className="customize-group-label">Warna Aksen</strong>
              <div className="home-chip-row" style={{ marginTop: 6 }}>
                {ACCENTS.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    className={`home-chip-pill ${prefs.accent === acc.id ? 'is-selected' : ''}`}
                    onClick={() => onUpdatePrefs({ accent: acc.id })}
                  >
                    <span className="accent-swatch-dot" style={{ backgroundColor: acc.hex }} />
                    <span>{acc.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="tpl-controls" style={{ marginBottom: 0 }}>
              <div className="field-group" style={{ flex: '1 1 180px' }}>
                <label htmlFor="pref-language">{t(prefs.language, 'appearanceLanguage')}</label>
                <select
                  id="pref-language"
                  className="field-control"
                  value={prefs.language}
                  onChange={(e) => onUpdatePrefs({ language: e.target.value as AppLanguage })}
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group" style={{ flex: '1 1 180px' }}>
                <label htmlFor="pref-font">{t(prefs.language, 'appearanceFont')}</label>
                <select
                  id="pref-font"
                  className="field-control"
                  value={prefs.fontFamily}
                  onChange={(e) => onUpdatePrefs({ fontFamily: e.target.value as AppFontId })}
                >
                  <option value="editorial">Editorial (Newsreader + Jakarta Sans)</option>
                  <option value="sans">Modern Sans (Plus Jakarta Sans)</option>
                  <option value="classic">Klasik Buku (Georgia Serif)</option>
                  <option value="mono">Kode &amp; Catatan Teknis (IBM Plex Mono)</option>
                </select>
              </div>

              <div className="field-group" style={{ flex: '1 1 140px' }}>
                <label htmlFor="pref-font-size">Ukuran Huruf</label>
                <select
                  id="pref-font-size"
                  className="field-control"
                  value={prefs.fontSize}
                  onChange={(e) => onUpdatePrefs({ fontSize: e.target.value as AppFontSize })}
                >
                  <option value="sm">Ringkas (Kecil)</option>
                  <option value="md">Standar (Normal)</option>
                  <option value="lg">Nyaman Baca (Besar)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="home-panel modal-form">
            <h2>Wallpaper Ruang Kerja</h2>
            <p className="account-sub">
              Hias latar belakang ruang kerja dengan pola kertas halus atau foto wallpaper pilihan
              Anda sendiri.
            </p>
            <div className="wallpaper-grid">
              {WALLPAPERS.map((wp) => {
                const selected = prefs.wallpaperId === wp.id && !prefs.wallpaperUrl;
                return (
                  <button
                    key={wp.id}
                    type="button"
                    className={`wallpaper-card ${selected ? 'is-selected' : ''}`}
                    onClick={() => onUpdatePrefs({ wallpaperId: wp.id, wallpaperUrl: '' })}
                  >
                    <span
                      className="wallpaper-preview"
                      style={wp.bg ? { backgroundImage: wp.bg, backgroundSize: wp.id === 'paper-dots' || wp.id === 'paper-grid' ? '18px 18px' : 'cover' } : undefined}
                    />
                    <span>{wp.label}</span>
                  </button>
                );
              })}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <label className="btn btn-sm block-upload-btn">
                <span>Unggah Wallpaper Kustom</span>
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const url = await compressProfileImage(f, 1280, 960);
                    onUpdatePrefs({ wallpaperId: 'custom', wallpaperUrl: url });
                  }}
                />
              </label>
              {prefs.wallpaperUrl && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onUpdatePrefs({ wallpaperId: 'none', wallpaperUrl: '' })}
                >
                  Hapus Wallpaper Kustom
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'sound' && (
        <div className="modal-form">
          <div className="home-panel modal-form">
            <h2>Animasi Logo &amp; Suara Ciri Khas</h2>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <label className="check-inline">
                <input
                  type="checkbox"
                  checked={introSoundEnabled}
                  onChange={(e) => {
                    void onChangeIntroSoundEnabled(e.target.checked);
                  }}
                />
                <span>Putar suara intro saat masuk aplikasi</span>
              </label>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => void playIntroSignatureSound()}
                >
                  Putar Suara Intro
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={onReplayIntro}>
                  Putar Animasi Logo
                </button>
              </div>
            </div>
          </div>

          <div className="home-panel modal-form">
            <h2>Suara Notifikasi Pengingat</h2>
            <div className="sound-option-list" role="radiogroup" aria-label="Pilih suara notifikasi">
              {NOTIFICATION_SOUND_OPTIONS.map((opt) => {
                const selected = notifSound === opt.id;
                return (
                  <div
                    key={opt.id}
                    className={`sound-option-card ${selected ? 'is-selected' : ''}`}
                  >
                    <label className="sound-option-main">
                      <input
                        type="radio"
                        name="jilid-pref-sound"
                        checked={selected}
                        onChange={() => {
                          void onChangeNotifSound(opt.id);
                          if (opt.id !== 'silent') void playNotificationSound(opt.id);
                        }}
                      />
                      <div>
                        <strong>{opt.label}</strong>
                        <div className="account-sub">{opt.description}</div>
                      </div>
                    </label>
                    {opt.id !== 'silent' && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => void playNotificationSound(opt.id)}
                      >
                        Putar
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="home-panel modal-form">
            <h2>{t(prefs.language, 'accountGuidesTitle')}</h2>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-sm" onClick={onOpenSync}>
                {t(prefs.language, 'syncAccountBtn')}
              </button>
              {user && onOpenSetPassword && (
                <button type="button" className="btn btn-sm" onClick={onOpenSetPassword}>
                  {t(prefs.language, 'setChangePasswordBtn')}
                </button>
              )}
              <button type="button" className="btn btn-sm" onClick={onOpenReminders}>
                {t(prefs.language, 'sidebarRemindersWa')}
              </button>
              {onOpenOnboarding && (
                <button type="button" className="btn btn-sm" onClick={onOpenOnboarding}>
                  {t(prefs.language, 'reopenWelcomeBtn')}
                </button>
              )}
              <button type="button" className="btn btn-sm" onClick={onStartGuidedTour}>
                {t(prefs.language, 'replayTourBtn')}
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={onOpenUpdates}>
                {t(prefs.language, 'checkUpdatesBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
