import { describe, expect, test } from 'bun:test';
import { classifyLoginLocation, shouldCheckLoginSession } from '../src/loginNavigation';

describe('官方认证导航', () => {
  test('识别认证页、回调和站点页面', () => {
    expect(classifyLoginLocation('https://auth.mywwzh.top/login?p=test')).toBe('auth');
    expect(classifyLoginLocation('https://oi-debug.mywwzh.top/auth/callback?p=test')).toBe('callback');
    expect(classifyLoginLocation('https://oi-debug.mywwzh.top/')).toBe('site');
  });

  test('只有认证或回调后返回站点并加载完成才确认会话', () => {
    expect(shouldCheckLoginSession('site', false, false, false)).toBe(false);
    expect(shouldCheckLoginSession('callback', false, true, true)).toBe(false);
    expect(shouldCheckLoginSession('site', true, true, true)).toBe(false);
    expect(shouldCheckLoginSession('site', false, true, false)).toBe(true);
    expect(shouldCheckLoginSession('site', false, false, true)).toBe(true);
    expect(shouldCheckLoginSession('site', false, false, false, true)).toBe(true);
    expect(shouldCheckLoginSession('site', true, false, false, true)).toBe(false);
    expect(shouldCheckLoginSession('external', false, true, true, true)).toBe(false);
  });

  test('不把相似域名或路径当作官方回调', () => {
    expect(classifyLoginLocation('https://oi-debug.mywwzh.top.evil.example/auth/callback')).toBe('external');
    expect(classifyLoginLocation('https://oi-debug.mywwzh.top/auth/callback/other')).toBe('site');
    expect(classifyLoginLocation('https://other.example/')).toBe('external');
  });

  test('阻止非 HTTPS、凭据型和无效 URL', () => {
    expect(classifyLoginLocation('http://auth.mywwzh.top/login')).toBe('unsafe');
    expect(classifyLoginLocation('https://auth.mywwzh.top@evil.example/')).toBe('unsafe');
    expect(classifyLoginLocation('javascript:alert(1)')).toBe('unsafe');
    expect(classifyLoginLocation('invalid')).toBe('unsafe');
  });
});
