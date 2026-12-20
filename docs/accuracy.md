# Accuracy

Measured on 20 December 2026 with version 1.0.0, on public posts from [GH Archive](https://www.gharchive.org/).

## Harmless posts

120 days between November 2025 and December 2026 were picked at random and put aside. The rules were finished without
looking at them, and then run once.

| | |
|---|---:|
| Posts by people other than the repository owner | 725,352 |
| of those, comments and reviews that rsGuard could hide | 580,603 |
| Hidden | 2 |
| **Hidden by mistake** | **0** |
| Labelled for review | 9 |

Both hidden comments belong to the December 2026 campaign. Of the nine labelled posts, two describe malware and one looks
like a lure itself. The other six are harmless.

Zero mistakes in a sample does not mean zero forever. With 580,603 independent comments, the true rate would be below about 1
in 190,000 with 95% confidence. Real comments are not fully independent, so take that as a rough guide.

For comparison, version 0.2.0 wrongly hid or warned about 34 of 355,455 posts from a different set of days. That set was
then used to write the new rules, together with 350,304 posts from December and March 2026. Version 1.0.0 hides nothing
harmless there either. It does post a warning on one issue whose author had pasted the attacker's command to complain
about it.

## Real attacks

| Campaign | Attack comments found | Hidden |
|---|---:|---:|
| PowerShell "fixes", 6 to 20 December 2026 | 80 | 80 |
| Archives with a password, 26 to 29 August 2024 | 29,402 | 29,388 |

The comments were collected with a separate text search and checked by pattern, not with rsGuard's own rules. But **the rules were
written with these campaigns in view**, so this shows that they fit known attacks. It does not predict the next one.
Nearly all of the August comments use one of three texts.

## What to keep in mind

- The archive does not say who is a member of a project. Only owners were left out, so many posts counted here would have
  been skipped in real use.
- Account age was estimated from the account number.
- Text of pull requests is missing from the archive for these dates, so it was not measured.
- The browser extension cannot see account age or reply time. It shows a milder notice in some cases where the Action
  hides the comment.

## Samples in this repository

`npm run benchmark` runs 78 malicious and 80 harmless samples. They were written for this project, so they only show that
nothing broke. They carry a `¦` inside commands and addresses, and no name in them resolves to a live download.

[Back to rsGuard](../README.md)
