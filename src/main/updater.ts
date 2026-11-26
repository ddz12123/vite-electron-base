import { app, BrowserWindow, Notification } from 'electron';
import { autoUpdater } from 'electron-updater';
import type { UpdaterStatus } from '@shared/app';
import { IPC_CHANNELS } from '@shared/channels';
import { formatError } from '@shared/error';
import { writeLog } from './logger';

/**
 * 自动更新（electron-updater）
 * - 更新源由 electron-builder.config.mjs 的 publish 配置决定；仅 generic 模式支持通过 VITE_UPDATE_URL 运行时覆盖
 * - 默认只在打包后启用；VITE_AUTO_UPDATE_DEV=true 时开发环境改用 dev-app-update.yml 调试
 */
export interface AutoUpdaterOptions {
  enabled: boolean;
  provider?: string;
  feedUrl?: string;
  devEnabled?: boolean;
}

let updaterEnabled = false;
let updateDownloaded = false;
let isChecking = false;

const log = (detail: string): void => writeLog('updater', detail);

const logError = (cause: unknown): void => {
  log(formatError(cause));
};

const broadcastStatus = (payload: UpdaterStatus): void => {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) {
      win.webContents.send(IPC_CHANNELS.updaterStatus, payload);
    }
  }
};

export function setupAutoUpdater(options: AutoUpdaterOptions): void {
  if (!options.enabled) {
    broadcastStatus({ status: 'disabled' });
    return;
  }

  if (!app.isPackaged) {
    if (!options.devEnabled) return;
    autoUpdater.forceDevUpdateConfig = true;
  }

  // GitHub Provider 或 dev-app-update.yml 调试时不能被残留的 VITE_UPDATE_URL 静默覆盖成 generic
  if (app.isPackaged && options.provider === 'generic' && options.feedUrl) {
    autoUpdater.setFeedURL({
      provider: 'generic',
      url: options.feedUrl.endsWith('/') ? options.feedUrl : `${options.feedUrl}/`,
    });
  }

  updaterEnabled = true;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    isChecking = true;
    broadcastStatus({ status: 'checking' });
  });

  autoUpdater.on('update-available', (info) => {
    isChecking = false;
    broadcastStatus({ status: 'available', version: info.version });
  });

  autoUpdater.on('update-not-available', (info) => {
    isChecking = false;
    broadcastStatus({ status: 'not-available', version: info.version });
  });

  autoUpdater.on('download-progress', (progress) => {
    broadcastStatus({ status: 'downloading', percent: Math.round(progress.percent) });
  });

  autoUpdater.on('error', (cause) => {
    isChecking = false;
    logError(cause);
    broadcastStatus({
      status: 'error',
      message: cause instanceof Error ? cause.message : String(cause),
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    isChecking = false;
    updateDownloaded = true;
    log(`update ${info.version} downloaded`);
    broadcastStatus({ status: 'downloaded', version: info.version });

    if (!Notification.isSupported()) return;
    const notification = new Notification({
      title: '更新已下载',
      body: `${app.getName()} ${info.version} 已就绪，点击通知可立即重启安装，或退出应用时自动完成安装。`,
    });
    notification.on('click', () => {
      autoUpdater.quitAndInstall();
    });
    notification.show();
  });

  void autoUpdater.checkForUpdates().catch(logError);
}

export const checkForUpdatesManual = async (): Promise<boolean> => {
  if (!updaterEnabled) return false;
  if (isChecking) return true;
  await autoUpdater.checkForUpdates();
  return true;
};

export const installUpdateNow = (): void => {
  if (!updaterEnabled || !updateDownloaded) return;
  autoUpdater.quitAndInstall();
};
