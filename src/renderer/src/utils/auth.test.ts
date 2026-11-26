import { describe, expect, it } from 'vitest';
import { normalizeRedirect } from './auth';

describe('normalizeRedirect', () => {
  it('放行单个前导斜杠的站内路径（含以 /login 为前缀的非登录路由）', () => {
    expect(normalizeRedirect('/home')).toBe('/home');
    expect(normalizeRedirect('/detail?id=1')).toBe('/detail?id=1');
    expect(normalizeRedirect('/login-logs')).toBe('/login-logs');
    expect(normalizeRedirect('/login-history?page=2')).toBe('/login-history?page=2');
  });

  it('拦截协议相对路径与反斜杠注入', () => {
    expect(normalizeRedirect('//evil.com')).toBe('/');
    expect(normalizeRedirect('/\\evil')).toBe('/');
  });

  it('非字符串与登录页及其子路径回落首页', () => {
    expect(normalizeRedirect(undefined)).toBe('/');
    expect(normalizeRedirect('https://evil.com')).toBe('/');
    expect(normalizeRedirect('/login')).toBe('/');
    expect(normalizeRedirect('/login?redirect=/home')).toBe('/');
    expect(normalizeRedirect('/login/callback')).toBe('/');
  });
});
