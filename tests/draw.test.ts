import { describe, expect, it } from 'vitest';
import { allowedMatrix, draw, feasibility, type Exclusion, type Person } from '../src/lib/draw';
import { seededRng } from '../src/lib/rng';

const people = (names: string[], households: Record<string, string> = {}): Person[] =>
  names.map((n) => ({ id: n, name: n, household: households[n] }));

function check(ps: Person[], ex: Exclusion[], a: Record<string, string>) {
  const ids = ps.map((p) => p.id);
  // single permutation: every giver gives once, every person receives once
  expect(Object.keys(a).sort()).toEqual([...ids].sort());
  expect(Object.values(a).sort()).toEqual([...ids].sort());
  const allowed = allowedMatrix(ps, ex);
  for (const [g, r] of Object.entries(a)) {
    expect(g).not.toBe(r);
    expect(allowed[ids.indexOf(g)][ids.indexOf(r)]).toBe(true);
  }
  for (const e of ex) expect(a[e.from]).not.toBe(e.to);
}

describe('draw', () => {
  it('never self-assigns and yields a single permutation', () => {
    const ps = people(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
    for (let s = 0; s < 300; s++) {
      const res = draw(ps, [], seededRng(`s${s}`));
      expect(res.ok).toBe(true);
      if (res.ok) check(ps, [], res.assignment);
    }
  });

  it('respects households and one-way exclusions', () => {
    const ps = people(['Ana', 'Ben', 'Cy', 'Dee', 'Eli', 'Fay'], {
      Ana: 'h1',
      Ben: 'h1',
      Cy: 'h2',
      Dee: 'h2',
    });
    const ex: Exclusion[] = [
      { from: 'Eli', to: 'Fay' },
      { from: 'Fay', to: 'Ana' },
      { from: 'Ana', to: 'Cy' },
    ];
    for (let s = 0; s < 300; s++) {
      const res = draw(ps, ex, seededRng(`x${s}`));
      expect(res.ok).toBe(true);
      if (res.ok) {
        check(ps, ex, res.assignment);
        expect(res.assignment.Ana).not.toBe('Ben');
        expect(res.assignment.Cy).not.toBe('Dee');
      }
    }
  });

  it('household matching ignores case and whitespace', () => {
    const ps = people(['A', 'B', 'C'], { A: ' Smith ', B: 'smith' });
    const m = allowedMatrix(ps, []);
    expect(m[0][1]).toBe(false);
    expect(m[1][0]).toBe(false);
  });

  it('seeded draws are reproducible, different seeds differ', () => {
    const ps = people(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
    const a = draw(ps, [], seededRng('xmas-2026'));
    const b = draw(ps, [], seededRng('xmas-2026'));
    expect(a).toEqual(b);
    const outcomes = new Set(
      Array.from({ length: 20 }, (_, i) => JSON.stringify(draw(ps, [], seededRng(`k${i}`)))),
    );
    expect(outcomes.size).toBeGreaterThan(1);
  });

  it('is close to uniform over valid assignments (derangements of 4 = 9)', () => {
    const ps = people(['A', 'B', 'C', 'D']);
    const counts = new Map<string, number>();
    const rng = seededRng('uniform');
    const N = 18_000;
    for (let i = 0; i < N; i++) {
      const r = draw(ps, [], rng);
      if (!r.ok) throw new Error('unexpected');
      expect(r.method).toBe('uniform');
      const key = JSON.stringify(r.assignment);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.size).toBe(9);
    for (const c of counts.values()) expect(Math.abs(c - N / 9)).toBeLessThan((N / 9) * 0.1);
  });

  it('falls back to search for tight rule sets and stays valid', () => {
    const names = Array.from({ length: 12 }, (_, i) => `P${i}`);
    const ps = people(names);
    // Force a single cycle P0 -> P1 -> ... -> P11 -> P0: exclude everything else.
    const ex: Exclusion[] = [];
    names.forEach((a, i) =>
      names.forEach((b, j) => {
        if (i !== j && j !== (i + 1) % 12) ex.push({ from: a, to: b });
      }),
    );
    const res = draw(ps, ex, seededRng('tight'), 10);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.method).toBe('search');
      check(ps, ex, res.assignment);
      names.forEach((a, i) => expect(res.assignment[a]).toBe(names[(i + 1) % 12]));
    }
  });
});

describe('feasibility', () => {
  it('needs at least two people', () => {
    expect(feasibility(people(['Solo']), []).ok).toBe(false);
  });

  it('flags someone who can give to nobody', () => {
    const ps = people(['A', 'B', 'C']);
    const r = feasibility(ps, [
      { from: 'A', to: 'B' },
      { from: 'A', to: 'C' },
    ]);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.blocked).toEqual(['A']);
      expect(r.reason).toMatch(/A can't give to anyone/);
    }
  });

  it('flags someone nobody may give to', () => {
    const ps = people(['A', 'B', 'C']);
    const r = feasibility(ps, [
      { from: 'B', to: 'A' },
      { from: 'C', to: 'A' },
    ]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/Nobody is allowed to give to A/);
  });

  it('explains a Hall violation (a household bigger than everyone else)', () => {
    // 3 in one household, only 2 outsiders: the 3 can only give to 2 people.
    const ps = people(['A', 'B', 'C', 'D', 'E'], { A: 'x', B: 'x', C: 'x' });
    const r = feasibility(ps, []);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(new Set(r.blocked)).toEqual(new Set(['A', 'B', 'C']));
      expect(r.reason).toMatch(/3 people\) can only give to D and E \(2\)/);
    }
    expect(draw(ps, [], seededRng('z')).ok).toBe(false);
  });

  it('agrees with brute force on random small instances', () => {
    const rng = seededRng('brute');
    const perms = (n: number): number[][] =>
      n === 0
        ? [[]]
        : perms(n - 1).flatMap((p) =>
            Array.from({ length: n }, (_, k) => [...p.slice(0, k), n - 1, ...p.slice(k)]),
          );
    for (let t = 0; t < 200; t++) {
      const n = 2 + Math.floor(rng() * 5);
      const ps = people(Array.from({ length: n }, (_, i) => `p${i}`));
      const ex: Exclusion[] = [];
      for (const a of ps)
        for (const b of ps) if (a !== b && rng() < 0.35) ex.push({ from: a.id, to: b.id });
      const allowed = allowedMatrix(ps, ex);
      const brute = perms(n).some((p) => p.every((j, i) => allowed[i][j]));
      expect(feasibility(ps, ex).ok).toBe(brute);
      const d = draw(ps, ex, rng);
      expect(d.ok).toBe(brute);
      if (d.ok) check(ps, ex, d.assignment);
    }
  });
});
