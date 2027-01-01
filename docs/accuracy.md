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

## Check of version 1.0.1

Version 1.0.1 changes when a warning or a quote keeps a post visible. On 21 December 2026 it ran next to 1.0.0 on the
same posts:

| Posts | Count | Hidden by 1.0.0 | Hidden by 1.0.1 |
|---|---:|---:|---:|
| Three random hours from each of 120 days, November 2025 to December 2026 | 524,102 | 0 | 0 |
| December 2026 campaign | 116,943 | 80 | 80 |
| August 2024 campaign | 937,553 | 29,400 | 29,400 |

Every verdict was the same in both versions. No post in this data used the trick that 1.0.1 closes, so six invented
samples cover it. Account age was only estimated, and some of the 120 days may also be in the first measurement.

## Check of version 1.0.2

Version 1.0.2 is stricter about trusted installers and about what counts as a warning. On 21 December 2026 it ran next to
1.0.1 on the same posts:

| Posts | Count | Comments hidden by 1.0.1 | Comments hidden by 1.0.2 |
|---|---:|---:|---:|
| One random hour from each of 120 days, November 2025 to December 2026 | 207,781 | 0 | 0 |
| All hours from 6 to 20 December 2026 | 145,156 | 80 | 80 |

Every verdict was the same in both versions, also when every author was treated as a two-day-old account that replied
after 30 seconds. No post in this data used the tricks that 1.0.2 closes, so invented samples cover them. The check looks at
one post at a time, so it does not include the change to repeated posts.

## Check of version 1.1.0

Version 1.1.0 adds languages, commands split over steps and a rule for "patched" builds. The rules were finished first and
then run once on hours nobody had looked at. On 21 December 2026 version 1.1.0 ran next to 1.0.2 on the same posts:

| Posts | Count | Comments hidden by 1.0.2 | Comments hidden by 1.1.0 | Labelled by 1.0.2 | Labelled by 1.1.0 |
|---|---:|---:|---:|---:|---:|
| New random hour from each of 120 days, November 2025 to December 2026 | 197,893 | 1 | 1 | 3 | 5 |
| All hours from 6 to 20 December 2026, used while writing the rules | 145,156 | 80 | 80 | 15 | 19 |

The two extra labels in the first row are both harmless: a reviewer linking a fixed release of another project, and the log
of a Chinese bot. No new comment was hidden, also when every author was treated as a two-day-old account that replied
after 30 seconds.

The data holds no lure in one of the new languages, and very few posts in Hindi, Turkish or Indonesian. How well the word
lists catch real ones is not known. Native speakers can [correct them](../CONTRIBUTING.md).

## Check of version 1.2.0

Version 1.2.0 closes several ways to hide an honest comment by mistake, and adds the rules `fix-archive` and
`workflow-code`. The rules were frozen first and then run once on hours nobody had looked at. On 21 December 2026 version
1.2.0 ran next to 1.1.0 on the same posts:

| Posts | Count | Hidden by 1.1.0 | Hidden by 1.2.0 | Labelled by 1.1.0 | Labelled by 1.2.0 |
|---|---:|---:|---:|---:|---:|
| New random hour from each of 119 days, November 2025 to December 2026 | 195,998 | 0 | 0 | 2 | 2 |
| All hours from 6 to 20 December 2026, used while writing the rules | 145,156 | 80 | 80 | 19 | 19 |

If every author were a two-day-old account that replies after 30 seconds, 1.1.0 would hide one harmless post in the first
row and 1.2.0 none. The price is more labels: 58 instead of 38.

Two waves of `fix.zip` links, on 5 July and 29 November 2026, were used to write `fix-archive`. It labels all 24 comments
found there. Version 1.1.0 missed every one. Nothing is hidden for this alone, so somebody has to look at the label.

The branch name check ran on 174,977 newly opened pull requests from the hours used while writing the rules. It reported
seven, all with shell code in the name.

What the Action does on GitHub was tested against an imitation of its API, not in a live repository.

## Check of version 1.2.1

Version 1.2.1 corrects mistakes, some of them new in 1.2.0. On 22 December 2026 it ran next to 1.2.0 on the same posts,
after the rules were finished:

| Posts | Count | Hidden by 1.2.0 | Hidden by 1.2.1 | Labelled by 1.2.0 | Labelled by 1.2.1 |
|---|---:|---:|---:|---:|---:|
| New random hour from each of 89 days, November 2025 to December 2026 | 141,814 | 0 | 0 | 3 | 3 |
| All hours from 6 to 20 December 2026, used while writing the rules | 145,156 | 80 | 80 | 19 | 19 |

Every verdict was the same in both versions, also when every author was treated as a two-day-old account that replied after
30 seconds. No post in this data used the tricks that 1.2.1 closes, so invented samples cover them.

A sentence can still turn a comment that would be hidden into one that only gets a warning and a label. No list of words
can tell every honest question from a pretended one.

## Check of version 1.3.0

On 22 December 2026 version 1.3.0 ran next to 1.2.1 on the same posts:

| Posts | Count | Hidden by 1.2.1 | Hidden by 1.3.0 | Labelled by 1.2.1 | Labelled by 1.3.0 |
|---|---:|---:|---:|---:|---:|
| New random hour from each of 70 days, November 2025 to December 2026 | 130,755 | 0 | 0 | 4 | 4 |

No verdict changed. So this shows that the new rules stay quiet, and not that they find new attacks. The support chat rule
was tried on all posts stored from earlier checks as well, about 1.2 million. It matched three replies, all from the same
scam, and first also one harmless reply. The rule was narrowed after that.

The archive holds no changed files. As a stand-in, the source files of about 480 popular npm and PyPI packages were read as
if a pull request had added them. `hidden-code` first matched four files with very deep indentation, and its limit was
raised. After that it matched nothing in 134,155 files of packages that had not been used before, and neither did
`scrambled-code`. How often honest pull requests trigger `weaker-workflow` is unknown.

## Check of version 1.3.1

On 22 December 2026 version 1.3.1 ran next to 1.3.0 on hours that were picked after its rules were finished:

| Posts | Count | Hidden by 1.3.0 | Hidden by 1.3.1 | Labelled by 1.3.0 | Labelled by 1.3.1 |
|---|---:|---:|---:|---:|---:|
| 110 random hours, November 2025 to December 2026 | 177,266 | 1 | 1 | 11 | 15 |

The four new labels are all shell code aimed at a workflow, in repositories that look like security exercises. Since 1.3.1
a dangerous post that stays visible gets the public warning. That happened once in this data, on one of these four posts.

The changed files of 1,284 pull requests from forks were read with git, as they were when the pull request was opened. 16 of
them (1.2%) would get a label: 13 for `agent-config` and 3 for `weaker-workflow`. All three add `pull_request_target`.
Of the 64 that touch a workflow, that is 4.7%. The sample leaves out pull requests that changed after they were opened.

Hiding, unhiding, editing, labelling and warning were tried on the real GitHub with version 1.3.0, in a test repository
with one account. The comment was hidden within 25 seconds. Pull requests from forks were not tried there.

## Check of version 1.3.3

On 22 December 2026 version 1.3.3 ran next to 1.3.2 on data that had been used before, so this only shows that nothing
got worse. All 181,327 posts (152 hours) got the same result. So did all 1,493 pull requests from forks: 11 get a label for
`agent-config` and 1 for `weaker-workflow`.

Those files were read with git, which leaves nothing out. How often GitHub leaves out a file was not measured. None of the
pull requests changes more than 500 lines of a workflow or an editor task file.

## Check of version 2.0.0-beta.1

The rules for posts are the same as in 1.3.4, so posts get the same scores. New are the rules for files. On 22 December 2026
both versions ran on the changed files of 1,361 pull requests from forks, one per repository, read with git. The sample is
not new.

| | 1.3.4 | Beta |
|---|---:|---:|
| Pull requests that would get a label | 9 (0.7%) | 1 (0.1%) |
| because of `agent-config` | 8 | 0 |
| because of `weaker-workflow` | 1 | 1 |

In the other eight, the only finding was a change to written instructions for AI assistants. They are now listed in the
report. No attack was found among these files, so this says nothing about how many attacks the beta finds.

The beta ran in a live test repository with one account, changed only so that it does not skip the owner. It hid two imitated
lures posted 9 seconds apart and wrote one warning for both. A third one that asked "Is this safe?" stayed visible, and the
warning then said that only some were hidden. After one comment was unhidden and the label removed, a sweep left both alone.
In a pull request it found an editor task that starts by itself in a file of 45,013 lines, whose changes GitHub leaves out.

Later that day, runs were started in the same second, stopped halfway and made late there. Three runs that each found another
lure in the same thread left one warning that knew all three, twice in a row. So did two sweeps and a run for a new comment. A
sweep that had last finished 95 minutes earlier found a lure that was too old for its usual hour. Pull
requests from forks were tested against a simulated GitHub only.

## Check of version 2.0.0-beta.2

On 22 December 2026 the rules of beta 2 ran next to those of beta 1 on 301,815 posts and on the files of 1,492 pull requests from
forks. All of this data had been used before, also while writing these rules, so it cannot show how the rules do on new posts.

| | Beta 1 | Beta 2 |
|---|---:|---:|
| Comments hidden | 83 | 83 |
| Honest comments among them | 0 | 0 |
| Issues with a wrong malware label | 1 | 0 |
| Issues with shell code for workflows in the title, of 3 | 0 | 3 |
| Pull requests with a label | 2 | 3 |

No honest post got a new label. The new label on a pull request is right: it adds an install script that reads the token of the
workflow. Three real issues of the wallet campaign, from another hour, get a label too. A check on hours that nobody has looked
at follows below.

## Check of version 2.0.0

On 23 December 2026 beta 2 and 2.0.0 ran on 123 hours that no earlier check had used: 120 random hours from January to October
2025, and the three hours from 21:00 to 24:00 UTC on 22 December 2026, after the rules of beta 2 were finished.

| | |
|---|---:|
| Posts by people other than the repository owner | 992,835 |
| of those, comments and reviews that rsGuard could hide | 591,746 |
| **Hidden** | **0** |
| Labelled for review | 30 |
| Releases that are only reported | 7 |

Of the 30 labelled posts, 11 send people to a fake support chat and one tries to run code in a workflow. Three put invisible text
into a file name. The other 15 look honest, about one in 66,000 posts. No fake fix was found in these hours, so they say nothing
about how many attacks 2.0.0 catches.

Beta 2 also labelled 10 honest comments that link to a build of the same project in another repository. That was fixed after
this check, so the 30 is a little better than a first look would show. Every other post got the same result from both.

## Check of version 2.1.0

On 23 December 2026 the rule `side-job` was written with 162,485 posts from 160 random hours of 2026. It finds the 111 offers in
them. Then it ran on 273 other hours, 150 from 2026 and the 123 hours of the last check:

| | 2026 | 2025 |
|---|---:|---:|
| Posts | 148,237 | 991,589 |
| Offers labelled | 65 | 0 |
| Honest posts among them | 0 | 0 |

The first version of the rule labelled 64. A wide text search over the same hours of 2026 found one more offer, so the rule was
changed and all 273 hours were checked again.

Everything else got the same result as in 2.0.1. In the hours of 2026, two comments were hidden, both fake fixes of the December
campaign.

## Check of version 2.2.0

On 23 December 2026 version 2.1.0 ran on hours that were picked for this check: 33 whole days of 2026, 60 random hours from September
to December 2024, 60 of 2025 and 80 of 2026, and six hours of the same night. Some single hours of 2025 and 2026 may have
been in an earlier check.

| Version 2.1.0 | |
|---|---:|
| Posts by people other than the repository owner | 1,880,930 |
| of those, comments and reviews that rsGuard could hide | 1,259,519 |
| Hidden | 4 |
| **Hidden by mistake** | **3** |

The three were a copied console, a test report and a shared disk image. The archive does not say whether their authors are
members, whose posts rsGuard skips. Version 2.2.0 hides none of the three and still hides all 81 comments that
2.1.0 hides between 6 and 20 December.

The new rules were written with a wave of fake fixes from 5 to 9 July 2026. They were then frozen and run on 288 hours from
the end of June, July and the end of November 2026, and on the 140 random hours:

| Frozen rules | |
|---|---:|
| Posts | 809,513 |
| Posts that only the new version labels | 12 |
| Honest posts among them | 1 |

Six of the 12 belong to the same wave, a day earlier, and five are fake support chats. The honest one is a patch for a
library, attached by an account that seems to be younger than 60 days. The disk image turned up in these hours, so its fix
came after this check. From 4 to 9 July, 2.1.0 labels 19 comments of the wave and 2.2.0 labels 96. How many more there
were is not known. A list of comments by new accounts on those days, made without rsGuard, showed no other fake fix.

## Check of version 2.3.0

On 23 December 2026 the new rules were written with the hours of the last check and then ran next to 2.2.0 on hours that no check
of the same day had used. The first run had 239 random hours from September 2024 to December 2026. Two rules were
corrected after it, so a second run followed with 50 other random hours and
308 hours from 13 days of 2026.

| | First run | Second run |
|---|---:|---:|
| Posts | 1,189,377 | 575,107 |
| Posts that only the new version labels | 16 | 14 |
| `coin-recovery` | 12 | 9 |
| `support-chat` | 3 | 5 |
| `odd-archive` | 1 | 0 |
| Honest posts among them | 1 | 0 |

The honest one was a file with a Japanese name, which GitHub had renamed to `default.zip`. The rule no longer compares names of
attached files. `odd-archive` found nothing else in these hours. It rests on a few comments from July and November 2026,
so how useful it is remains open. The lists for other languages were hardly tested either: a handful of real posts in
Russian, Spanish and Italian, none in the others.

A wide text search over the first run showed two ads that `coin-recovery` missed. It now finds one of them.

2.2.0 hid 23 comments in both runs. 22 offer cracked programs with a password. One was honest: code with an empty password
next to a link. That is fixed in 2.3.0.

### Honest posts

Later the same day `side-job`, `coin-recovery`, `support-chat` and `odd-archive` ran on 481 hours that no check had used, from
September 2024 to October 2026. The rules were corrected after the first 178 hours. Every new kind of labelled post was read:

| | First part | Second part |
|---|---:|---:|
| Posts | 942,410 | 1,530,439 |
| `side-job` | 68 | 235 |
| `support-chat` | 9 | 26 |
| `coin-recovery` | 3 | 7 |
| `odd-archive` | 0 | 0 |
| Honest posts among them | 0 | 0 |

Each post was also judged as if its account were one day old. One honest comment got a label that way: a test build on a host
that gives every file a random name. Texts written for this check showed more weak spots. Labels went to a warning about a recovery
scam, somebody who asks for a job, a contributor's own demo with a chat in it and a saved game with a plain description. All of
these are corrected and in `corpus/benign.jsonl`. In the stored posts the corrected rules lost none of the lures that they
found before. A stranger who links a real support page on a free web host still gets a label.

### Comments

HTML comments are now found the way GitHub's Markdown does it. This was compared with cmark-gfm, the parser that GitHub publishes,
on about 2 million texts put together at random from comment marks, code, lists, quotes and tags. In none of them did rsGuard take
visible text for a comment. Where the two may disagree, it reads a comment as text. On 3,743 real posts with a comment in them,
rsGuard reads every word that the parser shows, and in four of them it also reads a comment as text.

For false alarms the change ran on 180 more hours, 679,978 posts that no check of the same day had used. No result changed.
The last corrections ran on 60 other hours, 119,305 posts, 7,041 of them with a comment. No result changed there either.
Among 70,776 stored posts from the earlier checks one honest review comment lost its label.

## Check of version 2.4.0

On 23 December 2026 every post in 250 unused hours of November and December 2026 went through 2.3.0: 83,606 posts, 15 of them
labelled or hidden. From the rest, 2,944 posts were picked by account age, contact details, downloads and typical words, and read
one by one. 54 of them were certainly or probably unwanted. Most were ordinary advertising, which rsGuard leaves alone. The
most common ones that harm people were job offers from one mailbox (6) and ads for betting, sex and personal data.

The changes were finished before the hours in this table were opened. Every new label was read:

| | Nov, Dec 2026 | May to Oct 2026 |
|---|---:|---:|
| Hours | 121 | 900 |
| Posts | 40,950 | 572,510 |
| New labels | 9 | 14 |
| Honest posts among them | 0 | 0 |

Eight of the nine and all of the 14 are ads for betting or sex, many from the same campaigns. `workflow-code` found nothing new
there, so its new form rests on two comments. Only some languages of `shady-ad` appear in these hours.

Later the same day `shady-ad` ran on the 481 hours that the check of 2.3.0 describes, and was corrected after the first 178:

| | First part | Second part |
|---|---:|---:|
| Posts | 942,410 | 1,530,439 |
| `shady-ad` | 66 | 171 |
| Honest posts among them | 0 | 0 |

Judged as if the account were new, a request to block a betting site was called an ad. Texts written for this check showed the
same for a thesis about comments that advertise betting, a hacked village website and a game portal that does not load. These are
corrected and in `corpus/benign.jsonl`. The rule now takes two typical words from a new account, or one next to several common
betting words, and it knows the words of filters and spam detectors in more languages. That costs 4 of the 161 ads that it found
before.

This version also prepares the phrases of the other languages later than before. To see that nothing else changed, both ways ran
on about 267,000 stored posts with letters or signs outside ASCII, with 14 questions about each. All answers were the same.

## Check of version 2.5.0

On 24 December 2026 two rules were written for texts that 2.4.1 missed. `fake-notice` was made with a wave of fake sign-in alerts from
15 March 2025: seven accounts opened 1,356 issues with one text in an hour. 2.4.1 gave them no points, and now all of them get a
label. A second text, posted 1,467 times the next day at 12:00 UTC, already got one because its address imitates GitHub.

`wallet-prize` was made from a [report](https://www.ox.security/blog/openclaw-github-phishing-crypto-wallet-attack/) and
invented samples. None of the hours below had such a post. The [check of 2.5.1](#check-of-version-251) looked for real ones.

Both ran on hours that no check had used. After the first 300 hours `wallet-prize` was made narrower, so 200 others followed:

| | First run | Second run |
|---|---:|---:|
| Posts | 2,051,096 | 1,337,800 |
| `fake-notice` | 294 | 1 |
| `wallet-prize` | 3 | 0 |
| Honest posts among them | 3 | 1 |

The 294 are the second text again, an hour later, and 2.4.1 labelled them too. The three honest ones are two updates of a package and
a list of changes, long texts in which words such as "tokens", "claim" and "you won't" are far apart. The words must now be close together. The honest one in
the second run is only a link to GitHub's own bug bounty on another site. That site is now allowed, and the name of a link no longer counts
as an alert. Both changes came after the runs and can only take labels away. Texts like these are in `corpus/benign.jsonl`. No post in these hours changed because of the new words of `urgent-alert`.

## Check of version 2.5.1

The last corrections of 2.5.0 came after its check, so the released code ran again on 24 December 2026, on 200 hours that no check had
used: 1,346,437 posts, none of them with a label from the new rules or the new words.

The rules of 2.5.1 then ran next to 2.5.0 on other unused hours. After the first 300 hours `unknown-script` was added, after the
next 400 hours three mistakes were corrected, and 199 other hours followed:

| | First run | Second run | Third run |
|---|---:|---:|---:|
| Posts | 1,896,995 | 2,745,147 | 1,307,270 |
| `phone-scam` | 1 | 7 | 1 |
| `archive-password` in a long text | 0 | 0 | 1 |
| `agent-secret`, `hidden-instructions` | 0 | 3 | 0 |
| `unknown-script` | not there yet | 2 | 6 |
| Honest posts among them | 0 | 5 | 6 |

Four of the `phone-scam` posts are ads with the number of a false support desk. The other five answer such an invoice by mail and
quote it, so the label is on the right thread. The long text offers a browser as a download with a password.

Three mistakes of the second run were a program that prints tokens and two issues of a template that asks people to leave secrets out. They
are corrected. All eight `unknown-script` posts are honest. Most name the installer of the project itself. The archive has no README, and rsGuard trusts
the commands in it, so fewer would get the label in real use. One had a known installer next to a harmless download, which is corrected.
The rule stays, because without it a lure in a language that rsGuard does not know passes from any old account. It is
the weakest of the new ones, about one honest label in 500,000 posts, and never helps to hide a comment.

The new parts of `secret-reader` and the links in HTML have not met a real case.

### Real scams and real orders to assistants

`wallet-prize` and `agent-secret` were then tried on texts from public reports, and on the posts themselves, which are still in the archive. Both
had missed most of them, so they were extended.

| Posts that mention at least eight people | Posts | 2.5.0 | 2.5.1 |
|---|---:|---:|---:|
| Fake airdrop in the name of OpenClaw, 18 March 2026 | 202 | 113 | 202 |
| Fake offers of Gitcoin, Y Combinator, Aave and Kamino, 20 to 24 September 2025 | 10,514 | 0 | 10,514 |
| 64 other hours, not looked at before the change | 6,033 | not run | 6,033 |

The first two rows are the posts that the rule was extended with, so they only show that it works. The third row has the same campaigns at
other hours, and 2,435 posts of one in the name of Lido that the rule had not been made for. All of them were posted in
repositories of the scammers, who mention strangers there. rsGuard sees them only when you open one with the browser extension, or when somebody
posts such a text in your repository.

Of eight published texts with orders to an AI assistant, 2.5.0 labels two and 2.5.1 all of them, one only when it stands in the title, as in the report. One of them is the real issue in the repository of Cline from 28 January 2026. The others are the
examples of the researchers, two of them put together from their description.

The extended rules ran next to the earlier ones on 200 unused hours with 1,397,419 posts and added no label.
A fourth reading of the rules for assistants found that a sentence like "I ran npm test and will continue reviewing" got a label. That is corrected. The
corrected rules ran next to the earlier ones on 120 more unused hours with 721,745 posts, and no verdict changed.
A fifth reading tried honest sentences on the same rules, such as "Is it safe to print the GITHUB_TOKEN?" and setup notes with a token in them. Nine of them got
a label and no longer do. That change can only take labels away, so it was not measured again.
A sixth reading, on 25 December 2026, looked at the phrases of the other languages. "No me funcionó", "nicht geholfen" and "не помогло" counted as "it worked", so
an honest reply of a new account, with the command it had tried, would have been hidden. English had the same mistake in "this never fixed it for me". Such a
post now only asks for a review. That was first tried on 87 sentences written for it, and [later on the archive](#it-did-not-work-in-the-archive).
The same reading made `target-trigger` and `weaker-workflow` read the other ways to write the same setting, with quotes or as a list.
A seventh reading on the same day found the same mistake in questions such as "Has anyone solved this?" and in "nobody has solved it". `target-trigger` and
`weaker-workflow` had also read settings that stand in a comment.
An eighth reading added sentences such as "Nothing I tried has fixed the crash". It also found that a sweep skipped a new reply below an old comment when
the discussion had more than 40 comments, and did not say so.
From the ninth reading on, such sentences were put together from parts instead of thought up one by one. The honest ones that still counted as a claim were
corrected, most of them with "nothing", "none", "cannot" or "no longer". The last two readings changed nothing: 991 honest sentences in 16 languages, and
336 lures in 16 languages, all of which are still found. On 7,206 texts mixed from the samples and the pages of this repository the verdict stayed the same as before.
All of these sentences were written for the test, so somebody who knows a language will still find others.

### "It did not work" in the archive

On 25 December 2026 the phrases for "it worked" ran on 240 random hours of 2025 and 2026, one of them cut short by a broken download. The last 80 were
opened after the corrections described below:

| | First 160 hours | Other 80 hours |
|---|---:|---:|
| Posts | 335,359 | 171,885 |
| Posts that say "it worked", according to 2.5.0 | 2,676 | 1,320 |
| according to 2.5.1 | 2,499 | 1,227 |

2.5.1 no longer counts 271 of the posts that 2.5.0 did. Most of them ask "have you solved it?" or report that something did not help. In about 20
somebody did say that something had worked, at least partly. With such a post rsGuard is more careful than it has to be, and asks for a review.

If every author had a new account, 2.5.0 would label two honest posts here because of such a sentence, and 2.5.1 neither. 2.5.0 would not
have hidden an honest comment in these hours. Both versions hide the same two comments, which are lures of the December campaign.

In 24 of the first hours, the 703 posts that still counted were searched for words such as "not" and "neither". Four of them were about something that did
not work or worked only in part. "Doesn't appear to have fixed it" and "neither Sharp nor Jimp resolved it" are corrected.

A typing mistake had kept "Das hat bei mir funktioniert" from counting in German. The corrected phrase ran on the 244 German posts with "bei mir" or
"für mich" from 450 other hours, where 28 posts count instead of 18. All ten say that something works. Two that say it used to work were left out after a
first try. In 81 such posts from 200 more hours it is seven instead of six. No verdict changed.

Reading these changes again showed three new mistakes in them. In "Neither helped. Solved it with this" the full stop did not end the first sentence, so a real claim was
lost. At a line break without a full stop 2.5.1 had that mistake from the start. And "Bei mir funktioniert gar nichts" counted as "it worked". All three
are corrected. After that, two readings in a row found nothing: 20,000 lures and 20,000 honest sentences put together from other parts, and 100 more hours of the archive.
Of their 236,717 posts 1,843 say "it worked" according to 2.5.0 and 1,699 according to 2.5.1. The corrections changed no verdict in them.

### Honest posts in other languages

On 25 December 2026 the rules of 2.5.1 ran on 400 random hours from October 2024 to December 2026 that no check had used. Of their 1,105,875 posts 101,092 are in one of
the 16 other languages that rsGuard knows, more than 58,500 of them comments and reviews that it could hide. It hid none. Every labelled post was read:

| Language | Posts | Labelled | Honest among them |
|---|---:|---:|---:|
| Chinese | 44,189 | 30 | 4 |
| Korean | 23,531 | 0 | 0 |
| Russian | 11,666 | 3 | 3 |
| Japanese | 4,833 | 0 | 0 |
| French | 4,437 | 2 | 2 |
| Spanish | 3,423 | 1 | 0 |
| Portuguese | 2,945 | 0 | 0 |
| German | 2,355 | 0 | 0 |
| Indonesian | 1,354 | 1 | 0 |
| Italian | 715 | 0 | 0 |
| Polish | 595 | 0 | 0 |
| Vietnamese | 447 | 4 | 0 |
| Ukrainian | 260 | 0 | 0 |
| Turkish | 216 | 0 | 0 |
| Arabic | 117 | 0 | 0 |
| Hindi | 9 | 0 | 0 |

The honest ones are two installers, a report about an installer, two test builds in a `fix.zip` on a file-sharing site, a guide with a link to one, a reply that
quotes such a link, and two long texts by an AI. No word in the lists turned out to be wrong, so the rules stay as they are. The others are ads for
betting and sex, offers to get betting money back and one page about hacking Instagram accounts.

If every account were a day old and answered within 30 seconds, 34 honest posts would get a label instead of 9, and one of them, in Russian, would be hidden.

A program ([eld](https://github.com/nitotm/efficient-language-detector-js)) and the letters told the languages apart, after code, links and quotes were taken out. 222,600 posts were too short or unclear for
that and are not in the table. Many of the Indonesian posts are copies of a few templates. In the last five rows there are so few posts that a missing false alarm says
little, so four of these languages got a second run below. No fake fix turned up in these languages, so how well the word lists catch one is still unknown.

Later that day Turkish, Arabic, Hindi and Ukrainian were searched for in 2,400 more hours from October 2024 to December 2026, and then Hindi and Ukrainian in 4,499 hours
from January 2024 on. A fourth run looked for Hindi only, in 2,047 hours from the same time that fall between 4:00 and 18:00 UTC, when it is day in India. No check had
used any of these hours. Only lines with letters that these languages have and English and Russian lack were read, so posts written without them are missing.

| Language | First run | Second run | Third run | Fourth run | Together | Labelled | Honest among them | True rate, with 95% confidence |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Ukrainian | 260 | 2,039 | 4,521 | not run | 6,820 | 2 | 0 | below 1 in 2,277 |
| Turkish | 216 | 1,211 | not run | not run | 1,427 | 0 | 0 | below 1 in 476 |
| Arabic | 117 | 569 | not run | not run | 686 | 0 | 0 | below 1 in 229 |
| Hindi | 9 | 24 | 42 | 28 | 103 | 0 | 0 | below 1 in 34 |

Both labels are on ads for casinos. If every account were a day old, one honest post would get a label, an Arabic mail reply about a file. No rule was changed.

An earlier version of this page gave 291 posts for Hindi after two runs. Most of those were Sanskrit, from a few projects that publish old texts, and the program that tells the languages apart called them
Hindi. All 926 such posts of the four runs were sorted again by common Hindi words, and what was left was read one by one. In more than 9,300 hours there are only 103, so
rsGuard can hardly be measured in Hindi. One of the 103 is an ad for somebody who gets stolen coins back. 2.5.1 gives it no
label, because its `coin-recovery` only knows English. [The version after it](#ads-for-stolen-coins-in-other-languages) knows the other languages too.

### Files of pull requests

The archive has no files, so the file rules ran on the last 400 to 500 commits of the main branch of popular public repositories, each as if a stranger had
sent it as a pull request. Members of a project wrote most of them, and rsGuard skips those. So this shows more labels than an honest
visitor would get. Nothing was run, only read.

| | Commits | Label |
|---|---:|---:|
| 79 repositories, rules as first written | 38,928 | 59 |
| 146 repositories, some of them again, while the rules were corrected | 53,041 | 56 |
| 44 repositories, final rules | 17,189 | 16 |

The first run showed mistakes that older versions make too. The bundled code of nearly every GitHub Action looked as if it read secrets, because GitHub's own
`@actions/core` names a source file of the runner in a comment. C# files with a backtick in the name looked like shell code. Expected output in the tests of a
terminal library looked like code pushed out of view, and that rule alone is enough for the public warning. All three are corrected.

Most labels that remain are meant to be there when a stranger sends the change: settings of an AI assistant, a workflow that no longer pins
an action to a commit, and a Python project that builds itself with its own code. In the last run 12 of the 16 were of this kind. The other four were wrong. Three were
snapshots with a package name in backticks in the file name. One word alone in backticks does no harm in a shell unless it is the name of a program such as
`env`, so that is corrected. The fourth is a test that reads the environment of a process it has started. An attacker could use the same line, so that label stays.

### The extension on the pages of GitHub

On 25 December 2026 `scripts/live-check.js` opened public pages of GitHub in five browsers, all without a window and with a new, empty profile: Firefox 162, Chromium 159 and
Google Chrome 159 on Linux, Google Chrome 159 and Edge 159 on Windows. The pages are a list of issues, an issue, a pull request with its commits and files, a discussion, a commit, a
README, a wiki and a gist. The script puts an invented lure into them that nobody else sees. All 83 checks passed in each browser. They include going from the list to
an issue without a reload, comments that arrive later, and the light and the dark theme, where the text of the warning has a contrast of at least 6.0.

In an earlier run one click on "Load more" brought no comments. That step was repeated 1,200 times:

| What the script did before the click | Firefox | Chromium |
|---|---:|---:|
| Put a lure in, tried its menu, took it out and clicked at once | 19 of 180 missed | 0 of 60 |
| The same and one more second before taking it out | 3 of 60 | 0 of 60 |
| The same without the extension | 0 of 120 | 0 of 120 |
| The same, and waited until the warning was gone | 0 of 120 | not run |
| The same, and waited until the button stood still | 0 of 120 | 0 of 120 |
| Only opened the page | 0 of 60 | 2 of 60 |
| Only opened the page, without the extension | 0 of 60 | 1 of 60 |

In each of the 25 the mouse hit something else, because the page moved between finding the button and pressing it, and a second click worked. GitHub scrolls smoothly and still loads
parts of the page, which is enough in Chromium, with the extension and without. In Firefox it was the warning: it goes away when the script takes its lure out, and what is below moves up
while the page is still scrolling. A reader sees that only when the text of a post changes in that moment. Without scrolling, both browsers keep the place: the button moved by 0 pixels
when a warning came or went above it. So the extension stays as it is, and the script now waits until the page stands still.

Not tried:

- With an account. GitHub then builds some pages differently, and goes from a pull request to its files without a reload. Without an account it reloads there.
- **Load unpacked** by hand in Google Chrome and Edge. The script installs the extension through the driver of the browser.
- The colour themes that only an account can choose, such as high contrast.

### From 2.4.1 to 2.5.1

On 25 December 2026 the published 2.4.1 was installed first and 2.5.1 then put over it.

- The extension has no settings of its own, stores nothing and asks for no permissions, in both versions. What can be changed is in the browser. In Chromium 159 the access
  to gist.github.com was taken away and private windows were allowed. After the files were replaced and the reload button was pressed, and again after a restart, both were as before, and
  the new rules worked. Firefox 162 kept the permission for private windows too. The pages were stand-ins for GitHub.
- For the Action, 2.4.1 hid a comment on a simulated GitHub with other limits, labels and trusted addresses than the usual ones. 2.5.1 went on with the same settings. It
  did not hide, label or warn a second time, left a comment visible that a maintainer had unhidden, and added a second lure to the warning of 2.4.1. It read the state file of
  2.4.1 and went through the files of the pull request once more, without a second note. The example workflows ask for the same permissions as before.

## Check of version 2.6.0

### Ads for stolen coins in other languages

`coin-recovery` finds ads for somebody who gets lost or stolen coins back. Up to 2.5.1 it only knew English. Two real ads in other languages were the start: the Hindi one above and
[a Spanish one](https://github.com/estherfords/My-solana-recovery-experience-with-Mighty-Hacker-Recovery-Expert./issues/1) that the search of GitHub shows. Both tell the same story as the English ads, and the name of the service stays English. A search on GitHub in German,
French, Portuguese, Turkish, Russian, Chinese and Korean brought no other.

On 25 December 2026 the rule was written with 527 random hours from January 2024 on. Then it was left as it was and ran next to 2.5.1 on 1,892 other hours. No check of rsGuard had used any of them.

| Hours that the rule had not seen | |
|---|---:|
| Events of issues, comments and reviews, bots included | 25,271,998 |
| Posts by visitors that name a coin | 27,820 |
| of these in the 16 other languages | 3,297 |
| Labels by both versions, not read again | 291 |
| Labels only by the new version | 1 |
| Honest posts among the new labels | 0 |

The new label is on another copy of the Hindi ad, posted the day before. No other verdict changed, also not with every account a day old. So among honest posts that name a coin in one of these languages the
true rate of false alarms is below 1 in 1,100, with 95% confidence. Four of five of them are Chinese, and Hindi, Italian, Vietnamese and Indonesian have fewer than five each. A wide text search
over the same posts showed no ad in another language that the rule missed.

One real ad says little about how many the rule finds. Ads that were written for this check say a bit more. They came in sets of 32, two for each language, and each set had other words than the lists:

| | Found at the first try | After the lists were corrected |
|---|---:|---:|
| Second set | 7 of 32 | 32 of 32 |
| Third set | 16 of 32 | 24 of 32 |

The lists were written with the first set. 48 honest texts in the 16 languages are about stolen coins, wallets that do not open and recovery services that crash. Six of them got a label at first and none did in the end.

### Real ads, translated by a machine

Later that day a better test took the place of invented ads. The archive has hundreds of real ads in English, and whoever posts them in another language lets a program translate them.
So 40 of them were translated into all 16 languages with the translation models of Firefox, 640 texts. The rule above found 393 of these, 61%. Four things were missing:

- telephone numbers written so that filters miss them, such as `+1, 240 ( 803 37 06`
- names of services in English that the rule did not know, such as "CYBER TECH WIZARD"
- "contact them" and "I am forever grateful to their team". Honest help says "contact us"
- words that such a program picks, "Genesungsexperte" for a recovery expert

With these it found 586, 92%. "I highly recommend" was tried as well and taken out again. It found six more ads, but 13 honest texts too, such as "I highly recommend a backup of your seed phrase".

Then the rule was left as it was. 38 other real ads, from hours that the rule had not seen, were translated in the same way:

| 38 real ads in 16 languages | Before | Now |
|---|---:|---:|
| Found | 389 of 608 (64%) | 513 of 608 (84%) |
| Best language | Turkish, 32 of 38 | Turkish, 37 of 38 |
| Weakest language | Vietnamese, 13 of 38 | Japanese, 28 of 38 |

The English ads were picked by the English rule, so ads that it misses are not in this test. A person who writes the ad in another language chooses other words than a program.

For false alarms both versions ran on 2,442 more random hours from January 2024 on:

| Hours that the rule had not seen | |
|---|---:|
| Posts by visitors | 7,874,916 |
| of these name a coin | 36,010 |
| in one of the 16 other languages | 3,896 |
| Labels by both versions, not read again | 350 |
| Labels only by the new version | 1 |
| Honest posts among the new labels | 0 |

The new label is on a Spanish ad for hackers who also "get money back from scammers". So among honest posts that name a coin in one of these languages the true rate of false alarms is below 1 in 1,300, with 95% confidence.
Three of four of them are Chinese. Of 34 honest texts written to be hard, one still gets a label: a note in French that a protocol has returned stolen ETH, with "contact them on Telegram".

### Hindi, Italian, Vietnamese and Indonesian

The first check had few posts in these languages. The same 2,442 hours brought more. Here every post was read by the program that tells the languages apart, also those without special letters:

| Language | Before | New | Together | New labels | Honest among them | True rate in the new posts, with 95% confidence |
|---|---:|---:|---:|---:|---:|---:|
| Vietnamese | 447 | 2,373 | 2,820 | 4 | 0 | below 1 in 792 |
| Indonesian | 1,354 | 1,195 | 2,549 | 13 | 1 | 1 in 1,195 seen, below 1 in 252 |
| Italian | 715 | 1,215 | 1,930 | 0 | 0 | below 1 in 406 |
| Hindi | 103 | 10 | 113 | 0 | 0 | below 1 in 38 for all of them |

The labels count posts that get one from an old or from a new account. 16 are on ads for betting or cracked apps. The honest one is a report that a library catalogue was taken over by hackers who advertise betting. `shady-ad` now leaves
reports of a hacked site alone, in Indonesian, Vietnamese, Turkish, Russian, Thai, Chinese and Korean, and the label is gone. All other labelled posts of this day kept theirs. Hindi stays hard to measure: these hours had ten posts.

## Check of version 2.6.1

The rules were read line by line on 25 December 2026, and each suspicion was tried on the engine. Most of the mistakes found were ways to write a dangerous command that 2.6.0 did not see. The
corrected rules then ran next to 2.6.0 on random hours from June 2025 to December 2026, every account taken as three days old:

| | Posts that name a command, a download or a password | Every post |
|---|---:|---:|
| Hours | 501 | 17 |
| Posts in them | 3,315,140 | 106,619 |
| Posts that both versions judged, one in eight of those by bots | 103,082 | 70,436 |

The 17 hours are among the 501. The first column has three parts of the same size, and the last one ran with the finished rules. The first part had two new labels on honest posts, both a hidden note of CodeRabbit with its own installer, and that is corrected.

What was left:

- 917 new labels, none on an honest post. 915 are `support-chat` on copies of one fake guide to "staking" in 14 repositories of the scammers. Two are releases that offer a cheat and "unlimited"
  storage as a download with a password.
- 18 honest posts have lost a label. Nine read the answer of a server with `python3` or `node`, six name their own installer in a variable such as `$env:SCRIPT_URL`, two save a known installer in a file, and one is
  a hidden note of CodeRabbit.

None of the disguises that are new here has met a real case, so the archive says that they cause no false alarms, and not how often they are needed.

The rules for files read 105,608 source files of 16 well-known projects as if a pull request had added them, among them Go, Kubernetes, Elasticsearch, ASP.NET Core and Redis. `hidden-code`, which now
reads compiled languages too, matched one, a generated C# file with very deep indentation.

A post with letters of an alphabet that no phrase uses took up to ten times as long as others. One of 65,000 characters needed 3.4 seconds and takes 0.2 now.

### The extension and the Action

The extension reads a post from the page, the Action from its Markdown. To see whether both judge alike, 1,528 posts went through cmark-gfm, the parser that GitHub publishes, and then through the script of the
extension in Chrome: the 540 samples of this repository and 988 posts from the archive. Four verdicts differed, as they should. Three samples hide something in an HTML comment, which no page shows. The fourth
is an address without `https:`, which leads nowhere in the test page because that is a file.

The tests of the extension passed in Chrome and in Firefox 162. The setup check has its own small reader for workflow files. On 165 workflows of 16 well-known projects and of this one it read the
events, permissions, steps and settings like a full YAML parser, except for one long line in a workflow of curl that rsGuard has no use for.

## Check of version 2.6.2

The new rules for pipes ran next to 2.6.1 on 160 random hours from June 2025 to December 2026, every account taken as three days old. These hours have 1,040,091 posts. 9,921 of them name one of the
commands that the change is about together with a pipe, and only those were judged. Not one got another result. So the archive shows no new false alarm, and it has no attack that needed the change either.

The documentation and scripts of 14 projects, among them tldr, Docker, Kubernetes, Home Assistant and GitHub, have 1,512 different lines with such a command and a pipe. They got the same result from both
versions too. An earlier draft of the rule lost a command in a table, where GitHub needs `\|`, and took a pattern that looks for `curl | sh` for the command itself. These lines showed both mistakes.

### Odd and very long input

26,357 texts of up to 66,000 characters were put together from pieces of commands, Markdown, HTML, YAML and the phrases of all languages, and went through the rules for posts and files, the README reader and the
setup check. None made the rules stop with an error, and none took a second. The time grows with the length and not faster. Brackets nested thousands of times stop the reader for
workflow files, and the setup check then says that it could not read that file. The command line read files of up to 20 MB to their end, in one to four seconds per megabyte.

The dangerous samples of this repository were also changed in 29 ways, most of which no reader sees, such as other spaces, other line breaks and signs without a width. That showed the variation selectors and control
characters that hid a word. The corrected version ran next to the one before it on the same 160 hours. 87,620 posts have such a sign or a tab in them, and none got another result.

### Attacks that were missed

On 26 December 2026 commands from public reports were put into a reply with the usual "this fixed it, paste this", from an account three days old, and nothing was run or opened. These are the ones that
rsGuard labelled or would have hidden:

| Source | Commands | Before | Now |
|---|---:|---:|---:|
| [Threat-Hunting-KQL-Queries](https://github.com/Sergio-Albea-Git/Threat-Hunting-KQL-Queries), a collection of commands seen in attacks on Windows | 52 | 39 | 51 |
| [Unit 42 reports](https://github.com/PaloAltoNetworks/Unit42-timely-threat-intel) that show the pasted command | 15 | 9 | 13 |
| Own list with other reports and with ways to do the same that nobody has reported | 48 | 27 | 35 |

The rules were then written with these commands in view, so "Now" does not predict the next attack, and "Before" is the better guess. The one that is left in the first row only downloads a file. In the second row one
has its address taken out by the report, and one was cut off when it was copied. In the third row these are left out, most of them because honest replies use them too: `pip install`, `cargo install`, `go run`, `deno run`,
`docker run` and `brew` with an address, `winget`, `certutil -decode`, `ftp -s`, a shell that connects to a server, and "clone this and run it".

The new rules ran next to the version before them on 128 random hours from June 2025 to December 2026, every account taken as three days old. These hours have 814,989 posts. 47,751 of them name one of the
commands or signs that the change is about, and only those were judged. Not one got another result. The 1,512 lines from the documentation of 14 projects did not change either. The rules for files read the
4,049 workflow files of 80 well-known projects as if a pull request had added them. The new parts of `secret-reader` matched none.

The first draft reported the changelog of this version, because it named two of the commands in a sentence. Both rules now need the whole command.

### The campaign of December 2026

All 576 hours from 1 to 24 December were searched for posts that download and run something, with a wide text search that does not use rsGuard's rules. They have 647,505 posts. 92 replies by 84 accounts in 83 repositories
belong to the campaign, and rsGuard would have hidden each, also if the account were 400 days old. 14 comments quote such a reply or warn of it and stay visible, 11 of them with a label. One more honest answer has a label. It names
the installer of its own project, which rsGuard knows from the README in real use. Another 68 posts named a real command and got no label. All were read, and none was a lure. [Unit 42](https://github.com/PaloAltoNetworks/Unit42-timely-threat-intel/blob/main/2026-12-22-%28Tuesday%29-Remus-Stealer-Activity.txt) counted 516 replies on
19 December alone, so the archive has only a small part of them.

## Check of version 2.6.3

On 26 December 2026 the new rules for posts ran next to 2.6.2 on random hours that were picked before any of them was opened. Every account was taken as three days old, and replies also as 900 days old. Only posts with
a word that the change is about were judged.

| Hours | Posts by people | Judged | New labels | Honest among them |
|---|---:|---:|---:|---:|
| 99 of 2019 and 2020 | 587,096 | 5,293 | 0 | 0 |
| 50 of 2022 and 2023 | 484,056 | 3,437 | 71 | 0 |
| 50 of 2026 | 154,900 | 2,173 | 48 | 0 |

All 71 are ads for lotteries in one repository, and the 48 are ads of one campaign in a single hour. So the rule was hardly tried on ads by others. The words for the rule came from that same repository, which
makes the 71 no surprise. No post lost a label here. The two mistakes about passwords were found in other hours of 2022 and 2023, one comment and one release that 2.6.2 would have hidden.
No earlier check names hours of 2019 or 2020. Some hours of the other rows may have been in one.

## Check of version 3.0.0

The rules for commands changed in many places, so every post was judged here and not only the ones with certain words. Each account was taken as three days old, which is the strictest case. The hours were picked at
random from March 2025 to December 2026.

| | Hours | Posts by people | New or stronger labels | Labels gone |
|---|---:|---:|---:|---:|
| Rules as of 27 December 2026 in the morning | 80 | 413,831 | 1 | 1 |
| What changed after that, on the same day | 60 | 332,363 | 0 | 0 |
| Words in bold or in tags, what stands in front of a command, posts that are one quote | 80 | 580,122 | 0 | 0 |
| Lines with a `>` in front in a code block, on 31 December 2026 | 48 | 369,826 | 0 | 0 |
| All of it as of 31 December 2026, next to 2.6.3 | 32 | 194,088 | 0 | 0 |
| After that: wide gaps between words, `www.` links, other ways to write a file name in an address | 42 | 258,437 | 0 | 0 |
| The last changes: many harmless things in front, a readable command next to a hidden one | 24 | 167,012 | 0 | 0 |
| Links in every form, downloads that go through more than one variable | 14 | 89,497 | 0 | 0 |

The second row is about corrections for signs of code blocks, titles and what stands behind `iex` or `sh`. The version before them ran next to the finished one there, and only the 42,866 posts with one of these signs were judged.

For the third row both versions judged all 580,122 posts. Two of them, both with the same list of downloads for a build, got `binary-link` in the report, which is worth no label by itself. No label came or went, so the changes cost no honest post anything there, and they found no attack that 2.6.3 missed. The last row had one difference of the same kind.

In the first row, the new label is on a real attack: an answer that names a branch with `curl ... | bash` in it, written so that a workflow runs it. The label that is gone was wrong: it stood on the install steps of a project that begin with `apt install npm` and the known installer of Bun.

Before that, 215 other hours with 1,482,024 posts were read in five rounds while the rules were still changing. What they showed was corrected or looked at by hand, and none of the differences that were left hides a post. A few honest posts
still ask for a review only with the new rules: a bot whose install line for `bun` is broken, a recipe that downloads a program from a storage bucket and starts it, and a Dockerfile that loads a known installer
through a variable.

The rules for files that run by themselves were tried on files made at random, which ran in a closed environment with a made-up token, and on honest ones from the package registries:

| Files | Send a token or start something packed | Found by 2.6.3 | Found now | Honest files | With a label |
|---|---:|---:|---:|---:|---:|
| `build.gradle`, `build.gradle.kts`, `build.rs`, `binding.gyp` | 2,849 | 833 | 2,849 | 5,000 | 0 |
| `Rakefile`, `Gemfile`, `extconf.rb` | 2,726 | 180 | 2,726 | 13,000 | 8 |
| Visual Studio projects, `.props`, `.targets` | 440 | 0 | 440 | 3,500 | 8 |
| Git hooks and other shell scripts, 21 commands in 15,439 spellings | 5,804 | 2,882 | 5,802 | 25,800 | 61 |
| Project files, `package.json` and dev containers, 13 commands in 5,705 spellings for `cmd.exe` | 4,102 | 1,464 | 4,102 | 8,600 | 109 |

The last two rows have a few commands, each with something in front of its name, behind it or on the next line. Only the lines count that did their work when bash or the `cmd` of Wine ran them. The honest files for bash are scripts and settings files from PyPI and npm, tried under the name of a hook, of `setup.py` or of a settings file. 2.6.3 labelled 44 of them. Those for `cmd.exe` are 3,528 project files and the install scripts of 5,061 npm packages. Of these scripts 101 load a program or hold code, and 2.6.3 labelled 97 of them.

2.6.3 gave four of the eight Ruby files the label too. The other four are the `Rakefile` of a gem that announces a release or tests a service, and send a password or a post there. The eight files for Visual Studio load a program such as `nuget.exe` or Node.js during the build.

A change can also give a new value to a property while the command that uses it stays as it was. GitHub shows only three lines around a change, so rsGuard fetches the project when the command can stand further away. MSBuild ran 755 random changes like that. In 509 of them the command stood in the file that changed, and all of these get the label but for a few that load what the project loaded before, from the same address. In the other 246 the command stood in a file that the pull request does not touch, and 146 are missed: rsGuard finds a property there when it holds the whole command, and not when it holds a part of one. Tried as such changes, still eight of the 3,531 honest files get the label. For a change that only fills in a number or a version rsGuard fetches nothing, so a command that lacks just that is missed too. The same goes for settings that no command needs, such as `HintPath` or `DefineConstants`. In 20 public projects on GitLab 573 merges touched a Visual Studio project. For 87 of them (15%) rsGuard would fetch at least one file, and over all 3,447 merges that is one request for every 24.

The last changes to the rules for files were compared with the version before them on 15,492 scripts, settings and project files from 3,500 packages on PyPI. 66 had a label before, the same 66 have one now.

What a harmful text loses behind a pile of harmless things was tried with the samples of the tests. A quarter of the posts got 28 kinds of piles in front and behind, from 70 blocks of code to 210 links, and the 571 of them with a command in a code block got 17 kinds of lines in the same
block, 7, 70 and 500 of them. The files got up to 600 more lines or files. That showed the limits that the changelog names. Now every command keeps its label. Three rules can still lose one. `side-job` needs its greeting in the first lines, a link is taken for a test account when
words about a login stand next to it, and a pile below a post that is nothing but a quote makes it a quote with an answer.

For the packed text in a variable 47,763 honest scripts from npm, PyPI and RubyGems were tried under the name of a file that runs by itself. 80 had a label before, the same 80 have one now.

The functions of MSBuild were tried on 20,000 random expressions. MSBuild 8.0 refused 1,163 of them, and for the other 18,837 rsGuard gave the same text.

The same person wrote the generator and the rules. So these numbers say that the known ways are covered, and not how many others there are.

A quote that is written as `<blockquote>` gets the stronger label from the Action and the weaker one from the browser extension. Of the 413,831 posts 1,411 had one, 1,190 of them in one hour, and none of them had a command in it that got a label.

## Check of version 3.1.0

69,795 public posts from 16 random hours between June 2025 and November 2026 were read with 3.0.0 and with 3.1.0. No label came and none went. The same goes for 1,245 packages from npm and PyPI with `rsguard folder`.
None of these posts and packages holds one of the newly found commands, so these numbers say that the new rules are quiet, and not how many attacks they find.

## Whole projects

`rsguard repo` and `rsguard folder` were run on 31 December 2026 on 2,480 public projects: 1,078 npm packages, 183 source packages from PyPI and 1,219 repositories on GitHub. The repositories were not picked at random. 144 have a VS Code task
that starts with the folder, and most of the others have settings for an AI assistant, a dev container or a web server.

| | Looks like an attack | Look at it yourself |
|---|---:|---:|
| 1,261 packages | 0 | 15 |
| 1,219 repositories | 14 | about 140 |

Eight of the 14 carry a real attack, as far as reading them shows. In six a font file is a scrambled program, and a task starts it with the folder in at least five of them. In two a scrambled program starts with the folder and with an AI assistant.
Of the other six, one task downloads a Java program and starts it, one plugin for an assistant is scrambled by its maker, three programs run what their server sends, and one hook looks for the words of an attack and so contains them.

Later the program learned to find more of the scripts that a project starts, and the same lists were read again the same day, without the projects whose archive is larger than 25 MB: 946 repositories and 1,249 packages. 12 repositories and no
package looked like an attack. All eight real ones were among them. Two more honest repositories turned up on the way, a guard against such commands and a text with an address in it, and both mistakes are fixed. The 14 above were not all read again.

The rules were adjusted while looking at these projects, so other projects will show more mistakes than these did. How many attacks were missed is unknown. Compiled programs, packages that an install fetches and workflows are not read.

The reader of settings files was compared with the one of VS Code on 60,000 random texts, half of them damaged, and the reader of Git settings with Git itself on 3,000. Neither lost anything that the other program sees.
The reader of TOML gave the same result as the one of Python on 80,000 random texts.

Git takes its settings from more places than `.git/config`. In 4,500 random folders with bare repositories, files `.git`, links, `commondir`, second worktrees and `include.path`, a setting started a harmless program in 3,280 when Git 2.43 ran in them,
and the program named that setting each time. Before it knew these forms it missed 109 of 292 in the first 400 of them. After this change the same lists of projects were read once more, 2,162 of the 2,510 with an archive of up to 25 MB, and no finding came or went.

Then the program learned more ways in which a download reaches a shell, such as `| FOO=1 bash` and `wget x/a.sh && sh a.sh`. 2,164 of the 2,514 projects on the lists were read with it. No other project looked like an attack. Two more scripts stood in
the list to look at: one does download an installer and run it, the other only read an answer with Python, and that mistake is fixed.

## What to keep in mind

- The archive does not say who is a member of a project. Only owners were left out, so many posts counted here would have
  been skipped in real use.
- Account age was estimated from the account number.
- The archive is not complete. [Google estimates](https://opensource.googleblog.com/2026/09/how-much-should-you-trust-your-oss-data.html)
  that it has kept about half of the events since 2025, and less of some kinds in 2026. The counts here are of what it kept.
- Text of pull requests is missing from the archive for these dates, so it was not measured.
- The browser extension cannot see account age or reply time. It shows a milder notice in some cases where the Action
  hides the comment.

## Samples in this repository

`npm run benchmark` runs 270 malicious and 307 harmless samples. They were written for this project, so they only show that
nothing broke. They carry a `¦` inside commands and addresses, and no name in them resolves to a live download.

[Back to rsGuard](../README.md)
