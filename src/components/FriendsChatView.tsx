import React, { useEffect, useMemo, useState } from 'react';
import { t } from '../lib/i18n';
import {
  isSupabaseEnabled,
  sbAcceptFriendRequest,
  sbCreateGroupChat,
  sbDeleteFriendship,
  sbGetProfilesByIds,
  sbListChatMessages,
  sbListChatRooms,
  sbListFriendships,
  sbListPublicSheetsByUser,
  sbOpenOrCreateDirectChat,
  sbSearchProfiles,
  sbSendChatMessage,
  sbSendFriendRequest,
  sbSubscribeChatRoom,
} from '../lib/supabaseClient';
import { resolveCoverStyle } from '../lib/visualPresets';
import type {
  AppLanguage,
  AuthUser,
  ChatMessage,
  ChatRoom,
  FriendshipRecord,
  Sheet,
  UserProfile,
} from '../types/workspace';
import { ChatIcon, DocIcon, FriendsIcon } from './Icons';

export type FriendsSubTab = 'chat' | 'friends' | 'shared';

interface FriendsChatViewProps {
  language: AppLanguage;
  user: AuthUser | null;
  sharedSheets: Sheet[];
  initialSubTab?: FriendsSubTab;
  onOpenSheet: (sheetId: string) => void;
  onClonePublicSheet: (sheet: Sheet, authorName: string) => void;
  onOpenSync: () => void;
  onPendingFriendsCountChange?: (count: number) => void;
}

function makeInitials(name: string): string {
  const parts = (name || 'J').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0] || 'J').slice(0, 2).toUpperCase();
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

export const FriendsChatView: React.FC<FriendsChatViewProps> = ({
  language,
  user,
  sharedSheets,
  initialSubTab = 'friends',
  onOpenSheet,
  onClonePublicSheet,
  onOpenSync,
  onPendingFriendsCountChange,
}) => {
  const cloudReady = Boolean(user && isSupabaseEnabled());
  const [subTab, setSubTab] = useState<FriendsSubTab>(initialSubTab);

  // Social & Friend state
  const [searchQuery, setSearchQuery] = useState('');
  const [friendships, setFriendships] = useState<FriendshipRecord[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string, UserProfile>>({});
  const [directoryProfiles, setDirectoryProfiles] = useState<UserProfile[]>([]);
  const [loadingSocial, setLoadingSocial] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Viewed person profile & public notes
  const [viewedProfile, setViewedProfile] = useState<UserProfile | null>(null);
  const [viewedPublicSheets, setViewedPublicSheets] = useState<Sheet[]>([]);
  const [loadingPublicSheets, setLoadingPublicSheets] = useState(false);
  const [activePublicSheet, setActivePublicSheet] = useState<Sheet | null>(null);

  // Chat & Group state
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [showGroupBuilder, setShowGroupBuilder] = useState(false);
  const [groupNameDraft, setGroupNameDraft] = useState('');
  const [groupMemberIds, setGroupMemberIds] = useState<string[]>([]);

  const loadSocialAndRooms = async (q = searchQuery) => {
    if (!user || !isSupabaseEnabled()) return;
    setLoadingSocial(true);
    try {
      const [rels, found, fetchedRooms] = await Promise.all([
        sbListFriendships(user.id),
        sbSearchProfiles(q, user.id),
        sbListChatRooms(user.id).catch(() => [] as ChatRoom[]),
      ]);
      setFriendships(rels);
      setDirectoryProfiles(found);
      setRooms(fetchedRooms);

      const incoming = rels.filter(
        (r) => r.status === 'pending' && r.addresseeId === user.id
      ).length;
      onPendingFriendsCountChange?.(incoming);

      const ids = Array.from(
        new Set(rels.map((r) => (r.requesterId === user.id ? r.addresseeId : r.requesterId)))
      );
      const related = await sbGetProfilesByIds(ids).catch(() => []);
      const map: Record<string, UserProfile> = {};
      for (const p of [...found, ...related]) {
        map[p.userId] = p;
      }
      setProfilesMap(map);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat daftar teman.');
    } finally {
      setLoadingSocial(false);
    }
  };

  useEffect(() => {
    if (cloudReady) {
      void loadSocialAndRooms('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudReady, user?.id]);

  useEffect(() => {
    if (!activeRoomId || !cloudReady) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    sbListChatMessages(activeRoomId)
      .then((rows) => {
        if (!cancelled) setMessages(rows);
      })
      .catch(() => {});

    const unsub = sbSubscribeChatRoom(activeRoomId, (incoming) => {
      setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [activeRoomId, cloudReady]);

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

  const activeRoom = rooms.find((r) => r.id === activeRoomId) || null;

  const getRoomDisplayName = (room: ChatRoom): string => {
    if (room.isGroup) return room.name || 'Grup Jilid';
    const other = (room.members || []).find((m) => m.userId !== user?.id);
    return other ? other.displayName : 'Obrolan Pribadi';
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

  const handleStartDirectChat = async (peer: UserProfile) => {
    if (!user) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const room = await sbOpenOrCreateDirectChat(user.id, peer.userId);
      setRooms((prev) => (prev.some((r) => r.id === room.id) ? prev : [room, ...prev]));
      setActiveRoomId(room.id);
      setViewedProfile(null);
      setSubTab('chat');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuka ruang obrolan.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateGroupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !groupNameDraft.trim()) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const room = await sbCreateGroupChat(user.id, groupNameDraft, groupMemberIds);
      setRooms((prev) => [room, ...prev.filter((r) => r.id !== room.id)]);
      setActiveRoomId(room.id);
      setGroupNameDraft('');
      setGroupMemberIds([]);
      setShowGroupBuilder(false);
      setStatusMsg(`Grup "${room.name}" dibuat.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat grup obrolan.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendMessageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeRoomId || !chatDraft.trim()) return;
    const draft = chatDraft;
    setChatDraft('');
    try {
      const msg = await sbSendChatMessage(activeRoomId, user.id, draft);
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    } catch (err) {
      setChatDraft(draft);
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim pesan.');
    }
  };

  const handleSendFriend = async (targetUserId: string) => {
    if (!user) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await sbSendFriendRequest(user.id, targetUserId);
      setStatusMsg('Permintaan teman dikirim.');
      await loadSocialAndRooms(searchQuery);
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
      await loadSocialAndRooms(searchQuery);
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
      setStatusMsg('Status pertemanan diperbarui.');
      await loadSocialAndRooms(searchQuery);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui pertemanan.');
    } finally {
      setBusy(false);
    }
  };

  if (!cloudReady) {
    return (
      <section className="page-hub-studio" aria-labelledby="friends-hub-title">
        <div className="home-feed-head">
          <h1 id="friends-hub-title">{t(language, 'friendsTabTitle')}</h1>
          <p className="home-feed-sub">
            Tambahkan teman, obrolan langsung atau grup, lihat profil &amp; catatan publik, serta
            edit catatan bersama secara real-time.
          </p>
        </div>
        <div className="home-panel">
          <h2>Masuk Akun untuk Fitur Sosial &amp; Kolaborasi</h2>
          <p className="account-sub">
            Mode lokal hanya menyimpan catatan di perangkat Anda. Masuk dengan akun Jilid untuk
            menambah teman, mengobrol, membuat grup, dan berbagi catatan kolaboratif.
          </p>
          <div style={{ marginTop: 12 }}>
            <button type="button" className="btn btn-primary" onClick={onOpenSync}>
              Masuk / Daftar Akun Sekarang
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="page-hub-studio" aria-labelledby="friends-hub-title">
      <div className="home-feed-head">
        <h1 id="friends-hub-title">{t(language, 'friendsTabTitle')}</h1>
        <p className="home-feed-sub">
          {acceptedFriends.length} teman · {sharedSheets.length} catatan bersama
        </p>
      </div>

      <div className="auth-tabs" role="tablist" aria-label={t(language, 'friendsTabTitle')}>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'friends'}
          className="view-tab"
          onClick={() => setSubTab('friends')}
        >
          <FriendsIcon size={15} />{' '}
          <span>{t(language, 'friendsSubFriends')}{incomingRequests.length > 0 ? ` (${incomingRequests.length})` : ''}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'chat'}
          className="view-tab"
          onClick={() => setSubTab('chat')}
        >
          <ChatIcon size={15} /> <span>{t(language, 'friendsSubChat')} ({rooms.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'shared'}
          className="view-tab"
          onClick={() => setSubTab('shared')}
        >
          <DocIcon size={15} /> <span>{t(language, 'friendsSubShared')} ({sharedSheets.length})</span>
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

      {subTab === 'friends' && (
        <div className="modal-form">
          {viewedProfile ? (
            <div className="home-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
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
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={busy}
                    onClick={() => void handleStartDirectChat(viewedProfile)}
                  >
                    Kirim Pesan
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
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={busy}
                          onClick={() => handleAcceptFriend(rel.id)}
                        >
                          Terima Teman
                        </button>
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
                          Batalkan Permintaan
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
              </div>

              <section className="profile-showcase-card" style={{ marginTop: 12 }}>
                <div
                  className="profile-banner"
                  style={resolveCoverStyle(viewedProfile.bannerUrl || 'grad:terracotta')}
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
                    {viewedProfile.bio && <p className="profile-bio-text">{viewedProfile.bio}</p>}
                    <div className="profile-meta-chips">
                      <span>Bergabung sejak {formatJoinedDate(viewedProfile.joinedAt)}</span>
                      {viewedProfile.location && <span>Lokasi: {viewedProfile.location}</span>}
                      {viewedProfile.website && <span>{viewedProfile.website}</span>}
                    </div>
                  </div>
                </div>
              </section>

              {activePublicSheet ? (
                <article className="public-note-reader">
                  <div className="public-note-reader-bar">
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setActivePublicSheet(null)}
                    >
                      Tutup Pratinjau
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onClonePublicSheet(activePublicSheet, viewedProfile.displayName)}
                    >
                      Salin ke Catatan Saya
                    </button>
                  </div>
                  <h3>
                    {activePublicSheet.icon ? `${activePublicSheet.icon} ` : ''}
                    {activePublicSheet.title || 'Tanpa Judul'}
                  </h3>
                  <div className="public-note-blocks">
                    {activePublicSheet.blocks.map((blk) => (
                      <p key={blk.id} className="read-p">
                        {blk.content}
                      </p>
                    ))}
                  </div>
                </article>
              ) : (
                <div style={{ marginTop: 14 }}>
                  <strong>Catatan Publik ({viewedPublicSheets.length})</strong>
                  {loadingPublicSheets ? (
                    <p className="account-sub">Memuat catatan publik...</p>
                  ) : viewedPublicSheets.length === 0 ? (
                    <p className="account-sub">Pengguna ini belum membuka catatan publik.</p>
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
                            style={resolveCoverStyle(s.coverUrl || 'grad:terracotta')}
                          >
                            <span className="social-public-icon">{s.icon || '📄'}</span>
                          </div>
                          <div className="social-public-card-body">
                            <strong>{s.title || 'Tanpa Judul'}</strong>
                            <span>{s.blocks.length} blok</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <>
              <form
                className="home-inline-wa-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  void loadSocialAndRooms(searchQuery);
                }}
              >
                <input
                  type="search"
                  className="field-control"
                  value={searchQuery}
                  placeholder="Cari @username atau nama teman..."
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <button type="submit" className="btn btn-primary btn-sm" disabled={loadingSocial}>
                  {loadingSocial ? 'Mencari...' : 'Cari Pengguna'}
                </button>
              </form>

              {incomingRequests.length > 0 && (
                <div className="home-panel">
                  <h2>Permintaan Teman Masuk ({incomingRequests.length})</h2>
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
                            Profil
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
                </div>
              )}

              <div className="home-panel">
                <h2>Teman Saya ({acceptedFriends.length})</h2>
                {acceptedFriends.length === 0 ? (
                  <p className="account-sub">
                    Belum ada teman. Tambahkan teman di daftar pengguna di bawah.
                  </p>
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
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => void handleStartDirectChat(peer)}
                          >
                            Chat
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => void handleOpenPersonProfile(peer)}
                          >
                            Profil &amp; Publik
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="home-panel">
                <h2>Temukan Pengguna ({directoryProfiles.length})</h2>
                {loadingSocial ? (
                  <p className="account-sub">Memuat pengguna...</p>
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
                              Lihat Profil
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
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => void handleStartDirectChat(person)}
                              >
                                Chat
                              </button>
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
              </div>
            </>
          )}
        </div>
      )}

      {subTab === 'chat' && (
        <div className="chat-hub-layout">
          <div className="chat-rooms-pane">
            <div className="home-panel-head">
              <h2>Ruang Obrolan</h2>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => setShowGroupBuilder((v) => !v)}
              >
                {showGroupBuilder ? 'Tutup' : '+ Buat Grup'}
              </button>
            </div>

            {showGroupBuilder && (
              <form className="modal-form chat-group-form" onSubmit={handleCreateGroupSubmit}>
                <input
                  type="text"
                  className="field-control"
                  value={groupNameDraft}
                  placeholder="Nama grup diskusi..."
                  onChange={(e) => setGroupNameDraft(e.target.value)}
                  required
                />
                {acceptedFriends.length === 0 ? (
                  <p className="account-sub">Tambahkan teman terlebih dahulu untuk diundang ke grup.</p>
                ) : (
                  <div className="chat-group-checks">
                    {acceptedFriends.map(({ peer }) => {
                      const checked = groupMemberIds.includes(peer.userId);
                      return (
                        <label key={peer.userId} className="check-inline">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setGroupMemberIds((prev) =>
                                e.target.checked
                                  ? [...prev, peer.userId]
                                  : prev.filter((id) => id !== peer.userId)
                              );
                            }}
                          />
                          <span>
                            {peer.displayName} (@{peer.username})
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
                <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                  Buat Grup Obrolan
                </button>
              </form>
            )}

            {rooms.length === 0 ? (
              <p className="account-sub">
                Belum ada obrolan. Buka daftar teman dan klik tombol Chat untuk mulai berbicara.
              </p>
            ) : (
              <ul className="chat-room-list">
                {rooms.map((room) => (
                  <li key={room.id}>
                    <button
                      type="button"
                      className={`chat-room-btn ${room.id === activeRoomId ? 'is-active' : ''}`}
                      onClick={() => setActiveRoomId(room.id)}
                    >
                      <strong>{getRoomDisplayName(room)}</strong>
                      <span>
                        {room.isGroup ? `Grup · ${(room.members || []).length} anggota` : 'Obrolan Pribadi'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="chat-thread-pane">
            {activeRoom ? (
              <>
                <div className="chat-thread-head">
                  <strong>{getRoomDisplayName(activeRoom)}</strong>
                  <span className="account-sub">
                    {(activeRoom.members || []).map((m) => m.displayName).join(', ')}
                  </span>
                </div>
                <div className="chat-messages-scroll">
                  {messages.length === 0 ? (
                    <p className="account-sub">Belum ada pesan. Sapa teman atau tim Anda.</p>
                  ) : (
                    messages.map((msg) => {
                      const isMine = msg.senderId === user?.id;
                      const sender = (activeRoom.members || []).find((m) => m.userId === msg.senderId);
                      return (
                        <div key={msg.id} className={`chat-bubble-row ${isMine ? 'is-mine' : ''}`}>
                          {!isMine && (
                            <span className="chat-bubble-sender">
                              {sender?.displayName || 'Teman'}
                            </span>
                          )}
                          <div className="chat-bubble">{msg.content}</div>
                          <span className="chat-bubble-time">
                            {new Date(msg.createdAt).toLocaleTimeString('id-ID', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
                <form className="chat-compose-row" onSubmit={handleSendMessageSubmit}>
                  <input
                    type="text"
                    className="field-control"
                    value={chatDraft}
                    placeholder="Tulis pesan..."
                    onChange={(e) => setChatDraft(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary btn-sm">
                    Kirim
                  </button>
                </form>
              </>
            ) : (
              <div className="chat-empty-pane">
                <ChatIcon size={28} />
                <p>Pilih ruang obrolan atau mulai percakapan baru dari daftar Teman.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'shared' && (
        <div className="home-panel">
          <h2>Catatan Bersama &amp; Kolaborasi ({sharedSheets.length})</h2>
          <p className="account-sub">
            Catatan milik teman yang mengundang Anda sebagai Editor atau Pembaca tampil di sini dan
            dapat disunting langsung bersama.
          </p>
          {sharedSheets.length === 0 ? (
            <p className="account-sub" style={{ marginTop: 10 }}>
              Belum ada undangan Catatan Bersama. Anda dapat mengundang teman lewat menu Lainnya &gt;
              Bagikan, Kolaborasi &amp; Web pada lembar Anda.
            </p>
          ) : (
            <div className="social-public-grid" style={{ marginTop: 12 }}>
              {sharedSheets.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="social-public-card"
                  onClick={() => onOpenSheet(s.id)}
                >
                  <div
                    className="social-public-cover"
                    style={resolveCoverStyle(s.coverUrl || 'grad:forest')}
                  >
                    <span className="social-public-icon">{s.icon || '📄'}</span>
                  </div>
                  <div className="social-public-card-body">
                    <strong>{s.title || 'Tanpa Judul'}</strong>
                    <span>
                      Oleh {s.sharedOwnerName || 'Teman'} ·{' '}
                      {s.sharedRole === 'editor' ? 'Bisa Mengedit' : 'Hanya Baca'}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
