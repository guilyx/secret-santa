# secret santa

Draw a Secret Santa in your browser. Add everyone, say who shouldn't draw whom,
then send each person a private link that shows them their match and nothing
else. No accounts, no server, no Gmail password.

## What it does

- **People**: name, plus optional email, household and wishlist. Paste a whole
  list at once (`Name <email>`, `Name, email` or just `Name`, one per line).
- **Rules**: nobody draws themselves; people in the same household never draw
  each other; one-way rules for anything else ("Louis can't draw Camille", for
  last year's match).
- **A draw that's checked before it runs**: if the rules make a draw impossible,
  it says exactly why ("Ana, Ben and Cy can only give to Dee and Eli") and which
  people to look at, instead of failing or looping.
- **A fair draw**: every valid assignment is equally likely. It shuffles
  everyone and keeps the first shuffle that breaks no rule. When the rules are
  so tight that this would take too long, it falls back to a randomised search
  and says so on the result.
- **Seeds**: type a seed and the same people + rules give the same draw, so a
  draw can be re-created later. Without one it uses the browser's crypto RNG.
- **Private reveal**: each person gets a link, a QR code, or a ready-made email
  draft. Their page shows who they're buying for, that person's wishlist, the
  budget, the date with a countdown, and your note. The organiser list keeps
  matches hidden unless you press *Peek*.
- Light and dark themes, works on a phone, keyboard accessible. The organiser's
  list is saved in their browser only.

### How private are the links?

The match is stored in the part of the link after `#`, which browsers never
send to a server. It's scrambled so a name doesn't show up in a chat preview,
but it is **not encrypted**: someone who sets out to decode a link can read it.
That's the right trade for a family draw. Don't use it for anything secret.

## Develop

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # vitest: draw, feasibility, links, storage
npm run typecheck
npm run build        # static site in dist/
npm run build:single # one self-contained HTML file in dist-single/
```

The draw logic is in [`src/lib/draw.ts`](src/lib/draw.ts) (Hall's theorem via
bipartite matching for the feasibility check), links in
[`src/lib/link.ts`](src/lib/link.ts).

## Deploy

`.github/workflows/pages.yml` publishes `dist/` to GitHub Pages on every push to
`master`. Turn it on once under *Settings → Pages → Source: GitHub Actions*. The
build uses relative paths, so any static host works too.

## History

v1 (2019–2020) was a Python script and then a PySide2 desktop app that sent the
draws through Gmail with your password. v2 is a rewrite for the browser.

## License

MIT. See [LICENSE](LICENSE).
