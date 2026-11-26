import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { stdin as input, stdout as output } from 'node:process';
import { createInterface } from 'node:readline/promises';

const NPM_NAME_RE = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;
const EXECUTABLE_NAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/;
const APP_ID_RE = /^[a-zA-Z][a-zA-Z0-9_-]*(\.[a-zA-Z0-9_-]+)+$/;

const parseCliArgs = (argv) => {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--help' || token === '-h') {
      args.help = true;
    } else if (token === '--yes' || token === '-y') {
      args.yes = true;
    } else if (token.startsWith('--')) {
      const eqIdx = token.indexOf('=');
      if (eqIdx !== -1) {
        args[token.slice(2, eqIdx)] = token.slice(eqIdx + 1);
      } else {
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith('--')) {
          args[token.slice(2)] = next;
          i += 1;
        }
      }
    }
  }
  return args;
};

const toPascalCase = (slug) =>
  slug
    .replace(/^@[^/]+\//, '')
    .split(/[-_.\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');

const replaceEnvLine = (content, key, value) => {
  const pattern = new RegExp(`^(${key}=).*$`, 'm');
  if (pattern.test(content)) {
    return content.replace(pattern, `$1${value}`);
  }
  return `${content.trimEnd()}\n${key}=${value}\n`;
};

const replaceEnvDefaultEntry = (content, key, value) => {
  const pattern = new RegExp(`(${key}:\\s*)'[^']*'`);
  return content.replace(pattern, `$1'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`);
};

const printHelp = () => {
  console.log(`用法: pnpm run init [-- 选项]

交互式初始化新项目元信息，一键替换 package.json、环境变量、打包标识与文档标题。

选项:
  --name <slug>              包名（npm slug，如 my-desktop-app）
  --title <title>            应用显示名称（可中文，如 MyDesktopApp）
  --executable-name <name>   可执行文件名（仅字母/数字/-/_）
  --app-id <id>              应用唯一标识（反向域名，如 com.acme.desktop）
  --author <author>          作者 / 团队名称
  --description <desc>       package.json 描述
  --homepage <url>           package.json 主页
  --api-url <url>            生产环境 VITE_API_BASE_URL（可选）
  --target-dir <dir>         目标根目录（默认当前工作目录）
  -y, --yes                  跳过交互确认，直接使用参数或默认值
  -h, --help                 显示帮助信息
`);
};

const askWithValidation = async (rl, question, defaultValue, validator, errorHint) => {
  while (true) {
    const raw = await rl.question(`${question} (${defaultValue}): `);
    const value = raw.trim() || defaultValue;
    if (!validator || validator(value)) return value;
    console.log(`  输入无效：${errorHint}`);
  }
};

const run = async () => {
  const cli = parseCliArgs(process.argv.slice(2));
  if (cli.help) {
    printHelp();
    return;
  }

  const rootDir = resolve(cli['target-dir'] || process.cwd());
  const pkgPath = resolve(rootDir, 'package.json');
  const envModulePath = resolve(rootDir, 'build/env.mjs');
  const envExamplePath = resolve(rootDir, '.env.example');
  const envProdPath = resolve(rootDir, '.env.production');
  const devUpdatePath = resolve(rootDir, 'dev-app-update.yml');
  const readmePath = resolve(rootDir, 'README.md');

  if (!existsSync(pkgPath)) {
    throw new Error(`未找到 package.json：${pkgPath}`);
  }

  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  const dirSlug = basename(rootDir)
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const defaultName =
    pkg.name && pkg.name !== 'vite-electron-base'
      ? pkg.name
      : NPM_NAME_RE.test(dirSlug)
        ? dirSlug
        : 'my-electron-app';

  let name = cli.name?.trim() || defaultName;
  const bareDefaultExec = name.replace(/^@[^/]+\//, '');
  let executableName = cli['executable-name']?.trim() || bareDefaultExec;
  let title = cli.title?.trim() || toPascalCase(bareDefaultExec) || 'MyElectronApp';
  let appId =
    cli['app-id']?.trim() ||
    `com.example.${bareDefaultExec.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'app'}`;
  let author = cli.author?.trim() || (typeof pkg.author === 'string' ? pkg.author : '');
  let description = cli.description?.trim() || pkg.description || 'An Electron desktop application';
  let homepage = cli.homepage?.trim() || pkg.homepage || '';
  let apiUrl = cli['api-url']?.trim() || '';

  if (!cli.yes) {
    const rl = createInterface({ input, output });
    try {
      name = await askWithValidation(
        rl,
        '项目包名 (package.json name)',
        name,
        (v) => NPM_NAME_RE.test(v),
        '需符合 npm 包名规范（小写字母、数字、连字符）',
      );
      const cleanName = name.replace(/^@[^/]+\//, '');
      executableName = await askWithValidation(
        rl,
        '可执行文件名 (VITE_APP_EXECUTABLE_NAME)',
        cli['executable-name']?.trim() || cleanName,
        (v) => EXECUTABLE_NAME_RE.test(v),
        '仅支持 ASCII 字母、数字、连字符或下划线',
      );
      title = await askWithValidation(
        rl,
        '应用显示名称 (VITE_APP_TITLE)',
        cli.title?.trim() || toPascalCase(cleanName) || title,
        (v) => v.length > 0,
        '名称不能为空',
      );
      appId = await askWithValidation(
        rl,
        '应用唯一标识 (VITE_APP_ID)',
        cli['app-id']?.trim() ||
          `com.example.${cleanName.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'app'}`,
        (v) => APP_ID_RE.test(v),
        '需使用反向域名格式，例如 com.company.app',
      );
      author = await askWithValidation(rl, '作者 (author)', author || 'your-name');
      description = await askWithValidation(rl, '项目描述 (description)', description);
      homepage = await askWithValidation(rl, '项目主页 (homepage，可留空)', homepage);
      apiUrl = await askWithValidation(
        rl,
        '生产环境接口地址 (VITE_API_BASE_URL，留空保持默认)',
        apiUrl,
      );
    } finally {
      rl.close();
    }
  } else {
    if (!NPM_NAME_RE.test(name)) {
      throw new Error(`无效包名 "${name}"：需符合 npm 包名规范`);
    }
    if (!EXECUTABLE_NAME_RE.test(executableName)) {
      throw new Error(
        `无效可执行文件名 "${executableName}"：仅支持 ASCII 字母、数字、连字符或下划线`,
      );
    }
    if (!APP_ID_RE.test(appId)) {
      throw new Error(`无效应用标识 "${appId}"：需使用反向域名格式（如 com.company.app）`);
    }
  }

  pkg.name = name;
  pkg.version = '0.1.0';
  pkg.description = description;
  pkg.author = author;
  pkg.homepage = homepage;
  writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');

  if (existsSync(envModulePath)) {
    let envModule = readFileSync(envModulePath, 'utf8');
    envModule = replaceEnvDefaultEntry(envModule, 'VITE_APP_ID', appId);
    envModule = replaceEnvDefaultEntry(envModule, 'VITE_APP_TITLE', title);
    envModule = replaceEnvDefaultEntry(envModule, 'VITE_APP_EXECUTABLE_NAME', executableName);
    writeFileSync(envModulePath, envModule, 'utf8');
  }

  if (existsSync(envExamplePath)) {
    let envExample = readFileSync(envExamplePath, 'utf8');
    envExample = replaceEnvLine(envExample, 'VITE_APP_ID', appId);
    envExample = replaceEnvLine(envExample, 'VITE_APP_TITLE', title);
    envExample = replaceEnvLine(envExample, 'VITE_APP_EXECUTABLE_NAME', executableName);
    writeFileSync(envExamplePath, envExample, 'utf8');
  }

  if (apiUrl && existsSync(envProdPath)) {
    let envProd = readFileSync(envProdPath, 'utf8');
    envProd = replaceEnvLine(envProd, 'VITE_API_BASE_URL', apiUrl);
    writeFileSync(envProdPath, envProd, 'utf8');
  }

  if (existsSync(devUpdatePath)) {
    let devUpdate = readFileSync(devUpdatePath, 'utf8');
    devUpdate = devUpdate.replace(/^(updaterCacheDirName:\s*).*$/m, `$1${executableName}-updater`);
    writeFileSync(devUpdatePath, devUpdate, 'utf8');
  }

  if (existsSync(readmePath)) {
    const readme = readFileSync(readmePath, 'utf8').replace(/^#\s+.*$/m, `# ${title}`);
    writeFileSync(readmePath, readme, 'utf8');
  }

  console.log('\n初始化完成！已更新以下配置：');
  console.log(`  - name: ${name} (version 已重置为 0.1.0)`);
  console.log(`  - title: ${title}`);
  console.log(`  - executableName: ${executableName}`);
  console.log(`  - appId: ${appId}`);
  console.log('\n接下来建议完成：');
  console.log(
    '  1. 替换应用图标：build/icon.ico、build/icon.icns、build/icon.png 及 resources/icon.png',
  );
  console.log('  2. 按需修改主题主色：src/renderer/src/styles/_variables.scss');
  console.log('  3. 在 .env.production（或 .env.production.local）确认生产环境 VITE_API_BASE_URL');
  console.log(
    '  4. 运行 pnpm dev 开始开发；不再需要初始化脚本时可删除 scripts/init.mjs 与 package.json 中的 init 脚本',
  );
};

run().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
