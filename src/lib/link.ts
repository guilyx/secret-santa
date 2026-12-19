/**
 * Reveal links. The match lives in the URL fragment (never sent to a server),
 * XOR-scrambled and base64url-encoded so it isn't readable at a glance in a
 * chat preview. This is obfuscation, not encryption: anyone determined can
 * decode it.
 */
export interface Reveal {
  v: 1;
  /** event name */
  e: string;
  /** giver name */
  g: string;
  /** receiver name */
  r: string;
  /** receiver's wishlist */
  w?: string;
  /** budget */
  b?: string;
  /** exchange date, YYYY-MM-DD */
  d?: string;
  /** organiser's note */
  n?: string;
}

const KEY = 'ho-ho-ho/guilyx-secret-santa';

function xor(bytes: Uint8Array): Uint8Array {
  const k = new TextEncoder().encode(KEY);
  return bytes.map((b, i) => b ^ k[i % k.length] ^ ((i * 31) & 0xff));
}

function toB64Url(bytes: Uint8Array): string {
  let s = '';
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function encodeReveal(r: Reveal): string {
  const clean = Object.fromEntries(
    Object.entries(r).filter(([, v]) => v !== undefined && v !== ''),
  );
  return toB64Url(xor(new TextEncoder().encode(JSON.stringify(clean))));
}

export function decodeReveal(token: string): Reveal | null {
  try {
    const json = new TextDecoder().decode(xor(fromB64Url(token)));
    const r = JSON.parse(json) as Reveal;
    if (r.v !== 1 || typeof r.g !== 'string' || typeof r.r !== 'string') return null;
    return r;
  } catch {
    return null;
  }
}

/** Build a reveal URL from the page's own address (fragment replaced). */
export function revealUrl(base: string, r: Reveal): string {
  return `${base.split('#')[0]}#r=${encodeReveal(r)}`;
}

export function tokenFromHash(hash: string): string | null {
  const m = /^#r=([A-Za-z0-9_-]+)$/.exec(hash);
  return m ? m[1] : null;
}

export function mailtoFor(to: string, subject: string, body: string): string {
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
