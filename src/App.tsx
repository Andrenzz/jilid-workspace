import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { AuthGateView } from './components/AuthGateView';
import { BinderSidebar } from './components/BinderSidebar';
import { BlockEditor } from './components/BlockEditor';
import { CommandPalette } from './components/CommandPalette';
import { CreateHubView } from './components/CreateHubView';
import { DatabaseView } from './components/DatabaseView';
import { ExitAppModal } from './components/ExitAppModal';
import { FlashcardModal } from './components/FlashcardModal';
import { FocusTimerModal } from './components/FocusTimerModal';
import { FriendsChatView } from './components/FriendsChatView';
import { GuidedTourOverlay } from './components/GuidedTourOverlay';
import { HomeDashboard } from './components/HomeDashboard';
import { InspectorPanel } from './components/InspectorPanel';
import { KnowledgeGraphModal } from './components/KnowledgeGraphModal';
import { LaunchSplash } from './components/LaunchSplash';
import { MobileBottomNav } from './components/MobileBottomNav';
import { NotificationCenterModal } from './components/NotificationCenterModal';
import { OnboardingTutorialModal } from './components/OnboardingTutorialModal';
import {
  ProfileSettingsView,
  type ProfileSettingsSubTab,
} from './components/ProfileSettingsView';
import { PublicWebPageView } from './components/PublicWebPageView';
import { QuickCaptureModal } from './components/QuickCaptureModal';
import { QuickReminderModal } from './components/QuickReminderModal';
import { ShareSheetModal } from './components/ShareSheetModal';
import { SetPasswordPromptModal } from './components/SetPasswordPromptModal';
import { SheetHeader } from './components/SheetHeader';
import { LockSetupModal, SheetLockView } from './components/SheetLockView';
import { SheetViewMode } from './components/SheetViewMode';
import { SyncModal } from './components/SyncModal';
import { TemplateGalleryModal } from './components/TemplateGalleryModal';
import { TopBar } from './components/TopBar';
import { UpdateModal } from './components/UpdateModal';
import {
  applySwUpdateAndReload,
  checkForSwUpdate,
  hasNewerUpdate,
} from './lib/appVersion';
import {
  getInstalledNativeInfo,
  needsNativeBinaryUpdate,
} from './lib/nativeUpdater';
import { decryptSheetPayload, encryptSheetPayload } from './lib/cryptoLock';
import { getLanguageDir } from './lib/i18n';
import { installTapFeedback } from './lib/tapFeedback';
import {
  isKnownDeviceForUser,
  markDeviceKnownForUser,
  sendWelcomeEmail,
} from './lib/welcomeEmail';
import {
  cancelDeviceReminderNotification,
  scheduleDeviceReminderNotification,
  sendDeviceNotification,
} from './lib/deviceNotify';
import {
  deleteSheetRecord,
  getAllSheets,
  getKv,
  putManySheets,
  putSheet,
  setKv,
} from './lib/idb';
import {
  downloadTextFile,
  makeId,
  markdownToSheet,
  sheetToMarkdown,
} from './lib/markdown';
import {
  createQuickAiNoteBlocks,
} from './lib/smartReminderParser';
import {
  createBlankDatabase,
  createBlankDoc,
  createStarterGuideSheets,
} from './lib/starter';
import {
  getSupabase,
  isEphemeralSessionExpired,
  isSupabaseEnabled,
  markEphemeralSessionActive,
  saveLoginEmail,
  sbAddSheetComment,
  sbChangePassword,
  sbCheckEmailState,
  sbCreateReminder,
  sbDeleteReminder,
  sbDeleteSheetComment,
  sbGetMyProfile,
  sbGetProfilesByIds,
  sbGetSession,
  sbGetWaSettings,
  sbHandleNativeAuthCallbackUrl,
  sbInvokeWhatsappDispatch,
  sbListCollaborators,
  sbListFriendships,
  sbListReminders,
  sbListSharedSheetsWithMe,
  sbListSheetComments,
  sbLogin,
  sbLoginGoogle,
  sbLogout,
  sbPullSheets,
  sbPushSheets,
  sbRegister,
  sbResolveSheetComment,
  sbSaveMyProfile,
  sbSaveWaSettings,
  sbSessionToAuthSession,
  sbSubscribeRealtime,
  sbUpdateReminder,
  sbUpdateSharedSheet,
  setRememberMe,
} from './lib/supabaseClient';
import {
  buildWsUrl,
  createReminderApi,
  deleteReminderApi,
  fetchAppVersion,
  fetchCurrentUser,
  getDefaultServerUrl,
  getWaSettingsApi,
  listRemindersApi,
  loginAccount,
  loginWithGoogleToken,
  logoutAccount,
  normalizeServerUrl,
  pullSheetsFromServer,
  pushSheetsToServer,
  registerAccount,
  retryReminderWaApi,
  saveWaSettingsApi,
  updateReminderApi,
} from './lib/syncClient';
import { instantiateTemplate, type WorkspaceTemplate } from './lib/templates';
import type {
  AppNotificationCategory,
  AppNotificationItem,
  AppPreferences,
  AppVersionInfo,
  AuthSession,
  AuthUser,
  Block,
  BlockComment,
  BlockType,
  DbColumn,
  DbRow,
  FlashcardReviewState,
  MainTabId,
  NotificationSoundId,
  ReminderItem,
  ReminderRepeat,
  Sheet,
  SheetSnapshot,
  SheetView,
  SyncStatus,
  ThemeMode,
  UserProfile,
} from './types/workspace';

export const App: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [activeSheetId, setActiveSheetId] = useState<string | null>(null);
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);

  const [theme, setTheme] = useState<ThemeMode>('light');
  const [railCollapsedDesktop, setRailCollapsedDesktop] = useState(false);
  const [drawerOpenMobile, setDrawerOpenMobile] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 1024 : false
  );
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [zenMode, setZenMode] = useState(false);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [graphModalOpen, setGraphModalOpen] = useState(false);
  const [focusModalOpen, setFocusModalOpen] = useState(false);
  const [flashcardModalOpen, setFlashcardModalOpen] = useState(false);
  const [captureModalOpen, setCaptureModalOpen] = useState(false);
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [notifCenterOpen, setNotifCenterOpen] = useState(false);
  const [notifHistory, setNotifHistory] = useState<AppNotificationItem[]>([]);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [backHintToast, setBackHintToast] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const lastBackPressRef = useRef(0);
  const notifHistoryRef = useRef<AppNotificationItem[]>([]);
  notifHistoryRef.current = notifHistory;
  const [lockModalOpen, setLockModalOpen] = useState(false);
  const [shareModalMode, setShareModalMode] = useState<'share' | 'history' | null>(null);
  const [activeTab, setActiveTab] = useState<MainTabId>('home');
  const [profileSubTab, setProfileSubTab] = useState<ProfileSettingsSubTab>('profile');
  const [guidedTourOpen, setGuidedTourOpen] = useState(false);
  const [publicSlugRoute, setPublicSlugRoute] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    if (window.location.pathname.startsWith('/p/')) {
      return decodeURIComponent(window.location.pathname.slice(3).replace(/\/+$/, ''));
    }
    return new URLSearchParams(window.location.search).get('pub') || '';
  });
  const [appPrefs, setAppPrefs] = useState<AppPreferences>({
    language: 'id',
    fontFamily: 'editorial',
    fontSize: 'md',
    accent: 'terracotta',
    wallpaperId: 'none',
    wallpaperUrl: '',
    tourDone: false,
  });
  const [sharedSheets, setSharedSheets] = useState<Sheet[]>([]);
  const [friendsList, setFriendsList] = useState<UserProfile[]>([]);
  const [sheetComments, setSheetComments] = useState<BlockComment[]>([]);
  const [activeCollabCount, setActiveCollabCount] = useState(0);
  const [launchSplashOpen, setLaunchSplashOpen] = useState(true);
  const [notifSound, setNotifSound] = useState<NotificationSoundId>('signature');
  const [introSoundEnabled, setIntroSoundEnabled] = useState(true);
  const [pendingFriendCount, setPendingFriendCount] = useState(0);
  const [localProfileDraft, setLocalProfileDraft] = useState<UserProfile>({
    userId: 'local',
    username: 'pengguna_jilid',
    displayName: 'Pengguna Jilid',
    bio: '',
    statusText: '',
    location: '',
    website: '',
    avatarUrl: '',
    bannerUrl: '',
    notifSound: 'signature',
    introSoundEnabled: true,
    joinedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  const [guestMode, setGuestMode] = useState(false);
  const showHome = activeTab === 'home';
  const setShowHome = useCallback((v: boolean) => {
    setActiveTab(v ? 'home' : 'doc');
  }, []);
  const [isEditingSheet, setIsEditingSheet] = useState(false);
  const [onboardingDone, setOnboardingDone] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [waTargetPhone, setWaTargetPhone] = useState('');
  const [setPasswordModalOpen, setSetPasswordModalOpen] = useState(false);

  const onboardingDoneRef = useRef(onboardingDone);
  onboardingDoneRef.current = onboardingDone;
  const welcomeEmailSentRef = useRef('');
  const pwPromptCheckedForRef = useRef('');

  const [unlockedPayloads, setUnlockedPayloads] = useState<
    Record<string, { blocks: Block[]; database: Sheet['database'] }>
  >({});
  const [flashcardReviews, setFlashcardReviews] = useState<Record<string, FlashcardReviewState>>({});
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [dueAlert, setDueAlert] = useState<{
    reminder: ReminderItem;
    waText: string;
  } | null>(null);
  const [hasAppUpdate, setHasAppUpdate] = useState(false);
  const [needsNativeUpdate, setNeedsNativeUpdate] = useState(false);
  const [latestRemoteVer, setLatestRemoteVer] = useState<AppVersionInfo | null>(null);
  const [dismissedUpdateBanner, setDismissedUpdateBanner] = useState(false);

  const [serverUrl, setServerUrl] = useState<string>(() => getDefaultServerUrl());
  const [session, setSession] = useState<AuthSession | null>(null);
  const [deviceId, setDeviceId] = useState<string>('');
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const [lastSyncAt, setLastSyncAt] = useState<number>(0);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [wsConnected, setWsConnected] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const sheetsRef = useRef<Sheet[]>(sheets);
  sheetsRef.current = sheets;
  const remindersRef = useRef<ReminderItem[]>(reminders);
  remindersRef.current = reminders;
  const pendingRef = useRef<string[]>(pendingIds);
  pendingRef.current = pendingIds;
  const sessionRef = useRef<AuthSession | null>(session);
  sessionRef.current = session;
  const serverUrlRef = useRef<string>(serverUrl);
  serverUrlRef.current = serverUrl;
  const deviceIdRef = useRef<string>(deviceId);
  deviceIdRef.current = deviceId;
  const lastSyncRef = useRef<number>(lastSyncAt);
  lastSyncRef.current = lastSyncAt;
  const notifSoundRef = useRef<NotificationSoundId>(notifSound);
  notifSoundRef.current = notifSound;

  const toastTimerRef = useRef<number | null>(null);
  const pushTimerRef = useRef<number | null>(null);

  const announce = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(''), 3400);
  }, []);

  const pushNotifHistory = useCallback(
    (
      category: AppNotificationCategory,
      title: string,
      body: string,
      meta?: AppNotificationItem['meta']
    ) => {
      const entry: AppNotificationItem = {
        id: makeId('ntf'),
        category,
        title,
        body,
        createdAt: Date.now(),
        read: false,
        meta,
      };
      const next = [entry, ...notifHistoryRef.current].slice(0, 60);
      notifHistoryRef.current = next;
      setNotifHistory(next);
      void setKv('notifHistory', next);
    },
    []
  );

  const triggerBrowserNotification = useCallback(
    (title: string, body: string, meta?: AppNotificationItem['meta']) => {
      void sendDeviceNotification(title, body, meta?.reminderId, notifSoundRef.current);
      pushNotifHistory('reminder', title, body, meta);
    },
    [pushNotifHistory]
  );

  const hardwareBackRef = useRef<() => void>(() => {});
  hardwareBackRef.current = () => {
    if (exitModalOpen) {
      setExitModalOpen(false);
      return;
    }
    if (notifCenterOpen) {
      setNotifCenterOpen(false);
      return;
    }
    if (reminderModalOpen) {
      setReminderModalOpen(false);
      return;
    }
    if (updateModalOpen) {
      setUpdateModalOpen(false);
      return;
    }
    if (paletteOpen) {
      setPaletteOpen(false);
      return;
    }
    if (templateModalOpen) {
      setTemplateModalOpen(false);
      return;
    }
    if (captureModalOpen) {
      setCaptureModalOpen(false);
      return;
    }
    if (graphModalOpen) {
      setGraphModalOpen(false);
      return;
    }
    if (focusModalOpen) {
      setFocusModalOpen(false);
      return;
    }
    if (flashcardModalOpen) {
      setFlashcardModalOpen(false);
      return;
    }
    if (lockModalOpen) {
      setLockModalOpen(false);
      return;
    }
    if (shareModalMode) {
      setShareModalMode(null);
      return;
    }
    if (syncModalOpen) {
      setSyncModalOpen(false);
      return;
    }
    if (setPasswordModalOpen) {
      setSetPasswordModalOpen(false);
      return;
    }
    if (drawerOpenMobile) {
      setDrawerOpenMobile(false);
      return;
    }
    if (activeTab !== 'home') {
      setActiveTab('home');
      return;
    }
    const now = Date.now();
    if (now - lastBackPressRef.current <= 2500) {
      lastBackPressRef.current = 0;
      setBackHintToast(false);
      setExitModalOpen(true);
      return;
    }
    lastBackPressRef.current = now;
    setBackHintToast(true);
    window.setTimeout(() => {
      if (Date.now() - lastBackPressRef.current >= 2400) {
        setBackHintToast(false);
      }
    }, 2500);
  };

  useEffect(() => {
    const onCustomBack = () => hardwareBackRef.current();
    window.addEventListener('jilid:hardware-back', onCustomBack);

    let capBackPromise: Promise<{ remove: () => Promise<void> }> | null = null;
    if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('App')) {
      capBackPromise = CapApp.addListener('backButton', () => {
        hardwareBackRef.current();
      });
    }
    return () => {
      window.removeEventListener('jilid:hardware-back', onCustomBack);
      if (capBackPromise) {
        capBackPromise.then((h) => h.remove()).catch(() => {});
      }
    };
  }, []);

  useEffect(() => installTapFeedback(), []);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-font', appPrefs.fontFamily || 'editorial');
    root.setAttribute('data-text-size', appPrefs.fontSize || 'md');
    root.setAttribute('data-accent', appPrefs.accent || 'terracotta');
    root.setAttribute('data-wallpaper', appPrefs.wallpaperId || 'none');
    root.lang = appPrefs.language || 'id';
    root.dir = getLanguageDir(appPrefs.language || 'id');
    if (appPrefs.wallpaperUrl) {
      root.style.setProperty('--custom-wallpaper', `url("${appPrefs.wallpaperUrl}")`);
    } else {
      root.style.removeProperty('--custom-wallpaper');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#161412' : '#F6F1E9');
    }
  }, [theme, appPrefs]);

  useEffect(() => installTapFeedback(), []);

  useEffect(() => {
    const mainEl = document.getElementById('main-content');
    if (mainEl) mainEl.scrollTop = 0;
    window.scrollTo({ top: 0 });
  }, [activeTab]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 1024px)');
    const update = () => setIsCompactViewport(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [
          storedSheets,
          storedTheme,
          storedUrl,
          storedSession,
          storedDevId,
          storedPending,
          storedLastSync,
          storedActiveId,
          storedReviews,
          storedReminders,
          storedGuestMode,
          storedOnboardingDone,
          storedWaPhone,
          storedNotifSound,
          storedIntroSound,
          storedProfile,
          storedPrefs,
          storedNotifs,
        ] = await Promise.all([
          getAllSheets(),
          getKv<ThemeMode>('theme', 'light'),
          getKv<string>('serverUrl', getDefaultServerUrl()),
          getKv<AuthSession | null>('authSession', null),
          getKv<string>('deviceId', ''),
          getKv<string[]>('pendingIds', []),
          getKv<number>('lastSyncAt', 0),
          getKv<string | null>('activeSheetId', null),
          getKv<Record<string, FlashcardReviewState>>('flashcardReviews', {}),
          getKv<ReminderItem[]>('reminders', []),
          getKv<boolean>('guestMode', false),
          getKv<boolean>('onboardingDone', false),
          getKv<string>('waTargetPhone', ''),
          getKv<NotificationSoundId>('notifSound', 'signature'),
          getKv<boolean>('introSoundEnabled', true),
          getKv<UserProfile | null>('userProfile', null),
          getKv<Partial<AppPreferences> | null>('appPrefs', null),
          getKv<AppNotificationItem[]>('notifHistory', []),
        ]);

        if (cancelled) return;

        let resolvedDeviceId = storedDevId;
        if (!resolvedDeviceId) {
          resolvedDeviceId = makeId('dev');
          await setKv('deviceId', resolvedDeviceId);
        }

        const resolvedUrl = storedUrl || getDefaultServerUrl();
        let resolvedSession = storedSession;

        if (isEphemeralSessionExpired()) {
          resolvedSession = null;
          await setKv('authSession', null);
          if (isSupabaseEnabled()) {
            void sbLogout().catch(() => {});
          }
        } else if (isSupabaseEnabled()) {
          try {
            const sbSess = await sbGetSession();
            if (sbSess) {
              resolvedSession = sbSess;
              await setKv('authSession', sbSess);
            } else {
              resolvedSession = null;
              await setKv('authSession', null);
            }
          } catch {
            // Keep existing local session snapshot on transient network error.
          }
          if (window.location.hash.includes('access_token=')) {
            window.history.replaceState({}, '', window.location.pathname + window.location.search);
          }
        } else {
          const params = new URLSearchParams(window.location.search);
          const callbackToken = params.get('auth_token');
          const callbackErr = params.get('auth_error');
          if (callbackToken) {
            try {
              const me = await fetchCurrentUser(resolvedUrl, callbackToken);
              resolvedSession = { token: callbackToken, user: me.user };
              await setKv('authSession', resolvedSession);
            } catch {
              // Keep existing session if token check fails.
            }
            params.delete('auth_token');
            const cleanSearch = params.toString();
            window.history.replaceState(
              {},
              '',
              `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}`
            );
          } else if (callbackErr) {
            params.delete('auth_error');
            window.history.replaceState({}, '', window.location.pathname);
          }
        }

        setTheme(storedTheme === 'dark' ? 'dark' : 'light');
        setServerUrl(resolvedUrl);
        setSession(resolvedSession);
        setGuestMode(Boolean(storedGuestMode));
        setOnboardingDone(Boolean(storedOnboardingDone));
        setWaTargetPhone(storedWaPhone || '');
        if (storedNotifSound) setNotifSound(storedNotifSound);
        if (typeof storedIntroSound === 'boolean') setIntroSoundEnabled(storedIntroSound);
        if (storedProfile) setLocalProfileDraft(storedProfile);
        if (storedPrefs) setAppPrefs((prev) => ({ ...prev, ...storedPrefs }));
        if (Array.isArray(storedNotifs)) setNotifHistory(storedNotifs);
        setDeviceId(resolvedDeviceId);
        setPendingIds(storedPending);
        setLastSyncAt(storedLastSync);
        setFlashcardReviews(storedReviews || {});
        setReminders(storedReminders || []);
        setSheets(storedSheets);

        const alive = storedSheets.filter((s) => s.deletedAt === null);
        const preferred = storedSheets.find((s) => s.id === storedActiveId);
        setActiveSheetId(preferred?.id || alive[0]?.id || storedSheets[0]?.id || null);

        if (resolvedSession) {
          setSyncStatus(storedPending.length > 0 ? 'offline_pending' : 'synced');
          if (!storedOnboardingDone) {
            setOnboardingOpen(true);
          }
          if (isSupabaseEnabled()) {
            sbGetWaSettings(resolvedSession.user.id)
              .then((wa) => {
                if (!cancelled && wa.targetPhone) {
                  setWaTargetPhone(wa.targetPhone);
                  setKv('waTargetPhone', wa.targetPhone);
                }
              })
              .catch(() => {});
          } else {
            getWaSettingsApi(resolvedUrl, resolvedSession.token)
              .then((res) => {
                if (!cancelled && res.settings.targetPhone) {
                  setWaTargetPhone(res.settings.targetPhone);
                  setKv('waTargetPhone', res.settings.targetPhone);
                }
              })
              .catch(() => {});
          }
        } else {
          setSyncStatus('local');
        }

        getInstalledNativeInfo()
          .then((nativeInfo) => {
            if (!cancelled && typeof document !== 'undefined') {
              document.documentElement.classList.toggle(
                'is-legacy-android-inset',
                nativeInfo.platform === 'android' &&
                  nativeInfo.versionCode > 0 &&
                  nativeInfo.versionCode < 101
              );
            }
          })
          .catch(() => {});

        checkAllUpdatesRef.current(false);
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : 'Gagal memuat basis data lokal perangkat.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => installTapFeedback(), []);

  useEffect(() => {
    if (activeSheetId !== null) {
      setKv('activeSheetId', activeSheetId);
    }
  }, [activeSheetId]);

  useEffect(() => installTapFeedback(), []);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setCaptureModalOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        setReminderModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

  const checkAllUpdates = useCallback(
    async (autoApplyOta: boolean) => {
      try {
        const [remoteVer, swState, installedNative] = await Promise.all([
          fetchAppVersion(serverUrlRef.current).catch(() => null),
          checkForSwUpdate(),
          getInstalledNativeInfo(),
        ]);

        setLatestRemoteVer(remoteVer);
        const isLegacyAndroid =
          installedNative.platform === 'android' &&
          installedNative.versionCode > 0 &&
          installedNative.versionCode < 101;
        if (typeof document !== 'undefined') {
          document.documentElement.classList.toggle('is-legacy-android-inset', isLegacyAndroid);
        }

        const nativeUpdate = needsNativeBinaryUpdate(remoteVer, installedNative);
        setNeedsNativeUpdate(nativeUpdate);

        if (nativeUpdate) {
          setHasAppUpdate(true);
          setDismissedUpdateBanner(false);
          const announceKey = String(remoteVer?.nativeApkBuild || remoteVer?.version || '');
          if (
            announceKey &&
            typeof localStorage !== 'undefined' &&
            localStorage.getItem('jilid_announced_native_build') !== announceKey
          ) {
            localStorage.setItem('jilid_announced_native_build', announceKey);
            setUpdateModalOpen(true);
            pushNotifHistory(
              'system',
              `Pembaruan Jilid v${remoteVer?.version || ''} Tersedia`,
              remoteVer?.changelog || 'Unduh dan pasang langsung tanpa hapus data.',
              { action: 'updates' }
            );
            announce(
              `Pembaruan APK v${remoteVer?.version || ''} tersedia. Perbarui aplikasi agar tampilan HP tidak tertutup bar notifikasi.`
            );
          }
        }

        const webOtaAvailable = hasNewerUpdate(remoteVer) || swState.hasWaitingSw;
        if (webOtaAvailable) {
          setHasAppUpdate(true);
          const otaKey = String(remoteVer?.buildNumber || 'sw');
          const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
          const isTyping = Boolean(
            activeEl &&
              (activeEl.tagName === 'INPUT' ||
                activeEl.tagName === 'TEXTAREA' ||
                (activeEl as HTMLElement).isContentEditable)
          );
          const alreadyApplied =
            typeof sessionStorage !== 'undefined' &&
            sessionStorage.getItem('jilid_ota_applied') === otaKey;

          if (autoApplyOta && !isTyping && !alreadyApplied) {
            if (typeof sessionStorage !== 'undefined') {
              sessionStorage.setItem('jilid_ota_applied', otaKey);
            }
            announce(
              `Pembaruan v${remoteVer?.version || ''} diterapkan otomatis...`
            );
            window.setTimeout(() => {
              applySwUpdateAndReload();
            }, 1200);
          }
        }
      } catch {
        // Ignore transient update check failures offline.
      }
    },
    [announce]
  );

  const checkAllUpdatesRef = useRef(checkAllUpdates);
  checkAllUpdatesRef.current = checkAllUpdates;

  // Periodic + focus/foreground Auto-OTA and Native Update check.
  useEffect(() => {
    const timer = window.setInterval(() => {
      checkAllUpdates(true);
    }, 5 * 60 * 1000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkAllUpdates(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    let capStatePromise: Promise<{ remove: () => Promise<void> }> | null = null;
    if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('App')) {
      capStatePromise = CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) checkAllUpdates(true);
      });
    }

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      if (capStatePromise) {
        capStatePromise.then((h) => h.remove()).catch(() => {});
      }
    };
  }, [checkAllUpdates]);

  // Keep Supabase auth state synchronized across OAuth redirects and token refreshes
  // without awaiting sb.auth.getSession() inside the callback (prevents auth lock deadlock).
  useEffect(() => {
    if (!isSupabaseEnabled()) return;
    const sb = getSupabase();
    const { data: sub } = sb.auth.onAuthStateChange((event, sbSession) => {
      if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && sbSession?.user) {
        const nextSess = sbSessionToAuthSession(
          sbSession as unknown as Parameters<typeof sbSessionToAuthSession>[0]
        );
        if (nextSess) {
          const prevUid = sessionRef.current?.user.id || '';
          setSession(nextSess);
          void setKv('authSession', nextSess);
          if (
            event === 'SIGNED_IN' &&
            prevUid !== nextSess.user.id &&
            welcomeEmailSentRef.current !== nextSess.token
          ) {
            welcomeEmailSentRef.current = nextSess.token;
            const curDevId = deviceIdRef.current || 'dev_default';
            const isNewDev = !isKnownDeviceForUser(nextSess.user.id, curDevId);
            markDeviceKnownForUser(nextSess.user.id, curDevId);
            void sendWelcomeEmail({
              email: nextSess.user.email,
              name: nextSess.user.name,
              type: isNewDev ? 'new_device' : 'login',
            });
            if (isNewDev) {
              pushNotifHistory(
                'system',
                'Login Perangkat Baru Terdeteksi',
                `Akun ${nextSess.user.email} masuk di perangkat baru ini.`,
                { action: 'profile' }
              );
            }
          }
        }
      } else if (event === 'SIGNED_OUT') {
        setSession(null);
        void setKv('authSession', null);
        setSyncStatus('local');
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Prompt Google-only users once after onboarding/tour to set an email login password.
  useEffect(() => {
    if (!session || !isSupabaseEnabled() || onboardingOpen || guidedTourOpen) return;
    if (session.user.authProvider !== 'google') return;
    if (pwPromptCheckedForRef.current === session.user.id) return;
    pwPromptCheckedForRef.current = session.user.id;

    let cancelled = false;
    (async () => {
      const dismissed = await getKv<boolean>(`pwPromptDismissed:${session.user.id}`, false);
      if (cancelled || dismissed) return;
      const state = await sbCheckEmailState(session.user.email).catch(() => null);
      if (!cancelled && state && state.hasGoogle && !state.hasPassword) {
        setSetPasswordModalOpen(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session, onboardingOpen, guidedTourOpen]);

  // Client scheduler: runs when offline, in local mode, or in serverless Supabase mode.

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (!isSupabaseEnabled() && sessionRef.current && wsConnected) return;
      const now = Date.now();
      const due = remindersRef.current.filter(
        (r) => r.status === 'pending' && r.dueAt <= now
      );
      if (due.length === 0) return;

      const updatedList = remindersRef.current.map((r) => {
        if (r.status === 'pending' && r.dueAt <= now) {
          return { ...r, status: 'notified' as const, notifiedAt: now, updatedAt: now };
        }
        return r;
      });
      setReminders(updatedList);
      setKv('reminders', updatedList);

      const first = due[0];
      const activeSess = sessionRef.current;

      if (isSupabaseEnabled() && activeSess) {
        for (const item of due) {
          sbUpdateReminder(activeSess.user.id, item.id, {
            status: 'notified',
            notifiedAt: now,
          })
            .then(() => {
              if (item.sendWhatsapp) {
                return sbInvokeWhatsappDispatch('send_reminder', item.id)
                  .then((res) => {
                    if (item.id === first.id) {
                      const isBridgeQueued = res.mode === 'denia_bridge' && res.queued;
                      setDueAlert({
                        reminder: {
                          ...first,
                          status: 'notified',
                          notifiedAt: now,
                          waStatus: isBridgeQueued ? 'pending' : 'sent',
                        },
                        waText: isBridgeQueued
                          ? res.message ||
                            'Pengingat diantrekan ke Bot WhatsApp Denia (dikirim otomatis dalam <= 30 detik).'
                          : res.message || 'Pesan peringatan sudah dikirim lewat bot WhatsApp.',
                      });
                    }
                  })
                  .catch((err) => {
                    if (item.id === first.id) {
                      setDueAlert({
                        reminder: { ...first, status: 'notified', notifiedAt: now, waStatus: 'failed' },
                        waText: `WhatsApp gagal: ${err instanceof Error ? err.message : 'cek setelan bot'}`,
                      });
                    }
                  });
              }
              return undefined;
            })
            .catch(() => {});
        }
        setDueAlert({
          reminder: { ...first, status: 'notified', notifiedAt: now },
          waText: first.sendWhatsapp ? 'Mengirim peringatan ke WhatsApp Anda...' : '',
        });
      } else {
        setDueAlert({
          reminder: { ...first, status: 'notified', notifiedAt: now },
          waText: first.sendWhatsapp
            ? 'Mode lokal: masuk akun di menu Sinkron untuk kirim WhatsApp otomatis.'
            : '',
        });
      }

      triggerBrowserNotification(
        `Pengingat: ${first.title}`,
        first.notes || 'Waktunya tugas ini.',
        { reminderId: first.id, action: 'reminders' }
      );
    }, 5000);

    return () => window.clearInterval(interval);
  }, [wsConnected, triggerBrowserNotification]);

  useEffect(() => installTapFeedback(), []);

  useEffect(() => {
    const now = Date.now();
    for (const item of reminders) {
      if (item.status === 'pending' && item.dueAt > now) {
        void scheduleDeviceReminderNotification(
          item.id,
          `Pengingat: ${item.title}`,
          item.notes || 'Waktunya menjalankan tugas ini.',
          item.dueAt,
          notifSound
        );
      } else {
        void cancelDeviceReminderNotification(item.id);
      }
    }
  }, [reminders, notifSound]);

  useEffect(() => installTapFeedback(), []);

  useEffect(() => {
    const user = session?.user;
    if (!user || !isSupabaseEnabled()) return;
    let cancelled = false;
    sbGetMyProfile(user)
      .then((prof) => {
        if (cancelled) return;
        setLocalProfileDraft(prof);
        setNotifSound(prof.notifSound);
        setIntroSoundEnabled(prof.introSoundEnabled);
        void setKv('userProfile', prof);
        void setKv('notifSound', prof.notifSound);
        void setKv('introSoundEnabled', prof.introSoundEnabled);
      })
      .catch(() => {});

    sbListFriendships(user.id)
      .then(async (rels) => {
        if (cancelled) return;
        const incoming = rels.filter(
          (r) => r.status === 'pending' && r.addresseeId === user.id
        ).length;
        setPendingFriendCount(incoming);
        const acceptedIds = rels
          .filter((r) => r.status === 'accepted')
          .map((r) => (r.requesterId === user.id ? r.addresseeId : r.requesterId));
        const peers = await sbGetProfilesByIds(acceptedIds).catch(() => []);
        if (!cancelled) setFriendsList(peers);
      })
      .catch(() => {});

    sbListSharedSheetsWithMe(user.id)
      .then((list) => {
        if (!cancelled) setSharedSheets(list);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [session?.user]);

  const mergeIncomingSheets = useCallback(async (incoming: Sheet[]) => {
    if (incoming.length === 0) return;
    const pendingSet = new Set(pendingRef.current);
    const currentMap = new Map(sheetsRef.current.map((s) => [s.id, s]));
    const toPersist: Sheet[] = [];

    for (const remote of incoming) {
      const local = currentMap.get(remote.id);
      if (!local || (!pendingSet.has(remote.id) && remote.updatedAt >= local.updatedAt)) {
        currentMap.set(remote.id, remote);
        toPersist.push(remote);
      }
    }

    if (toPersist.length > 0) {
      await putManySheets(toPersist);
      const nextAll = Array.from(currentMap.values());
      setSheets(nextAll);
      setActiveSheetId((prev) => {
        if (prev && currentMap.has(prev)) return prev;
        const firstAlive = nextAll.find((s) => s.deletedAt === null);
        return firstAlive?.id || nextAll[0]?.id || null;
      });
    }
  }, []);

  const runFullSync = useCallback(
    async (explicitSession?: AuthSession | null, explicitUrl?: string) => {
      const activeSess = explicitSession !== undefined ? explicitSession : sessionRef.current;
      const activeUrl = explicitUrl || serverUrlRef.current;
      if (!activeSess) {
        setSyncStatus('local');
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setSyncStatus('offline_pending');
        return;
      }

      setSyncStatus('syncing');
      try {
        const pendingSet = new Set(pendingRef.current);
        const itemsToPush =
          pendingSet.size > 0
            ? sheetsRef.current.filter((s) => pendingSet.has(s.id))
            : [];

        if (isSupabaseEnabled()) {
          if (itemsToPush.length > 0) {
            const acceptedIds = await sbPushSheets(activeSess.user.id, itemsToPush);
            const acceptedSet = new Set(acceptedIds);
            const remaining = pendingRef.current.filter((id) => !acceptedSet.has(id));
            setPendingIds(remaining);
            await setKv('pendingIds', remaining);
          }

          const [remoteSheets, remoteRems] = await Promise.all([
            sbPullSheets(activeSess.user.id),
            sbListReminders(activeSess.user.id).catch(() => null),
          ]);
          await mergeIncomingSheets(remoteSheets);

          if (remoteRems) {
            setReminders(remoteRems);
            await setKv('reminders', remoteRems);
          }

          const now = Date.now();
          setLastSyncAt(now);
          await setKv('lastSyncAt', now);
          setSyncStatus(pendingRef.current.length > 0 ? 'offline_pending' : 'synced');
          return;
        }

        await fetchCurrentUser(activeUrl, activeSess.token);

        if (itemsToPush.length > 0) {
          const pushRes = await pushSheetsToServer(
            activeUrl,
            activeSess.token,
            deviceIdRef.current,
            itemsToPush
          );
          const acceptedSet = new Set(pushRes.acceptedIds);
          const remaining = pendingRef.current.filter((id) => !acceptedSet.has(id));
          setPendingIds(remaining);
          await setKv('pendingIds', remaining);
        }

        const [pullRes, remRes] = await Promise.all([
          pullSheetsFromServer(activeUrl, activeSess.token, lastSyncRef.current),
          listRemindersApi(activeUrl, activeSess.token).catch(() => null),
        ]);
        await mergeIncomingSheets(pullRes.items);

        if (remRes) {
          setReminders(remRes.reminders);
          await setKv('reminders', remRes.reminders);
        }

        setLastSyncAt(pullRes.serverTime);
        await setKv('lastSyncAt', pullRes.serverTime);
        setSyncStatus(pendingRef.current.length > 0 ? 'offline_pending' : 'synced');
      } catch (err) {
        setSyncStatus(
          typeof navigator !== 'undefined' && navigator.onLine === false
            ? 'offline_pending'
            : 'error'
        );
        throw err;
      }
    },
    [mergeIncomingSheets]
  );

  useEffect(() => installTapFeedback(), []);

  useEffect(() => {
    if (!session || !deviceId) {
      setWsConnected(false);
      return;
    }

    if (isSupabaseEnabled()) {
      setWsConnected(true);
      runFullSync().catch(() => {});

      const unsub = sbSubscribeRealtime(
        session.user.id,
        (sheet) => {
          mergeIncomingSheets([sheet]).catch(() => {});
          const now = Date.now();
          setLastSyncAt(now);
          setKv('lastSyncAt', now);
        },
        (updatedRem) => {
          const nextRems = remindersRef.current.some((r) => r.id === updatedRem.id)
            ? remindersRef.current.map((r) => (r.id === updatedRem.id ? updatedRem : r))
            : [updatedRem, ...remindersRef.current];
          setReminders(nextRems);
          setKv('reminders', nextRems);
          if (updatedRem.waStatus === 'sent' || updatedRem.waStatus === 'failed') {
            setDueAlert((prev) =>
              prev && prev.reminder.id === updatedRem.id
                ? {
                    reminder: updatedRem,
                    waText:
                      updatedRem.waStatus === 'sent'
                        ? 'Pesan peringatan sudah terkirim ke WhatsApp Anda.'
                        : 'WhatsApp gagal: ' + (updatedRem.waError || 'cek setelan bot'),
                  }
                : prev
            );
          }
        }
      );

      const onOnline = () => {
        setWsConnected(true);
        runFullSync().catch(() => {});
      };
      window.addEventListener('online', onOnline);

      return () => {
        window.removeEventListener('online', onOnline);
        unsub();
        setWsConnected(false);
      };
    }

    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let closedByEffect = false;

    const connect = () => {
      if (closedByEffect) return;
      try {
        ws = new WebSocket(buildWsUrl(serverUrl, session.token, deviceId));
      } catch {
        setWsConnected(false);
        return;
      }

      ws.onopen = () => {
        setWsConnected(true);
        runFullSync().catch(() => {});
      };

      ws.onmessage = async (event) => {
        try {
          const payload = JSON.parse(String(event.data || '{}')) as {
            type?: string;
            items?: Sheet[];
            serverTime?: number;
            reminder?: ReminderItem;
            firedTitle?: string;
            firedNotes?: string;
            waStatus?: string;
            waError?: string;
          };
          if (payload.type === 'sync:delta' && Array.isArray(payload.items)) {
            await mergeIncomingSheets(payload.items);
            if (payload.serverTime) {
              setLastSyncAt(payload.serverTime);
              await setKv('lastSyncAt', payload.serverTime);
            }
          } else if (payload.type === 'reminder:due' && payload.reminder) {
            const updatedRem = payload.reminder;
            const nextRems = remindersRef.current.some((r) => r.id === updatedRem.id)
              ? remindersRef.current.map((r) => (r.id === updatedRem.id ? updatedRem : r))
              : [updatedRem, ...remindersRef.current];
            setReminders(nextRems);
            await setKv('reminders', nextRems);

            const waSummary =
              payload.waStatus === 'sent'
                ? 'Pesan peringatan sudah dikirim ke WhatsApp Anda.'
                : payload.waStatus === 'failed'
                ? `WhatsApp gagal: ${payload.waError || 'cek setelan bot'}`
                : '';

            setDueAlert({ reminder: updatedRem, waText: waSummary });
            triggerBrowserNotification(
              `Pengingat: ${payload.firedTitle || updatedRem.title}`,
              payload.firedNotes || waSummary || 'Pengingat tugas jatuh tempo.'
            );
          }
        } catch {
          // Ignore malformed frame.
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closedByEffect) {
          reconnectTimer = window.setTimeout(connect, 4000);
        }
      };

      ws.onerror = () => {
        setWsConnected(false);
      };
    };

    connect();

    const onOnline = () => {
      runFullSync().catch(() => {});
      if (!ws || ws.readyState > 1) connect();
    };
    window.addEventListener('online', onOnline);

    return () => {
      closedByEffect = true;
      window.removeEventListener('online', onOnline);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (ws && ws.readyState <= 1) ws.close();
      setWsConnected(false);
    };
  }, [session, serverUrl, deviceId, mergeIncomingSheets, runFullSync, triggerBrowserNotification]);

  const queueSyncForSheet = useCallback(
    async (sheetId: string) => {
      if (!pendingRef.current.includes(sheetId)) {
        const nextPending = [...pendingRef.current, sheetId];
        setPendingIds(nextPending);
        await setKv('pendingIds', nextPending);
      }

      if (!sessionRef.current) {
        setSyncStatus('local');
        return;
      }

      setSyncStatus(
        typeof navigator !== 'undefined' && navigator.onLine === false
          ? 'offline_pending'
          : 'syncing'
      );

      if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
      pushTimerRef.current = window.setTimeout(() => {
        runFullSync().catch(() => {});
      }, 650);
    },
    [runFullSync]
  );

  const persistSheetUpdate = useCallback(
    async (updated: Sheet) => {
      if (updated.sharedRole) {
        setSharedSheets((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
        if (updated.sharedRole === 'editor' && isSupabaseEnabled()) {
          await sbUpdateSharedSheet(updated).catch(() => {});
        }
        return;
      }
      setSheets((prev) => {
        const exists = prev.some((s) => s.id === updated.id);
        return exists ? prev.map((s) => (s.id === updated.id ? updated : s)) : [updated, ...prev];
      });
      await putSheet(updated);
      await queueSyncForSheet(updated.id);
    },
    [queueSyncForSheet]
  );

  const rawActiveSheet = useMemo(
    () =>
      sheets.find((s) => s.id === activeSheetId) ||
      sharedSheets.find((s) => s.id === activeSheetId) ||
      null,
    [sheets, sharedSheets, activeSheetId]
  );

  const isLockedInView = Boolean(
    rawActiveSheet?.locked && rawActiveSheet.encryptedBlob && !unlockedPayloads[rawActiveSheet.id]
  );

  const activeSheet = useMemo(() => {
    if (!rawActiveSheet) return null;
    const unlocked = unlockedPayloads[rawActiveSheet.id];
    if (rawActiveSheet.locked && unlocked) {
      return { ...rawActiveSheet, blocks: unlocked.blocks, database: unlocked.database };
    }
    return rawActiveSheet;
  }, [rawActiveSheet, unlockedPayloads]);

  const handleSelectAndOpenSheet = (id: string) => {
    setActiveSheetId(id);
    setShowHome(false);
    setIsEditingSheet(false);
  };

  const handleCreateDoc = async (parentId: string | null = null, customTitle?: string) => {
    const doc = createBlankDoc(parentId, customTitle || 'Lembar Baru');
    await persistSheetUpdate(doc);
    setActiveSheetId(doc.id);
    setFocusedBlockId(doc.blocks[0]?.id || null);
    setShowHome(false);
    setIsEditingSheet(true);
  };

  const handleCreateDatabase = async () => {
    const db = createBlankDatabase(null, 'Basis Data Baru');
    await persistSheetUpdate(db);
    setActiveSheetId(db.id);
    setShowHome(false);
    setIsEditingSheet(true);
  };

  const handleUseTemplate = async (tpl: WorkspaceTemplate) => {
    const sheet = instantiateTemplate(tpl);
    await persistSheetUpdate(sheet);
    setActiveSheetId(sheet.id);
    setFocusedBlockId(sheet.blocks[0]?.id || null);
    setShowHome(false);
    setIsEditingSheet(false);
    announce(`Template "${tpl.title}" dibuat.`);
  };

  const handleLoadStarter = async () => {
    const starter = createStarterGuideSheets();
    await putManySheets(starter);
    setSheets((prev) => [...starter, ...prev]);
    setActiveSheetId(starter[0].id);
    setShowHome(false);
    setIsEditingSheet(false);
    for (const s of starter) {
      await queueSyncForSheet(s.id);
    }
    announce('Panduan singkat dimuat.');
  };

  const handleQuickAiNote = async (prompt: string) => {
    const built = createQuickAiNoteBlocks(prompt);
    const now = Date.now();
    const doc: Sheet = {
      id: makeId('sht'),
      title: built.title,
      kind: 'doc',
      parentId: null,
      tags: ['cepat-ai'],
      pinned: false,
      activeView: 'doc',
      blocks: built.blocks,
      database: createBlankDatabase().database,
      snapshots: [],
      locked: false,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    await persistSheetUpdate(doc);
    setActiveSheetId(doc.id);
    setFocusedBlockId(doc.blocks[0]?.id || null);
    setShowHome(false);
    announce(`Lembar "${doc.title}" dibuat.`);
  };

  const handleUpdateActiveSheet = async (patch: Partial<Sheet>) => {
    if (!activeSheet) return;
    const updated: Sheet = {
      ...activeSheet,
      ...patch,
      updatedAt: Date.now(),
    };
    if (updated.locked) {
      setUnlockedPayloads((prev) => ({
        ...prev,
        [updated.id]: { blocks: updated.blocks, database: updated.database },
      }));
    }
    await persistSheetUpdate(updated);
  };

  const handleChangeBlocks = async (blocks: Block[]) => {
    await handleUpdateActiveSheet({ blocks });
  };

  const handleUpdateDatabase = async (columns: DbColumn[], rows: DbRow[]) => {
    await handleUpdateActiveSheet({ database: { columns, rows } });
  };

  const handleSaveSnapshot = async (customLabel?: string) => {
    if (!activeSheet || isLockedInView) return;
    const currentSnaps = activeSheet.snapshots || [];
    const snap: SheetSnapshot = {
      id: makeId('snap'),
      label: (customLabel || '').trim() || `Versi ${currentSnaps.length + 1}`,
      createdAt: Date.now(),
      title: activeSheet.title,
      blocks: activeSheet.blocks.map((b) => ({ ...b })),
      rowsCount: activeSheet.database.rows.length,
    };
    await handleUpdateActiveSheet({ snapshots: [snap, ...currentSnaps] });
    announce(`${snap.label} disimpan.`);
  };

  const handleRestoreSnapshot = async (snapshotOrId: SheetSnapshot | string) => {
    if (!activeSheet || isLockedInView) return;
    const snapshot =
      typeof snapshotOrId === 'string'
        ? (activeSheet.snapshots || []).find((s) => s.id === snapshotOrId)
        : snapshotOrId;
    if (!snapshot) return;
    const safetySnap: SheetSnapshot = {
      id: makeId('snap'),
      label: `Cadangan sebelum pulih (${(activeSheet.snapshots || []).length + 1})`,
      createdAt: Date.now(),
      title: activeSheet.title,
      blocks: activeSheet.blocks.map((b) => ({ ...b })),
      rowsCount: activeSheet.database.rows.length,
    };
    await handleUpdateActiveSheet({
      title: snapshot.title,
      blocks: snapshot.blocks.map((b) => ({ ...b })),
      snapshots: [safetySnap, ...(activeSheet.snapshots || [])],
    });
    announce(`Memulihkan "${snapshot.label}".`);
  };

  const handleEncryptActiveSheet = async (passphrase: string) => {
    if (!activeSheet) return;
    const blob = await encryptSheetPayload(passphrase, {
      blocks: activeSheet.blocks,
      database: activeSheet.database,
    });
    const encrypted: Sheet = {
      ...activeSheet,
      locked: true,
      encryptedBlob: blob,
      blocks: [],
      database: { columns: activeSheet.database.columns, rows: [] },
      updatedAt: Date.now(),
    };
    setUnlockedPayloads((prev) => {
      const next = { ...prev };
      delete next[encrypted.id];
      return next;
    });
    await persistSheetUpdate(encrypted);
    announce('Lembar dikunci dengan enkripsi AES-GCM.');
  };

  const handleUnlockActiveSheet = async (passphrase: string) => {
    if (!rawActiveSheet?.encryptedBlob) return;
    const decrypted = await decryptSheetPayload(passphrase, rawActiveSheet.encryptedBlob);
    setUnlockedPayloads((prev) => ({
      ...prev,
      [rawActiveSheet.id]: decrypted,
    }));
    announce('Kunci lembar dibuka untuk sesi ini.');
  };

  const handleLockNow = () => {
    if (!rawActiveSheet) return;
    setUnlockedPayloads((prev) => {
      const next = { ...prev };
      delete next[rawActiveSheet.id];
      return next;
    });
    announce('Kunci lembar ditutup kembali.');
  };

  const handleRemoveLockPermanently = async () => {
    if (!activeSheet) return;
    await persistSheetUpdate({
      ...activeSheet,
      locked: false,
      encryptedBlob: null,
      updatedAt: Date.now(),
    });
    setUnlockedPayloads((prev) => {
      const next = { ...prev };
      delete next[activeSheet.id];
      return next;
    });
    announce('Kunci lembar dicabut.');
  };

  const appendToInbox = async (block: Block, switchToInbox = true) => {
    const existingInbox = sheetsRef.current.find(
      (s) => s.deletedAt === null && s.title.trim().toLowerCase() === 'kotak masuk cepat'
    );
    if (existingInbox) {
      await persistSheetUpdate({
        ...existingInbox,
        blocks: [...existingInbox.blocks, block],
        updatedAt: Date.now(),
      });
      if (switchToInbox) setActiveSheetId(existingInbox.id);
    } else {
      const inbox = createBlankDoc(null, 'Kotak Masuk Cepat');
      inbox.blocks = [block];
      await persistSheetUpdate(inbox);
      if (switchToInbox) setActiveSheetId(inbox.id);
    }
  };

  const handleQuickCapture = async (payload: {
    text: string;
    target: 'inbox' | 'active';
    blockType: BlockType;
  }) => {
    const newBlock: Block = {
      id: makeId('blk'),
      type: payload.blockType,
      content: payload.text,
      checked: payload.blockType === 'todo' ? false : undefined,
    };

    if (payload.target === 'active' && activeSheet && !isLockedInView) {
      await handleUpdateActiveSheet({ blocks: [...activeSheet.blocks, newBlock] });
      announce('Catatan ditambahkan ke lembar aktif.');
      return;
    }

    await appendToInbox(newBlock, true);
    announce('Catatan disimpan ke Kotak Masuk Cepat.');
  };

  const handleCreateReminder = async (payload: {
    title: string;
    notes: string;
    dueAt: number;
    repeatRule: ReminderRepeat;
    sendWhatsapp: boolean;
    saveToInbox: boolean;
  }) => {
    const now = Date.now();
    let created: ReminderItem;
    if (sessionRef.current && isSupabaseEnabled()) {
      created = await sbCreateReminder(sessionRef.current.user.id, {
        id: makeId('rem'),
        title: payload.title,
        notes: payload.notes,
        dueAt: payload.dueAt,
        repeatRule: payload.repeatRule,
        status: 'pending',
        sendWhatsapp: payload.sendWhatsapp,
        waStatus: payload.sendWhatsapp ? 'pending' : 'none',
        waError: '',
        notifiedAt: null,
        createdAt: now,
        updatedAt: now,
      });
    } else if (sessionRef.current) {
      const res = await createReminderApi(serverUrlRef.current, sessionRef.current.token, {
        title: payload.title,
        notes: payload.notes,
        dueAt: payload.dueAt,
        repeatRule: payload.repeatRule,
        sendWhatsapp: payload.sendWhatsapp,
      });
      created = res.reminder;
    } else {
      created = {
        id: makeId('rem'),
        title: payload.title,
        notes: payload.notes,
        dueAt: payload.dueAt,
        repeatRule: payload.repeatRule,
        status: 'pending',
        sendWhatsapp: payload.sendWhatsapp,
        waStatus: payload.sendWhatsapp ? 'pending' : 'none',
        waError: '',
        notifiedAt: null,
        createdAt: now,
        updatedAt: now,
      };
    }

    const next = [created, ...remindersRef.current];
    setReminders(next);
    await setKv('reminders', next);

    if (payload.saveToInbox) {
      const timeLabel = new Date(payload.dueAt).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
      await appendToInbox(
        {
          id: makeId('blk'),
          type: 'todo',
          checked: false,
          content: `${payload.title} (Jadwal: ${timeLabel})`,
        },
        false
      );
    }

    announce('Pengingat tugas disimpan.');
  };

  const handleUpdateReminder = async (id: string, patch: Partial<ReminderItem>) => {
    let updated: ReminderItem | null = null;
    if (sessionRef.current && isSupabaseEnabled()) {
      updated = await sbUpdateReminder(sessionRef.current.user.id, id, patch);
    } else if (sessionRef.current) {
      const res = await updateReminderApi(serverUrlRef.current, sessionRef.current.token, id, patch);
      updated = res.reminder;
    }
    const next = remindersRef.current.map((r) => {
      if (r.id !== id) return r;
      return updated || { ...r, ...patch, updatedAt: Date.now() };
    });
    setReminders(next);
    await setKv('reminders', next);
    if (patch.status === 'done') {
      void cancelDeviceReminderNotification(id);
    }
    if (dueAlert?.reminder.id === id) setDueAlert(null);
  };

  const handleDeleteReminder = async (id: string) => {
    void cancelDeviceReminderNotification(id);
    if (sessionRef.current && isSupabaseEnabled()) {
      await sbDeleteReminder(sessionRef.current.user.id, id).catch(() => {});
    } else if (sessionRef.current) {
      await deleteReminderApi(serverUrlRef.current, sessionRef.current.token, id).catch(() => {});
    }
    const next = remindersRef.current.filter((r) => r.id !== id);
    setReminders(next);
    await setKv('reminders', next);
    if (dueAlert?.reminder.id === id) setDueAlert(null);
  };

  const handleRetryReminderWa = async (id: string) => {
    if (!sessionRef.current) return;
    if (isSupabaseEnabled()) {
      const res = await sbInvokeWhatsappDispatch('send_reminder', id);
      const list = await sbListReminders(sessionRef.current.user.id);
      setReminders(list);
      await setKv('reminders', list);
      announce(res.message || 'Pesan WhatsApp dikirim ulang.');
      return;
    }
    const res = await retryReminderWaApi(serverUrlRef.current, sessionRef.current.token, id);
    const next = remindersRef.current.map((r) => (r.id === id ? res.reminder : r));
    setReminders(next);
    await setKv('reminders', next);
    announce('Pesan WhatsApp dikirim ulang.');
  };

  const handleUpdateFlashcardReview = async (rev: FlashcardReviewState) => {
    const next = { ...flashcardReviews, [rev.cardKey]: rev };
    setFlashcardReviews(next);
    await setKv('flashcardReviews', next);
  };

  const handleAddSampleToggle = async () => {
    if (!activeSheet || isLockedInView) return;
    const toggleBlock: Block = {
      id: makeId('blk'),
      type: 'toggle',
      content: 'Tulis pertanyaan latihan di judul lipatan ini',
      collapsed: false,
      detail: 'Tulis jawaban di bagian isi lipatan agar muncul di Kartu Hafalan.',
    };
    await handleUpdateActiveSheet({
      activeView: 'doc',
      blocks: [...activeSheet.blocks, toggleBlock],
    });
    announce('Blok lipat contoh ditambahkan.');
  };

  const handleRecordFocusMinutes = async (minutes: number) => {
    if (!activeSheet) return;
    await handleUpdateActiveSheet({ focusMinutes: (activeSheet.focusMinutes || 0) + minutes });
  };

  const handleDuplicateActive = async () => {
    if (!activeSheet) return;
    const now = Date.now();
    const copy: Sheet = {
      ...activeSheet,
      id: makeId('sht'),
      title: `${activeSheet.title || 'Tanpa Judul'} (Salinan)`,
      pinned: false,
      locked: false,
      encryptedBlob: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    await persistSheetUpdate(copy);
    setActiveSheetId(copy.id);
    announce('Lembar berhasil diduplikasi.');
  };

  const handleMoveToTrash = async () => {
    if (!rawActiveSheet) return;
    const now = Date.now();
    const trashed: Sheet = { ...rawActiveSheet, deletedAt: now, updatedAt: now };
    await persistSheetUpdate(trashed);
    const nextAlive = sheets.find((s) => s.id !== rawActiveSheet.id && s.deletedAt === null);
    setActiveSheetId(nextAlive?.id || null);
    announce('Lembar dipindahkan ke Tempat Sampah.');
  };

  const handleRestoreSheet = async () => {
    if (!rawActiveSheet) return;
    await persistSheetUpdate({ ...rawActiveSheet, deletedAt: null, updatedAt: Date.now() });
    announce('Lembar dipulihkan.');
  };

  const handlePermanentDelete = async () => {
    if (!rawActiveSheet) return;
    const idToRemove = rawActiveSheet.id;
    const nextList = sheets.filter((s) => s.id !== idToRemove);
    setSheets(nextList);
    await deleteSheetRecord(idToRemove);
    const remainingPending = pendingIds.filter((id) => id !== idToRemove);
    setPendingIds(remainingPending);
    await setKv('pendingIds', remainingPending);
    const nextAlive = nextList.find((s) => s.deletedAt === null);
    setActiveSheetId(nextAlive?.id || nextList[0]?.id || null);
    announce('Lembar dihapus permanen dari perangkat ini.');
  };

  const handleOpenOrCreateWikiLink = async (targetTitle: string) => {
    const clean = targetTitle.trim();
    if (!clean) return;
    const existing = sheets.find(
      (s) => s.deletedAt === null && s.title.trim().toLowerCase() === clean.toLowerCase()
    );
    if (existing) {
      setActiveSheetId(existing.id);
      return;
    }
    await handleCreateDoc(activeSheet?.id || null, clean);
    announce(`Lembar baru "${clean}" dibuat.`);
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(
      { exportedAt: new Date().toISOString(), app: 'Jilid', sheets },
      null,
      2
    );
    downloadTextFile(
      `jilid-cadangan-${new Date().toISOString().slice(0, 10)}.json`,
      payload,
      'application/json;charset=utf-8'
    );
    announce('Cadangan JSON diunduh.');
  };

  const handleImportFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const imported: Sheet[] = [];

    for (const file of Array.from(files)) {
      const text = await file.text();
      if (file.name.toLowerCase().endsWith('.json')) {
        try {
          const parsed = JSON.parse(text) as { sheets?: Sheet[] } | Sheet[];
          const list = Array.isArray(parsed)
            ? parsed
            : Array.isArray(parsed.sheets)
            ? parsed.sheets
            : [];
          for (const item of list) {
            if (item && typeof item.id === 'string' && typeof item.title === 'string') {
              imported.push({ ...item, updatedAt: Date.now() });
            }
          }
        } catch {
          announce(`Gagal membaca berkas JSON: ${file.name}`);
        }
      } else {
        imported.push(markdownToSheet(file.name, text));
      }
    }

    if (imported.length > 0) {
      await putManySheets(imported);
      setSheets((prev) => {
        const map = new Map(prev.map((s) => [s.id, s]));
        for (const s of imported) map.set(s.id, s);
        return Array.from(map.values());
      });
      setActiveSheetId(imported[0].id);
      for (const s of imported) await queueSyncForSheet(s.id);
      announce(`${imported.length} lembar berhasil diimpor.`);
    }
  };

  const handleToggleTheme = async () => {
    const next: ThemeMode = theme === 'light' ? 'dark' : 'light';
    document.documentElement.classList.add('is-theme-switching');
    window.setTimeout(() => {
      document.documentElement.classList.remove('is-theme-switching');
    }, 320);
    setTheme(next);
    await setKv('theme', next);
  };

  const handleSaveServerUrl = async (rawUrl: string) => {
    const normalized = normalizeServerUrl(rawUrl);
    setServerUrl(normalized);
    await setKv('serverUrl', normalized);
  };

  const handleSaveQuickWaPhone = async (rawPhone: string) => {
    const cleaned = rawPhone.trim();
    if (!cleaned) return;
    setWaTargetPhone(cleaned);
    await setKv('waTargetPhone', cleaned);

    const activeSess = sessionRef.current;
    if (!activeSess) return;

    if (isSupabaseEnabled()) {
      const existing = await sbGetWaSettings(activeSess.user.id).catch(() => null);
      const tokenFallback = existing?.hasToken ? undefined : `jld_${makeId('wa')}`;
      await sbSaveWaSettings(activeSess.user.id, {
        enabled: true,
        provider: existing?.provider || 'custom_webhook',
        endpointUrl: existing?.endpointUrl || '',
        apiToken: tokenFallback,
        targetPhone: cleaned,
        sessionName: existing?.sessionName || 'default',
      });
    } else {
      const existingRes = await getWaSettingsApi(serverUrlRef.current, activeSess.token).catch(
        () => null
      );
      const existing = existingRes?.settings;
      await saveWaSettingsApi(serverUrlRef.current, activeSess.token, {
        enabled: true,
        provider: existing?.provider || 'custom_webhook',
        endpointUrl: existing?.endpointUrl || '',
        apiToken: existing?.hasToken ? undefined : `jld_${makeId('wa')}`,
        targetPhone: cleaned,
        sessionName: existing?.sessionName || 'default',
      });
    }
  };

  const completeSessionLogin = async (auth: AuthSession, url: string, msg: string) => {
    setSession(auth);
    await setKv('authSession', auth);
    setGuestMode(false);
    await setKv('guestMode', false);
    setLastSyncAt(0);
    await setKv('lastSyncAt', 0);
    const allIds = sheetsRef.current.map((s) => s.id);
    setPendingIds(allIds);
    await setKv('pendingIds', allIds);
    await runFullSync(auth, url);
    setShowHome(true);
    if (!onboardingDoneRef.current) {
      setOnboardingOpen(true);
    }
    announce(msg);
  };

  const completeSessionLoginRef = useRef(completeSessionLogin);
  completeSessionLoginRef.current = completeSessionLogin;

  useEffect(() => installTapFeedback(), []);

  useEffect(() => {
    if (!isSupabaseEnabled() || !Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('App')) {
      return;
    }

    let disposed = false;
    const handleDeepLink = async (url: string) => {
      if (disposed || !url || !url.startsWith('app.jilid.workspace://auth-callback')) return;
      try {
        const sess = await sbHandleNativeAuthCallbackUrl(url);
        if (sess && !disposed) {
          await completeSessionLoginRef.current(
            sess,
            serverUrlRef.current,
            `Masuk sebagai ${sess.user.name}.`
          );
        }
      } catch (err) {
        if (!disposed) {
          announce(
            err instanceof Error ? err.message : 'Gagal menyelesaikan login Google di aplikasi.'
          );
        }
      }
    };

    const listenerPromise = CapApp.addListener('appUrlOpen', ({ url }) => {
      handleDeepLink(url);
    });

    CapApp.getLaunchUrl()
      .then((res) => {
        if (res?.url) handleDeepLink(res.url);
      })
      .catch(() => {});

    return () => {
      disposed = true;
      listenerPromise.then((handle) => handle.remove()).catch(() => {});
    };
  }, [announce]);

  const handleLogin = async (email: string, password: string, rememberMe = true) => {
    const url = serverUrlRef.current;
    setRememberMe(rememberMe);
    if (!rememberMe) markEphemeralSessionActive();
    else saveLoginEmail(email);

    const auth = isSupabaseEnabled()
      ? await sbLogin(email, password)
      : await loginAccount(url, { email, password });
    welcomeEmailSentRef.current = auth.token;
    const curDevId = deviceIdRef.current || 'dev_default';
    const isNewDev = !isKnownDeviceForUser(auth.user.id, curDevId);
    markDeviceKnownForUser(auth.user.id, curDevId);
    void sendWelcomeEmail({
      email: auth.user.email,
      name: auth.user.name,
      type: isNewDev ? 'new_device' : 'login',
    });
    if (isNewDev) {
      pushNotifHistory(
        'system',
        'Login Perangkat Baru Terdeteksi',
        `Masuk dari perangkat baru pada ${new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        })} WIB.`,
        { action: 'profile' }
      );
    }
    await completeSessionLogin(auth, url, `Masuk sebagai ${auth.user.name}.`);
  };

  const handleRegister = async (
    name: string,
    email: string,
    password: string,
    rememberMe = true
  ) => {
    const url = serverUrlRef.current;
    setRememberMe(rememberMe);
    if (!rememberMe) markEphemeralSessionActive();
    else saveLoginEmail(email);

    if (isSupabaseEnabled()) {
      const res = await sbRegister(name, email, password);
      if (res.needsEmailConfirm || !res.session) {
        announce('Pendaftaran dibuat. Cek email konfirmasi Anda lalu masuk.');
        return;
      }
      welcomeEmailSentRef.current = res.session.token;
      markDeviceKnownForUser(res.session.user.id, deviceIdRef.current || 'dev_default');
      void sendWelcomeEmail({
        email: res.session.user.email,
        name: res.session.user.name,
        type: 'register',
      });
      await completeSessionLogin(res.session, url, `Akun ${res.session.user.name} dibuat dan disinkronkan.`);
      return;
    }
    const auth = await registerAccount(url, { name, email, password });
    welcomeEmailSentRef.current = auth.token;
    markDeviceKnownForUser(auth.user.id, deviceIdRef.current || 'dev_default');
    void sendWelcomeEmail({ email: auth.user.email, name: auth.user.name, type: 'register' });
    await completeSessionLogin(auth, url, `Akun ${auth.user.name} dibuat dan disinkronkan.`);
  };

  const handleSaveEmailPassword = async (newPassword: string) => {
    if (!session) return;
    if (isSupabaseEnabled()) {
      const updated = await sbChangePassword(newPassword);
      await handleUserUpdated(updated);
      await setKv(`pwPromptDismissed:${session.user.id}`, true);
      setSetPasswordModalOpen(false);
      announce('Kata sandi email tersimpan. Kini Anda bisa masuk lewat Google maupun Email & Sandi.');
      return;
    }
    setSetPasswordModalOpen(false);
  };

  const handleGoogleTokenLogin = async (idToken: string) => {
    if (isSupabaseEnabled()) {
      await sbLoginGoogle();
      return;
    }
    const url = serverUrlRef.current;
    const auth = await loginWithGoogleToken(url, idToken);
    await completeSessionLogin(auth, url, `Masuk lewat Google sebagai ${auth.user.name}.`);
  };

  const handleUserUpdated = async (updatedUser: AuthUser) => {
    if (!sessionRef.current) return;
    const nextSess: AuthSession = { ...sessionRef.current, user: updatedUser };
    setSession(nextSess);
    await setKv('authSession', nextSess);
  };

  const handleLogout = async () => {
    const current = sessionRef.current;
    if (isSupabaseEnabled()) {
      await sbLogout().catch(() => {});
    } else if (current) {
      await logoutAccount(serverUrlRef.current, current.token).catch(() => {});
    }
    setSession(null);
    await setKv('authSession', null);
    setGuestMode(false);
    await setKv('guestMode', false);
    setLastSyncAt(0);
    await setKv('lastSyncAt', 0);
    setSyncStatus('local');
    announce('Keluar dari akun sinkronisasi. Data lokal tetap tersimpan.');
  };

  const handleContinueLocal = async () => {
    setGuestMode(true);
    await setKv('guestMode', true);
    setShowHome(true);
    if (!onboardingDoneRef.current) {
      setOnboardingOpen(true);
    }
  };

  const handleToggleSheetPublic = async (sheetId: string, isPublic: boolean) => {
    const target = sheetsRef.current.find((s) => s.id === sheetId);
    if (!target || target.locked) return;
    const nextSheet: Sheet = { ...target, isPublic, updatedAt: Date.now() };
    await persistSheetUpdate(nextSheet);
    announce(isPublic ? 'Catatan dibuka untuk publik.' : 'Catatan diubah menjadi privat.');
  };

  const handleClonePublicSheet = async (pubSheet: Sheet, authorName: string) => {
    const now = Date.now();
    const cloned: Sheet = {
      ...pubSheet,
      id: makeId('sht'),
      parentId: null,
      title: `${pubSheet.title || 'Catatan'} (${authorName})`,
      isPublic: false,
      pinned: false,
      locked: false,
      encryptedBlob: null,
      blocks: pubSheet.blocks.map((b) => ({ ...b, id: makeId('blk') })),
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    await persistSheetUpdate(cloned);
    setActiveSheetId(cloned.id);
    setShowHome(false);
    setIsEditingSheet(false);
    announce('Catatan publik disalin ke ruang kerja Anda.');
  };

  const handleSaveProfile = async (patch: Partial<UserProfile>): Promise<UserProfile> => {
    if (sessionRef.current && isSupabaseEnabled()) {
      const saved = await sbSaveMyProfile(sessionRef.current.user.id, patch);
      setLocalProfileDraft(saved);
      await setKv('userProfile', saved);
      if (patch.displayName) {
        const nextSess: AuthSession = {
          ...sessionRef.current,
          user: { ...sessionRef.current.user, name: saved.displayName, avatarUrl: saved.avatarUrl },
        };
        setSession(nextSess);
        await setKv('authSession', nextSess);
      }
      return saved;
    }

    const updated: UserProfile = {
      ...localProfileDraft,
      ...patch,
      userId: sessionRef.current?.user.id || localProfileDraft.userId || 'local',
      updatedAt: new Date().toISOString(),
    };
    setLocalProfileDraft(updated);
    await setKv('userProfile', updated);
    return updated;
  };

  const handleChangeNotifSound = async (sound: NotificationSoundId) => {
    setNotifSound(sound);
    await setKv('notifSound', sound);
    const updated = { ...localProfileDraft, notifSound: sound, updatedAt: new Date().toISOString() };
    setLocalProfileDraft(updated);
    await setKv('userProfile', updated);
    if (sessionRef.current && isSupabaseEnabled()) {
      await sbSaveMyProfile(sessionRef.current.user.id, { notifSound: sound }).catch(() => {});
    }
  };

  const handleChangeIntroSoundEnabled = async (enabled: boolean) => {
    setIntroSoundEnabled(enabled);
    await setKv('introSoundEnabled', enabled);
    const updated = {
      ...localProfileDraft,
      introSoundEnabled: enabled,
      updatedAt: new Date().toISOString(),
    };
    setLocalProfileDraft(updated);
    await setKv('userProfile', updated);
    if (sessionRef.current && isSupabaseEnabled()) {
      await sbSaveMyProfile(sessionRef.current.user.id, { introSoundEnabled: enabled }).catch(() => {});
    }
  };

  useEffect(() => installTapFeedback(), []);

  useEffect(() => {
    const sid = activeSheet?.id;
    if (!sid || !sessionRef.current || !isSupabaseEnabled()) {
      setSheetComments([]);
      setActiveCollabCount(0);
      return;
    }
    let cancelled = false;
    sbListSheetComments(sid)
      .then((rows) => {
        if (!cancelled) setSheetComments(rows);
      })
      .catch(() => {});
    sbListCollaborators(sid)
      .then((cols) => {
        if (!cancelled) setActiveCollabCount(cols.length);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeSheet?.id, session?.user.id]);

  const handleAddBlockComment = async (blockId: string, content: string) => {
    if (!activeSheet) return;
    const sess = sessionRef.current;
    if (sess && isSupabaseEnabled()) {
      const created = await sbAddSheetComment({
        sheetId: activeSheet.id,
        blockId,
        authorId: sess.user.id,
        authorName: localProfileDraft.displayName || sess.user.name,
        authorAvatar: localProfileDraft.avatarUrl || '',
        content,
      });
      setSheetComments((prev) => [...prev, created]);
      return;
    }
    const localComment: BlockComment = {
      id: makeId('cmt'),
      sheetId: activeSheet.id,
      blockId,
      authorId: 'local',
      authorName: localProfileDraft.displayName || 'Anda',
      content,
      resolved: false,
      createdAt: Date.now(),
    };
    const nextBlocks = activeSheet.blocks.map((b) =>
      b.id === blockId ? { ...b, comments: [...(b.comments || []), localComment] } : b
    );
    await handleChangeBlocks(nextBlocks);
  };

  const handleResolveBlockComment = async (commentId: string, resolved: boolean) => {
    if (sessionRef.current && isSupabaseEnabled()) {
      await sbResolveSheetComment(commentId, resolved);
      setSheetComments((prev) =>
        prev.map((c) => (c.id === commentId ? { ...c, resolved } : c))
      );
      return;
    }
    if (!activeSheet) return;
    const nextBlocks = activeSheet.blocks.map((b) => ({
      ...b,
      comments: (b.comments || []).map((c) => (c.id === commentId ? { ...c, resolved } : c)),
    }));
    await handleChangeBlocks(nextBlocks);
  };

  const handleDeleteBlockComment = async (commentId: string) => {
    if (sessionRef.current && isSupabaseEnabled()) {
      await sbDeleteSheetComment(commentId);
      setSheetComments((prev) => prev.filter((c) => c.id !== commentId));
      return;
    }
    if (!activeSheet) return;
    const nextBlocks = activeSheet.blocks.map((b) => ({
      ...b,
      comments: (b.comments || []).filter((c) => c.id !== commentId),
    }));
    await handleChangeBlocks(nextBlocks);
  };

  const handleUpdatePrefs = useCallback((patch: Partial<AppPreferences>) => {
    setAppPrefs((prev) => {
      const next = { ...prev, ...patch };
      void setKv('appPrefs', next);
      return next;
    });
  }, []);

  const handleFinishOnboarding = async (
    arg?: boolean | { loadStarter?: boolean; startTour?: boolean }
  ) => {
    const opts = typeof arg === 'boolean' ? { loadStarter: arg, startTour: false } : arg || {};
    setOnboardingDone(true);
    await setKv('onboardingDone', true);
    setOnboardingOpen(false);
    if (opts.loadStarter) {
      await handleLoadStarter();
    }
    setActiveTab('home');
    if (opts.startTour) {
      window.setTimeout(() => setGuidedTourOpen(true), 240);
    }
  };

  const handleToggleRail = () => {
    if (isCompactViewport) {
      setDrawerOpenMobile((v) => !v);
    } else {
      setRailCollapsedDesktop((v) => !v);
    }
  };

  const pendingReminderCount = reminders.filter((r) => r.status !== 'done').length;

  const showDatabaseViews = activeSheet !== null && activeSheet.kind === 'database';
  const effectiveView: SheetView =
    showDatabaseViews && activeSheet ? activeSheet.activeView : 'doc';

  const isWideCanvas =
    activeTab === 'doc' &&
    activeSheet !== null &&
    !isLockedInView &&
    (effectiveView === 'table' ||
      effectiveView === 'board' ||
      effectiveView === 'calendar');

  const mergedBlockComments: BlockComment[] = useMemo(() => {
    const localComments = (activeSheet?.blocks || []).flatMap((b) => b.comments || []);
    return [...localComments, ...sheetComments];
  }, [activeSheet, sheetComments]);

  return (
    <>
      <LaunchSplash
        visible={launchSplashOpen || loading}
        isAppLoading={loading}
        playSound={introSoundEnabled}
        onFinish={() => setLaunchSplashOpen(false)}
      />

      {publicSlugRoute ? (
        <PublicWebPageView
          slug={publicSlugRoute}
          onExitToApp={() => {
            setPublicSlugRoute('');
            window.history.replaceState({}, '', '/');
          }}
        />
      ) : loadError ? (
        <div className="auth-gate">
          <main id="main-content" className="auth-gate-main" tabIndex={-1}>
            <section className="empty-studio" role="alert">
              <h1>Penyimpanan lokal gagal dibuka</h1>
              <p>{loadError}</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => window.location.reload()}
              >
                Muat Ulang Aplikasi
              </button>
            </section>
          </main>
        </div>
      ) : loading ? null : !session && !guestMode ? (
        <AuthGateView
          serverUrl={serverUrl}
          theme={theme}
          language={appPrefs.language}
          onChangeLanguage={(lang) => handleUpdatePrefs({ language: lang })}
          onToggleTheme={handleToggleTheme}
          onLogin={handleLogin}
          onRegister={handleRegister}
          onContinueLocal={handleContinueLocal}
        />
      ) : (
        <div className="app-shell">
          <a href="#main-content" className="skip-link">
            Lewati ke isi utama
          </a>

          {!zenMode ? (
            <TopBar
              railOpen={isCompactViewport ? drawerOpenMobile : !railCollapsedDesktop}
              onToggleRail={handleToggleRail}
              onGoHome={() => setActiveTab('home')}
              inspectorOpen={inspectorOpen}
              onToggleInspector={() => setInspectorOpen((v) => !v)}
              onOpenSearch={() => setPaletteOpen(true)}
              onOpenTemplates={() => setTemplateModalOpen(true)}
              onOpenNotifications={() => setNotifCenterOpen(true)}
              unreadNotifCount={
                notifHistory.filter((n) => !n.read).length +
                pendingFriendCount +
                (hasAppUpdate ? 1 : 0)
              }
              pendingReminderCount={pendingReminderCount}
              onOpenFocus={() => setFocusModalOpen(true)}
              onOpenSync={() => setSyncModalOpen(true)}
              syncStatus={syncStatus}
              pendingCount={pendingIds.length}
              theme={theme}
              onToggleTheme={handleToggleTheme}
              onOpenProfile={() => {
                setProfileSubTab('profile');
                setActiveTab('profile');
              }}
              onOpenSettings={() => {
                setProfileSubTab('appearance');
                setActiveTab('profile');
              }}
              profileName={localProfileDraft.displayName || session?.user.name || 'Jilid'}
              profileAvatarUrl={localProfileDraft.avatarUrl || session?.user.avatarUrl || ''}
              pendingFriendCount={pendingFriendCount}
              language={appPrefs.language}
            />
          ) : (
            <div className="zen-exit-bar">
              <button type="button" className="btn btn-sm" onClick={() => setFocusModalOpen(true)}>
                Timer Fokus
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setZenMode(false)}>
                Keluar Mode Sunyi
              </button>
            </div>
          )}

          <div
            className={`desk-layout ${railCollapsedDesktop ? 'is-rail-collapsed' : ''} ${
              inspectorOpen && activeTab === 'doc' && activeSheet && !isLockedInView ? 'has-inspector' : ''
            } ${zenMode ? 'is-zen-mode' : ''}`}
          >
            {!zenMode && (
              <BinderSidebar
                sheets={sheets}
                activeSheetId={activeSheetId}
                showHome={showHome}
                activeTab={activeTab}
                language={appPrefs.language}
                pendingReminderCount={pendingReminderCount}
                hasAppUpdate={hasAppUpdate}
                collapsedDesktop={railCollapsedDesktop}
                drawerOpenMobile={drawerOpenMobile}
                onCloseDrawerMobile={() => setDrawerOpenMobile(false)}
                onGoHome={() => setActiveTab('home')}
                onOpenCreateTab={() => setActiveTab('create')}
                onOpenFriendsTab={() => setActiveTab('friends')}
                onSelectSheet={handleSelectAndOpenSheet}
                onCreateDoc={(parentId) => handleCreateDoc(parentId ?? null)}
                onCreateDatabase={handleCreateDatabase}
                onOpenTemplates={() => setTemplateModalOpen(true)}
                onOpenQuickCapture={() => setCaptureModalOpen(true)}
                onOpenReminders={() => setReminderModalOpen(true)}
                onOpenGraph={() => setGraphModalOpen(true)}
                onOpenFlashcards={() => setFlashcardModalOpen(true)}
                onOpenFocus={() => setFocusModalOpen(true)}
                onOpenUpdates={() => setUpdateModalOpen(true)}
                onOpenProfile={() => {
                  setProfileSubTab('profile');
                  setActiveTab('profile');
                }}
                onOpenOnboarding={() => setOnboardingOpen(true)}
                pendingFriendCount={pendingFriendCount}
                onExportJson={handleExportJson}
                onImportFiles={handleImportFiles}
              />
            )}

            <main
              id="main-content"
              className={`folio-main ${
                activeTab === 'doc' && activeSheet && !isLockedInView && activeSheet.pageBg
                  ? `page-bg--${activeSheet.pageBg}`
                  : ''
              }`}
              tabIndex={-1}
            >
              <div className={`folio-container ${isWideCanvas ? 'is-wide' : ''}`}>
                {hasAppUpdate && !dismissedUpdateBanner && (
                  <div className="update-banner" role="region" aria-label="Pembaruan tersedia">
                    <span>
                      {needsNativeUpdate && latestRemoteVer
                        ? `Pembaruan aplikasi v${latestRemoteVer.version} siap diunduh dan dipasang langsung dari dalam aplikasi.`
                        : 'Pembaruan aplikasi Jilid tersedia tanpa perlu menghapus data.'}
                    </span>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          if (needsNativeUpdate) {
                            setUpdateModalOpen(true);
                          } else {
                            applySwUpdateAndReload();
                          }
                        }}
                      >
                        {needsNativeUpdate ? 'Perbarui Aplikasi Otomatis' : 'Perbarui Sekarang'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setUpdateModalOpen(true)}
                      >
                        Detail
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setDismissedUpdateBanner(true)}
                      >
                        Nanti
                      </button>
                    </div>
                  </div>
                )}

                {dueAlert && (
                  <div className="due-banner" role="alert">
                    <div>
                      <strong>Pengingat Jatuh Tempo: {dueAlert.reminder.title}</strong>
                      {dueAlert.reminder.notes && (
                        <div className="account-sub">{dueAlert.reminder.notes}</div>
                      )}
                      {dueAlert.waText && <div className="account-sub">{dueAlert.waText}</div>}
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          handleUpdateReminder(dueAlert.reminder.id, {
                            status: 'pending',
                            dueAt: Date.now() + 10 * 60 * 1000,
                            waStatus: dueAlert.reminder.sendWhatsapp ? 'pending' : 'none',
                          })
                        }
                      >
                        Tunda 10m
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => handleUpdateReminder(dueAlert.reminder.id, { status: 'done' })}
                      >
                        Tandai Selesai
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setDueAlert(null)}
                      >
                        Tutup
                      </button>
                    </div>
                  </div>
                )}

                <div
                  key={`${activeTab}-${activeTab === 'doc' ? activeSheet?.id || 'empty' : profileSubTab}-${isEditingSheet ? 'edit' : 'read'}`}
                  className="tab-view-enter view-stage-enter"
                >
                {activeTab === 'home' ? (
                  <HomeDashboard
                    language={appPrefs.language}
                    userName={localProfileDraft.displayName || session?.user.name || null}
                    sheets={sheets}
                    sharedSheets={sharedSheets}
                    reminders={reminders}
                    onOpenSheet={handleSelectAndOpenSheet}
                    onGoCreateTab={() => setActiveTab('create')}
                    onLoadStarter={handleLoadStarter}
                    onCompleteReminder={(id) => void handleUpdateReminder(id, { status: 'done' })}
                    onSnoozeReminder={(id) => {
                      const target = reminders.find((r) => r.id === id);
                      if (target) {
                        void handleUpdateReminder(id, {
                          status: 'pending',
                          dueAt: Date.now() + 10 * 60 * 1000,
                          waStatus: target.sendWhatsapp ? 'pending' : 'none',
                        });
                      }
                    }}
                    onOpenReminders={() => setReminderModalOpen(true)}
                  />
                ) : activeTab === 'create' ? (
                  <CreateHubView
                    language={appPrefs.language}
                    waTargetPhone={waTargetPhone}
                    reminders={reminders}
                    onSaveQuickWaPhone={handleSaveQuickWaPhone}
                    onCreateReminder={handleCreateReminder}
                    onUpdateReminder={handleUpdateReminder}
                    onQuickAiNote={handleQuickAiNote}
                    onCreateDoc={() => handleCreateDoc(null)}
                    onCreateDatabase={handleCreateDatabase}
                    onUseTemplate={handleUseTemplate}
                    onOpenAllTemplates={() => setTemplateModalOpen(true)}
                    onOpenReminders={() => setReminderModalOpen(true)}
                    onOpenQuickCapture={() => setCaptureModalOpen(true)}
                  />
                ) : activeTab === 'friends' ? (
                  <FriendsChatView
                    language={appPrefs.language}
                    user={session?.user || null}
                    sharedSheets={sharedSheets}
                    initialSubTab="friends"
                    onOpenSheet={handleSelectAndOpenSheet}
                    onClonePublicSheet={(pubSheet, authorName) => {
                      void handleClonePublicSheet(pubSheet, authorName);
                    }}
                    onOpenSync={() => setSyncModalOpen(true)}
                    onPendingFriendsCountChange={setPendingFriendCount}
                  />
                ) : activeTab === 'profile' ? (
                  <ProfileSettingsView
                    user={session?.user || null}
                    profile={localProfileDraft}
                    sheets={sheets}
                    theme={theme}
                    prefs={appPrefs}
                    notifSound={notifSound}
                    introSoundEnabled={introSoundEnabled}
                    initialSubTab={profileSubTab}
                    onSaveProfile={handleSaveProfile}
                    onUpdatePrefs={handleUpdatePrefs}
                    onToggleTheme={handleToggleTheme}
                    onChangeNotifSound={handleChangeNotifSound}
                    onChangeIntroSoundEnabled={handleChangeIntroSoundEnabled}
                    onReplayIntro={() => setLaunchSplashOpen(true)}
                    onStartGuidedTour={() => {
                      setActiveTab('home');
                      setGuidedTourOpen(true);
                    }}
                    onOpenSheet={handleSelectAndOpenSheet}
                    onToggleSheetPublic={(id, isPublic) => {
                      void handleToggleSheetPublic(id, isPublic);
                    }}
                    onOpenReminders={() => setReminderModalOpen(true)}
                    onOpenSync={() => setSyncModalOpen(true)}
                    onOpenUpdates={() => setUpdateModalOpen(true)}
                    onOpenOnboarding={() => setOnboardingOpen(true)}
                    onOpenSetPassword={() => setSetPasswordModalOpen(true)}
                  />
                ) : !activeSheet ? (
                  <HomeDashboard
                    language={appPrefs.language}
                    userName={localProfileDraft.displayName || session?.user.name || null}
                    sheets={sheets}
                    sharedSheets={sharedSheets}
                    reminders={reminders}
                    onOpenSheet={handleSelectAndOpenSheet}
                    onGoCreateTab={() => setActiveTab('create')}
                    onLoadStarter={handleLoadStarter}
                    onCompleteReminder={(id) => void handleUpdateReminder(id, { status: 'done' })}
                    onSnoozeReminder={(id) => {
                      const target = reminders.find((r) => r.id === id);
                      if (target) {
                        void handleUpdateReminder(id, {
                          status: 'pending',
                          dueAt: Date.now() + 10 * 60 * 1000,
                          waStatus: target.sendWhatsapp ? 'pending' : 'none',
                        });
                      }
                    }}
                    onOpenReminders={() => setReminderModalOpen(true)}
                  />
                ) : isLockedInView ? (
                  <SheetLockView title={activeSheet.title} onUnlock={handleUnlockActiveSheet} />
                ) : (
                  <>
                    {activeSheet.deletedAt !== null && (
                      <div className="trash-banner" role="region" aria-label="Pemberitahuan tempat sampah">
                        <span>Lembar ini berada di Tempat Sampah.</span>
                        <div className="trash-banner-actions">
                          <button type="button" className="btn btn-sm" onClick={handleRestoreSheet}>
                            Pulihkan Lembar
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={handlePermanentDelete}
                          >
                            Hapus Permanen
                          </button>
                        </div>
                      </div>
                    )}

                    <div key={activeSheet.id} className="sheet-enter">
                      <SheetHeader
                        sheet={activeSheet}
                        allSheets={sheets}
                        language={appPrefs.language}
                        hasEncryption={Boolean(activeSheet.locked)}
                        isEditing={isEditingSheet}
                        onToggleEdit={() => setIsEditingSheet((v) => !v)}
                        onSelectSheet={handleSelectAndOpenSheet}
                        onUpdateSheet={handleUpdateActiveSheet}
                        onDuplicate={handleDuplicateActive}
                        onExportMarkdown={() => {
                          downloadTextFile(
                            `${(activeSheet.title || 'lembar').replace(/[^\w-]+/g, '_')}.md`,
                            sheetToMarkdown(activeSheet)
                          );
                          announce('Berkas Markdown diunduh.');
                        }}
                        onMoveToTrash={handleMoveToTrash}
                        onOpenLockModal={() => setLockModalOpen(true)}
                        onLockNow={handleLockNow}
                        onOpenShareModal={() => setShareModalMode('share')}
                        onOpenVersionHistory={() => setShareModalMode('history')}
                        collaboratorCount={activeCollabCount}
                      />

                      {effectiveView === 'doc' ? (
                        isEditingSheet && activeSheet.sharedRole !== 'viewer' ? (
                          <BlockEditor
                            blocks={activeSheet.blocks}
                            allSheets={sheets}
                            focusedBlockId={focusedBlockId}
                            friendsList={friendsList}
                            sheetComments={mergedBlockComments}
                            onFocusBlock={setFocusedBlockId}
                            onChangeBlocks={handleChangeBlocks}
                            onOpenOrCreateWikiLink={handleOpenOrCreateWikiLink}
                            onAddComment={handleAddBlockComment}
                            onResolveComment={handleResolveBlockComment}
                            onDeleteComment={handleDeleteBlockComment}
                            onAnnounce={announce}
                          />
                        ) : (
                          <SheetViewMode
                            sheet={activeSheet}
                            allSheets={sheets}
                            readOnly={activeSheet.sharedRole === 'viewer'}
                            sheetComments={mergedBlockComments}
                            onChangeBlocks={handleChangeBlocks}
                            onEnterEdit={() => {
                              if (activeSheet.sharedRole === 'viewer') {
                                announce('Anda memiliki akses hanya baca pada catatan ini.');
                                return;
                              }
                              setIsEditingSheet(true);
                            }}
                            onOpenOrCreateWikiLink={handleOpenOrCreateWikiLink}
                            onSwitchView={(view) => handleUpdateActiveSheet({ activeView: view })}
                            onAddComment={handleAddBlockComment}
                            onResolveComment={handleResolveBlockComment}
                            onDeleteComment={handleDeleteBlockComment}
                            onAnnounce={announce}
                          />
                        )
                      ) : (
                        <DatabaseView sheet={activeSheet} onUpdateDatabase={handleUpdateDatabase} />
                      )}
                    </div>
                  </>
                )}
                </div>
              </div>
            </main>

            {!zenMode && activeTab === 'doc' && inspectorOpen && activeSheet && !isLockedInView && (
              <InspectorPanel
                sheet={activeSheet}
                allSheets={sheets}
                isEncrypted={Boolean(activeSheet.locked)}
                onSelectSheet={(id) => setActiveSheetId(id)}
                onCreateChildSheet={() => handleCreateDoc(activeSheet.id, 'Sub-Lembar Baru')}
                onFocusBlock={setFocusedBlockId}
                onSaveSnapshot={() => handleSaveSnapshot()}
                onRestoreSnapshot={(snap) => handleRestoreSnapshot(snap)}
                onOpenLockModal={() => setLockModalOpen(true)}
              />
            )}
          </div>

          {!zenMode && (
            <MobileBottomNav
              activeTab={activeTab}
              language={appPrefs.language}
              pendingFriendCount={pendingFriendCount}
              onSelectTab={(tab) => {
                setDrawerOpenMobile(false);
                setActiveTab(tab);
              }}
            />
          )}

          <GuidedTourOverlay
            open={guidedTourOpen}
            language={appPrefs.language}
            onFinish={() => {
              setGuidedTourOpen(false);
              handleUpdatePrefs({ tourDone: true });
              announce('Tur panduan selesai. Selamat berkarya!');
            }}
            onSkip={() => {
              setGuidedTourOpen(false);
              handleUpdatePrefs({ tourDone: true });
            }}
          />

          <CommandPalette
            open={paletteOpen}
            sheets={sheets}
            onClose={() => setPaletteOpen(false)}
            onSelectSheet={handleSelectAndOpenSheet}
            onCreateDoc={() => handleCreateDoc(null)}
            onCreateDatabase={handleCreateDatabase}
            onOpenTemplates={() => setTemplateModalOpen(true)}
            onOpenQuickCapture={() => setCaptureModalOpen(true)}
            onOpenReminders={() => setReminderModalOpen(true)}
            onOpenGraph={() => setGraphModalOpen(true)}
            onOpenFlashcards={() => setFlashcardModalOpen(true)}
            onOpenFocus={() => setFocusModalOpen(true)}
            onOpenUpdates={() => setUpdateModalOpen(true)}
          />

          <TemplateGalleryModal
            open={templateModalOpen}
            onClose={() => setTemplateModalOpen(false)}
            onUseTemplate={handleUseTemplate}
          />

          <KnowledgeGraphModal
            open={graphModalOpen}
            sheets={sheets}
            activeSheetId={activeSheetId}
            onClose={() => setGraphModalOpen(false)}
            onSelectSheet={handleSelectAndOpenSheet}
          />

          <FocusTimerModal
            open={focusModalOpen}
            activeSheet={activeSheet}
            zenMode={zenMode}
            onToggleZenMode={() => setZenMode((v) => !v)}
            onRecordMinutes={handleRecordFocusMinutes}
            onClose={() => setFocusModalOpen(false)}
          />

          <FlashcardModal
            open={flashcardModalOpen}
            sheets={sheets}
            activeSheet={activeSheet}
            reviews={flashcardReviews}
            onUpdateReview={handleUpdateFlashcardReview}
            onAddSampleToggle={handleAddSampleToggle}
            onClose={() => setFlashcardModalOpen(false)}
          />

          <QuickCaptureModal
            open={captureModalOpen}
            language={appPrefs.language}
            activeSheet={activeSheet}
            onCapture={handleQuickCapture}
            onClose={() => setCaptureModalOpen(false)}
          />

          <QuickReminderModal
            open={reminderModalOpen}
            onClose={() => {
              setReminderModalOpen(false);
              const sess = sessionRef.current;
              if (sess) {
                if (isSupabaseEnabled()) {
                  sbGetWaSettings(sess.user.id)
                    .then((wa) => {
                      if (wa.targetPhone) {
                        setWaTargetPhone(wa.targetPhone);
                        setKv('waTargetPhone', wa.targetPhone);
                      }
                    })
                    .catch(() => {});
                } else {
                  getWaSettingsApi(serverUrlRef.current, sess.token)
                    .then((res) => {
                      if (res.settings.targetPhone) {
                        setWaTargetPhone(res.settings.targetPhone);
                        setKv('waTargetPhone', res.settings.targetPhone);
                      }
                    })
                    .catch(() => {});
                }
              }
            }}
            reminders={reminders}
            serverUrl={serverUrl}
            token={session?.token || null}
            userId={session?.user.id || null}
            onCreateReminder={handleCreateReminder}
            onUpdateReminder={handleUpdateReminder}
            onDeleteReminder={handleDeleteReminder}
            onRetryWa={handleRetryReminderWa}
            onOpenUpdates={() => {
              setReminderModalOpen(false);
              setUpdateModalOpen(true);
            }}
            notifSound={notifSound}
            onChangeNotifSound={handleChangeNotifSound}
            onOpenSoundSettings={() => {
              setProfileSubTab('sound');
              setActiveTab('profile');
            }}
          />

          {activeSheet && shareModalMode && (
            <ShareSheetModal
              open={Boolean(shareModalMode)}
              initialMode={shareModalMode}
              sheet={activeSheet}
              user={session?.user || null}
              onClose={() => setShareModalMode(null)}
              onUpdateSheet={handleUpdateActiveSheet}
              onSaveSnapshot={(label) => {
                void handleSaveSnapshot(label);
              }}
              onRestoreSnapshot={(snapId) => {
                void handleRestoreSnapshot(snapId);
              }}
              onAnnounce={announce}
            />
          )}

          <OnboardingTutorialModal
            open={onboardingOpen}
            serverUrl={serverUrl}
            userId={session?.user.id || null}
            token={session?.token || null}
            initialPhone={waTargetPhone}
            profile={localProfileDraft}
            prefs={appPrefs}
            notifSound={notifSound}
            onSaveProfile={handleSaveProfile}
            onUpdatePrefs={handleUpdatePrefs}
            onChangeNotifSound={handleChangeNotifSound}
            onPhoneSaved={handleSaveQuickWaPhone}
            onFinish={handleFinishOnboarding}
            onClose={() => {
              setOnboardingDone(true);
              setKv('onboardingDone', true);
              setOnboardingOpen(false);
            }}
          />

          <UpdateModal
            open={updateModalOpen}
            onClose={() => setUpdateModalOpen(false)}
            serverUrl={serverUrl}
            userEmail={session?.user.email || ''}
            userName={localProfileDraft.displayName || session?.user.name || ''}
          />

          <NotificationCenterModal
            open={notifCenterOpen}
            notifications={notifHistory}
            reminders={reminders}
            pendingFriendCount={pendingFriendCount}
            hasAppUpdate={hasAppUpdate}
            onClose={() => setNotifCenterOpen(false)}
            onMarkAllRead={() => {
              const next = notifHistory.map((n) => ({ ...n, read: true }));
              setNotifHistory(next);
              void setKv('notifHistory', next);
            }}
            onClearHistory={() => {
              setNotifHistory([]);
              void setKv('notifHistory', []);
            }}
            onMarkOneRead={(id) => {
              const next = notifHistory.map((n) => (n.id === id ? { ...n, read: true } : n));
              setNotifHistory(next);
              void setKv('notifHistory', next);
            }}
            onOpenNewReminder={() => setReminderModalOpen(true)}
            onOpenSoundSettings={() => {
              setProfileSubTab('sound');
              setActiveTab('profile');
            }}
            onOpenFriends={() => setActiveTab('friends')}
            onOpenUpdates={() => setUpdateModalOpen(true)}
            onMarkReminderDone={(id) => void handleUpdateReminder(id, { status: 'done' })}
            onRetryWa={handleRetryReminderWa}
          />

          <ExitAppModal
            open={exitModalOpen}
            savedCount={sheets.filter((s) => s.deletedAt === null).length}
            onStay={() => setExitModalOpen(false)}
            onExit={() => {
              setExitModalOpen(false);
              if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('App')) {
                void CapApp.exitApp().catch(() => window.close());
              } else {
                announce('Semua catatan sudah tersimpan aman.');
              }
            }}
          />

          <SetPasswordPromptModal
            open={setPasswordModalOpen}
            userEmail={session?.user.email || ''}
            isGoogleOnly={session?.user.authProvider === 'google'}
            language={appPrefs.language}
            onSavePassword={handleSaveEmailPassword}
            onSkip={() => {
              if (session) void setKv(`pwPromptDismissed:${session.user.id}`, true);
              setSetPasswordModalOpen(false);
            }}
            onClose={() => {
              if (session) void setKv(`pwPromptDismissed:${session.user.id}`, true);
              setSetPasswordModalOpen(false);
            }}
          />

          <LockSetupModal
            open={lockModalOpen}
            isCurrentlyEncrypted={Boolean(activeSheet?.locked)}
            onClose={() => setLockModalOpen(false)}
            onEncryptWithPassphrase={handleEncryptActiveSheet}
            onRemoveLock={handleRemoveLockPermanently}
          />

          <SyncModal
            open={syncModalOpen}
            onClose={() => setSyncModalOpen(false)}
            serverUrl={serverUrl}
            onSaveServerUrl={handleSaveServerUrl}
            user={session?.user || null}
            token={session?.token || null}
            syncStatus={syncStatus}
            wsConnected={wsConnected}
            pendingCount={pendingIds.length}
            lastSyncAt={lastSyncAt}
            onLogin={handleLogin}
            onRegister={handleRegister}
            onGoogleTokenLogin={handleGoogleTokenLogin}
            onUserUpdated={handleUserUpdated}
            onLogout={handleLogout}
            onSyncNow={() => runFullSync()}
          />

          <div aria-live="polite" aria-atomic="true">
            {backHintToast && (
              <div className="back-exit-toast" role="status">
                Ketuk kembali sekali lagi untuk keluar dari Jilid
              </div>
            )}
            {toastMsg && <div className="toast-banner">{toastMsg}</div>}
          </div>
        </div>
      )}
    </>
  );
};

export default App;
