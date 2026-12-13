import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  NOTIFICATION_SOUND_OPTIONS,
  playIntroSignatureSound,
  playNotificationSound,
} from '../lib/soundEngine';
import {
  isSupabaseEnabled,
  sbAcceptFriendRequest,
  sbDeleteFriendship,
  sbGetProfilesByIds,
  sbListFriendships,
  sbListPublicSheetsByUser,
  sbSearchProfiles,
  sbSendFriendRequest,
} from '../lib/supabaseClient';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';
import { COVER_PRESETS, resolveCoverStyle } from '../lib/visualPresets';
import type {
  AuthUser,
  FriendshipRecord,
  NotificationSoundId,
  Sheet,
  UserProfile,
} from '../types/workspace';
import { CloseIcon } from './Icons';

export type ProfileSocialTab = 'profile' | 'friends' | 'sound';

interface ProfileSocialModalProps {
  open: boolean;
  initialTab?: ProfileSocialTab;
  onClose: () => void;
  user: AuthUser | null;
  profile: UserProfile;
  sheets: Sheet[];
  notifSound: NotificationSoundId;
  introSoundEnabled: boolean;
  onSaveProfile: (patch: Partial<UserProfile>) => Promise<UserProfile>;
  onChangeNotifSound: (sound: NotificationSoundId) => Promise<void>;
  onChangeIntroSoundEnabled: (enabled: boolean) => Promise<void>;
  onReplayIntro: () => void;
  onOpenSheet: (sheetId: string) => void;
  onToggleSheetPublic: (sheetId: string, isPublic: boolean) => void;
  onClonePublicSheet: (sheet: Sheet, authorName: string) => void;
  onOpenSync: () => void;
  onPendingFriendsCountChange?: (count: number) => void;
}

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

function formatJoinedDate(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'Baru bergabung';
  return new Date(ts).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function makeInitials(name: string): string {
  const parts = (name || 'J').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0] || 'J').slice(0, 2).toUpperCase();
}

export const ProfileSocialModal: React.FC<ProfileSocialModalProps> = ({
  open,
  initialTab = 'profile',
  onClose,
  user,
  profile,
  sheets,
  notifSound,
  introSoundEnabled,
  onSaveProfile,
  onChangeNotifSound,
  onChangeIntroSoundEnabled,
  onReplayIntro,
  onOpenSheet,
  onToggleSheetPublic,
  onClonePublicSheet,
  onOpenSync,
  onPendingFriendsCountChange,
}) => {
  const cloudSocialReady = Boolean(user && isSupabaseEnabled());
  const [tab, setTab] = useState<ProfileSocialTab>(initialTab);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Profile form state
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username);
  const [statusText, setStatusText] = useState(profile.statusText);
  const [bio, setBio] = useState(profile.bio);
  const [location, setLocation] = useState(profile.location);
  const [website, setWebsite] = useState(profile.website);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [bannerUrl, setBannerUrl] = useState(profile.bannerUrl);

  // Friends & Discovery state
  const [searchQuery, setSearchQuery] = useState('');
  const [friendships, setFriendships] = useState<FriendshipRecord[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string, UserProfile>>({});
  const [directoryProfiles, setDirectoryProfiles] = useState<UserProfile[]>([]);
  const [loadingSocial, setLoadingSocial] = useState(false);
  const [viewedProfile, setViewedProfile] = useState<UserProfile | null>(null);
  const [viewedPublicSheets, setViewedPublicSheets] = useState<Sheet[]>([]);
  const [loadingPublicSheets, setLoadingPublicSheets] = useState(false);
  const [activePublicSheet, setActivePublicSheet] = useState<Sheet | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  useModalFocusTrap(open, dialogRef, onClose, closeBtnRef);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setStatusMsg('');
    setErrorMsg('');
    setDisplayName(profile.displayName);
    setUsername(profile.username);
    setStatusText(profile.statusText);
    setBio(profile.bio);
    setLocation(profile.location);
    setWebsite(profile.website);
    setAvatarUrl(profile.avatarUrl);
    setBannerUrl(profile.bannerUrl);
  }, [open, initialTab, profile]);

  const loadSocialDirectory = async (queryText = searchQuery) => {
    if (!user || !isSupabaseEnabled()) return;
    setLoadingSocial(true);
    try {
      const [rels, found] = await Promise.all([
        sbListFriendships(user.id),
        sbSearchProfiles(queryText, user.id),
      ]);
      setFriendships(rels);
      setDirectoryProfiles(found);

      const incomingPending = rels.filter(
        (r) => r.status === 'pending' && r.addresseeId === user.id
      ).length;
      onPendingFriendsCountChange?.(incomingPending);

      const otherIds = Array.from(
        new Set(
          rels.map((r) => (r.requesterId === user.id ? r.addresseeId : r.requesterId))
        )
      );
      const relatedProfiles = await sbGetProfilesByIds(otherIds);
      const map: Record<string, UserProfile> = {};
      for (const p of [...found, ...relatedProfiles]) {
        map[p.userId] = p;
      }
      setProfilesMap(map);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat daftar pengguna.');
    } finally {
      setLoadingSocial(false);
    }
  };

  useEffect(() => {
    if (!open || !cloudSocialReady) return;
    if (tab === 'friends' || tab === 'profile') {
      void loadSocialDirectory('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tab, cloudSocialReady]);

  const acceptedFriends = useMemo(() => {
    if (!user) return [];
    return friendships
      .filter((r) => r.status === 'accepted')
      .map((r) => {
        const peerId = r.requesterId === user.id ? r.addresseeId : r.requesterId;
        return { rel: r, peer: profilesMap[peerId] };
      })
      .filter((item): item is { rel: FriendshipRecord; peer: UserProfile } => Boolean(item.peer));
  }, [friendships, profilesMap, user]);

  const incomingRequests = useMemo(() => {
    if (!user) return [];
    return friendships
      .filter((r) => r.status === 'pending' && r.addresseeId === user.id)
      .map((r) => ({ rel: r, peer: profilesMap[r.requesterId] }))
      .filter((item): item is { rel: FriendshipRecord; peer: UserProfile } => Boolean(item.peer));
  }, [friendships, profilesMap, user]);

  if (!open) return null;

  const myPublicSheets = sheets.filter((s) => s.deletedAt === null && s.isPublic && !s.locked);

  const getRelationWith = (targetUserId: string): FriendshipRecord | null => {
    if (!user) return null;
    return (
      friendships.find(
        (r) =>
          (r.requesterId === user.id && r.addresseeId === targetUserId) ||
          (r.addresseeId === user.id && r.requesterId === targetUserId)
      ) || null
    );
  };

  const handleOpenPersonProfile = async (person: UserProfile) => {
    setViewedProfile(person);
    setActivePublicSheet(null);
    setViewedPublicSheets([]);
    setLoadingPublicSheets(true);
    try {
      const pubs = await sbListPublicSheetsByUser(person.userId);
      setViewedPublicSheets(pubs);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat catatan publik.');
    } finally {
      setLoadingPublicSheets(false);
    }
  };

  const handleSaveProfileSubmit = async (e: React.FormEvent) => {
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

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    await loadSocialDirectory(searchQuery);
  };

  const handleSendFriend = async (targetUserId: string) => {
    if (!user) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await sbSendFriendRequest(user.id, targetUserId);
      setStatusMsg('Permintaan teman dikirim.');
      await loadSocialDirectory(searchQuery);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim permintaan teman.');
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptFriend = async (relId: string) => {
    setBusy(true);
    setErrorMsg('');
    try {
      await sbAcceptFriendRequest(relId);
      setStatusMsg('Permintaan teman diterima.');
      await loadSocialDirectory(searchQuery);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menerima permintaan.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveFriend = async (relId: string) => {
    setBusy(true);
    setErrorMsg('');
    try {
      await sbDeleteFriendship(relId);
      setStatusMsg('Koneksi pertemanan diperbarui.');
      await loadSocialDirectory(searchQuery);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui pertemanan.');
    } finally {
      setBusy(false);
    }
  };

  const renderBannerStyle = (url: string) =>
    url
      ? resolveCoverStyle(url)
      : resolveCoverStyle('grad:terracotta');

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
        aria-labelledby="profile-social-title"
      >
        <div className="modal-head">
          <div>
            <h2 id="profile-social-title">Profil, Teman &amp; Suara Jilid</h2>
            <p className="modal-sub">
              Sesuaikan identitas ruang kerja Anda, temukan teman dan catatan publik mereka,
              serta pilih nada notifikasi dan suara ciri khas saat masuk.
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Tutup jendela profil"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Bagian profil dan sosial">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'profile'}
            className="view-tab"
            onClick={() => setTab('profile')}
          >
            Profil Saya
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'friends'}
            className="view-tab"
            onClick={() => setTab('friends')}
          >
            Teman &amp; Jelajah{incomingRequests.length > 0 ? ` (${incomingRequests.length})` : ''}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'sound'}
            className="view-tab"
            onClick={() => setTab('sound')}
          >
            Suara &amp; Intro
          </button>
        </div>

        {statusMsg && (
          <div role="status" className="alert-box alert-box--ok" style={{ marginTop: 12 }}>
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div role="alert" className="alert-box alert-box--err" style={{ marginTop: 12 }}>
            {errorMsg}
          </div>
        )}

        {tab === 'profile' && (
          <div className="modal-form" style={{ marginTop: 14 }}>
            <section className="profile-showcase-card" aria-label="Pratinjau kartu profil">
              <div className="profile-banner" style={renderBannerStyle(bannerUrl)} />
              <div className="profile-showcase-body">
                <div className="profile-avatar-row">
                  <div className="profile-avatar-circle">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={displayName || 'Foto profil'} />
                    ) : (
                      <span>{makeInitials(displayName || 'Jilid')}</span>
                    )}
                  </div>
                  <div className="profile-stats-pills">
                    <span className="profile-stat-pill">
                      {acceptedFriends.length} Teman
                    </span>
                    <span className="profile-stat-pill">
                      {myPublicSheets.length} Catatan Publik
                    </span>
                  </div>
                </div>

                <div className="profile-identity-text">
                  <div className="profile-name-line">
                    <h3>{displayName || 'Pengguna Jilid'}</h3>
                    {username && <span className="profile-handle">@{username}</span>}
                  </div>
                  {statusText && <p className="profile-status-badge">{statusText}</p>}
                  {bio && <p className="profile-bio-text">{bio}</p>}
                  <div className="profile-meta-chips">
                    <span>Bergabung sejak {formatJoinedDate(profile.joinedAt)}</span>
                    {location && <span>Lokasi: {location}</span>}
                    {website && (
                      <a
                        href={website.startsWith('http') ? website : `https://${website}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {website}
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </section>

            <form className="modal-form" onSubmit={handleSaveProfileSubmit}>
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
                      const url = await compressProfileImage(f, 320, 320);
                      setAvatarUrl(url);
                    }}
                  />
                </label>
                {avatarUrl && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setAvatarUrl('')}
                  >
                    Hapus Foto
                  </button>
                )}

                <label className="btn btn-sm block-upload-btn">
                  <span>Unggah Banner Profil</span>
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const url = await compressProfileImage(f, 1200, 420);
                      setBannerUrl(url);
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
                    placeholder="andrea_jilid"
                    onChange={(e) =>
                      setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))
                    }
                    required
                  />
                </div>
              </div>

              <div className="tpl-controls" style={{ marginBottom: 0 }}>
                <div className="field-group" style={{ flex: '1 1 200px' }}>
                  <label htmlFor="prof-status">Status / Aktivitas Singkat</label>
                  <input
                    id="prof-status"
                    type="text"
                    className="field-control"
                    value={statusText}
                    placeholder="Mis. Lagi kejar target skripsi & olahraga"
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
                    placeholder="Jakarta, Indonesia"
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
                  placeholder="Ceritakan minat, fokus belajar, atau proyek yang sedang dikerjakan..."
                  onChange={(e) => setBio(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="prof-website">Tautan Portofolio / Media Sosial (opsional)</label>
                <input
                  id="prof-website"
                  type="text"
                  className="field-control"
                  value={website}
                  placeholder="https://github.com/username"
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? 'Menyimpan...' : 'Simpan Profil'}
                </button>
              </div>
            </form>

            <section className="account-box" aria-label="Catatan publik saya">
              <strong>Catatan Publik Saya ({myPublicSheets.length})</strong>
              <span className="account-sub">
                Catatan yang dijadikan publik dapat dilihat oleh teman atau pengguna lain saat
                mengunjungi profil Anda. Ubah status lewat menu Lainnya di tiap lembar.
              </span>
              {myPublicSheets.length === 0 ? (
                <span className="account-sub">
                  Belum ada catatan publik. Buka lembar catatan lalu pilih Lainnya &gt; Jadikan
                  Catatan Publik.
                </span>
              ) : (
                <ul className="social-public-list">
                  {myPublicSheets.map((s) => (
                    <li key={s.id} className="social-public-item">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ flex: 1, justifyContent: 'flex-start' }}
                        onClick={() => {
                          onOpenSheet(s.id);
                          onClose();
                        }}
                      >
                        <span>{s.icon || '📄'}</span>
                        <span>{s.title || 'Tanpa Judul'}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onToggleSheetPublic(s.id, false)}
                      >
                        Jadikan Privat
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        {tab === 'friends' && (
          <div className="modal-form" style={{ marginTop: 14 }}>
            {!cloudSocialReady ? (
              <div className="account-box">
                <strong>Masuk Akun untuk Fitur Tambah Teman</strong>
                <span className="account-sub">
                  Pencarian pengguna, kirim permintaan teman, dan melihat catatan publik pengguna
                  lain membutuhkan login akun sinkronisasi.
                </span>
                <div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      onClose();
                      onOpenSync();
                    }}
                  >
                    Buka Menu Sinkron &amp; Masuk
                  </button>
                </div>
              </div>
            ) : viewedProfile ? (
              <section className="profile-viewer-wrap" aria-label="Detail profil pengguna">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setViewedProfile(null);
                      setActivePublicSheet(null);
                    }}
                  >
                    Kembali ke Daftar Teman
                  </button>

                  {(() => {
                    const rel = getRelationWith(viewedProfile.userId);
                    if (!rel) {
                      return (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={busy}
                          onClick={() => handleSendFriend(viewedProfile.userId)}
                        >
                          + Tambah Teman
                        </button>
                      );
                    }
                    if (rel.status === 'pending' && rel.addresseeId === user?.id) {
                      return (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busy}
                            onClick={() => handleAcceptFriend(rel.id)}
                          >
                            Terima Teman
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            disabled={busy}
                            onClick={() => handleRemoveFriend(rel.id)}
                          >
                            Tolak
                          </button>
                        </div>
                      );
                    }
                    if (rel.status === 'pending') {
                      return (
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={busy}
                          onClick={() => handleRemoveFriend(rel.id)}
                        >
                          Menunggu Konfirmasi (Batalkan)
                        </button>
                      );
                    }
                    return (
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={busy}
                        onClick={() => handleRemoveFriend(rel.id)}
                      >
                        Berteman (Hapus)
                      </button>
                    );
                  })()}
                </div>

                <section className="profile-showcase-card" style={{ marginTop: 10 }}>
                  <div
                    className="profile-banner"
                    style={renderBannerStyle(viewedProfile.bannerUrl)}
                  />
                  <div className="profile-showcase-body">
                    <div className="profile-avatar-row">
                      <div className="profile-avatar-circle">
                        {viewedProfile.avatarUrl ? (
                          <img src={viewedProfile.avatarUrl} alt={viewedProfile.displayName} />
                        ) : (
                          <span>{makeInitials(viewedProfile.displayName)}</span>
                        )}
                      </div>
                      <span className="profile-stat-pill">
                        {viewedPublicSheets.length} Catatan Publik
                      </span>
                    </div>
                    <div className="profile-identity-text">
                      <div className="profile-name-line">
                        <h3>{viewedProfile.displayName}</h3>
                        <span className="profile-handle">@{viewedProfile.username}</span>
                      </div>
                      {viewedProfile.statusText && (
                        <p className="profile-status-badge">{viewedProfile.statusText}</p>
                      )}
                      {viewedProfile.bio && (
                        <p className="profile-bio-text">{viewedProfile.bio}</p>
                      )}
                      <div className="profile-meta-chips">
                        <span>Bergabung sejak {formatJoinedDate(viewedProfile.joinedAt)}</span>
                        {viewedProfile.location && <span>Lokasi: {viewedProfile.location}</span>}
                        {viewedProfile.website && (
                          <a
                            href={
                              viewedProfile.website.startsWith('http')
                                ? viewedProfile.website
                                : `https://${viewedProfile.website}`
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {viewedProfile.website}
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </section>

                {activePublicSheet ? (
                  <article className="public-note-reader" aria-label="Pratinjau catatan publik">
                    <div className="public-note-reader-bar">
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setActivePublicSheet(null)}
                      >
                        Tutup Catatan
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          onClonePublicSheet(activePublicSheet, viewedProfile.displayName);
                          onClose();
                        }}
                      >
                        Salin ke Catatan Saya
                      </button>
                    </div>
                    {activePublicSheet.coverUrl && (
                      <div
                        className="sheet-cover-banner"
                        style={{ ...resolveCoverStyle(activePublicSheet.coverUrl), height: 120 }}
                      />
                    )}
                    <h3 style={{ marginTop: 6 }}>
                      {activePublicSheet.icon ? `${activePublicSheet.icon} ` : ''}
                      {activePublicSheet.title || 'Tanpa Judul'}
                    </h3>
                    <div className="public-note-blocks">
                      {activePublicSheet.blocks.map((blk) => {
                        if (blk.type === 'divider') return <hr key={blk.id} className="read-divider" />;
                        if (blk.type === 'image' && blk.imageUrl) {
                          return (
                            <figure key={blk.id} className="read-figure">
                              <img src={blk.imageUrl} alt={blk.imageCaption || 'Gambar catatan'} />
                              {blk.imageCaption && <figcaption>{blk.imageCaption}</figcaption>}
                            </figure>
                          );
                        }
                        if (blk.type === 'table') {
                          const headers = blk.tableHeaders || ['Kolom 1', 'Kolom 2'];
                          const rows = blk.tableRows || [];
                          return (
                            <div key={blk.id} className="read-table-wrap">
                              <table className="read-table">
                                <thead>
                                  <tr>
                                    {headers.map((h, i) => (
                                      <th key={i}>{h}</th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {rows.map((r, ri) => (
                                    <tr key={ri}>
                                      {headers.map((_, ci) => (
                                        <td key={ci}>{r[ci] || ''}</td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          );
                        }
                        if (blk.type === 'gallery' && blk.galleryItems) {
                          return (
                            <div key={blk.id} className="notion-gallery-grid">
                              {blk.galleryItems.map((card) => (
                                <div key={card.id} className="notion-gallery-card">
                                  {card.imageUrl && (
                                    <div
                                      className="notion-gallery-thumb"
                                      style={resolveCoverStyle(card.imageUrl)}
                                    />
                                  )}
                                  <div className="notion-gallery-body">
                                    <h4>
                                      {card.icon ? `${card.icon} ` : ''}
                                      {card.title}
                                    </h4>
                                    {card.subtitle && <p>{card.subtitle}</p>}
                                  </div>
                                </div>
                              ))}
                            </div>
                          );
                        }
                        if (blk.type === 'callout') {
                          return (
                            <div key={blk.id} className="read-callout">
                              {blk.content}
                            </div>
                          );
                        }
                        if (blk.type === 'todo') {
                          return (
                            <div key={blk.id} className="read-todo">
                              <input type="checkbox" checked={Boolean(blk.checked)} readOnly />
                              <span>{blk.content}</span>
                            </div>
                          );
                        }
                        if (blk.type === 'code') {
                          return (
                            <div key={blk.id} className="read-code">
                              <pre>{blk.content}</pre>
                            </div>
                          );
                        }
                        if (blk.type === 'h1' || blk.type === 'h2' || blk.type === 'h3') {
                          return (
                            <h4 key={blk.id} style={{ margin: '6px 0 2px' }}>
                              {blk.content}
                            </h4>
                          );
                        }
                        return (
                          <p key={blk.id} className="read-p">
                            {blk.content}
                          </p>
                        );
                      })}
                    </div>
                  </article>
                ) : (
                  <div className="account-box" style={{ marginTop: 10 }}>
                    <strong>Catatan Publik ({viewedPublicSheets.length})</strong>
                    {loadingPublicSheets ? (
                      <span className="account-sub">Memuat catatan publik...</span>
                    ) : viewedPublicSheets.length === 0 ? (
                      <span className="account-sub">
                        Pengguna ini belum membagikan catatan secara publik.
                      </span>
                    ) : (
                      <div className="social-public-grid">
                        {viewedPublicSheets.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            className="social-public-card"
                            onClick={() => setActivePublicSheet(s)}
                          >
                            <div
                              className="social-public-cover"
                              style={renderBannerStyle(s.coverUrl || '')}
                            >
                              <span className="social-public-icon">{s.icon || '📄'}</span>
                            </div>
                            <div className="social-public-card-body">
                              <strong>{s.title || 'Tanpa Judul'}</strong>
                              <span>
                                {s.blocks.length} blok | Diperbarui{' '}
                                {new Date(s.updatedAt).toLocaleDateString('id-ID')}
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            ) : (
              <>
                <form className="home-inline-wa-row" onSubmit={handleSearchSubmit}>
                  <input
                    type="search"
                    className="field-control"
                    value={searchQuery}
                    placeholder="Cari pengguna berdasarkan @username atau nama..."
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary btn-sm" disabled={loadingSocial}>
                    {loadingSocial ? 'Mencari...' : 'Cari Pengguna'}
                  </button>
                </form>

                {incomingRequests.length > 0 && (
                  <section className="account-box" aria-label="Permintaan teman masuk">
                    <strong>Permintaan Teman Masuk ({incomingRequests.length})</strong>
                    <ul className="social-person-list">
                      {incomingRequests.map(({ rel, peer }) => (
                        <li key={rel.id} className="social-person-row">
                          <div className="social-person-info">
                            <div className="social-mini-avatar">
                              {peer.avatarUrl ? (
                                <img src={peer.avatarUrl} alt={peer.displayName} />
                              ) : (
                                <span>{makeInitials(peer.displayName)}</span>
                              )}
                            </div>
                            <div>
                              <strong>{peer.displayName}</strong>
                              <div className="account-sub">@{peer.username}</div>
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => void handleOpenPersonProfile(peer)}
                            >
                              Lihat Profil
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={busy}
                              onClick={() => handleAcceptFriend(rel.id)}
                            >
                              Terima
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              disabled={busy}
                              onClick={() => handleRemoveFriend(rel.id)}
                            >
                              Tolak
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <section className="account-box" aria-label="Daftar teman saya">
                  <strong>Teman Saya ({acceptedFriends.length})</strong>
                  {acceptedFriends.length === 0 ? (
                    <span className="account-sub">
                      Belum ada teman terhubung. Tambahkan pengguna dari daftar di bawah.
                    </span>
                  ) : (
                    <ul className="social-person-list">
                      {acceptedFriends.map(({ peer }) => (
                        <li key={peer.userId} className="social-person-row">
                          <div className="social-person-info">
                            <div className="social-mini-avatar">
                              {peer.avatarUrl ? (
                                <img src={peer.avatarUrl} alt={peer.displayName} />
                              ) : (
                                <span>{makeInitials(peer.displayName)}</span>
                              )}
                            </div>
                            <div>
                              <strong>{peer.displayName}</strong>
                              <div className="account-sub">
                                @{peer.username} | Gabung {formatJoinedDate(peer.joinedAt)}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => void handleOpenPersonProfile(peer)}
                          >
                            Lihat Profil &amp; Catatan
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="account-box" aria-label="Temukan pengguna Jilid">
                  <strong>Temukan Pengguna Jilid ({directoryProfiles.length})</strong>
                  {loadingSocial ? (
                    <span className="account-sub">Memuat daftar pengguna...</span>
                  ) : directoryProfiles.length === 0 ? (
                    <span className="account-sub">Tidak ada pengguna yang cocok dengan pencarian.</span>
                  ) : (
                    <ul className="social-person-list">
                      {directoryProfiles.map((person) => {
                        const rel = getRelationWith(person.userId);
                        return (
                          <li key={person.userId} className="social-person-row">
                            <div className="social-person-info">
                              <div className="social-mini-avatar">
                                {person.avatarUrl ? (
                                  <img src={person.avatarUrl} alt={person.displayName} />
                                ) : (
                                  <span>{makeInitials(person.displayName)}</span>
                                )}
                              </div>
                              <div>
                                <strong>{person.displayName}</strong>
                                <div className="account-sub">
                                  @{person.username}
                                  {person.statusText ? ` | ${person.statusText}` : ''}
                                </div>
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => void handleOpenPersonProfile(person)}
                              >
                                Profil
                              </button>
                              {!rel ? (
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  disabled={busy}
                                  onClick={() => handleSendFriend(person.userId)}
                                >
                                  + Tambah Teman
                                </button>
                              ) : rel.status === 'accepted' ? (
                                <span className="profile-stat-pill">Teman</span>
                              ) : rel.addresseeId === user?.id ? (
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  disabled={busy}
                                  onClick={() => handleAcceptFriend(rel.id)}
                                >
                                  Terima
                                </button>
                              ) : (
                                <span className="profile-stat-pill">Menunggu</span>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              </>
            )}
          </div>
        )}

        {tab === 'sound' && (
          <div className="modal-form" style={{ marginTop: 14 }}>
            <div className="account-box">
              <strong>Animasi Logo &amp; Efek Suara Ciri Khas Saat Masuk</strong>
              <span className="account-sub">
                Mainkan motion logo pembuka beserta alunan suara ciri khas Jilid ketika aplikasi
                dibuka.
              </span>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={introSoundEnabled}
                    onChange={(e) => {
                      void onChangeIntroSoundEnabled(e.target.checked);
                    }}
                  />
                  <span>Aktifkan suara intro saat membuka aplikasi</span>
                </label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      void playIntroSignatureSound();
                    }}
                  >
                    Putar Suara Intro
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      onClose();
                      onReplayIntro();
                    }}
                  >
                    Putar Animasi Logo
                  </button>
                </div>
              </div>
            </div>

            <div className="account-box">
              <strong>Pilihan Suara Notifikasi Pengingat</strong>
              <span className="account-sub">
                Bawaan memakai suara ciri khas Jilid yang sama dengan intro. Pilihan ini berlaku di
                browser, desktop Windows, dan saluran notifikasi Android APK.
              </span>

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
                          name="jilid-notif-sound"
                          checked={selected}
                          onChange={() => {
                            void onChangeNotifSound(opt.id);
                            if (opt.id !== 'silent') {
                              void playNotificationSound(opt.id);
                            }
                            setStatusMsg(`Suara notifikasi diubah ke: ${opt.label}`);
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
                          onClick={() => {
                            void playNotificationSound(opt.id);
                          }}
                        >
                          Putar
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
