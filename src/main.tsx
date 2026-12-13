import React, { useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import App from './App';
import './styles/tokens.css';
import './styles/global.css';

const ApkOAuthBridge: React.FC = () => {
  const search = typeof window !== 'undefined' ? window.location.search : '';
  const hash = typeof window !== 'undefined' ? window.location.hash : '';
  const deepLink = `app.jilid.workspace://auth-callback${search}${hash}`;
  const intentLink = `intent://auth-callback${search}${hash}#Intent;scheme=app.jilid.workspace;package=app.jilid.workspace;end`;

  let webFallbackUrl = '/';
  if (typeof window !== 'undefined') {
    const u = new URL(window.location.href);
    u.searchParams.delete('apk_callback');
    webFallbackUrl = u.toString();
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      window.location.replace(deepLink);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [deepLink]);

  return (
    <div className="auth-gate">
      <main className="auth-gate-main" id="main-content" tabIndex={-1}>
        <section className="auth-gate-card" aria-labelledby="apk-bridge-title">
          <div className="auth-gate-intro">
            <h1 id="apk-bridge-title">Kembali ke Aplikasi Jilid</h1>
            <p>
              Login berhasil diproses. Ketuk tombol di bawah jika aplikasi belum terbuka otomatis.
            </p>
          </div>
          <div className="modal-form">
            <a className="btn btn-primary" href={intentLink}>
              Buka Aplikasi Jilid
            </a>
            <a className="btn" href={deepLink}>
              Buka Tautan Langsung
            </a>
            <a className="btn btn-ghost btn-sm" href={webFallbackUrl}>
              Lanjutkan di Browser Web
            </a>
          </div>
        </section>
      </main>
    </div>
  );
};

const isApkOAuthBridge =
  typeof window !== 'undefined' &&
  !Capacitor.isNativePlatform() &&
  new URLSearchParams(window.location.search).get('apk_callback') === '1';

if (
  !isApkOAuthBridge &&
  'serviceWorker' in navigator &&
  (window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1')
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Ignore SW registration failures in non-SW environments.
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isApkOAuthBridge ? <ApkOAuthBridge /> : <App />}
  </React.StrictMode>
);
