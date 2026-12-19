import { describe, expect, it } from 'vitest';
import {
  decodeReveal,
  encodeReveal,
  mailtoFor,
  revealUrl,
  tokenFromHash,
  type Reveal,
} from '../src/lib/link';

const r: Reveal = {
  v: 1,
  e: 'Office 2026',
  g: 'Zoë',
  r: 'Bjørn 🎄',
  w: 'socks, "nice" ones',
  b: '€25',
  d: '2026-12-24',
};

describe('reveal links', () => {
  it('round-trips unicode', () => {
    expect(decodeReveal(encodeReveal(r))).toEqual(r);
  });

  it('does not show names in plain text', () => {
    const t = encodeReveal(r);
    expect(t).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(t).not.toContain('Zo');
    expect(
      atob(t.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((t.length + 3) % 4)),
    ).not.toContain('socks');
  });

  it('drops empty fields', () => {
    const t = encodeReveal({ v: 1, e: 'X', g: 'A', r: 'B', w: '' });
    expect(decodeReveal(t)).toEqual({ v: 1, e: 'X', g: 'A', r: 'B' });
  });

  it('rejects garbage', () => {
    expect(decodeReveal('not-a-token')).toBeNull();
    expect(decodeReveal('')).toBeNull();
  });

  it('builds and parses URLs', () => {
    const url = revealUrl('https://x.io/ss/?a=1#old', r);
    expect(url.startsWith('https://x.io/ss/?a=1#r=')).toBe(true);
    const tok = tokenFromHash(url.slice(url.indexOf('#')));
    expect(tok && decodeReveal(tok)).toEqual(r);
    expect(tokenFromHash('#nope')).toBeNull();
  });

  it('encodes mailto parts', () => {
    expect(mailtoFor('a@b.c', 'Hi & bye', 'L1\nL2')).toBe(
      'mailto:a%40b.c?subject=Hi%20%26%20bye&body=L1%0AL2',
    );
  });
});
