import { type Rng, shuffle } from './rng';

export interface Person {
  id: string;
  name: string;
  email?: string;
  wishlist?: string;
  /** People sharing a household never draw each other. Empty = none. */
  household?: string;
}

/** `from` may not give to `to` (one-way, e.g. last year's match). */
export interface Exclusion {
  from: string;
  to: string;
}

/** giver id -> receiver id */
export type Assignment = Record<string, string>;

export type DrawResult =
  | { ok: true; assignment: Assignment; method: 'uniform' | 'search' }
  | { ok: false; reason: string; blocked: string[] };

/** allowed[i] = indices person i may give to. */
export function allowedMatrix(people: Person[], exclusions: Exclusion[]): boolean[][] {
  const idx = new Map(people.map((p, i) => [p.id, i]));
  const ok = people.map((a, i) =>
    people.map((b, j) => {
      if (i === j) return false;
      const ha = a.household?.trim().toLowerCase();
      const hb = b.household?.trim().toLowerCase();
      return !(ha && hb && ha === hb);
    }),
  );
  for (const e of exclusions) {
    const i = idx.get(e.from);
    const j = idx.get(e.to);
    if (i !== undefined && j !== undefined) ok[i][j] = false;
  }
  return ok;
}

/** Maximum bipartite matching (Kuhn). Returns matchOfReceiver[j] = giver or -1. */
function maxMatching(allowed: boolean[][]): number[] {
  const n = allowed.length;
  const matchR = new Array<number>(n).fill(-1);
  const tryKuhn = (u: number, seen: boolean[]): boolean => {
    for (let v = 0; v < n; v++) {
      if (!allowed[u][v] || seen[v]) continue;
      seen[v] = true;
      if (matchR[v] === -1 || tryKuhn(matchR[v], seen)) {
        matchR[v] = u;
        return true;
      }
    }
    return false;
  };
  for (let u = 0; u < n; u++) tryKuhn(u, new Array(n).fill(false));
  return matchR;
}

/**
 * If no valid assignment exists, explain why with a Hall violator: a group of
 * givers whose combined allowed receivers are fewer than the group itself.
 */
export function feasibility(
  people: Person[],
  exclusions: Exclusion[],
): { ok: true } | { ok: false; reason: string; blocked: string[] } {
  const n = people.length;
  if (n < 2) return { ok: false, reason: 'Add at least two people.', blocked: [] };
  const allowed = allowedMatrix(people, exclusions);

  const nobody = people.filter((_, i) => allowed[i].every((x) => !x));
  if (nobody.length) {
    const names = listNames(nobody.map((p) => p.name));
    return {
      ok: false,
      reason: `${names} can't give to anyone. Loosen their household or exclusions.`,
      blocked: nobody.map((p) => p.id),
    };
  }
  const unwanted = people.filter((_, j) => allowed.every((row) => !row[j]));
  if (unwanted.length) {
    const names = listNames(unwanted.map((p) => p.name));
    return {
      ok: false,
      reason: `Nobody is allowed to give to ${names}. Loosen the rules that point at them.`,
      blocked: unwanted.map((p) => p.id),
    };
  }

  const matchR = maxMatching(allowed);
  const matchedGivers = new Set(matchR.filter((u) => u >= 0));
  if (matchedGivers.size === n) return { ok: true };

  // Alternating-path search from an unmatched giver gives a Hall violator S.
  const free = people.findIndex((_, i) => !matchedGivers.has(i));
  const S = new Set<number>([free]);
  const N = new Set<number>();
  const queue = [free];
  while (queue.length) {
    const u = queue.shift()!;
    for (let v = 0; v < n; v++) {
      if (!allowed[u][v] || N.has(v)) continue;
      N.add(v);
      const w = matchR[v];
      if (w >= 0 && !S.has(w)) {
        S.add(w);
        queue.push(w);
      }
    }
  }
  const givers = [...S].map((i) => people[i]);
  const receivers = [...N].map((j) => people[j].name);
  return {
    ok: false,
    reason:
      `${listNames(givers.map((p) => p.name))} (${givers.length} people) can only give to ` +
      `${receivers.length ? listNames(receivers) : 'nobody'} (${receivers.length}). ` +
      `Someone would be left without a match. Remove an exclusion or split a household.`,
    blocked: givers.map((p) => p.id),
  };
}

function isValid(perm: number[], allowed: boolean[][]): boolean {
  return perm.every((j, i) => allowed[i][j]);
}

/** Randomised backtracking: always finds an assignment when one exists. */
function search(allowed: boolean[][], rng: Rng): number[] | null {
  const n = allowed.length;
  // Most-constrained givers first keeps the search shallow.
  const order = shuffle([...Array(n).keys()], rng).sort(
    (a, b) => allowed[a].filter(Boolean).length - allowed[b].filter(Boolean).length,
  );
  const perm = new Array<number>(n).fill(-1);
  const used = new Array<boolean>(n).fill(false);
  const go = (k: number): boolean => {
    if (k === n) return true;
    const u = order[k];
    const options = shuffle(
      [...Array(n).keys()].filter((v) => allowed[u][v] && !used[v]),
      rng,
    );
    for (const v of options) {
      perm[u] = v;
      used[v] = true;
      if (go(k + 1)) return true;
      used[v] = false;
    }
    perm[u] = -1;
    return false;
  };
  return go(0) ? perm : null;
}

/**
 * Draw a valid assignment. Rejection sampling over uniformly random
 * permutations gives every valid assignment the same chance; for very tight
 * rule sets where that would take too long, fall back to randomised search
 * (still valid, no longer exactly uniform — reported as `method: 'search'`).
 */
export function draw(
  people: Person[],
  exclusions: Exclusion[],
  rng: Rng,
  maxTries = 50_000,
): DrawResult {
  const f = feasibility(people, exclusions);
  if (!f.ok) return f;
  const allowed = allowedMatrix(people, exclusions);
  const n = people.length;
  const base = [...Array(n).keys()];
  let perm: number[] | null = null;
  let method: 'uniform' | 'search' = 'uniform';
  for (let t = 0; t < maxTries; t++) {
    const p = shuffle([...base], rng);
    if (isValid(p, allowed)) {
      perm = p;
      break;
    }
  }
  if (!perm) {
    perm = search(allowed, rng);
    method = 'search';
  }
  if (!perm) {
    // Unreachable: feasibility() proved a matching exists.
    return { ok: false, reason: 'No valid draw found.', blocked: [] };
  }
  const assignment: Assignment = {};
  perm.forEach((j, i) => (assignment[people[i].id] = people[j].id));
  return { ok: true, assignment, method };
}

export function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
