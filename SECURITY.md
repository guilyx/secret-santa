# Security policy

## Supported versions

Only the latest version on `master` (the one deployed to GitHub Pages) gets fixes.

| Version                | Supported |
| :--------------------- | :-------- |
| 2.x                    | Yes       |
| 1.x (Python / PySide2) | No        |

## Reporting a vulnerability

Please report privately, not in a public issue:

- GitHub's [private vulnerability reporting](https://github.com/guilyx/secret-santa/security/advisories/new) (Security tab), or
- email erwin.lejeune15@gmail.com with "secret-santa security" in the subject.

Include what you found, how to reproduce it, and what an attacker could do with it. You'll get
an answer within a week. Once a fix is out, you'll be credited in the changelog unless you'd
rather not be.

## Scope

The app is static. There's no server, no account and no database: the organiser's list lives in
their own browser storage, and each person's match travels in their reveal link.

Things that are **known and by design**, so not vulnerabilities:

- **Reveal links are obfuscated, not encrypted.** The match sits in the URL fragment (after
  `#`), which browsers don't send to servers, and it's scrambled so it doesn't show in a chat
  preview. Anyone determined can decode it. The README says so.
- Anyone with the organiser's browser can see the draw with _Peek_.

Things that **are** in scope: script injection through names, wishlists or notes (they must
always render as text), a link that reveals someone else's match, or a draw that breaks a rule.
