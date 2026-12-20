# secret santa

Draw a Secret Santa in your browser. Add everyone, say who shouldn't draw whom, then send each
person a private link that shows them their match and nothing else. No accounts, no server, no
Gmail password.

[![CI](https://github.com/guilyx/secret-santa/actions/workflows/ci.yml/badge.svg)](https://github.com/guilyx/secret-santa/actions/workflows/ci.yml)
[![Pages](https://github.com/guilyx/secret-santa/actions/workflows/pages.yml/badge.svg)](https://github.com/guilyx/secret-santa/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-8b95f0?style=flat)](LICENSE)
[![Live demo](https://img.shields.io/badge/demo-guilyx.github.io%2Fsecret--santa-8b95f0?style=flat)](https://guilyx.github.io/secret-santa/)

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshot-light.png">
  <img alt="The secret santa organiser: event name, date and budget, then the list of people." src="docs/screenshot.png">
</picture>

**Live:** <https://guilyx.github.io/secret-santa/>

## Learn from this project

A Secret Santa is a constrained derangement: bipartite matching, Hall's theorem, rejection sampling
and fair randomness. [docs/LEARNING.md](docs/LEARNING.md) has flashcards, the matching
LeetCode-style problems and exercises.

## Features

- **People**: name, plus optional email, household and wishlist. Paste a whole list at once
  (`Name <email>`, `Name, email` or just `Name`, one per line).
- **Rules**: nobody draws themselves; people in the same household never draw each other;
  one-way rules for anything else ("Louis can't draw Camille", for last year's match).
- **A draw that's checked before it runs**: if the rules make a draw impossible, it says exactly
  why ("Ana, Ben and Cy can only give to Dee and Eli") and which people to look at, instead of
  failing or looping.
- **A fair draw**: every valid assignment is equally likely. It shuffles everyone and keeps the
  first shuffle that breaks no rule. When the rules are so tight that this would take too long,
  it falls back to a randomised search and says so on the result.
- **Seeds**: type a seed and the same people + rules give the same draw, so a draw can be
  re-created later. Without one it uses the browser's crypto RNG.
- **Private reveal**: each person gets a link, a QR code, or a ready-made email draft. Their page
  shows who they're buying for, that person's wishlist, the budget, the date with a countdown,
  and your note. The organiser list keeps matches hidden unless you press _Peek_.
- Light and dark themes, works on a phone, keyboard accessible. The organiser's list is saved in
  their browser only.

### How private are the links?

The match is stored in the part of the link after `#`, which browsers never send to a server.
It's scrambled so a name doesn't show up in a chat preview, but it is **not encrypted**: someone
who sets out to decode a link can read it. That's the right trade for a family draw. Don't use it
for anything secret.

## Quick start

You need Node 22 (`nvm use` reads `.nvmrc`).

```bash
git clone https://github.com/guilyx/secret-santa
cd secret-santa
npm ci
npm run dev          # http://localhost:5173
```

## Scripts

| Script                 | What it does                                           |
| :--------------------- | :----------------------------------------------------- |
| `npm run dev`          | Dev server with hot reload                             |
| `npm run build`        | Typecheck, then build the static site into `dist/`     |
| `npm run build:single` | One self-contained HTML file in `dist-single/`         |
| `npm run preview`      | Serve the built `dist/` locally                        |
| `npm run typecheck`    | `tsc --noEmit`                                         |
| `npm run lint`         | ESLint                                                 |
| `npm run format`       | Prettier, writing fixes                                |
| `npm run format:check` | Prettier, check only                                   |
| `npm test`             | Vitest: draw, feasibility, links, storage              |
| `npm run check`        | typecheck + lint + format check + tests (what CI runs) |

## Project structure

```
src/
  main.ts          the organiser app and the reveal page
  styles.css       Ink & Iris theme, light and dark
  lib/
    draw.ts        feasibility check and the draw
    link.ts        encoding a match into a reveal link
    rng.ts         seeded and crypto RNG
    store.ts       localStorage, parsed defensively
tests/             vitest suites for each lib module
docs/              README screenshots
```

## How it works

The feasibility check models the draw as a bipartite graph (givers on one side, receivers on the
other, an edge wherever no rule forbids it) and looks for a perfect matching. When there isn't
one, Hall's theorem gives a set of givers with too few possible receivers, which is what the app
shows you. See [`src/lib/draw.ts`](src/lib/draw.ts).

The draw itself rejects shuffles until one breaks no rule. Every valid assignment is then equally
likely. Links are built in [`src/lib/link.ts`](src/lib/link.ts).

## Deployment

`.github/workflows/pages.yml` publishes `dist/` to GitHub Pages on every push to `master`. Turn it
on once under _Settings → Pages → Source: GitHub Actions_. The build uses relative paths, so any
static host works too.

## Contributing

Bug reports, ideas and PRs are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup and the
checks a PR needs to pass, and the [Code of Conduct](CODE_OF_CONDUCT.md).

## Security

Please report vulnerabilities privately. See [SECURITY.md](SECURITY.md).

## History

v1 (2019–2020) was a Python script and then a PySide2 desktop app that sent the draws through
Gmail with your password. v2 is a rewrite for the browser. See [CHANGELOG.md](CHANGELOG.md).

## License

MIT. See [LICENSE](LICENSE).
