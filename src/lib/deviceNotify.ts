import { Capacitor, registerPlugin } from '@capacitor/core';
import type { NotificationSoundId } from '../types/workspace';
import { playNotificationSound } from './soundEngine';

export type DeviceNotifPermission =
  | 'granted'
  | 'denied'
  | 'default'
  | 'needs_apk_update'
  | 'unsupported';

interface JilidNotifyNativePlugin {
  checkPermission(): Promise<{ permission: 'granted' | 'denied' | 'default' }>;
  requestPermission(): Promise<{ permission: 'granted' | 'denied' | 'default' }>;
  showNotification(options: {
    title: string;
    body: string;
    id?: string;
    sound?: NotificationSoundId;
  }): Promise<{ shown: boolean }>;
  scheduleReminder(options: {
    id: string;
    title: string;
    body: string;
    triggerAt: number;
    sound?: NotificationSoundId;
  }): Promise<{ scheduled: boolean }>;
  cancelReminder(options: { id: string }): Promise<{ cancelled: boolean }>;
}

const JilidNotify = registerPlugin<JilidNotifyNativePlugin>('JilidNotify');

export function isAndroidNativeNotifyAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('JilidNotify');
}

export async function checkDeviceNotificationPermission(): Promise<DeviceNotifPermission> {
  if (isAndroidNativeNotifyAvailable()) {
    try {
      const res = await JilidNotify.checkPermission();
      return res.permission || 'default';
    } catch {
      return 'default';
    }
  }
  if (Capacitor.isNativePlatform()) {
    return 'needs_apk_update';
  }
  if (typeof Notification !== 'undefined') {
    return Notification.permission as DeviceNotifPermission;
  }
  return 'unsupported';
}

export async function requestDeviceNotificationPermission(): Promise<DeviceNotifPermission> {
  if (isAndroidNativeNotifyAvailable()) {
    try {
      const res = await JilidNotify.requestPermission();
      return res.permission || 'denied';
    } catch {
      return 'denied';
    }
  }
  if (Capacitor.isNativePlatform()) {
    return 'needs_apk_update';
  }
  if (typeof Notification !== 'undefined') {
    try {
      const perm = await Notification.requestPermission();
      return perm as DeviceNotifPermission;
    } catch {
      return 'denied';
    }
  }
  return 'unsupported';
}

export async function sendDeviceNotification(
  title: string,
  body: string,
  id?: string,
  sound: NotificationSoundId = 'signature'
): Promise<boolean> {
  if (isAndroidNativeNotifyAvailable()) {
    try {
      await JilidNotify.showNotification({ title, body, id, sound });
      return true;
    } catch {
      return false;
    }
  }

  void playNotificationSound(sound);

  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(title, { body, icon: '/icon-192.png' });
      return true;
    } catch {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        try {
          const reg = await navigator.serviceWorker.ready;
          await reg.showNotification(title, { body, icon: '/icon-192.png' });
          return true;
        } catch {
          return false;
        }
      }
    }
  }

  return false;
}

export async function scheduleDeviceReminderNotification(
  id: string,
  title: string,
  body: string,
  dueAt: number,
  sound: NotificationSoundId = 'signature'
): Promise<void> {
  if (!isAndroidNativeNotifyAvailable()) return;
  try {
    await JilidNotify.scheduleReminder({ id, title, body, triggerAt: dueAt, sound });
  } catch {
    // Ignore native scheduling failure on restricted background policy.
  }
}

export async function cancelDeviceReminderNotification(id: string): Promise<void> {
  if (!isAndroidNativeNotifyAvailable()) return;
  try {
    await JilidNotify.cancelReminder({ id });
  } catch {
    // Ignore cancel failure.
  }
}
