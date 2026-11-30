# vite-electron-base

基于 Electron + Vue 3 + TypeScript 的开箱即用桌面应用脚手架模板。

## 技术栈

- **Electron** — 跨平台桌面应用框架
- **Vue 3** — 前端框架（Composition API）
- **TypeScript** — 类型安全
- **Vite** — 构建工具（electron-vite 6）
- **Element Plus** — UI 组件库
- **Pinia** — 状态管理（支持持久化）
- **Vue Router** — 路由管理
- **Tailwind CSS** — 原子化 CSS（v4）
- **postcss-pxtorem** — 基于 rem 的尺寸适配方案

## 推荐开发环境

- [VSCode](https://code.visualstudio.com/) + [ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint) + [Prettier](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode) + [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar)

## 新项目初始化（脚手架使用）

克隆或基于模板新建仓库后，先安装依赖并运行初始化脚本：

配置加速下载镜像

```shell
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
```

```bash
pnpm install
pnpm run init
```

脚本会交互式更新 `package.json`（含重置版本号为 `0.1.0`）、`build/env.mjs`、`.env.example`、`dev-app-update.yml` 及本文件标题（也支持传入 `--name`、`--title`、`--app-id`、`--executable-name`、`--api-url`、`--yes` 非交互执行）。

初始化后的收尾检查清单：

1. 替换应用图标：`build/icon.ico`、`build/icon.icns`、`build/icon.png` 以及运行时图标 `resources/icon.png`。
2. 调整主题主色：修改 `src/renderer/src/styles/_variables.scss` 中的 `$primary-color`。
3. 配置后端接口：在 `.env.development` / `.env.production`（或本机 `.env.*.local`）中配置 `VITE_API_BASE_URL`。
4. 启动开发：`pnpm dev`；确认无误后可按需删除 `scripts/init.mjs` 与 `package.json` 中的 `init` 脚本。

## 项目结构

```text
├── scripts/
│   └── init.mjs           # 新项目一键初始化脚本
├── src/
│   ├── main/              # 主进程
│   │   ├── index.ts        # 应用生命周期与单实例锁
│   │   ├── window.ts       # 主窗口创建与异常监听
│   │   ├── window-state.ts # 窗口尺寸/位置记忆与多屏安全校验
│   │   ├── ipc.ts          # IPC handler 注册（含 sender 来源校验）
│   │   ├── security.ts     # 导航、外链与权限安全规则
│   │   ├── logger.ts       # 主进程异常兜底与日志轮转落盘
│   │   └── updater.ts      # 自动更新与状态推送
│   ├── preload/           # 预加载脚本
│   │   ├── index.ts        # 类型化 renderer API
│   │   └── index.d.ts
│   ├── shared/             # 主进程、preload、renderer 共享契约
│   │   ├── app.ts
│   │   ├── channels.ts
│   │   └── error.ts
│   └── renderer/          # 渲染进程
│       └── src/
│           ├── components/# 公共组件
│           ├── composables# 组合式函数
│           ├── constant/  # 常量（路由名、存储键）
│           ├── router/    # 路由
│           ├── store/     # Pinia 状态管理
│           ├── styles/    # 全局样式
│           ├── types/     # 类型定义（自动生成，已入库）
│           ├── utils/     # 工具函数（请求、鉴权、错误上报、rem）
│           ├── views/     # 页面组件
│           ├── App.vue
│           └── main.ts
├── resources/             # 运行时资源（默认随 asarUnpack 解包）
├── build/                 # 构建与打包资源（图标、NSIS、env 工具）
├── electron.vite.config.ts
├── electron-builder.config.mjs
├── vitest.config.mts
└── package.json
```

## 架构约定

- **依赖分层**：主进程运行时依赖（如 `electron-updater`、原生模块 `better-sqlite3` 等）放入 `dependencies`；渲染进程库（`vue`、`element-plus`、`axios`、`pinia` 等）放入 `devDependencies`，由 Vite 打包进 `out/renderer`，避免将前端包打进 `app.asar/node_modules`。
- **进程边界**：主进程能力集中在 `main/`，窗口创建与状态记忆拆在 `window.ts` / `window-state.ts`。renderer 不直接导入 Electron，只通过 preload 暴露的类型化 `window.api` 调用原生能力；主进程 IPC 通过 `isTrustedIpcSender` 校验调用来源。
- **跨进程共享**：IPC channel 和共享类型统一放在 `src/shared/`，三个环境都用 `@shared/` 别名引用。
- **组件与自动类型**：业务组件一律显式 `import`（`components/` 不参与自动注册），只有 Element Plus 组件由解析器按需引入。`src/renderer/src/types/components.d.ts` 已入库，新增用到的 Element Plus 组件后跑一次 `pnpm dev` 会自动更新该文件，记得一并提交以保证 `pnpm typecheck` 通过。
- **路由与鉴权**：路由使用 `meta.title` 管理窗口标题；需要登录的页面标 `meta.requiresAuth`，路由守卫会校验本地 token，未注册登录路由时重定向回首页。路由名统一从 `constant/route.ts` 的 `ROUTE_NAMES` 引用。如需持久化敏感凭证（如刷新令牌），建议在主进程使用 Electron `safeStorage` 加密并通过 IPC 读写，避免明文存放在 `localStorage`。
- **HTTP 请求**：`utils/request.ts` 封装了统一响应解包、结构化 `HttpError`（保留 `status` / `code` / `data`）、`Bearer ` 前缀拼接（可在 `TOKEN_PREFIX` 调整）、并发 401 防重入跳转、`rawResponse` 完整响应模式，并保留 `AbortController` 取消语义（可用 `isRequestCanceled(err)` 判断）。
- **错误兜底与日志**：
  - 主进程 `uncaughtException` / `unhandledRejection` 与窗口崩溃（`render-process-gone` / `unresponsive`）写入 `main.log`；
  - 渲染进程生产环境错误（Vue `errorHandler`、`window.error`、`unhandledrejection`）经 `window.api.appendLog` 写入 `renderer.log`；
  - 自动更新日志写入 `updater.log`。
  - 所有日志统一落在 `app.getPath('logs')`，单文件超过 5MB 自动轮转为 `<name>.old.log`，应用内可调用 `window.api.openLogsDir()` 一键打开日志目录。

## 环境变量配置

| 变量                        | 说明                    | 示例                           |
| --------------------------- | ----------------------- | ------------------------------ |
| `VITE_APP_ID`               | 应用唯一标识            | `com.electron.app`             |
| `VITE_APP_TITLE`            | 应用显示名称（可中文）  | `ViteElectronBase`             |
| `VITE_APP_EXECUTABLE_NAME`  | 可执行文件名（英文）    | `vite-electron-base`           |
| `VITE_API_BASE_URL`         | API 接口地址            | `http://localhost:3000/api`    |
| `VITE_CSP_CONNECT_SRC`      | CSP 额外允许的来源      | `ws://localhost:*`             |
| `VITE_AUTO_UPDATE_ENABLED`  | 是否启用自动更新        | `false`                        |
| `VITE_AUTO_UPDATE_DEV`      | 开发环境调试自动更新    | `false`                        |
| `VITE_AUTO_UPDATE_PROVIDER` | 更新发布方式            | `github` / `generic`           |
| `VITE_UPDATE_URL`           | Generic 更新地址        | `https://updates.example.com/` |
| `VITE_UPDATE_GITHUB_OWNER`  | GitHub 仓库所有者       | `your-org`                     |
| `VITE_UPDATE_GITHUB_REPO`   | GitHub 仓库名           | `your-app`                     |
| `VITE_NSIS_GUID`            | 固定安装包 GUID（可选） | `f8941786-...`                 |

环境文件分工：

- `.env.example` — 全部变量的示例模板，可复制为 `.env` 修改应用身份（`VITE_APP_ID` / `VITE_APP_TITLE` / `VITE_APP_EXECUTABLE_NAME`）与全局配置
- `.env.development` — 开发环境差异项（API 地址、本地 WS/CORS 来源、dev 更新调试开关），不覆盖应用身份
- `.env.production` — 生产环境差异项（生产 API 地址与额外 CSP 来源），不覆盖应用身份
- `.env.local` / `.env.[mode].local` — 本机覆盖（已加入 `.gitignore`）

dev、构建、打包三处统一通过 `build/env.mjs` 加载，优先级为 `process.env` > `.env.[mode].local` > `.env.[mode]` > `.env.local` > `.env`；未配置的变量回落到 `ENV_DEFAULTS`。构建时会自动提取 `VITE_API_BASE_URL` 的 origin 合并进 `index.html` 的 CSP `connect-src`，无需重复填写（打包生产环境时若 `VITE_API_BASE_URL` 仍为相对路径如 `/api`，`electron-vite build` 会发出警告，因为在 `file://` 协议下无法请求相对接口）。

自动更新默认关闭，仅当 `VITE_AUTO_UPDATE_ENABLED=true` 时打包配置才会生成 `publish` 并启用更新检查；详细发布与 CI 配置见 [`docs/ci.md`](docs/ci.md)。下载完成后会弹系统通知（点击通知可立即重启安装），也可通过 `window.api.checkForUpdates()` / `installUpdate()` / `onUpdaterStatus()` 接入自定义更新 UI。

## 尺寸适配

`postcss-pxtorem` 把项目内与 Element Plus 的 px 统一转成 rem（`rootValue: 16`；`minPixelValue: 2`，`1px` 描边保持 px 不转换），`utils/rem.ts` 按窗口宽度改 `html` 根字号：内容宽度 ≥1280 一律 1:1（窗口用 `useContentSize` 按内容尺寸设定），更窄时等比缩小、最低 12px。

两侧必须一起转：任何一类样式漏掉（例如只排除 node_modules 或只排除 `font-size`），缩放时就会出现一部分尺寸跟着缩、一部分不动，直接错位。需要固定像素的元素加 `.no-rem` 前缀选择器。

**如需关闭 rem 等比缩放**（例如做固定字号的效率工具/编辑器应用），只需移除以下 3 处：

1. `electron.vite.config.ts` 中的 `css.postcss.plugins` 里的 `pxtorem(...)` 配置；
2. `src/renderer/src/App.vue` 中的 `useRootFontSize()` 调用（并可删除 `src/renderer/src/utils/rem.ts`）；
3. 按需调整 `src/main/window.ts` 中的窗口尺寸配置（可取消 `useContentSize: true`）。

## 快速开始

### 安装依赖

```bash
pnpm install
```

### 初始化新项目（首次使用推荐）

```bash
pnpm run init
```

### 开发模式

```bash
pnpm dev
```

### 类型检查

```bash
pnpm typecheck
```

### 代码检查

```bash
pnpm lint
```

### 代码格式化

```bash
pnpm format
```

### 单元测试

```bash
pnpm test
```

测试文件与源码同目录（`*.test.ts`），配置见 `vitest.config.mts`；模板自带环境工具、主进程安全规则、窗口状态解析与渲染进程请求/重定向校验的单元测试。组件测试需要时再引入 `@vue/test-utils` 与 jsdom/happy-dom。

## 打包构建

```bash
# Windows
pnpm build:win

# macOS
pnpm build:mac
```

打包配置从环境变量读取应用名称，安装包文件名格式：`{executableName}-{version}-setup.{ext}`

## Windows 安装与卸载

`pnpm build:win` 产出向导式（非一键）安装包，配置在 `electron-builder.config.mjs` 的 `nsis` 段，交互逻辑在 `build/installer.nsh`：

1. 选择语言（中文 / 英文）
2. 选择安装范围（仅当前用户 / 所有用户）
3. 选择安装目录（会自动补上应用名子目录）
4. 附加选项：创建桌面图标、开机后自动启动
5. 完成页可勾选立即运行

- 开机自启写注册表 `Run` 项：当前用户安装写 `HKCU`，所有用户安装写 `HKLM`。
- 卸载时弹窗询问是否删除用户数据（`%APPDATA%\<应用名>`），默认保留；静默卸载不弹窗。
- 脚本化安装/卸载参数：`setup.exe /S`（静默，沿用注册表里的原目录）、`--no-desktop-shortcut`、`--delete-app-data`、`/D=目录`（须为最后一个参数）；`Uninstall.exe /S --delete-app-data` 为静默删除数据。
- 选项会记录在 `HKCU\Software\<安装包 GUID>`，重装时复选框默认值沿用上次选择。

## 升级与覆盖安装

- 自动更新以 `--updated` 静默运行安装器：跳过选项页、保持原目录、不重建快捷方式、不删用户数据。
- 注册表与"应用和功能"里的记录由安装包 GUID 标识，默认从 `VITE_APP_ID` 派生。发布后不要改 `VITE_APP_ID`，否则 Windows 会当成两个应用而不是覆盖升级；确实要改时用 `VITE_NSIS_GUID` 固定成原来的 GUID。
- `uninstallDisplayName` 不带版本号，控制面板始终只有一条记录。
- 开启了差量更新（`differentialPackage`），发布时需保留上一版的 `*.exe.blockmap` 才能只下载差异部分。
- 默认按当前用户安装到 `%LOCALAPPDATA%\Programs`，自动更新不需要管理员权限。

## 主要功能

- ✅ Electron + Vue 3 + TypeScript 开发环境
- ✅ Vite 热更新 + 生产构建自动剔除 `console` / `debugger`
- ✅ Element Plus UI 组件库（按需引入 + dev 预置防重载）
- ✅ Pinia 状态管理（支持持久化）
- ✅ Vue Router 路由管理 + 安全重定向校验
- ✅ Tailwind CSS v4 原子化样式 + `@layer base` 正确层级
- ✅ postcss-pxtorem 自适应方案（≥1280 宽 1:1，窄窗口等比缩小，可 3 步关闭）
- ✅ ESLint + Prettier 代码规范 + Husky / lint-staged / commitlint
- ✅ Vitest 单元测试（环境、安全规则、窗口状态、请求与鉴权）
- ✅ `pnpm run init` 一键脚手架初始化
- ✅ 主进程与渲染进程全链路错误日志（支持 5MB 轮转与快捷打开日志目录）
- ✅ 窗口最小尺寸限制与多屏安全状态记忆
- ✅ 自动打包配置（CI 自动切回官方 Electron 下载源）
- ✅ 自动更新配置（默认关闭，支持 GitHub / Generic，点击通知立即重启安装）

## 许可证

MIT
