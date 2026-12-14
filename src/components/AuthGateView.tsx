import React, { useEffect, useRef, useState } from 'react';
import { LANGUAGE_OPTIONS, t } from '../lib/i18n';
import {
  getRememberMe,
  getSavedLoginEmail,
  isSupabaseEnabled,
  sbFetchAuthProviders,
  sbLoginGoogle,
  sbSendEmailMagicLink,
  setRememberMe,
} from '../lib/supabaseClient';
import { fetchAuthConfig } from '../lib/syncClient';
import type { AppLanguage, AuthConfigInfo, ThemeMode } from '../types/workspace';
import { GoogleMark, JilidMark, SunMoonIcon } from './Icons';

interface AuthGateViewProps {
  serverUrl: string;
  theme: ThemeMode;
  language: AppLanguage;
  onChangeLanguage: (lang: AppLanguage) => void;
  onToggleTheme: () => void;
  onLogin: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  onRegister: (name: string, email: string, password: string, rememberMe?: boolean) => Promise<void>;
  onContinueLocal: () => void;
}

export const AuthGateView: React.FC<AuthGateViewProps> = ({
  serverUrl,
  theme,
  language,
  onChangeLanguage,
  onToggleTheme,
  onLogin,
  onRegister,
  onContinueLocal,
}) => {
  const cloudMode = isSupabaseEnabled();
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(() => getSavedLoginEmail());
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMeState] = useState(() => getRememberMe());
  const [authConfig, setAuthConfig] = useState<AuthConfigInfo | null>(null);
  const [googleReady, setGoogleReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [googlePwNeeded, setGooglePwNeeded] = useState(false);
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
    setGooglePwNeeded(false);
    setOkMsg('');
    setRememberMe(rememberMe);
    try {
      if (authTab === 'login') {
        await onLogin(email.trim(), password, rememberMe);
      } else {
        await onRegister(name.trim() || 'Pengguna Jilid', email.trim(), password, rememberMe);
      }
    } catch (err) {
      const coded = (err as { code?: string })?.code;
      if (coded === 'google_no_password') {
        setShowMagicLink(true);
        setGooglePwNeeded(true);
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
    setGooglePwNeeded(false);
    setOkMsg('');
    setRememberMe(rememberMe);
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
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <label htmlFor="auth-gate-lang" className="sr-only">
            {t(language, 'appLanguageLabel')}
          </label>
          <select
            id="auth-gate-lang"
            className="field-control"
            style={{ width: 'auto', minHeight: 36, padding: '4px 10px', fontSize: '0.82rem' }}
            value={language}
            onChange={(e) => onChangeLanguage(e.target.value as AppLanguage)}
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onToggleTheme}
            aria-pressed={theme === 'dark'}
            aria-label={theme === 'dark' ? t(language, 'themeLight') : t(language, 'themeDark')}
            title={theme === 'dark' ? t(language, 'themeLight') : t(language, 'themeDark')}
          >
            <SunMoonIcon dark={theme === 'dark'} />
          </button>
        </div>
      </div>

      <main className="auth-gate-main" id="main-content" tabIndex={-1}>
        <section className="auth-gate-card" aria-labelledby="auth-gate-title">
          <div className="auth-gate-intro">
            <h1 id="auth-gate-title">{t(language, 'authGateTitle')}</h1>
            <p>{t(language, 'authGateSub')}</p>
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
                setGooglePwNeeded(false);
              }}
            >
              {t(language, 'authTabLogin')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authTab === 'register'}
              className={`btn btn-sm ${authTab === 'register' ? 'btn-primary' : ''}`}
              onClick={() => {
                setAuthTab('register');
                setErrorMsg('');
                setGooglePwNeeded(false);
              }}
            >
              {t(language, 'authTabRegister')}
            </button>
          </div>

          <form className="modal-form" onSubmit={handleSubmit}>
            {authTab === 'register' && (
              <div className="field-group">
                <label htmlFor="gate-name">{t(language, 'fullNameLabel')}</label>
                <input
                  id="gate-name"
                  type="text"
                  autoComplete="name"
                  className="field-control"
                  value={name}
                  placeholder="Mis. Andrea"
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            )}

            <div className="field-group">
              <label htmlFor="gate-email">{t(language, 'emailLabel')}</label>
              <input
                ref={emailInputRef}
                id="gate-email"
                type="email"
                required
                autoComplete="email"
                className="field-control"
                value={email}
                placeholder="nama@contoh.com"
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="gate-password">{t(language, 'passwordMinLabel')}</label>
              <input
                id="gate-password"
                type="password"
                required
                minLength={6}
                autoComplete={authTab === 'login' ? 'current-password' : 'new-password'}
                className="field-control"
                value={password}
                placeholder="••••••••"
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <label className="remember-me-row" htmlFor="gate-remember-me">
              <input
                id="gate-remember-me"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setRememberMeState(checked);
                  setRememberMe(checked);
                }}
              />
              <span>{t(language, 'rememberMeLabel')}</span>
            </label>

            {okMsg && (
              <div role="status" className="alert-box alert-box--ok">
                {okMsg}
              </div>
            )}

            {errorMsg && (
              <div role="alert" className="alert-box alert-box--err">
                <p style={{ margin: 0 }}>{errorMsg}</p>
                {googlePwNeeded && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    style={{ marginTop: 10 }}
                    disabled={busy}
                    onClick={handleGoogleClick}
                  >
                    <GoogleMark size={16} />
                    <span>{t(language, 'googleQuickLoginForPwBtn')}</span>
                  </button>
                )}
              </div>
            )}

            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy
                ? t(language, 'processingLabel')
                : authTab === 'login'
                ? t(language, 'loginOpenHomeBtn')
                : t(language, 'registerOpenHomeBtn')}
            </button>

            {cloudMode && (showMagicLink || authTab === 'login') && (
              <button
                type="button"
                className="btn btn-sm"
                disabled={busy}
                onClick={handleSendMagicLink}
              >
                {t(language, 'sendMagicLinkBtn')}
              </button>
            )}
          </form>

          <div className="auth-divider">
            <span>{t(language, 'orDivider')}</span>
          </div>

          <button
            type="button"
            className="btn auth-google-btn"
            disabled={busy}
            onClick={handleGoogleClick}
          >
            <GoogleMark size={18} />
            <span>
              {t(language, 'loginWithGoogleBtn')}
              {!googleReady ? ' (Butuh Aktifkan Provider)' : ''}
            </span>
          </button>

          <p className="account-sub" style={{ margin: 0, textAlign: 'center' }}>
            Masuk lewat Google atau mengetik Email yang sama otomatis terhubung ke satu akun dan
            catatan yang sama.
          </p>

          <div className="auth-gate-footer">
            <button type="button" className="btn btn-ghost btn-sm" onClick={onContinueLocal}>
              {t(language, 'continueLocalBtn')}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};
