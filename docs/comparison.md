# Comparison with other open source tools

Checked between 20 and 23 December 2026 by reading source code and documentation. The other tools were not run, so "yes" means the feature exists, not how well it works. Found a mistake? Please open an issue.

| | rsGuard | [AutoHide Spam Comments](https://github.com/Sambhaji-Patil/Auto-Hide-Spam-Comments) | [ai-moderator](https://github.com/github/ai-moderator) | [Niubi Guard](https://github.com/Albert-Weasker/niubi_guard) | [promptblock](https://github.com/ryandens/promptblock) | [sanitize-comment](https://github.com/yt-dlp/sanitize-comment) |
|---|---|---|---|---|---|---|
| Issue text | yes | no | yes | yes | yes | no |
| Issue and PR comments | yes | yes | yes | yes | yes | issues only by default |
| PR text | yes | no | no | no | no | no |
| Review comments | yes | no | yes | no | no | no |
| Review summaries | yes | no | no | no | no | no |
| Discussions | text and comments | comments | no | no | no | no |
| Commit comments | reported | no | no | no | no | no |
| Reads commands | yes | no | no | no | no | no |
| Undoes command disguises | yes | no | no | no | no | no |
| Archive link with password | yes | no | no | no | no | no |
| Download links | yes | no rule | AI judgement | keywords | no | yes |
| Orders to AI assistants | rules | no | no | no | local AI model | no |
| Checks older posts | yes | partly | no | yes | no | no |
| Protects readers in any repository | browser extension | no | no | no | no | no |
| Needs an AI service or a server | no | yes | yes | optional | yes | no |
| Last commit | Dec 2026 | Jun 2026 | archived Sep 2026 | Aug 2026 | Dec 2026 | Dec 2025 |

## Two newer tools

Both appeared between 20 and 22 December 2026. Only their documentation was read.

- **[lurewatch](https://github.com/RehmanaliMomin/lurewatch)** is the closest to rsGuard: fixed rules, no AI service, hides, labels and
  answers. It checks issues, discussions and their comments, and also the skill folders of AI assistants. Its documentation names no check of
  pull request files or older posts.
- **[Github-Comment-Guard](https://github.com/SqueakyZee/Github-Comment-Guard)** checks issue and review comments, also older ones. It covers spam
  and harassment too, and takes your own rules from a settings file. It can delete comments for good, but does not hide them.

## A workflow you write yourself

Some projects use a few lines of their own. [Claude Code](https://github.com/anthropics/claude-code/blob/main/.github/workflows/hide-malware-comments.yml)
hides every comment by a newcomer that both downloads and runs something, by two patterns. On 135,710 real comments those patterns and rsGuard both caught all 83 lures of the
December 2026 campaign. They would also have hidden up to 26 honest comments, most of them about the lure, and rsGuard none. The
real number is lower, because the workflow skips people who have contributed before, and the data does not show that. rsGuard's rules were
written with this campaign in view. A second look at 1 to 24 December gave the same picture: both caught all 92 lures found in the archive, and
the patterns matched 17 other comments, 14 of them warnings or quotes of the lure.

For one repository and one campaign, a pattern like that is quick to set up and easy to understand.

## Where other tools are better

- **[Tirith](https://github.com/sheeki03/tirith)** knows far more commands and uses threat feeds. It protects your own terminal.
- **[ClickFix Warden](https://github.com/xVoidByte/ClickFixWarden)** uses threat feeds and works on every website, not only GitHub.
- **promptblock** uses a trained model for prompt injection. rsGuard only matches known wording.
- **[anti-slop](https://github.com/peakoss/anti-slop)** judges the quality of pull requests. rsGuard does not.

Not compared: closed source services, and GitHub Marketplace entries whose source could not be found or read.

[Back to rsGuard](../README.md)
