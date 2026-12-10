import { describe, it, expect } from 'vitest';
import { normalizeCustomServerUrl } from '../../src/domain/custom-server-url';

describe('normalizeCustomServerUrl', () => {
  it('accepts https with any host and removes one trailing slash', () => {
    expect(normalizeCustomServerUrl('https://dict.example.com')).toBe('https://dict.example.com');
    expect(normalizeCustomServerUrl('https://dict.example.com/')).toBe('https://dict.example.com');
  });

  it('accepts http only for localhost and 127.0.0.1', () => {
    expect(normalizeCustomServerUrl('http://localhost:8787')).toBe('http://localhost:8787');
    expect(normalizeCustomServerUrl('http://127.0.0.1:8787/')).toBe('http://127.0.0.1:8787');
  });

  it('refuses http on any other host', () => {
    expect(normalizeCustomServerUrl('http://dict.example.com')).toBeUndefined();
    expect(normalizeCustomServerUrl('http://localhost.evil.com')).toBeUndefined();
  });

  it('refuses other schemes, empty values and text that is not a URL', () => {
    expect(normalizeCustomServerUrl('')).toBeUndefined();
    expect(normalizeCustomServerUrl('   ')).toBeUndefined();
    expect(normalizeCustomServerUrl('ftp://dict.example.com')).toBeUndefined();
    expect(normalizeCustomServerUrl('dict.example.com')).toBeUndefined();
    expect(normalizeCustomServerUrl('javascript:alert(1)')).toBeUndefined();
  });

  it('trims spaces and removes only one trailing slash', () => {
    expect(normalizeCustomServerUrl('  https://a.example.com//  ')).toBe('https://a.example.com/');
  });
});
