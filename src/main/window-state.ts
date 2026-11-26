import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { app, BrowserWindow, screen } from 'electron';

export interface WindowBounds {
  x?: number;
  y?: number;
  width: number;
  height: number;
}

export interface WindowState extends WindowBounds {
  isMaximized: boolean;
}

export interface DisplayWorkArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WindowDefaults {
  width: number;
  height: number;
  minWidth: number;
  minHeight: number;
}

const SAVE_DEBOUNCE_MS = 300;

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const isVisibleOnDisplays = (
  x: number,
  y: number,
  width: number,
  height: number,
  displays: DisplayWorkArea[],
): boolean => {
  if (displays.length === 0) return false;
  const minOverlapX = Math.min(100, width);
  const minOverlapY = Math.min(50, height);

  return displays.some((area) => {
    const overlapX = Math.min(x + width, area.x + area.width) - Math.max(x, area.x);
    const overlapY = Math.min(y + height, area.y + area.height) - Math.max(y, area.y);
    return overlapX >= minOverlapX && overlapY >= minOverlapY;
  });
};

/**
 * 结合默认值与当前显示器工作区解析安全的初始窗口边界；
 * 外接显示器拔掉导致坐标落出可视范围时丢弃 x/y，让 Electron 居中回落到主屏
 */
export const resolveWindowBounds = (
  saved: Partial<WindowState> | null | undefined,
  defaults: WindowDefaults,
  displays: DisplayWorkArea[],
): WindowState => {
  const rawWidth =
    isFiniteNumber(saved?.width) && saved.width > 0 ? Math.round(saved.width) : defaults.width;
  const rawHeight =
    isFiniteNumber(saved?.height) && saved.height > 0 ? Math.round(saved.height) : defaults.height;
  const width = Math.max(rawWidth, defaults.minWidth);
  const height = Math.max(rawHeight, defaults.minHeight);
  const isMaximized = Boolean(saved?.isMaximized);

  if (
    isFiniteNumber(saved?.x) &&
    isFiniteNumber(saved?.y) &&
    isVisibleOnDisplays(Math.round(saved.x), Math.round(saved.y), width, height, displays)
  ) {
    return {
      x: Math.round(saved.x),
      y: Math.round(saved.y),
      width,
      height,
      isMaximized,
    };
  }

  return { width, height, isMaximized };
};

const getStateFilePath = (): string => join(app.getPath('userData'), 'window-state.json');

export const loadWindowState = (defaults: WindowDefaults): WindowState => {
  let parsed: Partial<WindowState> | null = null;
  try {
    const filePath = getStateFilePath();
    if (existsSync(filePath)) {
      parsed = JSON.parse(readFileSync(filePath, 'utf8')) as Partial<WindowState>;
    }
  } catch {
    parsed = null;
  }

  const displays = screen.getAllDisplays().map((display) => display.workArea);
  return resolveWindowBounds(parsed, defaults, displays);
};

export const trackWindowState = (win: BrowserWindow, initialState: WindowState): void => {
  let state: WindowState = { ...initialState };
  let saveTimer: ReturnType<typeof setTimeout> | null = null;

  const captureBounds = (): void => {
    if (win.isDestroyed()) return;
    const isMaximized = win.isMaximized();
    state.isMaximized = isMaximized;

    if (!isMaximized && !win.isMinimized() && !win.isFullScreen()) {
      const content = win.getContentBounds();
      const outer = win.getBounds();
      state = {
        x: outer.x,
        y: outer.y,
        width: content.width,
        height: content.height,
        isMaximized: false,
      };
    }
  };

  const persist = (): void => {
    try {
      const filePath = getStateFilePath();
      mkdirSync(dirname(filePath), { recursive: true });
      writeFileSync(filePath, JSON.stringify(state), 'utf8');
    } catch {
      // 窗口状态保存失败不影响主流程
    }
  };

  const scheduleSave = (): void => {
    captureBounds();
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      persist();
    }, SAVE_DEBOUNCE_MS);
  };

  win.on('resize', scheduleSave);
  win.on('move', scheduleSave);
  win.on('close', () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    captureBounds();
    persist();
  });
  win.on('closed', () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
  });
};
