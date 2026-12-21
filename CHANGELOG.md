# Changelog

## 1.1.0

- Lures in 16 more languages: Turkish, Spanish, Portuguese, French, German, Italian, Polish, Russian, Ukrainian,
  Indonesian, Vietnamese, Arabic, Hindi, Chinese, Japanese and Korean. A few of them had some words before. Warnings in
  these languages are recognized too, so a comment that warns others stays visible.
- Commands split over several steps: one step saves a script or puts it into a variable, a later one runs it.
- New rule `patched-build`: a "patched" or "fixed" build from another repository or a file host gets the label for
  review. This rule never helps to hide a comment.
- Fixed: writing about `curl | bash` without any address counted as a command.

## 1.0.2

Security release. Please update.

- Fixed: a command could name a trusted installer and still download from somewhere else. rsGuard then called it clean.
- Fixed: somebody could copy your comment into other threads and get your comment hidden. Only an author's own repeated
  posts count now, and repetition alone no longer allows hiding.
- Fixed: "this removes the malware" or a mail header at the top was enough to keep a lure visible.
- Fixed: one failed request to GitHub could cost the thread its warning. rsGuard now tries again, and a failed step no
  longer cancels the next one.
- When GitHub does not say who opened the thread or what your README trusts, rsGuard hides nothing and says so.
- Browser extension: a post that quotes a lure to warn about it is no longer treated as the lure.
- Fixed: `regsvr32` with a link to its documentation looked like an attack.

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
