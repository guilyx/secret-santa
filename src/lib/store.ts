import type { Assignment, Exclusion, Person } from './draw';

export interface EventInfo {
  name: string;
  budget: string;
  date: string;
  note: string;
}

export interface DrawState {
  assignment: Assignment;
  method: 'uniform' | 'search';
  seed: string;
  /** fingerprint of people + rules at draw time; a mismatch means "draw again" */
  fingerprint: string;
  at: number;
}

export interface State {
  event: EventInfo;
  people: Person[];
  exclusions: Exclusion[];
  seed: string;
  result: DrawState | null;
}

export const KEY = 'secret-santa:v2';

export function emptyState(): State {
  return {
    event: { name: '', budget: '', date: '', note: '' },
    people: [],
    exclusions: [],
    seed: '',
    result: null,
  };
}

/** What a draw depends on. Event details can change without invalidating it. */
export function fingerprint(s: Pick<State, 'people' | 'exclusions'>): string {
  return JSON.stringify([
    s.people.map((p) => [p.id, p.household?.trim().toLowerCase() ?? '']),
    s.exclusions.map((e) => [e.from, e.to]).sort(),
  ]);
}

const str = (v: unknown, max = 2000): string => (typeof v === 'string' ? v.slice(0, max) : '');

/** Parse untrusted stored JSON into a well-formed State. */
export function parseState(raw: string | null): State {
  const s = emptyState();
  if (!raw) return s;
  let d: unknown;
  try {
    d = JSON.parse(raw);
  } catch {
    return s;
  }
  if (!d || typeof d !== 'object') return s;
  const o = d as Record<string, unknown>;
  const ev = (o.event ?? {}) as Record<string, unknown>;
  s.event = {
    name: str(ev.name, 120),
    budget: str(ev.budget, 40),
    date: str(ev.date, 10),
    note: str(ev.note, 600),
  };
  s.seed = str(o.seed, 80);
  if (Array.isArray(o.people)) {
    const seen = new Set<string>();
    for (const p of o.people as Record<string, unknown>[]) {
      const id = str(p?.id, 40);
      const name = str(p?.name, 60).trim();
      if (!id || !name || seen.has(id)) continue;
      seen.add(id);
      s.people.push({
        id,
        name,
        email: str(p.email, 200),
        wishlist: str(p.wishlist, 600),
        household: str(p.household, 60),
      });
    }
  }
  const ids = new Set(s.people.map((p) => p.id));
  if (Array.isArray(o.exclusions)) {
    for (const e of o.exclusions as Record<string, unknown>[]) {
      const from = str(e?.from, 40),
        to = str(e?.to, 40);
      if (
        ids.has(from) &&
        ids.has(to) &&
        from !== to &&
        !s.exclusions.some((x) => x.from === from && x.to === to)
      ) {
        s.exclusions.push({ from, to });
      }
    }
  }
  const r = o.result as Record<string, unknown> | null | undefined;
  if (r && typeof r === 'object' && r.assignment && typeof r.assignment === 'object') {
    const a = r.assignment as Record<string, unknown>;
    const valid =
      Object.keys(a).length === s.people.length && s.people.every((p) => ids.has(str(a[p.id], 40)));
    if (valid) {
      s.result = {
        assignment: Object.fromEntries(s.people.map((p) => [p.id, str(a[p.id], 40)])),
        method: r.method === 'search' ? 'search' : 'uniform',
        seed: str(r.seed, 80),
        fingerprint: str(r.fingerprint, 100_000),
        at: typeof r.at === 'number' ? r.at : 0,
      };
    }
  }
  return s;
}

export function load(): State {
  try {
    return parseState(localStorage.getItem(KEY));
  } catch {
    return emptyState();
  }
}

export function save(s: State): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode or storage blocked: the app still works for this session */
  }
}

/** "Name <email>", "Name, email" or "Name" per line. */
export function parseBulk(text: string): { name: string; email: string }[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const angle = /^(.*?)\s*<\s*([^>\s]+@[^>\s]+)\s*>$/.exec(l);
      if (angle) return { name: angle[1].replace(/[",]+$/g, '').trim(), email: angle[2] };
      const comma = /^(.*?)[,;\t]\s*([^\s,;]+@[^\s,;]+)$/.exec(l);
      if (comma) return { name: comma[1].trim(), email: comma[2] };
      const bare = /^([^\s@]+@[^\s@]+\.[^\s@]+)$/.exec(l);
      if (bare) return { name: bare[1].split('@')[0], email: bare[1] };
      return { name: l, email: '' };
    })
    .map((p) => ({ ...p, name: p.name.replace(/^["']+|["']+$/g, '').trim() }))
    .filter((p) => p.name.length > 0)
    .map((p) => ({ name: p.name.slice(0, 60), email: p.email.slice(0, 200) }));
}
