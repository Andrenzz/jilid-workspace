import React, { useEffect, useRef, useState } from 'react';
import { isSupabaseEnabled, sbGetWaSettings, sbSaveWaSettings } from '../lib/supabaseClient';
import { getWaSettingsApi, saveWaSettingsApi } from '../lib/syncClient';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';
import type { WaProvider } from '../types/workspace';
import { CloseIcon } from './Icons';

interface OnboardingTutorialModalProps {
  open: boolean;
  serverUrl: string;
  userId: string | null;
  token: string | null;
  initialPhone: string;
  onPhoneSaved: (phone: string) => Promise<void>;
  onFinish: (loadStarter?: boolean) => Promise<void>;
  onClose: () => void;
}

function generateToken(): string {
  const bytes = new Uint8Array(10);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 255);
  }
  return (
    'jld_' +
    Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  );
}

export const OnboardingTutorialModal: React.FC<OnboardingTutorialModalProps> = ({
  open,
  serverUrl,
  userId,
  token,
  initialPhone,
  onPhoneSaved,
  onFinish,
  onClose,
}) => {
  const cloudMode = isSupabaseEnabled();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [phone, setPhone] = useState(initialPhone);
  const [enableWa, setEnableWa] = useState(true);
  const [provider, setProvider] = useState<WaProvider>('custom_webhook');
  const [endpointUrl, setEndpointUrl] = useState('');
  const [waToken, setWaToken] = useState('');
  const [hasExistingToken, setHasExistingToken] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const dialogRef = useRef<HTMLDivElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  useModalFocusTrap(open, dialogRef, onClose, phoneInputRef);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setStatusMsg('');
    setErrorMsg('');
    setCopiedCmd(false);
    setPhone(initialPhone);

    if (cloudMode && userId) {
      sbGetWaSettings(userId)
        .then((s) => {
          if (s.targetPhone) setPhone(s.targetPhone);
          setProvider(s.provider || 'custom_webhook');
          setEndpointUrl(s.endpointUrl || '');
          setEnableWa(s.hasToken ? s.enabled : true);
          setHasExistingToken(s.hasToken);
          if (!s.hasToken) setWaToken(generateToken());
        })
        .catch(() => {
          setWaToken((prev) => prev || generateToken());
        });
    } else if (!cloudMode && token) {
      getWaSettingsApi(serverUrl, token)
        .then((res) => {
          const s = res.settings;
          if (s.targetPhone) setPhone(s.targetPhone);
          setProvider(s.provider || 'custom_webhook');
          setEndpointUrl(s.endpointUrl || '');
          setEnableWa(s.hasToken ? s.enabled : true);
          setHasExistingToken(s.hasToken);
          if (!s.hasToken) setWaToken(generateToken());
        })
        .catch(() => {
          setWaToken((prev) => prev || generateToken());
        });
    } else {
      setWaToken((prev) => prev || generateToken());
    }
  }, [open, initialPhone, cloudMode, userId, token, serverUrl]);

  if (!open) return null;

  const handleSavePhoneAndNext = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = phone.trim();
    if (!cleaned) {
      setErrorMsg('Isi nomor WhatsApp tujuan terlebih dahulu, atau pilih Lewati.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      if (token && (!cloudMode || userId)) {
        if (cloudMode && userId) {
          await sbSaveWaSettings(userId, {
            enabled: enableWa,
            provider,
            endpointUrl: endpointUrl.trim(),
            apiToken: waToken.trim() || undefined,
            targetPhone: cleaned,
            sessionName: 'default',
          });
        } else {
          await saveWaSettingsApi(serverUrl, token, {
            enabled: enableWa,
            provider,
            endpointUrl: endpointUrl.trim(),
            apiToken: waToken.trim() || undefined,
            targetPhone: cleaned,
            sessionName: 'default',
          });
        }
      }
      await onPhoneSaved(cleaned);
      setStep(2);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan nomor WhatsApp.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyBotCmd = async () => {
    const cmd = `.jilidpasang ${waToken.trim() || '<TOKEN_ANDA>'}`;
    try {
      await navigator.clipboard.writeText(cmd);
    } catch {
      // Ignore clipboard error when browser restricts non-gesture writes.
    }
    setCopiedCmd(true);
    window.setTimeout(() => setCopiedCmd(false), 1800);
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
        className="modal-card modal-card--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
      >
        <div className="modal-head">
          <div>
            <h2 id="onboarding-title">Tutorial Singkat &amp; Nomor WhatsApp Tujuan</h2>
            <p className="modal-sub">
              Langkah {step} dari 3: siapkan pengiriman pengingat otomatis ke WhatsApp dan pelajari
              Fitur Cepat AI.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Tutup tutorial"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="onboarding-steps" aria-label="Kemajuan tutorial">
          <button
            type="button"
            className={`btn btn-sm ${step === 1 ? 'btn-primary' : ''}`}
            onClick={() => setStep(1)}
          >
            1. Nomor WhatsApp Tujuan
          </button>
          <button
            type="button"
            className={`btn btn-sm ${step === 2 ? 'btn-primary' : ''}`}
            onClick={() => setStep(2)}
          >
            2. Fitur Cepat AI
          </button>
          <button
            type="button"
            className={`btn btn-sm ${step === 3 ? 'btn-primary' : ''}`}
            onClick={() => setStep(3)}
          >
            3. Mulai Pakai
          </button>
        </div>

        {step === 1 && (
          <form className="modal-form" onSubmit={handleSavePhoneAndNext}>
            <div className="field-group">
              <label htmlFor="onboard-wa-phone">Nomor WhatsApp Tujuan Chat Peringatan</label>
              <input
                ref={phoneInputRef}
                id="onboard-wa-phone"
                type="tel"
                className="field-control"
                value={phone}
                placeholder="081234567890 atau 6281234567890"
                onChange={(e) => setPhone(e.target.value)}
              />
              <span className="account-sub">
                Bot akan mengirim pengingat jadwal ke nomor ini ketika tugas jatuh tempo.
              </span>
            </div>

            <label className="check-inline">
              <input
                type="checkbox"
                checked={enableWa}
                onChange={(e) => setEnableWa(e.target.checked)}
              />
              <span>Aktifkan pengiriman chat peringatan otomatis lewat Bot WhatsApp</span>
            </label>

            <div className="account-box">
              <strong>Tautkan ke Bot WhatsApp Denia (6283827112681)</strong>
              <span className="account-sub">
                Token Anda{hasExistingToken && !waToken ? ' sudah tersimpan di server.' : ':'}
              </span>
              {waToken && (
                <div className="onboarding-cmd-row">
                  <code>.jilidpasang {waToken}</code>
                  <button type="button" className="btn btn-sm" onClick={handleCopyBotCmd}>
                    {copiedCmd ? 'Disalin' : 'Salin Perintah'}
                  </button>
                </div>
              )}
              <span className="account-sub">
                Kirim perintah tersebut dari WhatsApp owner ke bot agar bot mulai mengambil pengingat
                Anda tiap 30 detik.
              </span>
            </div>

            <details className="onboarding-details">
              <summary>Opsional: gunakan webhook pribadi / Fonnte / Wablas / WAHA</summary>
              <div className="modal-form" style={{ marginTop: 10 }}>
                <div className="field-group">
                  <label htmlFor="onboard-wa-provider">Jenis Bot / API</label>
                  <select
                    id="onboard-wa-provider"
                    className="field-control"
                    value={provider}
                    onChange={(e) => setProvider(e.target.value as WaProvider)}
                  >
                    <option value="custom_webhook">Bot Pribadi / Webhook JSON / Denia</option>
                    <option value="fonnte">Fonnte</option>
                    <option value="meta_cloud">WhatsApp Cloud API (Meta)</option>
                    <option value="waha">WAHA (Self-hosted)</option>
                  </select>
                </div>
                <div className="field-group">
                  <label htmlFor="onboard-wa-endpoint">URL Endpoint Webhook (kosongkan jika pakai Denia)</label>
                  <input
                    id="onboard-wa-endpoint"
                    type="url"
                    className="field-control"
                    value={endpointUrl}
                    placeholder="https://bot-anda.example.com/api/send"
                    onChange={(e) => setEndpointUrl(e.target.value)}
                  />
                </div>
              </div>
            </details>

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

            <div className="onboarding-footer">
              <button type="button" className="btn btn-sm" onClick={() => setStep(2)}>
                Lewati langkah ini
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Menyimpan...' : 'Simpan Nomor & Lanjut'}
              </button>
            </div>
          </form>
        )}

        {step === 2 && (
          <div className="modal-form">
            <div className="account-box">
              <strong>Cara Pakai Fitur Cepat AI di Beranda</strong>
              <span className="account-sub">
                Ketik kalimat jadwal sehari-hari dan Jilid langsung memecah tanggal, jam, menit,
                dan judul pengingat untuk dikirim ke WhatsApp:
              </span>
              <ul className="onboarding-list">
                <li>
                  <code>Ingatkan rapat klien besok jam 14:30</code> (otomatis jadwalkan besok pukul
                  14:30)
                </li>
                <li>
                  <code>Bayar listrik Senin jam 08:00 tiap minggu</code> (otomatis pilih Senin &amp;
                  ulang mingguan)
                </li>
                <li>
                  <code>Matikan kompor 15 menit lagi</code> (otomatis hitung +15 menit dari sekarang)
                </li>
              </ul>
            </div>

            <div className="account-box">
              <strong>Pintasan Keyboard Utama</strong>
              <ul className="onboarding-list">
                <li>
                  <code>Ctrl+Shift+R</code> : buka daftar pengingat dan setelan WhatsApp lengkap.
                </li>
                <li>
                  <code>Ctrl+Shift+N</code> : tangkap cepat catatan atau dikte suara ke Kotak Masuk.
                </li>
                <li>
                  <code>Ctrl+K</code> : cari catatan, basis data, dan perintah studio.
                </li>
              </ul>
            </div>

            <div className="onboarding-footer">
              <button type="button" className="btn btn-sm" onClick={() => setStep(1)}>
                Kembali
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setStep(3)}>
                Lanjut ke Langkah Akhir
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="modal-form">
            <div className="account-box">
              <strong>Semua Siap Dipakai</strong>
              <span className="account-sub">
                {phone.trim()
                  ? `Nomor WhatsApp tujuan aktif: ${phone.trim()}.`
                  : 'Anda bisa mengisi nomor WhatsApp kapan saja lewat Beranda atau menu Pengingat.'}
              </span>
              <span className="account-sub">
                Pilih muat Panduan Singkat jika ingin contoh catatan + papan tugas siap pakai, atau
                langsung mulai dari Beranda Studio.
              </span>
            </div>

            <div className="onboarding-footer">
              <button
                type="button"
                className="btn"
                onClick={() => onFinish(true)}
              >
                Muat Panduan Singkat &amp; Mulai
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onFinish(false)}
              >
                Mulai di Beranda
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
