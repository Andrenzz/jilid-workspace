import React, { useEffect, useRef, useState } from 'react';
import { LANGUAGE_OPTIONS, t } from '../lib/i18n';
import {
  NOTIFICATION_SOUND_OPTIONS,
  playNotificationSound,
} from '../lib/soundEngine';
import {
  isSupabaseEnabled,
  sbGetWaSettings,
  sbSaveWaSettings,
  sbSearchProfiles,
  sbSendFriendRequest,
} from '../lib/supabaseClient';
import { getWaSettingsApi, saveWaSettingsApi } from '../lib/syncClient';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';
import type {
  AppFontId,
  AppLanguage,
  AppPreferences,
  NotificationSoundId,
  UserProfile,
  WaProvider,
} from '../types/workspace';
import { CloseIcon } from './Icons';

interface OnboardingTutorialModalProps {
  open: boolean;
  serverUrl: string;
  userId: string | null;
  token: string | null;
  initialPhone: string;
  profile: UserProfile;
  prefs: AppPreferences;
  notifSound: NotificationSoundId;
  onSaveProfile: (patch: Partial<UserProfile>) => Promise<UserProfile>;
  onUpdatePrefs: (patch: Partial<AppPreferences>) => void;
  onChangeNotifSound: (sound: NotificationSoundId) => Promise<void>;
  onPhoneSaved: (phone: string) => Promise<void>;
  onFinish: (options?: { loadStarter?: boolean; startTour?: boolean }) => Promise<void>;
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

async function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve('');
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const ratio = Math.min(280 / Math.max(1, img.width), 280 / Math.max(1, img.height), 1);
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

export const OnboardingTutorialModal: React.FC<OnboardingTutorialModalProps> = ({
  open,
  serverUrl,
  userId,
  token,
  initialPhone,
  profile,
  prefs,
  notifSound,
  onSaveProfile,
  onUpdatePrefs,
  onChangeNotifSound,
  onPhoneSaved,
  onFinish,
  onClose,
}) => {
  const cloudMode = isSupabaseEnabled();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [displayName, setDisplayName] = useState(profile.displayName || '');
  const [username, setUsername] = useState(profile.username || '');
  const [bio, setBio] = useState(profile.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl || '');

  const [phone, setPhone] = useState(initialPhone);
  const [provider, setProvider] = useState<WaProvider>('custom_webhook');
  const [endpointUrl, setEndpointUrl] = useState('');
  const [waToken, setWaToken] = useState('');

  const [friendSuggestions, setFriendSuggestions] = useState<UserProfile[]>([]);
  const [requestedIds, setRequestedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  useModalFocusTrap(open, dialogRef, () => {}, closeBtnRef);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setErrorMsg('');
    setDisplayName(profile.displayName || '');
    setUsername(profile.username || '');
    setBio(profile.bio || '');
    setAvatarUrl(profile.avatarUrl || '');
    setPhone(initialPhone);

    if (cloudMode && userId) {
      sbGetWaSettings(userId)
        .then((s) => {
          if (s.targetPhone) setPhone(s.targetPhone);
          setProvider(s.provider || 'custom_webhook');
          setEndpointUrl(s.endpointUrl || '');
          setWaToken(s.hasToken ? '' : generateToken());
        })
        .catch(() => {});
      sbSearchProfiles('', userId)
        .then((list) => setFriendSuggestions(list.slice(0, 6)))
        .catch(() => {});
    } else if (!cloudMode && token) {
      getWaSettingsApi(serverUrl, token)
        .then((res) => {
          if (res.settings.targetPhone) setPhone(res.settings.targetPhone);
        })
        .catch(() => {});
    }
  }, [open, initialPhone, cloudMode, userId, token, serverUrl, profile]);

  if (!open) return null;

  const handleSaveProfileStep = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      await onSaveProfile({
        displayName: displayName.trim() || 'Pengguna Jilid',
        username: username.trim() || undefined,
        bio: bio.trim(),
        avatarUrl,
      });
      setStep(3);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan profil.');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePhoneAndSound = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleaned = phone.trim();
    setBusy(true);
    try {
      if (cleaned) {
        if (token && (!cloudMode || userId)) {
          if (cloudMode && userId) {
            await sbSaveWaSettings(userId, {
              enabled: true,
              provider,
              endpointUrl: endpointUrl.trim(),
              apiToken: waToken.trim() || undefined,
              targetPhone: cleaned,
              sessionName: 'default',
            }).catch(() => {});
          } else {
            await saveWaSettingsApi(serverUrl, token, {
              enabled: true,
              provider,
              endpointUrl: endpointUrl.trim(),
              apiToken: waToken.trim() || undefined,
              targetPhone: cleaned,
              sessionName: 'default',
            }).catch(() => {});
          }
        }
        await onPhoneSaved(cleaned);
      }
      setStep(4);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan setelan.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddSuggestedFriend = async (targetId: string) => {
    if (!userId) return;
    try {
      await sbSendFriendRequest(userId, targetId);
      setRequestedIds((prev) => [...prev, targetId]);
    } catch {
      setRequestedIds((prev) => [...prev, targetId]);
    }
  };

  const lang = prefs.language;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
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
            <h2 id="onboarding-title">{t(lang, 'welcomeTitle')}</h2>
            <p className="modal-sub">
              {t(lang, 'stepLabel')} {step} {t(lang, 'ofLabel')} 4: {t(lang, 'welcomeStepSub')}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label={t(lang, 'skipSetupBtn')}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="onboarding-steps" aria-label="Tahapan setup">
          <span className={`tag-chip ${step === 1 ? 'is-selected' : ''}`}>{t(lang, 'onboardStep1')}</span>
          <span className={`tag-chip ${step === 2 ? 'is-selected' : ''}`}>{t(lang, 'onboardStep2')}</span>
          <span className={`tag-chip ${step === 3 ? 'is-selected' : ''}`}>{t(lang, 'onboardStep3')}</span>
          <span className={`tag-chip ${step === 4 ? 'is-selected' : ''}`}>{t(lang, 'onboardStep4')}</span>
        </div>

        {errorMsg && (
          <div role="alert" className="alert-box alert-box--err">
            {errorMsg}
          </div>
        )}

        {step === 1 && (
          <div className="modal-form">
            <div className="account-box">
              <strong>{t(lang, 'onboardStep1Head')}</strong>
              <span className="account-sub">{t(lang, 'onboardStep1Desc')}</span>
            </div>
            <div className="tpl-controls" style={{ marginBottom: 0 }}>
              <div className="field-group" style={{ flex: '1 1 180px' }}>
                <label htmlFor="onboard-lang">{t(lang, 'appLanguageLabel')}</label>
                <select
                  id="onboard-lang"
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
                <label htmlFor="onboard-font">{t(lang, 'fontFamilyLabel')}</label>
                <select
                  id="onboard-font"
                  className="field-control"
                  value={prefs.fontFamily}
                  onChange={(e) => onUpdatePrefs({ fontFamily: e.target.value as AppFontId })}
                >
                  <option value="editorial">Editorial Hangat</option>
                  <option value="sans">Modern Sans</option>
                  <option value="classic">Klasik Buku</option>
                  <option value="mono">Mono Teknis</option>
                </select>
              </div>
            </div>
            <div className="onboarding-footer">
              <button type="button" className="btn btn-sm" onClick={() => void onFinish({ loadStarter: true, startTour: false })}>
                {t(lang, 'skipSetupBtn')}
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setStep(2)}>
                {t(lang, 'nextToProfileBtn')}
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <form className="modal-form" onSubmit={handleSaveProfileStep}>
            <div className="profile-media-controls">
              <label className="btn btn-sm block-upload-btn">
                <span>{avatarUrl ? t(lang, 'changeAvatarBtn') : t(lang, 'uploadAvatarBtn')}</span>
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setAvatarUrl(await compressAvatarFile(f));
                  }}
                />
              </label>
              {avatarUrl && (
                <img
                  src={avatarUrl}
                  alt="Avatar preview"
                  style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover' }}
                />
              )}
            </div>

            <div className="tpl-controls" style={{ marginBottom: 0 }}>
              <div className="field-group" style={{ flex: '1 1 180px' }}>
                <label htmlFor="onboard-name">{t(lang, 'profileDisplayName')}</label>
                <input
                  id="onboard-name"
                  type="text"
                  className="field-control"
                  value={displayName}
                  placeholder="Nama Anda"
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
              <div className="field-group" style={{ flex: '1 1 160px' }}>
                <label htmlFor="onboard-username">{t(lang, 'profileUsername')}</label>
                <input
                  id="onboard-username"
                  type="text"
                  className="field-control"
                  value={username}
                  placeholder="nama_anda"
                  onChange={(e) =>
                    setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))
                  }
                />
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="onboard-bio">{t(lang, 'profileBio')}</label>
              <input
                id="onboard-bio"
                type="text"
                className="field-control"
                value={bio}
                placeholder="Pelajar, kreator, atau fokus target Anda..."
                onChange={(e) => setBio(e.target.value)}
              />
            </div>

            <div className="onboarding-footer">
              <button type="button" className="btn btn-sm" onClick={() => setStep(1)}>
                {t(lang, 'backBtn')}
              </button>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-sm" onClick={() => setStep(3)}>
                  {t(lang, 'skipStepBtn')}
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? t(lang, 'processingLabel') : t(lang, 'saveProfileNextBtn')}
                </button>
              </div>
            </div>
          </form>
        )}

        {step === 3 && (
          <form className="modal-form" onSubmit={handleSavePhoneAndSound}>
            <div className="field-group">
              <label htmlFor="onboard-sound">{t(lang, 'notifSoundLabel')}</label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <select
                  id="onboard-sound"
                  className="field-control"
                  style={{ flex: '1 1 200px' }}
                  value={notifSound}
                  onChange={(e) => {
                    const s = e.target.value as NotificationSoundId;
                    void onChangeNotifSound(s);
                    if (s !== 'silent') void playNotificationSound(s);
                  }}
                >
                  {NOTIFICATION_SOUND_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => void playNotificationSound(notifSound)}
                >
                  {t(lang, 'testSoundBtn')}
                </button>
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="onboard-wa-phone">{t(lang, 'waPhoneOptionalLabel')}</label>
              <input
                id="onboard-wa-phone"
                type="tel"
                className="field-control"
                value={phone}
                placeholder="Mis. 081234567890"
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div className="onboarding-footer">
              <button type="button" className="btn btn-sm" onClick={() => setStep(2)}>
                {t(lang, 'backBtn')}
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? t(lang, 'processingLabel') : t(lang, 'saveContinueBtn')}
              </button>
            </div>
          </form>
        )}

        {step === 4 && (
          <div className="modal-form">
            <div className="account-box">
              <strong>{t(lang, 'onboardStep4Head')}</strong>
              <span className="account-sub">{t(lang, 'onboardStep4Desc')}</span>
            </div>

            {friendSuggestions.length > 0 && (
              <ul className="social-person-list">
                {friendSuggestions.map((person) => {
                  const sent = requestedIds.includes(person.userId);
                  return (
                    <li key={person.userId} className="social-person-row">
                      <div>
                        <strong>{person.displayName}</strong>
                        <div className="account-sub">@{person.username}</div>
                      </div>
                      <button
                        type="button"
                        className={`btn btn-sm ${sent ? '' : 'btn-primary'}`}
                        disabled={sent}
                        onClick={() => void handleAddSuggestedFriend(person.userId)}
                      >
                        {sent ? '✓' : '+'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="onboarding-footer">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => void onFinish({ loadStarter: true, startTour: false })}
              >
                {t(lang, 'skipTourGoHomeBtn')}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void onFinish({ loadStarter: true, startTour: true })}
              >
                {t(lang, 'startTourBtn')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
