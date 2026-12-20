# Learning notes: secret-santa

The first version mailed matches through Gmail; the rebuild treats the draw as what it really is:
a **constrained derangement**, which is a bipartite matching problem with a fairness requirement.
After reading this you should be able to explain how the app proves a draw is possible (or says
exactly why it isn't), why the draw is uniform, and where that guarantee stops.

![The rules step with a three-person household out of five people: the app explains that Cy, Ben and Ana can only give to Dee and Eli, so someone would be left without a match](learning/hall-violation.png)

_A real run (`npm run build && npx vite preview`): five people, three of them in one household.
The message is a Hall's-theorem certificate, computed by the code below._

## Concept map

```mermaid
flowchart LR
  R[People + households + one-way rules] --> A[allowed matrix<br/>bipartite graph]
  A --> K[Kuhn's max matching]
  K -->|perfect| OK[a draw exists]
  K -->|not perfect| H[Hall violator<br/>alternating BFS]
  OK --> RS[Rejection sampling<br/>uniform over valid draws]
  RS -->|too many tries| BT[Randomised backtracking<br/>valid, not uniform]
  RNG[sfc32 seeded / crypto RNG] --> RS
  RNG --> BT
  RS --> L[Reveal links<br/>XOR + base64url in the fragment]
```

- **Constraints as a graph.** Giver × receiver boolean matrix:
  [`allowedMatrix`](../src/lib/draw.ts#L26).
- **Bipartite matching.** Kuhn's augmenting paths: [`maxMatching`](../src/lib/draw.ts#L45).
- **Hall's theorem as an error message.** [`feasibility`](../src/lib/draw.ts#L67), BFS from
  [line 98](../src/lib/draw.ts#L98).
- **Fair randomness.** Fisher–Yates + rejection: [`draw`](../src/lib/draw.ts#L165),
  [`shuffle`](../src/lib/rng.ts#L60).
- **Backtracking search with a heuristic.** [`search`](../src/lib/draw.ts#L132).
- **Seeded vs cryptographic RNG.** [`seededRng`](../src/lib/rng.ts#L29) (cyrb128 → sfc32),
  [`cryptoRng`](../src/lib/rng.ts#L47).
- **Stateless sharing.** The match lives in the URL fragment: [`link.ts`](../src/lib/link.ts).
- **Cache invalidation.** A canonical fingerprint marks a draw stale:
  [`fingerprint`](../src/lib/store.ts#L40).

## Flashcards

<details>
<summary><b>Q:</b> What is a derangement, and how does Secret Santa relate to it?</summary>

**A:** A permutation with no fixed point: nobody maps to themselves. The plain draw is a random
derangement. Households and one-way rules forbid more cells of the giver × receiver matrix, so the
real problem is "a random perfect matching in a bipartite graph" (the
[`allowed`](../src/lib/draw.ts#L26) matrix is that graph).

</details>

<details>
<summary><b>Q:</b> With only the "not yourself" rule, how many shuffles does rejection sampling need on average?</summary>

**A:** The share of permutations that are derangements tends to `1/e ≈ 0.368`, so about
`e ≈ 2.7` shuffles. The tests use n = 4, where there are 9 derangements out of 24. Each extra
rule lowers the acceptance rate; `maxTries = 50_000` bounds the loop
([`draw`](../src/lib/draw.ts#L178)).

</details>

<details>
<summary><b>Q:</b> Why is "shuffle, keep the first one that breaks no rule" exactly uniform?</summary>

**A:** Fisher–Yates gives every permutation probability `1/n!`. Conditioning on "valid" keeps the
valid ones equally likely: each has `(1/n!) / P(valid)`. That is rejection sampling. A test draws
many times on 4 people and checks the 9 derangements come out close to evenly.

</details>

<details>
<summary><b>Q:</b> Why not just build a draw person by person, picking a random allowed receiver each time?</summary>

**A:** It can dead-end (the last person is left with only themselves), and even with a restart it
is **not** uniform: early givers' choices skew who is left. That is why greedy picking is only the
fallback, inside a backtracking search, and the result is labelled `method: 'search'` ("tight
rules: searched" in the UI).

</details>

<details>
<summary><b>Q:</b> How does Kuhn's algorithm find a maximum matching?</summary>

**A:** For each giver `u`, DFS over allowed receivers. A receiver that is free, or whose current
giver can be moved to another receiver (recursive call), is taken: that is an **augmenting path**
([`tryKuhn`](../src/lib/draw.ts#L48)). With an adjacency matrix it runs in O(n³), fine for a
family.

</details>

<details>
<summary><b>Q:</b> State Hall's marriage theorem, and show where the code uses it.</summary>

**A:** A bipartite graph has a matching covering every giver **iff** every group S of givers can
reach at least |S| receivers. When Kuhn's matching is not perfect, the code BFSes alternating paths
from an unmatched giver ([L98–L114](../src/lib/draw.ts#L98)); the givers reached (S) can only reach
receivers N with |N| = |S| − 1. That pair is the message in the screenshot.

</details>

<details>
<summary><b>Q:</b> Why does every receiver found in that BFS already have a giver?</summary>

**A:** If one were free, the BFS path from the unmatched giver to it would be an augmenting path,
and the matching would not have been maximum. So each receiver in N is matched to a giver that
joins S, giving |S| = |N| + 1. That's the proof that the explanation is always correct.

</details>

<details>
<summary><b>Q:</b> Why check "can give to nobody" and "nobody may give to" before running the matching?</summary>

**A:** They are the two smallest Hall violations (|S| = 1 on either side) and give the clearest
message: "X can't give to anyone". It is cheap to scan rows and columns of the matrix first
([L75–L92](../src/lib/draw.ts#L75)).

</details>

<details>
<summary><b>Q:</b> In the backtracking search, why sort givers by how few receivers they can take?</summary>

**A:** "Most constrained variable first" (the MRV heuristic from constraint satisfaction). A giver
with one option fails fast if it is taken, so the search prunes early. The order is shuffled
before the stable sort so ties are broken randomly ([L135](../src/lib/draw.ts#L135)).

</details>

<details>
<summary><b>Q:</b> Is the result one big gift loop?</summary>

**A:** Not necessarily. A permutation splits into cycles, so you can get Ana → Ben → Ana next to a
separate loop of three. The code only promises a valid permutation. Forcing a single cycle is a
Hamiltonian-cycle-style constraint, much harder in general (see exercise 3).

</details>

<details>
<summary><b>Q:</b> Seeded or crypto RNG: when is each used, and why?</summary>

**A:** With a seed, [`seededRng`](../src/lib/rng.ts#L29) hashes the text with cyrb128 into four
32-bit words and runs sfc32, so the same people + rules + seed give the same draw. Without one,
[`cryptoRng`](../src/lib/rng.ts#L47) uses `crypto.getRandomValues`, so nobody can predict the draw
from the time or a guessable state.

</details>

<details>
<summary><b>Q:</b> Spot the (tiny) bias: is <code>Math.floor(rng() * n)</code> perfectly uniform?</summary>

**A:** Not quite. `rng()` has 2³² possible values, and 2³² is rarely a multiple of `n`, so some
indices get one extra value: bias up to about `n / 2³²`. For a party of 20 that is ~5 × 10⁻⁹,
negligible. Libraries that need exactness use rejection on the integer range
([`randomInt`](../src/lib/rng.ts#L55)).

</details>

<details>
<summary><b>Q:</b> Why is the reveal link "scrambled" but not encrypted?</summary>

**A:** [`xor`](../src/lib/link.ts#L27) uses a fixed key that ships in the JavaScript. Anyone can
read the source, and since every payload starts with `{"v":1,` a known-plaintext attack recovers
the keystream anyway. It only stops names showing in a chat preview. The README says so; the
fragment (`#r=…`) at least never reaches a server.

</details>

<details>
<summary><b>Q:</b> Why does the fingerprint sort the exclusions?</summary>

**A:** To make it **canonical**: the same rules entered in a different order must not mark a draw
stale. Event name or budget are left out on purpose, they don't change who may draw whom
([`fingerprint`](../src/lib/store.ts#L40)).

</details>

<details>
<summary><b>Q:</b> LeetCode-style: which classic problems does this repo touch?</summary>

**A:**

- **LC 634 Find the Derangement of An Array** (count derangements: `D(n) = (n−1)(D(n−1) + D(n−2))`).
- **LC 384 Shuffle an Array** (Fisher–Yates, [`shuffle`](../src/lib/rng.ts#L60)).
- **LC 1820 Maximum Number of Accepted Invitations** (bipartite matching, the same Kuhn DFS).
- **LC 46 Permutations** / **LC 37 Sudoku Solver** (backtracking with pruning, like `search`).

</details>

<details>
<summary><b>Q:</b> Interview: "how would you test that a random draw is fair?"</summary>

**A:** Use a small case where you can enumerate every valid outcome (4 people → 9 derangements),
draw many times with a seeded RNG, and compare counts (a chi-square test, or a tolerance like the
repo's test). Add a brute-force cross-check: the repo compares `feasibility` with an exhaustive
search on random small instances ("agrees with brute force").

</details>

## Try it yourself

1. **Tell the user when it searched.** Count how many tries the rejection loop used and show "drawn
   fairly in N tries" next to the result.
   <details><summary>Hint</summary>Return <code>t</code> from the loop in <code>draw</code> as
   part of <code>DrawResult</code>, and render it where the UI prints <code>method</code>.</details>

2. **No two-person swaps.** Add an option that rejects draws with a 2-cycle (A gives to B and B to
   A).
   <details><summary>Hint</summary>Extend <code>isValid</code>: for each <code>i</code>,
   <code>perm[perm[i]] !== i</code>. Rejection stays uniform over the new valid set.</details>

3. **One big loop.** Add a "single circle" mode: everyone in one cycle.
   <details><summary>Hint</summary>Shuffle the people into an order and give
   <code>order[k]</code> to <code>order[k + 1]</code> (wrapping). With rules, reject orders that
   break one. Uniform over valid cycles, but feasibility now needs a Hamiltonian-cycle check, so
   cap the tries.</details>

4. **Predict the effort.** Count valid assignments exactly (the permanent of the `allowed` matrix)
   with a bitmask DP, and switch to search up front when `count / n!` is tiny.
   <details><summary>Hint</summary><code>dp[mask]</code> = ways to assign the first
   <code>popcount(mask)</code> givers to the receivers in <code>mask</code>. O(n · 2ⁿ), fine up to
   about 20 people.</details>

5. **Uniform even when tight.** Replace the backtracking fallback with exact uniform sampling using
   the counts from exercise 4.
   <details><summary>Hint</summary>Pick giver 0's receiver with probability proportional to the
   number of completions, then recurse on the smaller mask.</details>

## Go deeper

- Philip Hall, "On Representatives of Subsets", _Journal of the London Mathematical Society_, 1935.
  Hall's marriage theorem.
- Harold W. Kuhn, "The Hungarian Method for the Assignment Problem", _Naval Research Logistics
  Quarterly_, 1955.
- Donald Knuth, _The Art of Computer Programming_, Vol. 2, section 3.4.2 (random permutations,
  Fisher–Yates as Algorithm P).
- Thomas Cormen et al., _Introduction to Algorithms_ (CLRS), chapter on maximum flow (bipartite
  matching).
- Stuart Russell and Peter Norvig, _Artificial Intelligence: A Modern Approach_, chapter on
  constraint satisfaction problems (backtracking, MRV).
