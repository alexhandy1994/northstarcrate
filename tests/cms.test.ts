import { describe, expect, it } from 'vitest';
import { applySiteContent, sanitizeContent } from '../src/server/cms';

describe('site editor content', () => {
  it('replaces only the marked text and escapes it', () => {
    const html = '<h1 data-cms="hero.title">Old</h1><p>Keep</p>';
    expect(applySiteContent(html, { 'hero.title': 'A <new> line' })).toBe(
      '<h1 data-cms="hero.title">A &lt;new&gt; line</h1><p>Keep</p>',
    );
  });

  it('rejects markup, empty text, and odd field names', () => {
    expect(sanitizeContent({ 'hero.title': 'Hello there' })).toEqual({ 'hero.title': 'Hello there' });
    expect(sanitizeContent({ 'hero.title': 'Hello <b>there</b>' })).toBeNull();
    expect(sanitizeContent({ 'Hero Title': 'Hello' })).toBeNull();
    expect(sanitizeContent({ 'hero.title': '   ' })).toBeNull();
  });
});
