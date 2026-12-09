import { describe, expect, it } from 'vitest';
import { escapeHTML, safeCssColor } from '../../src/domain/escape';

describe('escapeHTML', () => {
  it('escapes HTML metacharacters', () => {
    expect(escapeHTML(`<img src=x onerror=alert(1)>&"'`)).toBe(
      '&lt;img src=x onerror=alert(1)&gt;&amp;&quot;&#39;',
    );
  });

  it('turns null and undefined into an empty string', () => {
    expect(escapeHTML(null)).toBe('');
    expect(escapeHTML(undefined)).toBe('');
  });

  it('stringifies numbers', () => {
    expect(escapeHTML(0)).toBe('0');
  });

  it('escapes ampersands before other characters so entities are not double-encoded', () => {
    expect(escapeHTML('&lt;')).toBe('&amp;lt;');
  });
});

describe('safeCssColor', () => {
  it('accepts hex colors used by department tags', () => {
    expect(safeCssColor('#6366f1')).toBe('#6366f1');
    expect(safeCssColor('#fff')).toBe('#fff');
    expect(safeCssColor('#10b98180')).toBe('#10b98180');
    expect(safeCssColor('  #0EA5E9  ')).toBe('#0EA5E9');
  });

  it('rejects values that could break out of a style attribute', () => {
    expect(safeCssColor('red;}</style><script>alert(1)</script>')).toBe('#6366f1');
    expect(safeCssColor('#fff;background:url(javascript:alert(1))')).toBe('#6366f1');
    expect(safeCssColor('expression(alert(1))')).toBe('#6366f1');
    expect(safeCssColor(null)).toBe('#6366f1');
  });

  it('uses a caller-provided fallback', () => {
    expect(safeCssColor('nope', '#000000')).toBe('#000000');
  });
});
