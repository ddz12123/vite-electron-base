import axios from 'axios';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@renderer/router', () => ({
  default: {
    hasRoute: () => false,
    currentRoute: { value: { name: undefined, fullPath: '/' } },
    replace: () => Promise.resolve(),
  },
}));

const { extractBusinessError, formatAuthorizationHeader, HttpError, isRequestCanceled } =
  await import('./request');

describe('HttpError', () => {
  it('保留 status、code、data 与 cause 等结构化字段', () => {
    const cause = new Error('raw');
    const err = new HttpError('无权限访问', {
      status: 403,
      code: 'FORBIDDEN',
      data: { detail: 'missing role' },
      cause,
    });

    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe('HttpError');
    expect(err.message).toBe('无权限访问');
    expect(err.status).toBe(403);
    expect(err.code).toBe('FORBIDDEN');
    expect(err.data).toEqual({ detail: 'missing role' });
    expect(err.cause).toBe(cause);
  });
});

describe('formatAuthorizationHeader', () => {
  it('自动补全 Bearer 前缀且不重复拼接', () => {
    expect(formatAuthorizationHeader('abc.def.ghi')).toBe('Bearer abc.def.ghi');
    expect(formatAuthorizationHeader('Bearer abc.def.ghi')).toBe('Bearer abc.def.ghi');
    expect(formatAuthorizationHeader('bearer abc.def.ghi')).toBe('bearer abc.def.ghi');
  });
});

describe('extractBusinessError', () => {
  it('放行成功码与非统一响应体，并识别业务错误体', () => {
    expect(extractBusinessError({ code: 0, message: 'ok', data: {} })).toBeNull();
    expect(extractBusinessError({ code: 200, message: 'ok', data: [] })).toBeNull();
    // 业务字段恰好叫 code 但非统一响应结构时不误判
    expect(extractBusinessError({ code: 110000 })).toBeNull();
    expect(
      extractBusinessError({ code: 100403, message: '无权限', data: { needRole: 'admin' } }),
    ).toEqual({
      code: 100403,
      message: '无权限',
      data: { needRole: 'admin' },
    });
  });
});

describe('isRequestCanceled', () => {
  it('准确区分 axios CanceledError 与普通异常', () => {
    expect(isRequestCanceled(new axios.CanceledError('aborted'))).toBe(true);
    expect(isRequestCanceled(new HttpError('网络异常'))).toBe(false);
    expect(isRequestCanceled(new Error('other'))).toBe(false);
  });
});
