import { describe, expect, it } from 'vitest';
import { resolveWindowBounds } from './window-state';

const defaults = { width: 1280, height: 800, minWidth: 960, minHeight: 600 };
const primaryDisplay = [{ x: 0, y: 0, width: 1920, height: 1040 }];

describe('resolveWindowBounds', () => {
  it('无历史记录时返回默认尺寸且不强制坐标（由 Electron 居中）', () => {
    expect(resolveWindowBounds(null, defaults, primaryDisplay)).toEqual({
      width: 1280,
      height: 800,
      isMaximized: false,
    });
  });

  it('尺寸小于最小值时会被夹紧到 minWidth / minHeight', () => {
    expect(
      resolveWindowBounds({ x: 100, y: 100, width: 400, height: 300 }, defaults, primaryDisplay),
    ).toEqual({
      x: 100,
      y: 100,
      width: 960,
      height: 600,
      isMaximized: false,
    });
  });

  it('保存的坐标位于当前屏幕可见区域内时原样恢复并保留最大化状态', () => {
    expect(
      resolveWindowBounds(
        { x: 200, y: 120, width: 1440, height: 900, isMaximized: true },
        defaults,
        primaryDisplay,
      ),
    ).toEqual({
      x: 200,
      y: 120,
      width: 1440,
      height: 900,
      isMaximized: true,
    });
  });

  it('外接显示器拔掉导致坐标落到可视范围外时丢弃 x/y 回落主屏居中', () => {
    expect(
      resolveWindowBounds(
        { x: 2560, y: 100, width: 1280, height: 800, isMaximized: false },
        defaults,
        primaryDisplay,
      ),
    ).toEqual({
      width: 1280,
      height: 800,
      isMaximized: false,
    });
  });
});
