import React, { useMemo, useRef, useState } from 'react';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';
import type {
  AppNotificationCategory,
  AppNotificationItem,
  ReminderItem,
} from '../types/workspace';
import { BellIcon, ChatIcon, CloseIcon, SettingsIcon, UpdateIcon } from './Icons';

interface NotificationCenterModalProps {
  open: boolean;
  notifications: AppNotificationItem[];
  reminders: ReminderItem[];
  pendingFriendCount: number;
  hasAppUpdate: boolean;
  onClose: () => void;
  onMarkAllRead: () => void;
  onClearHistory: () => void;
  onMarkOneRead: (id: string) => void;
  onOpenNewReminder: () => void;
  onOpenSoundSettings: () => void;
  onOpenFriends: () => void;
  onOpenUpdates: () => void;
  onMarkReminderDone: (id: string) => void;
  onRetryWa: (id: string) => Promise<void>;
}

const FILTERS: Array<{ id: 'all' | AppNotificationCategory; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'reminder', label: 'Pengingat & WA' },
  { id: 'social', label: 'Sosial' },
  { id: 'system', label: 'Sistem' },
];

function formatRelTime(ts: number): string {
  const diffSec = Math.round((Date.now() - ts) / 1000);
  if (diffSec < 60) return 'Baru saja';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} mnt lalu`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} jam lalu`;
  return new Date(ts).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function waBadgeLabel(waStatus: ReminderItem['waStatus']): { label: string; cls: string } {
  if (waStatus === 'sent') return { label: 'WA Terkirim', cls: 'is-ok' };
  if (waStatus === 'failed') return { label: 'WA Gagal', cls: 'is-err' };
  if (waStatus === 'pending') return { label: 'WA Antre', cls: 'is-warn' };
  return { label: 'Tanpa WA', cls: 'is-muted' };
}

export const NotificationCenterModal: React.FC<NotificationCenterModalProps> = ({
  open,
  notifications,
  reminders,
  pendingFriendCount,
  hasAppUpdate,
  onClose,
  onMarkAllRead,
  onClearHistory,
  onMarkOneRead,
  onOpenNewReminder,
  onOpenSoundSettings,
  onOpenFriends,
  onOpenUpdates,
  onMarkReminderDone,
  onRetryWa,
}) => {
  const [filter, setFilter] = useState<'all' | AppNotificationCategory>('all');
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  useModalFocusTrap(open, dialogRef, onClose, closeBtnRef);

  const activeReminders = useMemo(
    () =>
      [...reminders]
        .filter((r) => r.status !== 'done')
        .sort((a, b) => a.dueAt - b.dueAt)
        .slice(0, 6),
    [reminders]
  );

  const filteredHistory = useMemo(() => {
    const list =
      filter === 'all'
        ? notifications
        : notifications.filter((item) => item.category === filter);
    return [...list].sort((a, b) => b.createdAt - a.createdAt);
  }, [notifications, filter]);

  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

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
        className="modal-card notif-center-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="notif-center-title"
      >
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="notif-head-icon">
              <BellIcon size={18} />
            </span>
            <div>
              <h2 id="notif-center-title">
                Pusat Notifikasi{unreadCount > 0 ? ` (${unreadCount})` : ''}
              </h2>
              <p className="modal-sub">
                Riwayat pengingat aplikasi, status pesan WhatsApp, teman, dan pembaruan sistem.
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Tutup Pusat Notifikasi"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="notif-quick-bar">
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => {
              onClose();
              onOpenNewReminder();
            }}
          >
            Buat Pengingat Baru
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onClose();
              onOpenSoundSettings();
            }}
          >
            <SettingsIcon size={14} />
            <span>Atur Suara</span>
          </button>
          {notifications.length > 0 && (
            <>
              <button type="button" className="btn btn-sm" onClick={onMarkAllRead}>
                Tandai Dibaca
              </button>
              <button type="button" className="btn btn-sm" onClick={onClearHistory}>
                Bersihkan
              </button>
            </>
          )}
        </div>

        <div className="home-filter-chips" role="tablist" aria-label="Filter riwayat notifikasi">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={`home-chip-pill ${filter === f.id ? 'is-selected' : ''}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="notif-list">
          {hasAppUpdate && (filter === 'all' || filter === 'system') && (
            <div className="notif-item is-highlight">
              <div className="notif-item-main">
                <div className="notif-item-title-row">
                  <UpdateIcon size={15} />
                  <strong>Pembaruan Aplikasi Tersedia</strong>
                </div>
                <p>Versi terbaru Jilid siap dipasang langsung tanpa menghapus catatan Anda.</p>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => {
                  onClose();
                  onOpenUpdates();
                }}
              >
                Perbarui
              </button>
            </div>
          )}

          {pendingFriendCount > 0 && (filter === 'all' || filter === 'social') && (
            <div className="notif-item is-highlight">
              <div className="notif-item-main">
                <div className="notif-item-title-row">
                  <ChatIcon size={15} />
                  <strong>{pendingFriendCount} Permintaan Pertemanan Baru</strong>
                </div>
                <p>Ketuk untuk melihat profil dan menerima permintaan teman.</p>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => {
                  onClose();
                  onOpenFriends();
                }}
              >
                Lihat Teman
              </button>
            </div>
          )}

          {(filter === 'all' || filter === 'reminder') && activeReminders.length > 0 && (
            <div className="notif-section-block">
              <div className="notif-section-label">
                Pengingat Aktif &amp; Antrean WhatsApp ({activeReminders.length})
              </div>
              {activeReminders.map((rem) => {
                const badge = waBadgeLabel(rem.waStatus);
                const isDue = rem.dueAt <= Date.now();
                return (
                  <div key={rem.id} className="notif-item">
                    <div className="notif-item-main">
                      <div className="notif-item-title-row">
                        <strong>{rem.title}</strong>
                        <span className={`notif-status-pill ${badge.cls}`}>{badge.label}</span>
                        {isDue && <span className="notif-status-pill is-warn">Jatuh Tempo</span>}
                      </div>
                      <p>
                        {new Date(rem.dueAt).toLocaleString('id-ID', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {rem.waError ? ` (${rem.waError})` : ''}
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      {rem.sendWhatsapp && rem.waStatus !== 'sent' && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={retryingId === rem.id}
                          onClick={async () => {
                            setRetryingId(rem.id);
                            try {
                              await onRetryWa(rem.id);
                            } finally {
                              setRetryingId(null);
                            }
                          }}
                        >
                          {retryingId === rem.id ? 'Mengirim...' : 'Kirim WA'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => onMarkReminderDone(rem.id)}
                      >
                        Selesai
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="notif-section-block">
            <div className="notif-section-label">Riwayat Notifikasi ({filteredHistory.length})</div>
            {filteredHistory.length === 0 ? (
              <div className="notif-empty">
                Belum ada riwayat notifikasi di kategori ini. Notifikasi pengingat, WhatsApp,
                perangkat baru, dan info update akan tercatat otomatis di sini.
              </div>
            ) : (
              filteredHistory.map((item) => (
                <div
                  key={item.id}
                  className={`notif-item ${!item.read ? 'is-unread' : ''}`}
                  onClick={() => {
                    if (!item.read) onMarkOneRead(item.id);
                  }}
                >
                  <div className="notif-item-main">
                    <div className="notif-item-title-row">
                      {!item.read && <span className="notif-unread-dot" aria-label="Belum dibaca" />}
                      <strong>{item.title}</strong>
                      <span className="account-sub">{formatRelTime(item.createdAt)}</span>
                    </div>
                    <p>{item.body}</p>
                  </div>
                  {item.meta?.action === 'updates' && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        onClose();
                        onOpenUpdates();
                      }}
                    >
                      Buka
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
