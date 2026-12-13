import React, { useEffect, useRef, useState } from 'react';
import {
  isSupabaseEnabled,
  sbFetchAuthProviders,
  sbLoginGoogle,
  sbSendEmailMagicLink,
} from '../lib/supabaseClient';
import { fetchAuthConfig } from '../lib/syncClient';
import { TEMPLATES } from '../lib/templates';
import type { AuthConfigInfo, ThemeMode } from '../types/workspace';
import { GoogleMark, JilidMark, SunMoonIcon } from './Icons';

interface AuthGateViewProps {
  serverUrl: string;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (name: string, email: string, password: string) => Promise<void>;
  onContinueLocal: () => void;
}

export const AuthGateView: React.FC<AuthGateViewProps> = ({
  serverUrl,
  theme,
  onToggleTheme,
  onLogin,
  onRegister,
  onContinueLocal,
}) => {
  const cloudMode = isSupabaseEnabled();
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authConfig, setAuthConfig] = useState<AuthConfigInfo | null>(null);
  const [googleReady, setGoogleReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [okMsg, setOkMsg] = useState('');
  const [showMagicLink, setShowMagicLink] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (cloudMode) {
      sbFetchAuthProviders()
        .then((p) => setGoogleReady(p.google))
        .catch(() => setGoogleReady(false));
      return;
    }
    fetchAuthConfig(serverUrl)
      .then((cfg) => {
        setAuthConfig(cfg);
        setGoogleReady(Boolean(cfg.googleEnabled || cfg.googleRedirectEnabled));
      })
      .catch(() => {
        setAuthConfig(null);
        setGoogleReady(false);
      });
  }, [cloudMode, serverUrl]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    setOkMsg('');
    try {
      if (authTab === 'login') {
        await onLogin(email.trim(), password);
      } else {
        await onRegister(name.trim() || 'Pengguna Jilid', email.trim(), password);
      }
    } catch (err) {
      const coded = (err as { code?: string })?.code;
      if (coded === 'google_no_password') {
        setShowMagicLink(true);
      }
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memproses akun. Periksa data lalu coba lagi.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSendMagicLink = async () => {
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

  const handleGoogleClick = async () => {
    setErrorMsg('');
    setOkMsg('');
    if (cloudMode) {
      setBusy(true);
      try {
        await sbLoginGoogle();
      } catch (err) {
        setBusy(false);
        setErrorMsg(err instanceof Error ? err.message : 'Gagal membuka login Google.');
        emailInputRef.current?.focus();
      }
      return;
    }
    if (authConfig?.googleRedirectEnabled) {
      const base = serverUrl.replace(/\/+$/, '');
      window.location.href = `${base}/api/auth/google/start?redirect=${encodeURIComponent(
        window.location.origin
      )}`;
      return;
    }
    setErrorMsg(
      'Login Google belum diaktifkan di server. Silakan daftar atau masuk lewat Email di atas.'
    );
    emailInputRef.current?.focus();
  };

  return (
    <div className="auth-gate">
      <div className="auth-gate-bar">
        <div className="brand-group">
          <JilidMark size={26} />
          <span className="brand-name">Jilid</span>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          onClick={onToggleTheme}
          aria-pressed={theme === 'dark'}
          aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          title={theme === 'dark' ? 'Mode terang' : 'Mode gelap'}
        >
          <SunMoonIcon dark={theme === 'dark'} />
        </button>
      </div>

      <main className="auth-gate-main" id="main-content" tabIndex={-1}>
        <section className="auth-gate-card" aria-labelledby="auth-gate-title">
          <div className="auth-gate-intro">
            <h1 id="auth-gate-title">Masuk ke Ruang Kerja Jilid</h1>
            <p>
              Daftar atau masuk sekali untuk langsung menuju Beranda Studio, memakai{' '}
              {TEMPLATES.length} template, menjadwalkan pengingat WhatsApp, dan menyinkronkan
              catatan di Browser, Laptop, serta Android.
            </p>
          </div>

          <div className="modal-tabs" role="tablist" aria-label="Pilih masuk atau daftar akun">
            <button
              type="button"
              role="tab"
              aria-selected={authTab === 'login'}
              className={`btn btn-sm ${authTab === 'login' ? 'btn-primary' : ''}`}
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
              className={`btn btn-sm ${authTab === 'register' ? 'btn-primary' : ''}`}
              onClick={() => {
                setAuthTab('register');
                setErrorMsg('');
              }}
            >
              Daftar Akun Baru
            </button>
          </div>

          <form className="modal-form" onSubmit={handleSubmit}>
            {authTab === 'register' && (
              <div className="field-group">
                <label htmlFor="gate-name">Nama Lengkap</label>
                <input
                  id="gate-name"
                  type="text"
                  className="field-control"
                  value={name}
                  placeholder="Mis. Andrea"
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            )}

            <div className="field-group">
              <label htmlFor="gate-email">Alamat Email</label>
              <input
                ref={emailInputRef}
                id="gate-email"
                type="email"
                required
                className="field-control"
                value={email}
                placeholder="nama@contoh.com"
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="gate-password">Kata Sandi (min. 6 karakter)</label>
              <input
                id="gate-password"
                type="password"
                required
                minLength={6}
                className="field-control"
                value={password}
                placeholder="Masukkan kata sandi"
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
                ? 'Masuk & Buka Beranda'
                : 'Daftar Akun & Buka Beranda'}
            </button>

            {cloudMode && (showMagicLink || authTab === 'login') && (
              <button
                type="button"
                className="btn btn-sm"
                disabled={busy}
                onClick={handleSendMagicLink}
              >
                Kirim Tautan Masuk ke Email (Tanpa Kata Sandi)
              </button>
            )}
          </form>

          <div className="auth-divider">
            <span>atau</span>
          </div>

          <button
            type="button"
            className="btn auth-google-btn"
            disabled={busy}
            onClick={handleGoogleClick}
          >
            <GoogleMark size={18} />
            <span>
              {authTab === 'login' ? 'Masuk lewat Google' : 'Daftar lewat Google'}
              {!googleReady ? ' (Butuh Aktifkan Provider)' : ''}
            </span>
          </button>

          <p className="account-sub" style={{ margin: 0, textAlign: 'center' }}>
            Masuk lewat Google atau mengetik Email yang sama otomatis terhubung ke satu akun dan
            catatan yang sama.
          </p>

          {!googleReady && (
            <p className="account-sub" style={{ margin: 0, textAlign: 'center' }}>
              Daftar atau masuk pakai Email di atas langsung aktif dalam 1 detik tanpa tunggu email
              verifikasi.
            </p>
          )}

          <div className="auth-gate-footer">
            <button type="button" className="btn btn-ghost btn-sm" onClick={onContinueLocal}>
              Lanjutkan mode lokal tanpa akun
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};
