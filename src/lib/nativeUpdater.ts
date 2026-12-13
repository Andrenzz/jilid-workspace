import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { AppVersionInfo } from '../types/workspace';
import { CLIENT_APP_VERSION, CLIENT_BUILD_NUMBER, compareSemver } from './appVersion';

export interface UpdateDownloadProgress {
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
}

export interface InstalledNativeInfo {
  platform: 'android' | 'electron' | 'web';
  versionName: string;
  versionCode: number;
  canInstall: boolean;
}

interface JilidUpdaterNativePlugin {
  getAppInfo(): Promise<{
    versionName: string;
    versionCode: number;
    canRequestPackageInstalls: boolean;
  }>;
  downloadAndInstallApk(options: {
    url: string;
  }): Promise<{ status: 'installing' | 'permission_required'; message?: string }>;
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (progress: UpdateDownloadProgress) => void
  ): Promise<PluginListenerHandle>;
}

interface ElectronBridge {
  runtime?: string;
  getAppVersion?: () => Promise<string>;
  downloadAndInstallUpdate?: (
    url: string
  ) => Promise<{ status: 'installing' | 'permission_required'; message?: string }>;
  onUpdateProgress?: (cb: (p: UpdateDownloadProgress) => void) => () => void;
}

const JilidUpdater = registerPlugin<JilidUpdaterNativePlugin>('JilidUpdater');

function getElectronBridge(): ElectronBridge | null {
  if (typeof window === 'undefined') return null;
  const bridge = (window as unknown as { jilidPlatform?: ElectronBridge }).jilidPlatform;
  if (!bridge || bridge.runtime !== 'electron') return null;
  return bridge;
}

export function isAndroidNativeUpdaterAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('JilidUpdater');
}

export function isElectronNativeUpdaterAvailable(): boolean {
  const bridge = getElectronBridge();
  return Boolean(bridge && typeof bridge.downloadAndInstallUpdate === 'function');
}

export async function getInstalledNativeInfo(): Promise<InstalledNativeInfo> {
  if (isAndroidNativeUpdaterAvailable()) {
    try {
      const info = await JilidUpdater.getAppInfo();
      return {
        platform: 'android',
        versionName: info.versionName || CLIENT_APP_VERSION,
        versionCode: Number(info.versionCode) || 0,
        canInstall: Boolean(info.canRequestPackageInstalls),
      };
    } catch {
      return {
        platform: 'android',
        versionName: CLIENT_APP_VERSION,
        versionCode: 0,
        canInstall: true,
      };
    }
  }

  if (Capacitor.isNativePlatform()) {
    return {
      platform: 'android',
      versionName: '1.5.x',
      versionCode: 11,
      canInstall: false,
    };
  }

  const bridge = getElectronBridge();
  if (bridge && typeof bridge.getAppVersion === 'function') {
    try {
      const ver = await bridge.getAppVersion();
      return {
        platform: 'electron',
        versionName: ver || CLIENT_APP_VERSION,
        versionCode: 0,
        canInstall: true,
      };
    } catch {
      return {
        platform: 'electron',
        versionName: CLIENT_APP_VERSION,
        versionCode: 0,
        canInstall: true,
      };
    }
  }

  return {
    platform: 'web',
    versionName: CLIENT_APP_VERSION,
    versionCode: CLIENT_BUILD_NUMBER,
    canInstall: true,
  };
}

export function needsNativeBinaryUpdate(
  remote: AppVersionInfo | null,
  installed: InstalledNativeInfo
): boolean {
  if (!remote || installed.platform === 'web') return false;

  if (installed.platform === 'android') {
    const targetBuild = Number(remote.nativeApkBuild || remote.buildNumber || 0);
    if (installed.versionCode > 0 && targetBuild > 0) {
      return targetBuild > installed.versionCode;
    }
    return compareSemver(remote.version, installed.versionName) > 0;
  }

  return compareSemver(remote.version, installed.versionName) > 0;
}

export async function startNativeInAppUpdate(
  remote: AppVersionInfo,
  onProgress: (progress: UpdateDownloadProgress) => void
): Promise<{ status: 'installing' | 'permission_required'; message?: string }> {
  if (isAndroidNativeUpdaterAvailable()) {
    if (!remote.apkUrl) {
      throw new Error('Tautan rilis APK belum tersedia di server.');
    }
    const handle = await JilidUpdater.addListener('downloadProgress', onProgress);
    try {
      return await JilidUpdater.downloadAndInstallApk({ url: remote.apkUrl });
    } finally {
      await handle.remove().catch(() => {});
    }
  }

  const bridge = getElectronBridge();
  if (bridge && typeof bridge.downloadAndInstallUpdate === 'function') {
    if (!remote.desktopUrl) {
      throw new Error('Tautan installer Windows belum tersedia di server.');
    }
    const unsub = bridge.onUpdateProgress ? bridge.onUpdateProgress(onProgress) : () => {};
    try {
      return await bridge.downloadAndInstallUpdate(remote.desktopUrl);
    } finally {
      unsub();
    }
  }

  throw new Error('Pembaruan native hanya tersedia di aplikasi Android APK dan Windows Desktop.');
}
