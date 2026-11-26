import { appendFileSync, existsSync, mkdirSync, renameSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';
import { formatError } from '@shared/error';

const MAX_LOG_FILE_SIZE = 5 * 1024 * 1024;
let mainErrorHandlersRegistered = false;

export const getLogDir = (): string => app.getPath('logs');

const rotateLogIfNeeded = (logDir: string, name: string): void => {
  const logPath = join(logDir, `${name}.log`);
  if (!existsSync(logPath)) return;
  if (statSync(logPath).size < MAX_LOG_FILE_SIZE) return;
  renameSync(logPath, join(logDir, `${name}.old.log`));
};

/**
 * 统一日志落地：追加写入系统日志目录（app.getPath('logs')）下的 <name>.log，单文件超过 5MB 自动轮转为 <name>.old.log。
 * 生产构建会 drop 掉所有 console.* 调用，打包后的 Windows 又没有 stderr，
 * 异常痕迹只有落到日志文件才能排查；写文件失败不能反过来影响调用方流程
 */
export const writeLog = (name: string, detail: string): void => {
  try {
    process.stderr.write(`[${name}] ${detail}\n`);
  } catch {
    // 脱离终端运行的 GUI 进程在部分系统上写 stderr 可能触发 EPIPE/EBADF，忽略即可
  }

  try {
    const logDir = getLogDir();
    mkdirSync(logDir, { recursive: true });
    rotateLogIfNeeded(logDir, name);
    appendFileSync(
      join(logDir, `${name}.log`),
      `[${new Date().toISOString()}] ${detail}\n`,
      'utf8',
    );
  } catch {
    // 日志落地失败时静默，调用方（更新流程、IPC handler）不能被日志拖垮
  }
};

/**
 * 主进程未捕获异常与未处理 Promise 拒绝兜底，写入 main.log（幂等，重复调用仅注册一次）
 */
export const registerMainErrorHandlers = (): void => {
  if (mainErrorHandlersRegistered) return;
  mainErrorHandlersRegistered = true;

  process.on('uncaughtException', (error) => {
    writeLog('main', `[uncaughtException] ${formatError(error)}`);
  });

  process.on('unhandledRejection', (reason) => {
    writeLog('main', `[unhandledRejection] ${formatError(reason)}`);
  });
};
