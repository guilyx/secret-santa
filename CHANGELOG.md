# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Contributing guide, code of conduct, security policy, issue forms and a PR template.
- ESLint and Prettier, with `npm run check` running typecheck, lint, format check and tests.
- Dependabot for npm and GitHub Actions.

### Changed

- CI also runs lint and the format check, reads the Node version from `.nvmrc`, and cancels
  superseded runs.

## [2.0.0] - 2026-12-19

A rewrite for the browser.

### Added

- Static Vite + TypeScript app: people with optional email, household and wishlist; bulk paste.
- Rules: no self-draws, households never draw each other, one-way "can't draw" rules.
- Feasibility check before drawing (Hall's theorem via bipartite matching) that names the
  people causing an impossible draw.
- Uniform random draw over all valid assignments, with a seeded mode for reproducible draws.
- Private reveal per person by link, QR code or email draft, with wishlist, budget, date
  countdown and an organiser note.
- Light and dark themes, phone layout, keyboard support.
- GitHub Pages deploy workflow.

### Removed

- The Python script and PySide2 desktop app, and sending draws through Gmail with a password.

## [1.x] - 2019-2020

A Python script, then a PySide2 desktop app that emailed each person their match through Gmail.

[2.0.0]: https://github.com/guilyx/secret-santa/pull/11
