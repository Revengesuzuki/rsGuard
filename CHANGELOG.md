# Changelog

## 1.0.1

- Fixed: an attacker could keep a comment visible by adding a sentence such as "Don't open a new issue" or a masked mail
  address. rsGuard took the comment for a warning or a mail reply. A warning now has to be about the command or file.
- Fixed: a command dressed up as a quote was treated as somebody else's words.
- README: how to get updates, and when GitHub turns the hourly check off.

## 1.0.0

- Far fewer false alarms. Hiding a comment now takes three kinds of evidence, not only points. See
  [accuracy](docs/accuracy.md).
- Comments that quote or warn about an attack, and comments by the author of the thread, are never hidden.
- rsGuard remembers a comment you unhide and leaves it alone.
- It trusts the install commands in your README and 250 well-known installers.
- Suspicious posts get their own label, `needs-security-review`.
- Fixed: a pull request on a trusted project could make an address on raw.githubusercontent.com look safe.
- Commit comments are reported, no longer hidden.

If you changed `hide-at`, check it: the default went from 70 to 60 because rules are worth fewer points now.

## 0.2.0

First public version: GitHub Action, browser extension and command line tool with shared rules.

[Back to rsGuard](README.md)
