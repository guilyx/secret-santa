# Contributing

Thanks for taking the time. This is a small static app, so the process is light.

## Set up

You need Node 22 (there's an `.nvmrc`, so `nvm use` works).

```bash
git clone https://github.com/guilyx/secret-santa
cd secret-santa
npm ci
npm run dev        # http://localhost:5173
```

## Before you open a PR

```bash
npm run check      # typecheck + lint + format check + tests
npm run build
```

`npm run format` fixes formatting. CI runs the same checks and a PR can't go in while they're red.

## Branches and commits

- Branch from `master` and name it by what it does: `fix/qr-size`, `feat/csv-export`, `docs/readme`.
- Write commit messages in [Conventional Commits](https://www.conventionalcommits.org/) style:
  `fix(draw): reject a household that covers everyone`.
- Keep a PR to one change. Two unrelated fixes are two PRs.

## Tests

Anything that changes the draw (`src/lib/draw.ts`), the links (`src/lib/link.ts`) or storage
(`src/lib/store.ts`) needs a test in `tests/`. The draw tests are the important ones: a draw
must never let someone give to themselves, must respect every rule, and must say clearly when
the rules make a draw impossible.

UI changes don't need unit tests, but please add a screenshot (dark and light) to the PR.

## Bugs and ideas

Use the [issue forms](https://github.com/guilyx/secret-santa/issues/new/choose). For a draw bug,
a seed plus the list of people and rules that reproduce it is the most useful thing you can send.
Please don't paste real people's reveal links.

Security problems go through the [security policy](SECURITY.md), not a public issue.

## Code of conduct

Taking part means following the [Code of Conduct](CODE_OF_CONDUCT.md).
