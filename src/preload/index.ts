import { contextBridge, ipcRenderer } from 'electron';
import type { IpcRendererEvent } from 'electron';
import type { AppApi, UpdaterStatus } from '@shared/app';
import { IPC_CHANNELS } from '@shared/channels';

// 只暴露白名单方法，不把 ipcRenderer 交给渲染进程：
// 否则渲染进程可以调用任意通道，主进程侧的 IPC 设计就形同虚设
const api: AppApi = {
  getInfo: () => ipcRenderer.invoke(IPC_CHANNELS.getAppInfo),
  openExternal: (url) => ipcRenderer.invoke(IPC_CHANNELS.openExternal, url),
  appendLog: (detail) => ipcRenderer.invoke(IPC_CHANNELS.appendLog, detail),
  openLogsDir: () => ipcRenderer.invoke(IPC_CHANNELS.openLogsDir),
  checkForUpdates: () => ipcRenderer.invoke(IPC_CHANNELS.updaterCheck),
  installUpdate: () => ipcRenderer.invoke(IPC_CHANNELS.updaterInstall),
  onUpdaterStatus: (listener) => {
    const wrapped = (_event: IpcRendererEvent, payload: UpdaterStatus): void => {
      listener(payload);
    };
    ipcRenderer.on(IPC_CHANNELS.updaterStatus, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.updaterStatus, wrapped);
    };
  },
};

// 主窗口固定开启 contextIsolation，不保留挂到 globalThis 的降级分支
contextBridge.exposeInMainWorld('api', api);
