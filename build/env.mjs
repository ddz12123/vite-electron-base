import { loadEnv } from 'vite';

/**
 * 应用级环境变量的唯一默认值来源。
 * electron.vite.config.ts（dev/build）与 electron-builder.config.mjs（打包）共用，
 * 业务代码直接读 import.meta.env，不再各自写兜底值
 */
export const ENV_DEFAULTS = {
  VITE_APP_ID: 'com.electron.app',
  VITE_APP_TITLE: 'ViteElectronBase',
  VITE_APP_EXECUTABLE_NAME: 'vite-electron-base',
  VITE_API_BASE_URL: '/api',
  VITE_CSP_CONNECT_SRC: '',
  VITE_AUTO_UPDATE_ENABLED: 'false',
  VITE_AUTO_UPDATE_DEV: 'false',
  VITE_AUTO_UPDATE_PROVIDER: 'generic',
  VITE_UPDATE_URL: '',
  VITE_UPDATE_GITHUB_OWNER: '',
  VITE_UPDATE_GITHUB_REPO: '',
  VITE_NSIS_GUID: '',
};

/**
 * 从 URL 中提取 HTTP(S) origin（供 CSP connect-src 自动派生使用）；
 * 相对路径（如 `/api`）或非法 URL 返回空字符串
 * @param {string} rawUrl
 * @returns {string}
 */
export const extractOrigin = (rawUrl) => {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return '';

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.origin : '';
  } catch {
    return '';
  }
};

/**
 * 合并 VITE_API_BASE_URL 的 origin 与 VITE_CSP_CONNECT_SRC 中的额外来源，去重保序
 * @param {string} apiBaseUrl
 * @param {string} extraConnectSrc
 * @returns {string}
 */
export const buildCspConnectSrc = (apiBaseUrl, extraConnectSrc = '') => {
  const sources = [];
  const seen = new Set();

  const add = (token) => {
    if (!token || seen.has(token)) return;
    seen.add(token);
    sources.push(token);
  };

  add(extractOrigin(apiBaseUrl));
  for (const token of extraConnectSrc.split(/\s+/)) {
    add(token.trim());
  }

  return sources.join(' ');
};

/**
 * 按 Vite 规则加载：.env < .env.local < .env.[mode] < .env.[mode].local < process.env，
 * 空值回落到 ENV_DEFAULTS
 * @param {string} mode
 * @returns {typeof ENV_DEFAULTS}
 */
export const loadAppEnv = (mode) => {
  const loaded = loadEnv(mode, process.cwd(), 'VITE_');
  return Object.fromEntries(
    Object.entries(ENV_DEFAULTS).map(([key, fallback]) => [key, loaded[key]?.trim() || fallback]),
  );
};
