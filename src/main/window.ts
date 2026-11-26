import { BrowserWindow } from 'electron';
import { join } from 'node:path';
import { is } from '@electron-toolkit/utils';
import icon from '../../resources/icon.png?asset&asarUnpack';
import { writeLog } from './logger';
import { loadWindowState, trackWindowState } from './window-state';

const WINDOW_DEFAULTS = {
  width: 1280,
  height: 800,
  minWidth: 960,
  minHeight: 600,
} as const;

export interface CreateMainWindowOptions {
  devUrl?: string;
  rendererEntry: string;
}

export function createMainWindow(options: CreateMainWindowOptions): BrowserWindow {
  const initialState = loadWindowState(WINDOW_DEFAULTS);

  const win = new BrowserWindow({
    width: initialState.width,
    height: initialState.height,
    ...(initialState.x !== undefined && initialState.y !== undefined
      ? { x: initialState.x, y: initialState.y }
      : {}),
    minWidth: WINDOW_DEFAULTS.minWidth,
    minHeight: WINDOW_DEFAULTS.minHeight,
    // width/height 默认算窗口外框，而 rem.ts 读的是 innerWidth，
    // 按内容尺寸设定才能保证 1280 宽时根字号真的是 16px
    useContentSize: true,
    show: false,
    backgroundColor: '#ffffff',
    autoHideMenuBar: true,
    title: import.meta.env.VITE_APP_TITLE,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      devTools: is.dev,
    },
  });

  trackWindowState(win, initialState);

  win.once('ready-to-show', () => {
    if (initialState.isMaximized) {
      win.maximize();
    }
    win.show();
  });

  win.webContents.on('render-process-gone', (_event, details) => {
    writeLog(
      'main',
      `[render-process-gone] reason=${details.reason}, exitCode=${details.exitCode}`,
    );
  });

  win.on('unresponsive', () => {
    writeLog('main', '[unresponsive] main window became unresponsive');
  });

  if (is.dev && options.devUrl) {
    void win.loadURL(options.devUrl);
  } else {
    void win.loadFile(options.rendererEntry);
  }

  return win;
}
