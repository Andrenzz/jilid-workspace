export type BlockType =
  | 'paragraph'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'todo'
  | 'bullet'
  | 'number'
  | 'callout'
  | 'quote'
  | 'code'
  | 'toggle'
  | 'divider'
  | 'image'
  | 'table'
  | 'gallery'
  | 'widget'
  | 'embed';

export type EmbedKind = 'youtube' | 'maps' | 'figma' | 'pdf' | 'web';

export interface BlockComment {
  id: string;
  sheetId: string;
  blockId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  content: string;
  resolved?: boolean;
  createdAt: number;
}

export interface GalleryCardItem {
  id: string;
  title: string;
  subtitle?: string;
  tag?: string;
  icon?: string;
  imageUrl?: string;
}

export type PageBackgroundId =
  | 'default'
  | 'clean'
  | 'sage'
  | 'sky'
  | 'sand'
  | 'rose'
  | 'slate';

export interface Block {
  id: string;
  type: BlockType;
  content: string;
  checked?: boolean;
  language?: string;
  collapsed?: boolean;
  detail?: string;
  imageUrl?: string;
  imageCaption?: string;
  tableHeaders?: string[];
  tableRows?: string[][];
  galleryItems?: GalleryCardItem[];
  widgetType?: 'clock' | 'pomodoro';
  embedUrl?: string;
  embedKind?: EmbedKind;
  comments?: BlockComment[];
}

export type DbColumnType = 'text' | 'status' | 'priority' | 'date' | 'checkbox' | 'number';

export interface DbColumn {
  id: string;
  name: string;
  type: DbColumnType;
  options?: string[];
}

export interface DbRow {
  id: string;
  cells: Record<string, string | boolean | number>;
  createdAt: number;
  updatedAt: number;
}

export type SheetView = 'doc' | 'table' | 'board' | 'calendar';

export interface SheetSnapshot {
  id: string;
  label: string;
  createdAt: number;
  title: string;
  blocks: Block[];
  rowsCount: number;
}

export interface EncryptedSheetBlob {
  alg: 'AES-GCM';
  salt: string;
  iv: string;
  ciphertext: string;
}

export interface Sheet {
  id: string;
  parentId: string | null;
  title: string;
  kind: 'doc' | 'database';
  activeView: SheetView;
  pinned: boolean;
  tags: string[];
  blocks: Block[];
  database: {
    columns: DbColumn[];
    rows: DbRow[];
  };
  snapshots?: SheetSnapshot[];
  locked?: boolean;
  encryptedBlob?: EncryptedSheetBlob | null;
  focusMinutes?: number;
  icon?: string;
  coverUrl?: string;
  pageBg?: PageBackgroundId;
  isPublic?: boolean;
  publicSlug?: string | null;
  sharedOwnerId?: string;
  sharedOwnerName?: string;
  sharedRole?: 'editor' | 'viewer';
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
  serverUpdatedAt?: number;
}

export interface FlashcardReviewState {
  cardKey: string;
  intervalDays: number;
  ease: number;
  reps: number;
  nextReviewAt: number;
}

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline_pending' | 'error';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  createdAt: number;
  authProvider?: 'local' | 'google' | 'both';
  avatarUrl?: string;
}

export interface AuthSession {
  token: string;
  user: AuthUser;
}

export interface AuthConfigInfo {
  googleEnabled: boolean;
  googleClientId: string;
  googleRedirectEnabled: boolean;
}

export interface ActiveSessionInfo {
  tokenPrefix: string;
  isCurrent: boolean;
  deviceName: string;
  createdAt: number;
  lastSeenAt: number;
}

export type ReminderRepeat = 'none' | 'daily' | 'weekly';

export interface ReminderItem {
  id: string;
  userId?: string;
  title: string;
  notes: string;
  dueAt: number;
  repeatRule: ReminderRepeat;
  status: 'pending' | 'notified' | 'done';
  sendWhatsapp: boolean;
  waStatus: 'none' | 'pending' | 'sent' | 'failed' | 'skipped';
  waError: string;
  notifiedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export type NotificationSoundId =
  | 'signature'
  | 'kalimba'
  | 'crystal'
  | 'marimba'
  | 'aurora'
  | 'silent';

export interface UserProfile {
  userId: string;
  username: string;
  displayName: string;
  bio: string;
  statusText: string;
  location: string;
  website: string;
  avatarUrl: string;
  bannerUrl: string;
  notifSound: NotificationSoundId;
  introSoundEnabled: boolean;
  joinedAt: string;
  updatedAt: string;
}

export interface FriendshipRecord {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: 'pending' | 'accepted';
  createdAt: string;
}

export type WaProvider = 'fonnte' | 'waha' | 'meta_cloud' | 'custom_webhook';

export interface WaSettings {
  enabled: boolean;
  provider: WaProvider;
  endpointUrl: string;
  hasToken: boolean;
  maskedToken: string;
  apiToken?: string;
  targetPhone: string;
  sessionName: string;
  updatedAt: number;
}

export interface AppVersionInfo {
  version: string;
  buildNumber: number;
  nativeApkBuild?: number;
  releaseDate: string;
  changelog: string;
  apkUrl: string;
  desktopUrl: string;
  otaWebSupported: boolean;
}

export type ThemeMode = 'light' | 'dark';

export type AppLanguage = 'id' | 'en' | 'es' | 'zh' | 'ja' | 'ko' | 'ar';
export type AppFontId = 'editorial' | 'sans' | 'classic' | 'mono';
export type AppFontSize = 'sm' | 'md' | 'lg';
export type AppAccentId = 'terracotta' | 'forest' | 'ocean' | 'plum' | 'ink';
export type MainTabId = 'home' | 'doc' | 'create' | 'friends' | 'profile';

export interface AppPreferences {
  language: AppLanguage;
  fontFamily: AppFontId;
  fontSize: AppFontSize;
  accent: AppAccentId;
  wallpaperId: string;
  wallpaperUrl: string;
  tourDone: boolean;
}

export interface SheetCollaborator {
  id: string;
  sheetId: string;
  ownerId: string;
  collaboratorId: string;
  role: 'editor' | 'viewer';
  createdAt: string;
  profile?: UserProfile;
}

export interface ChatRoom {
  id: string;
  isGroup: boolean;
  name: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  members?: UserProfile[];
  lastMessage?: ChatMessage | null;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  content: string;
  createdAt: string;
}

export type AppNotificationCategory = 'reminder' | 'social' | 'system';

export interface AppNotificationItem {
  id: string;
  category: AppNotificationCategory;
  title: string;
  body: string;
  createdAt: number;
  read: boolean;
  meta?: {
    reminderId?: string;
    waStatus?: ReminderItem['waStatus'];
    action?: 'reminders' | 'friends' | 'updates' | 'profile';
  };
}
