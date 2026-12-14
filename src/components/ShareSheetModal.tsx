import React, { useEffect, useRef, useState } from 'react';
import {
  isSupabaseEnabled,
  sbGetProfilesByIds,
  sbInviteCollaborator,
  sbListCollaborators,
  sbListFriendships,
  sbRemoveCollaborator,
} from '../lib/supabaseClient';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';
import type {
  AuthUser,
  Sheet,
  SheetCollaborator,
  UserProfile,
} from '../types/workspace';
import { CloseIcon, GlobeIcon, HistoryIcon, ShareIcon } from './Icons';

interface ShareSheetModalProps {
  open: boolean;
  initialMode?: 'share' | 'history';
  sheet: Sheet;
  user: AuthUser | null;
  onClose: () => void;
  onUpdateSheet: (patch: Partial<Sheet>) => void;
  onSaveSnapshot: (label: string) => void;
  onRestoreSnapshot: (snapshotId: string) => void;
  onAnnounce: (msg: string) => void;
}

function makeCleanSlug(title: string, id: string): string {
  const base = (title || 'catatan')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const shortId = id.replace(/[^a-z0-9]/gi, '').slice(-5).toLowerCase() || 'jilid';
  return `${base || 'catatan'}-${shortId}`;
}

export const ShareSheetModal: React.FC<ShareSheetModalProps> = ({
  open,
  initialMode = 'share',
  sheet,
  user,
  onClose,
  onUpdateSheet,
  onSaveSnapshot,
  onRestoreSnapshot,
  onAnnounce,
}) => {
  const [tab, setTab] = useState<'web' | 'collab' | 'history'>(
    initialMode === 'history' ? 'history' : 'web'
  );
  const [collaborators, setCollaborators] = useState<SheetCollaborator[]>([]);
  const [friends, setFriends] = useState<UserProfile[]>([]);
  const [selectedFriendId, setSelectedFriendId] = useState('');
  const [selectedRole, setSelectedRole] = useState<'editor' | 'viewer'>('editor');
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  useModalFocusTrap(open, dialogRef, onClose, closeBtnRef);

  const cloudReady = Boolean(user && isSupabaseEnabled() && !sheet.sharedRole);

  useEffect(() => {
    if (!open) return;
    setTab(initialMode === 'history' ? 'history' : 'web');
    setStatusMsg('');
    setErrorMsg('');
    setSnapshotLabel('');
    if (!cloudReady || !user) return;

    Promise.all([
      sbListCollaborators(sheet.id).catch(() => [] as SheetCollaborator[]),
      sbListFriendships(user.id).catch(() => []),
    ])
      .then(async ([collabs, rels]) => {
        setCollaborators(collabs);
        const friendIds = rels
          .filter((r) => r.status === 'accepted')
          .map((r) => (r.requesterId === user.id ? r.addresseeId : r.requesterId));
        const list = await sbGetProfilesByIds(friendIds).catch(() => []);
        setFriends(list);
        if (list[0] && !selectedFriendId) setSelectedFriendId(list[0].userId);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sheet.id, initialMode, cloudReady]);

  if (!open) return null;

  const isWebPublished = Boolean(sheet.isPublic && sheet.publicSlug);
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://jilid-workspace.vercel.app';
  const publicUrl = sheet.publicSlug ? `${origin}/p/${sheet.publicSlug}` : '';

  const handleTogglePublishWeb = (nextOn: boolean) => {
    if (nextOn) {
      const slug = sheet.publicSlug || makeCleanSlug(sheet.title, sheet.id);
      onUpdateSheet({ isPublic: true, publicSlug: slug });
      setStatusMsg('Catatan dipublikasikan ke Web Publik.');
    } else {
      onUpdateSheet({ isPublic: false, publicSlug: null });
      setStatusMsg('Publikasi web dimatikan (catatan privat).');
    }
  };

  const handleInviteFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedFriendId) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await sbInviteCollaborator(sheet.id, user.id, selectedFriendId, selectedRole);
      const updated = await sbListCollaborators(sheet.id);
      setCollaborators(updated);
      setStatusMsg('Teman diundang ke Catatan Bersama.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengundang teman.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveCollab = async (id: string) => {
    setBusy(true);
    try {
      await sbRemoveCollaborator(id);
      setCollaborators((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus akses teman.');
    } finally {
      setBusy(false);
    }
  };

  const snapshots = sheet.snapshots || [];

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
        aria-labelledby="share-sheet-title"
      >
        <div className="modal-head">
          <div>
            <h2 id="share-sheet-title">Bagikan, Kolaborasi &amp; Riwayat</h2>
            <p className="modal-sub">
              Publikasikan lembar sebagai halaman web dalam 1 klik, undang teman edit bersama, atau
              pulihkan versi sebelumnya.
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Tutup jendela berbagi"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="auth-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'web'}
            className="view-tab"
            onClick={() => setTab('web')}
          >
            <GlobeIcon size={15} /> <span>Publish to Web</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'collab'}
            className="view-tab"
            onClick={() => setTab('collab')}
          >
            <ShareIcon size={15} /> <span>Catatan Bersama ({collaborators.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'history'}
            className="view-tab"
            onClick={() => setTab('history')}
          >
            <HistoryIcon size={15} /> <span>Riwayat Versi ({snapshots.length})</span>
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

        {tab === 'web' && (
          <div className="modal-form" style={{ marginTop: 14 }}>
            <div className="account-box">
              <strong>Publish to Web (Halaman Publik / Portofolio 1-Klik)</strong>
              <span className="account-sub">
                Siapa saja yang memiliki tautan di bawah dapat membaca lembar ini tanpa perlu
                masuk akun Jilid.
              </span>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                <button
                  type="button"
                  className={`btn ${isWebPublished ? '' : 'btn-primary'}`}
                  onClick={() => handleTogglePublishWeb(!isWebPublished)}
                >
                  {isWebPublished ? 'Matikan Halaman Web' : 'Publikasikan ke Web Sekarang'}
                </button>
              </div>
            </div>

            {isWebPublished && publicUrl && (
              <div className="account-box">
                <label htmlFor="pub-web-url">Tautan Halaman Web Publik</label>
                <div className="home-inline-wa-row">
                  <input
                    id="pub-web-url"
                    type="text"
                    readOnly
                    className="field-control"
                    value={publicUrl}
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      navigator.clipboard?.writeText(publicUrl).catch(() => {});
                      onAnnounce('Link halaman web disalin.');
                      setStatusMsg('Link halaman web disalin.');
                    }}
                  >
                    Salin Link
                  </button>
                  <a
                    href={publicUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm"
                  >
                    Buka Web
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'collab' && (
          <div className="modal-form" style={{ marginTop: 14 }}>
            {!cloudReady ? (
              <div className="account-box">
                <strong>Catatan Bersama</strong>
                <span className="account-sub">
                  Anda perlu masuk ke akun cloud Jilid dan menjadi pemilik catatan ini untuk
                  mengundang teman mengedit bersama.
                </span>
              </div>
            ) : (
              <>
                <form className="home-panel modal-form" onSubmit={handleInviteFriend}>
                  <strong>Undang Teman ke Catatan Ini</strong>
                  {friends.length === 0 ? (
                    <span className="account-sub">
                      Tambahkan teman terlebih dahulu di tab Teman untuk mengundang kolaborasi.
                    </span>
                  ) : (
                    <div className="tpl-controls" style={{ marginBottom: 0 }}>
                      <select
                        className="field-control"
                        style={{ flex: '2 1 180px' }}
                        value={selectedFriendId}
                        onChange={(e) => setSelectedFriendId(e.target.value)}
                      >
                        {friends.map((f) => (
                          <option key={f.userId} value={f.userId}>
                            {f.displayName} (@{f.username})
                          </option>
                        ))}
                      </select>
                      <select
                        className="field-control"
                        style={{ flex: '1 1 130px' }}
                        value={selectedRole}
                        onChange={(e) =>
                          setSelectedRole(e.target.value === 'viewer' ? 'viewer' : 'editor')
                        }
                      >
                        <option value="editor">Editor (Bisa Edit)</option>
                        <option value="viewer">Pembaca (Lihat Saja)</option>
                      </select>
                      <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                        Undang
                      </button>
                    </div>
                  )}
                </form>

                <div className="account-box">
                  <strong>Kolaborator Aktif ({collaborators.length})</strong>
                  {collaborators.length === 0 ? (
                    <span className="account-sub">Belum ada teman yang diundang.</span>
                  ) : (
                    <ul className="social-person-list">
                      {collaborators.map((c) => (
                        <li key={c.id} className="social-person-row">
                          <div>
                            <strong>{c.profile?.displayName || 'Teman Jilid'}</strong>
                            <div className="account-sub">
                              @{c.profile?.username || c.collaboratorId.slice(0, 6)} ·{' '}
                              {c.role === 'editor' ? 'Editor' : 'Pembaca'}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-sm"
                            disabled={busy}
                            onClick={() => void handleRemoveCollab(c.id)}
                          >
                            Hapus Akses
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'history' && (
          <div className="modal-form" style={{ marginTop: 14 }}>
            <form
              className="home-inline-wa-row"
              onSubmit={(e) => {
                e.preventDefault();
                onSaveSnapshot(
                  snapshotLabel.trim() || `Versi ${new Date().toLocaleTimeString('id-ID')}`
                );
                setSnapshotLabel('');
                setStatusMsg('Titik versi baru berhasil disimpan.');
              }}
            >
              <input
                type="text"
                className="field-control"
                value={snapshotLabel}
                placeholder="Label versi (mis. Sebelum revisi bab 2)..."
                onChange={(e) => setSnapshotLabel(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm">
                Simpan Versi Sekarang
              </button>
            </form>

            {snapshots.length === 0 ? (
              <p className="account-sub">
                Belum ada riwayat versi tersimpan untuk lembar ini. Simpan satu versi di atas kapan
                pun sebelum melakukan pengubahan besar.
              </p>
            ) : (
              <ul className="social-person-list">
                {snapshots.map((snap) => (
                  <li key={snap.id} className="snapshot-row">
                    <div>
                      <strong>{snap.label}</strong>
                      <div className="account-sub">
                        {new Date(snap.createdAt).toLocaleString('id-ID')} · {snap.blocks.length}{' '}
                        blok
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        onRestoreSnapshot(snap.id);
                        setStatusMsg(`Catatan dipulihkan ke versi "${snap.label}".`);
                      }}
                    >
                      Pulihkan Versi Ini
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
