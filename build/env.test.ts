import { describe, expect, it } from 'vitest';
import { buildCspConnectSrc, extractOrigin } from './env.mjs';

describe('extractOrigin', () => {
  it('提取 http(s) 地址的 origin', () => {
    expect(extractOrigin('https://api.example.com/v1/users?foo=1')).toBe('https://api.example.com');
    expect(extractOrigin('http://localhost:3000/api')).toBe('http://localhost:3000');
  });

  it('相对路径、非 HTTP 协议与非法输入返回空串', () => {
    expect(extractOrigin('/api')).toBe('');
    expect(extractOrigin('ws://localhost:3000')).toBe('');
    expect(extractOrigin('   ')).toBe('');
    expect(extractOrigin('not a url')).toBe('');
  });
});

describe('buildCspConnectSrc', () => {
  it('自动合并 API origin 与额外来源并去重保序', () => {
    expect(
      buildCspConnectSrc(
        'http://localhost:3000/api',
        'http://localhost:3000 http://127.0.0.1:3000 ws://localhost:* http://127.0.0.1:3000',
      ),
    ).toBe('http://localhost:3000 http://127.0.0.1:3000 ws://localhost:*');
  });

  it('API 为相对路径且无额外来源时返回空串', () => {
    expect(buildCspConnectSrc('/api', '')).toBe('');
  });

  it('仅配置了 API 完整地址时直接产出对应 origin', () => {
    expect(buildCspConnectSrc('https://api.example.com/api', '')).toBe('https://api.example.com');
  });
});
