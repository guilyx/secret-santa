import { describe, expect, it } from 'vitest';
import { emptyState, fingerprint, parseBulk, parseState } from '../src/lib/store';

describe('parseState', () => {
  it('falls back to empty on junk', () => {
    expect(parseState(null)).toEqual(emptyState());
    expect(parseState('{nope')).toEqual(emptyState());
    expect(parseState('42')).toEqual(emptyState());
  });

  it('drops bad people, dangling exclusions and stale results', () => {
    const s = parseState(
      JSON.stringify({
        people: [
          { id: 'a', name: 'A' },
          { id: 'b', name: 'B' },
          { id: 'a', name: 'dup' },
          { id: 'c', name: '  ' },
        ],
        exclusions: [
          { from: 'a', to: 'b' },
          { from: 'a', to: 'zz' },
          { from: 'a', to: 'a' },
          { from: 'a', to: 'b' },
        ],
        result: { assignment: { a: 'b' }, method: 'uniform' },
      }),
    );
    expect(s.people.map((p) => p.id)).toEqual(['a', 'b']);
    expect(s.exclusions).toEqual([{ from: 'a', to: 'b' }]);
    expect(s.result).toBeNull();
  });

  it('keeps a complete result', () => {
    const s = parseState(
      JSON.stringify({
        people: [
          { id: 'a', name: 'A' },
          { id: 'b', name: 'B' },
        ],
        result: {
          assignment: { a: 'b', b: 'a' },
          method: 'search',
          seed: 's',
          fingerprint: 'f',
          at: 5,
        },
      }),
    );
    expect(s.result).toEqual({
      assignment: { a: 'b', b: 'a' },
      method: 'search',
      seed: 's',
      fingerprint: 'f',
      at: 5,
    });
  });
});

describe('fingerprint', () => {
  it('changes with people and rules, not with exclusion order', () => {
    const p = [
      { id: 'a', name: 'A' },
      { id: 'b', name: 'B' },
      { id: 'c', name: 'C' },
    ];
    const f1 = fingerprint({
      people: p,
      exclusions: [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
      ],
    });
    const f2 = fingerprint({
      people: p,
      exclusions: [
        { from: 'b', to: 'c' },
        { from: 'a', to: 'b' },
      ],
    });
    expect(f1).toBe(f2);
    expect(fingerprint({ people: p, exclusions: [] })).not.toBe(f1);
    expect(fingerprint({ people: p.slice(1), exclusions: [] })).not.toBe(
      fingerprint({ people: p, exclusions: [] }),
    );
  });
});

describe('parseBulk', () => {
  it('reads the common formats', () => {
    expect(parseBulk('Ana <ana@x.io>\n"Ben", ben@x.io\nCy\n\n  dee@x.io  \nEli;eli@x.io')).toEqual([
      { name: 'Ana', email: 'ana@x.io' },
      { name: 'Ben', email: 'ben@x.io' },
      { name: 'Cy', email: '' },
      { name: 'dee', email: 'dee@x.io' },
      { name: 'Eli', email: 'eli@x.io' },
    ]);
  });
});
