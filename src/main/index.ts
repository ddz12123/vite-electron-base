import { app, BrowserWindow } from 'electron';
import { join } from 'node:path';
import { electronApp, optimizer, is } from '@electron-toolkit/utils';
import { registerIpcHandlers } from './ipc';
import { registerMainErrorHandlers } from './logger';
import { registerSecurityHandlers } from './security';
import { setupAutoUpdater } from './updater';
import { createMainWindow } from './window';

const isTrue = (value: string | undefined): boolean => value?.trim().toLowerCase() === 'true';

const RENDERER_ENTRY = join(__dirname, '../renderer/index.html');
const DEV_URL = process.env['ELECTRON_RENDERER_URL'];
const securityOptions = {
  isDev: is.dev,
  devUrl: DEV_URL,
  appEntryPath: RENDERER_ENTRY,
};

let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  mainWindow = createMainWindow({
    devUrl: DEV_URL,
    rendererEntry: RENDERER_ENTRY,
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  registerMainErrorHandlers();

  app.on('second-instance', () => {
    if (!mainWindow) {
      if (app.isReady()) createWindow();
      return;
    }

    if (mainWindow.isMinimized()) mainWindow.restore();
    if (!mainWindow.isVisible()) mainWindow.show();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    // 直接读取 import.meta.env.VITE_* 保证 Vite define 按进程裁剪生效，不整包引用 import.meta.env
    electronApp.setAppUserModelId(import.meta.env.VITE_APP_ID);

    app.on('browser-window-created', (_, window) => {
      optimizer.watchWindowShortcuts(window);
    });

    registerSecurityHandlers(securityOptions);
    registerIpcHandlers(securityOptions);
    setupAutoUpdater({
      enabled: isTrue(import.meta.env.VITE_AUTO_UPDATE_ENABLED),
      provider: import.meta.env.VITE_AUTO_UPDATE_PROVIDER?.trim().toLowerCase(),
      feedUrl: import.meta.env.VITE_UPDATE_URL?.trim(),
      devEnabled: isTrue(import.meta.env.VITE_AUTO_UPDATE_DEV),
    });
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
