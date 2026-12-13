import React, { useEffect, useRef, useState } from 'react';
import {
  isSupabaseEnabled,
  sbChangePassword,
  sbFetchAuthProviders,
  sbLoginGoogle,
  sbSendEmailMagicLink,
  sbUpdateProfile,
} from '../lib/supabaseClient';
import {
  changeUserPassword,
  checkServerHealth,
  fetchActiveSessions,
  fetchAuthConfig,
  normalizeServerUrl,
  revokeOtherSessions,
  updateUserProfile,
} from '../lib/syncClient';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';
import type { ActiveSessionInfo, AuthConfigInfo, AuthUser, SyncStatus } from '../types/workspace';
import { CloseIcon, GoogleMark } from './Icons';

interface SyncModalProps {
  open: boolean;
  onClose: () => void;
  serverUrl: string;
  onSaveServerUrl: (url: string) => void;
  user: AuthUser | null;
  token: string | null;
  syncStatus: SyncStatus;
  wsConnected: boolean;
  pendingCount: number;
  lastSyncAt: number;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (name: string, email: string, password: string) => Promise<void>;
  onGoogleTokenLogin: (idToken: string) => Promise<void>;
  onUserUpdated: (user: AuthUser) => Promise<void>;
  onLogout: () => Promise<void>;
  onSyncNow: () => Promise<void>;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (cfg: {
            client_id: string;
            callback: (res: { credential?: string }) => void;
          }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
          prompt: () => void;
        };
      };
    };
  }
}

export const SyncModal: React.FC<SyncModalProps> = ({
  open,
  onClose,
  serverUrl,
  onSaveServerUrl,
  user,
  token,
  syncStatus,
  wsConnected,
  pendingCount,
  lastSyncAt,
  onLogin,
  onRegister,
  onGoogleTokenLogin,
  onUserUpdated,
  onLogout,
  onSyncNow,
}) => {
  const cloudMode = isSupabaseEnabled();
  const [urlDraft, setUrlDraft] = useState(serverUrl);
  const [healthState, setHealthState] = useState<{ type: 'idle' | 'ok' | 'err'; msg: string }>({
    type: 'idle',
    msg: '',
  });
  const [authConfig, setAuthConfig] = useState<AuthConfigInfo | null>(null);
  const [googleReady, setGoogleReady] = useState(false);
  const [googleNotice, setGoogleNotice] = useState('');

  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [accountTab, setAccountTab] = useState<'sync' | 'profile' | 'sessions'>('sync');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [profileName, setProfileName] = useState(user?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [sessions, setSessions] = useState<ActiveSessionInfo[]>([]);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [okMsg, setOkMsg] = useState('');
  const [showMagicLink, setShowMagicLink] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const gisContainerRef = useRef<HTMLDivElement>(null);

  useModalFocusTrap(open, dialogRef, onClose, closeBtnRef);

  useEffect(() => {
    if (!open) return;
    setUrlDraft(serverUrl);
    setErrorMsg('');
    setOkMsg('');
    setGoogleNotice('');
    setHealthState({ type: 'idle', msg: '' });
    setProfileName(user?.name || '');

    if (cloudMode) {
      sbFetchAuthProviders()
        .then((p) => setGoogleReady(p.google))
        .catch(() => setGoogleReady(false));
    } else {
      fetchAuthConfig(serverUrl)
        .then((cfg) => {
          setAuthConfig(cfg);
          setGoogleReady(Boolean(cfg.googleEnabled || cfg.googleRedirectEnabled));
        })
        .catch(() => {
          setAuthConfig(null);
          setGoogleReady(false);
        });
    }
  }, [open, serverUrl, user?.name, cloudMode]);

  useEffect(() => {
    if (cloudMode || !open || user || !authConfig?.googleEnabled || !authConfig.googleClientId) {
      return;
    }

    const renderGis = () => {
      if (!window.google?.accounts?.id || !gisContainerRef.current) return;
      window.google.accounts.id.initialize({
        client_id: authConfig.googleClientId,
        callback: async (res) => {
          if (!res.credential) return;
          setBusy(true);
          setErrorMsg('');
          try {
            await onGoogleTokenLogin(res.credential);
          } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Masuk dengan Google gagal.');
          } finally {
            setBusy(false);
          }
        },
      });
      gisContainerRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(gisContainerRef.current, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        width: 300,
      });
    };

    if (window.google?.accounts?.id) {
      renderGis();
      return;
    }

    const existingScript = document.getElementById('google-gsi-client');
    if (existingScript) return;
    const script = document.createElement('script');
    script.id = 'google-gsi-client';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = renderGis;
    document.head.appendChild(script);
  }, [cloudMode, open, user, authConfig, onGoogleTokenLogin]);

  if (!open) return null;

  const handleTestHealth = async () => {
    setBusy(true);
    setHealthState({ type: 'idle', msg: '' });
    try {
      onSaveServerUrl(urlDraft);
      const [res, cfg] = await Promise.all([
        checkServerHealth(urlDraft),
        fetchAuthConfig(urlDraft).catch(() => null),
      ]);
      if (cfg) setAuthConfig(cfg);
      setHealthState({
        type: 'ok',
        msg: `Server terjangkau (${res.service}). Siap menyinkronkan data.`,
      });
    } catch (err) {
      setHealthState({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Server tidak dapat dijangkau.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setOkMsg('');
    setBusy(true);
    if (!cloudMode) onSaveServerUrl(urlDraft);
    try {
      if (authTab === 'login') {
        await onLogin(email, password);
      } else {
        await onRegister(name, email, password);
      }
      setPassword('');
    } catch (err) {
      if ((err as { code?: string })?.code === 'google_no_password') {
        setShowMagicLink(true);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Autentikasi gagal.');
    } finally {
      setBusy(false);
    }
  };

  const handleMagicLinkClick = async () => {
    setErrorMsg('');
    setOkMsg('');
    setBusy(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      await sbSendEmailMagicLink(cleanEmail);
      setOkMsg(
        `Tautan masuk dikirim ke ${cleanEmail}. Buka email Anda lalu ketuk tautannya untuk langsung masuk ke akun yang sama.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim tautan masuk ke email.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleButton = async () => {
    setGoogleNotice('');
    setErrorMsg('');
    if (cloudMode) {
      setBusy(true);
      try {
        await sbLoginGoogle();
      } catch (err) {
        setGoogleNotice(
          err instanceof Error
            ? err.message
            : 'Login Google belum aktif di Supabase. Gunakan Daftar atau Masuk lewat Email di atas.'
        );
        setBusy(false);
      }
      return;
    }

    if (authConfig?.googleRedirectEnabled) {
      window.location.href = `${normalizeServerUrl(urlDraft)}/api/auth/google/start`;
      return;
    }
    if (authConfig?.googleEnabled && window.google?.accounts?.id) {
      window.google.accounts.id.prompt();
      return;
    }
    setGoogleNotice(
      'Login Google belum dikonfigurasi di server. Set environment variable GOOGLE_CLIENT_ID (serta GOOGLE_CLIENT_SECRET dan GOOGLE_REDIRECT_URI untuk mode redirect) sebelum menjalankan npm run server.'
    );
  };

  const loadSessions = async () => {
    if (!token || cloudMode) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await fetchActiveSessions(urlDraft, token);
      setSessions(res.sessions);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat daftar sesi.');
    } finally {
      setBusy(false);
    }
  };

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
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sync-modal-title"
      >
        <div className="modal-head">
          <h2 id="sync-modal-title">Akun & Sinkronisasi Internet</h2>
          <button
            ref={closeBtnRef}
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Tutup jendela sinkronisasi"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="modal-form">
          {cloudMode ? (
            <div className="alert-box alert-box--ok">
              Backend Cloud Aktif: Supabase (Postgres + Realtime) siap untuk Browser, Laptop, dan
              Android APK.
            </div>
          ) : (
            <div className="field-group">
              <label htmlFor="sync-server-url">Alamat Server Sinkronisasi (HTTP/HTTPS)</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="sync-server-url"
                  type="url"
                  className="field-control"
                  style={{ flex: 1 }}
                  value={urlDraft}
                  placeholder="http://127.0.0.1:8787"
                  onChange={(e) => setUrlDraft(e.target.value)}
                />
                <button type="button" className="btn" disabled={busy} onClick={handleTestHealth}>
                  Uji Koneksi
                </button>
              </div>
            </div>
          )}

          {healthState.type !== 'idle' && (
            <div
              role="status"
              className={`alert-box ${healthState.type === 'ok' ? 'alert-box--ok' : 'alert-box--err'}`}
            >
              {healthState.msg}
            </div>
          )}

          {user ? (
            <>
              <div className="view-tabs" role="tablist" aria-label="Menu akun aktif" style={{ marginTop: 0 }}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={accountTab === 'sync'}
                  className="view-tab"
                  onClick={() => setAccountTab('sync')}
                >
                  Sinkronisasi
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={accountTab === 'profile'}
                  className="view-tab"
                  onClick={() => setAccountTab('profile')}
                >
                  Profil & Sandi
                </button>
                {!cloudMode && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={accountTab === 'sessions'}
                    className="view-tab"
                    onClick={() => {
                      setAccountTab('sessions');
                      loadSessions();
                    }}
                  >
                    Perangkat Aktif
                  </button>
                )}
              </div>

              {accountTab === 'sync' && (
                <div className="account-box">
                  <strong>Akun aktif: {user.name}</strong>
                  <span className="account-sub">
                    {user.email} (Metode: {user.authProvider || 'local'})
                  </span>
                  <span style={{ fontSize: '0.85rem' }}>
                    Status: {syncStatus} | Realtime: {wsConnected ? 'Terhubung langsung' : 'Siaga'} |
                    Perubahan tertunda: {pendingCount}
                  </span>
                  <span className="account-sub">
                    Sinkron terakhir:{' '}
                    {lastSyncAt > 0
                      ? new Date(lastSyncAt).toLocaleString('id-ID')
                      : 'Belum ada sinkronisasi'}
                  </span>

                  <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                    {cloudMode && user.authProvider === 'google' && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setAccountTab('profile')}
                      >
                        Atur Kata Sandi Email
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        setErrorMsg('');
                        try {
                          if (!cloudMode) onSaveServerUrl(urlDraft);
                          await onSyncNow();
                          setOkMsg('Sinkronisasi selesai.');
                        } catch (err) {
                          setErrorMsg(err instanceof Error ? err.message : 'Sinkronisasi gagal.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {busy ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        await onLogout();
                        setBusy(false);
                      }}
                    >
                      Keluar Akun
                    </button>
                  </div>
                </div>
              )}

              {accountTab === 'profile' && (
                <div className="modal-form">
                  <form
                    className="modal-form"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setBusy(true);
                      setErrorMsg('');
                      setOkMsg('');
                      try {
                        if (cloudMode) {
                          const updatedUser = await sbUpdateProfile(profileName);
                          await onUserUpdated(updatedUser);
                        } else if (token) {
                          const res = await updateUserProfile(urlDraft, token, profileName);
                          await onUserUpdated(res.user);
                        }
                        setOkMsg('Nama profil diperbarui.');
                      } catch (err) {
                        setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <div className="field-group">
                      <label htmlFor="profile-name-input">Nama Tampilan</label>
                      <input
                        id="profile-name-input"
                        type="text"
                        className="field-control"
                        value={profileName}
                        minLength={2}
                        required
                        onChange={(e) => setProfileName(e.target.value)}
                      />
                    </div>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                      Simpan Nama
                    </button>
                  </form>

                  <form
                    className="modal-form"
                    style={{ paddingTop: 12, borderTop: '1px solid var(--border)' }}
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setBusy(true);
                      setErrorMsg('');
                      setOkMsg('');
                      try {
                        if (cloudMode) {
                          const updatedUser = await sbChangePassword(newPassword);
                          await onUserUpdated(updatedUser);
                        } else if (token) {
                          const res = await changeUserPassword(urlDraft, token, {
                            currentPassword,
                            newPassword,
                          });
                          await onUserUpdated(res.user);
                        }
                        setCurrentPassword('');
                        setNewPassword('');
                        setOkMsg('Kata sandi akun diperbarui.');
                      } catch (err) {
                        setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah kata sandi.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {cloudMode && (
                      <div className="account-box" style={{ marginBottom: 4 }}>
                        <span className="account-sub">
                          Tambahkan kata sandi untuk {user.email} agar Anda juga bisa masuk dengan
                          mengetik email dan kata sandi di HP atau Laptop dengan data yang sama.
                        </span>
                      </div>
                    )}
                    {!cloudMode && user.authProvider !== 'google' && (
                      <div className="field-group">
                        <label htmlFor="current-pass-input">Kata Sandi Saat Ini</label>
                        <input
                          id="current-pass-input"
                          type="password"
                          className="field-control"
                          value={currentPassword}
                          required
                          onChange={(e) => setCurrentPassword(e.target.value)}
                        />
                      </div>
                    )}
                    <div className="field-group">
                      <label htmlFor="new-pass-input">Kata Sandi Baru (min. 6 karakter)</label>
                      <input
                        id="new-pass-input"
                        type="password"
                        className="field-control"
                        value={newPassword}
                        minLength={6}
                        required
                        onChange={(e) => setNewPassword(e.target.value)}
                      />
                    </div>
                    <button type="submit" className="btn btn-sm" disabled={busy}>
                      Simpan Kata Sandi
                    </button>
                  </form>
                </div>
              )}

              {accountTab === 'sessions' && !cloudMode && (
                <div className="modal-form">
                  {sessions.length === 0 ? (
                    <p className="account-sub">Memuat daftar perangkat...</p>
                  ) : (
                    <ul className="inspector-links">
                      {sessions.map((s) => (
                        <li key={s.tokenPrefix} className="snapshot-row">
                          <div className="snapshot-meta">
                            <strong>
                              {s.deviceName} {s.isCurrent ? '(Perangkat ini)' : ''}
                            </strong>
                            <span>
                              Aktif terakhir:{' '}
                              {new Date(s.lastSeenAt).toLocaleString('id-ID', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-sm" disabled={busy} onClick={loadSessions}>
                      Muat Ulang Daftar
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={busy}
                      onClick={async () => {
                        if (!token) return;
                        setBusy(true);
                        try {
                          const res = await revokeOtherSessions(urlDraft, token);
                          setSessions(res.sessions);
                          setOkMsg('Semua perangkat lain dikeluarkan.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Keluarkan Perangkat Lain
                    </button>
                  </div>
                </div>
              )}

              {okMsg && (
                <div role="status" className="alert-box alert-box--ok">
                  {okMsg}
                </div>
              )}
              {errorMsg && (
                <div role="alert" className="alert-box alert-box--err">
                  {errorMsg}
                </div>
              )}
            </>
          ) : (
            <form className="modal-form" onSubmit={handleSubmitAuth}>
              <div className="view-tabs" role="tablist" aria-label="Pilih mode akun">
                <button
                  type="button"
                  role="tab"
                  aria-selected={authTab === 'login'}
                  className="view-tab"
                  onClick={() => {
                    setAuthTab('login');
                    setErrorMsg('');
                  }}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authTab === 'register'}
                  className="view-tab"
                  onClick={() => {
                    setAuthTab('register');
                    setErrorMsg('');
                  }}
                >
                  Daftar Akun Baru
                </button>
              </div>

              {authTab === 'register' && (
                <div className="field-group">
                  <label htmlFor="auth-name">Nama Lengkap</label>
                  <input
                    id="auth-name"
                    type="text"
                    className="field-control"
                    value={name}
                    placeholder="Nama Anda"
                    required
                    minLength={2}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              )}

              <div className="field-group">
                <label htmlFor="auth-email">Alamat Email</label>
                <input
                  id="auth-email"
                  type="email"
                  className="field-control"
                  value={email}
                  placeholder="nama@contoh.com"
                  required
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="auth-password">Kata Sandi (minimal 6 karakter)</label>
                <input
                  id="auth-password"
                  type="password"
                  className="field-control"
                  value={password}
                  placeholder="Masukkan kata sandi"
                  required
                  minLength={6}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              {okMsg && (
                <div role="status" className="alert-box alert-box--ok">
                  {okMsg}
                </div>
              )}

              {errorMsg && (
                <div role="alert" className="alert-box alert-box--err">
                  {errorMsg}
                </div>
              )}

              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy
                  ? 'Memproses...'
                  : authTab === 'login'
                  ? 'Masuk dan Sinkronkan'
                  : 'Buat Akun dan Sinkronkan'}
              </button>

              {cloudMode && (showMagicLink || authTab === 'login') && (
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={busy}
                  onClick={handleMagicLinkClick}
                >
                  Kirim Tautan Masuk ke Email (Tanpa Kata Sandi)
                </button>
              )}

              <div className="google-auth-divider">
                <span>atau gunakan akun Google</span>
              </div>

              {!cloudMode && authConfig?.googleEnabled && !authConfig.googleRedirectEnabled ? (
                <div ref={gisContainerRef} className="google-gis-slot" />
              ) : (
                <button
                  type="button"
                  className="btn btn-google"
                  disabled={busy}
                  onClick={handleGoogleButton}
                >
                  <GoogleMark size={18} />
                  <span>
                    {authTab === 'login' ? 'Masuk dengan Google' : 'Daftar dengan Google'}
                    {!googleReady ? ' (Butuh Aktifkan Provider)' : ''}
                  </span>
                </button>
              )}

              <p className="account-sub" style={{ margin: 0, textAlign: 'center' }}>
                Masuk lewat Google atau mengetik Email yang sama tetap terhubung ke satu akun yang
                sama.
              </p>

              {googleNotice && (
                <div role="status" className="alert-box alert-box--err">
                  {googleNotice}
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
