export interface AppInfo {
  name: string;
  version: string;
  electronVersion: string;
  chromeVersion: string;
  nodeVersion: string;
  platform: string;
  arch: string;
  isPackaged: boolean;
}

export type UpdaterStatus =
  | { status: 'disabled' }
  | { status: 'checking' }
  | { status: 'available'; version: string }
  | { status: 'not-available'; version: string }
  | { status: 'downloading'; percent: number }
  | { status: 'downloaded'; version: string }
  | { status: 'error'; message: string };

export interface AppApi {
  getInfo(): Promise<AppInfo>;
  openExternal(url: string): Promise<void>;
  /** 生产环境渲染进程错误上报，主进程追加写入系统日志目录下的 renderer.log */
  appendLog(detail: string): Promise<void>;
  /** 打开系统日志目录，便于用户/开发排查线上问题 */
  openLogsDir(): Promise<void>;
  /** 手动触发更新检查；若未启用自动更新则返回 false */
  checkForUpdates(): Promise<boolean>;
  /** 在更新包已下载完成后立即重启并安装 */
  installUpdate(): Promise<void>;
  /** 监听主进程推送的自动更新状态，返回取消订阅函数 */
  onUpdaterStatus(listener: (payload: UpdaterStatus) => void): () => void;
}
