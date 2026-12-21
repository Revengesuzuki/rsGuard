<picture><source media="(prefers-color-scheme: light)" srcset="docs/images/banner-light.webp"><img src="docs/images/banner-dark.webp" width="100%" alt="rsGuard. An adhesive bandage used as bait on a fish hook."></picture>

# Malware is posted as bug fixes. rsGuard finds it.

[![Tests](https://github.com/Revengesuzuki/rsguard/actions/workflows/test.yml/badge.svg)](https://github.com/Revengesuzuki/rsguard/actions/workflows/test.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-a8443a)](LICENSE)

Open an issue in a popular repository and you may get a reply within a minute: same error here, this command fixed it.
Run the command and you have installed malware. A researcher counted
[50 of these replies across 45 repositories](https://www.bleepingcomputer.com/news/security/fake-fixes-in-openai-codex-claude-code-github-issues-push-malware/)
in December 2026.

rsGuard catches the reply, hides it in your repository and tells readers not to run it. It works from fixed rules, so it
needs no AI service, no API key and no server.

On 725,352 real posts from 120 randomly chosen days, it hid two. Both were attacks.
[How that was measured](docs/accuracy.md)

## One fake fix, taken apart

<picture><source media="(prefers-color-scheme: light)" srcset="docs/images/issue-light.webp"><img src="docs/images/issue-dark.webp" width="100%" alt="An issue thread. The reply from dev-helper-7731 carries a red rsGuard warning above its command."></picture>

| What the reply does | Kind of evidence | Points |
|---|---|---:|
| Downloads code with PowerShell and runs it | Danger | 30 |
| Cuts the address into pieces, so nobody can read where it leads | Proof | 30 |
| Asks you to run it | Lure | 15 |
| Claims it worked | Lure | 15 |
| **Total** | | **90** |

A comment is hidden from 60 points, and only with all three kinds of evidence: something dangerous, a lure, and proof
that it is not normal advice. From 40 points it is *suspicious* and gets a label for you to check. That is why an install
command, a password in a log or a new account is not a problem by itself.

These always stay visible: comments that quote or warn about an attack, and comments by the person who opened the thread.

<sub>The screenshots show real rsGuard output on invented posts, on a test page.</sub>

## Choose where you need it

<table>
<tr>
<th width="33%">You maintain a repository</th>
<th width="33%">You read other people's</th>
<th width="33%">You want to check the past</th>
</tr>
<tr>
<td><picture><source media="(prefers-color-scheme: light)" srcset="docs/images/warning-light.webp"><img src="docs/images/warning-dark.webp" alt="A hidden comment, with a warning and a label below it"></picture></td>
<td><picture><source media="(prefers-color-scheme: light)" srcset="docs/images/archive-light.webp"><img src="docs/images/archive-dark.webp" alt="A browser warning above a download link posted with a password"></picture></td>
<td><picture><source media="(prefers-color-scheme: light)" srcset="docs/images/cli-light.webp"><img src="docs/images/cli-dark.webp" alt="Terminal output listing points and reasons"></picture></td>
</tr>
<tr>
<td valign="top">The <b>GitHub Action</b> hides the post and warns the thread.<br><br><a href="#github-action">Set it up</a></td>
<td valign="top">The <b>browser extension</b> warns you and blocks copying, in any repository.<br><br><a href="#browser-extension">Load it</a></td>
<td valign="top">The <b>command line tool</b> scans old posts without changing anything.<br><br><a href="#command-line">Run it</a></td>
</tr>
</table>

### GitHub Action

1. Save [`examples/report.yml`](examples/report.yml) as `.github/workflows/rsguard.yml`. This mode only writes a report.
2. Read the job summary for a few days.
3. When you agree with it, switch to [`examples/protect.yml`](examples/protect.yml). Now rsGuard hides malicious comments,
   adds a label and posts one warning per thread. Suspicious posts only get the label `needs-security-review`.

   <picture><source media="(prefers-color-scheme: light)" srcset="docs/images/summary-light.webp"><img src="docs/images/summary-dark.webp" width="620" alt="Job summary with three flagged posts, their scores, reasons and the action taken"></picture>

rsGuard trusts [250 well-known installers](engine/installers.js) and the install commands in your README. If yours is
written down somewhere else, add its address:

```yaml
with:
  mode: protect
  allow: get.example.com
```

More settings are in [`action.yml`](action.yml).

#### Updates

The examples name an exact version, so nothing changes in your repository until you change it. To hear about new versions,
save this as `.github/dependabot.yml`. Dependabot then opens a pull request for each release.

```yaml
version: 2
updates:
  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: weekly
```

### Browser extension

It is not in the stores yet. In Chrome or Edge, download this repository, open `chrome://extensions`, turn on
**Developer mode**, click **Load unpacked** and pick the `extension` folder.

It runs on github.com and gist.github.com. It stores nothing and sends nothing.

### Command line

With Node.js 20 or newer:

```bash
git clone https://github.com/Revengesuzuki/rsguard && cd rsguard
node bin/rsguard.js scan owner/name --hours 168
node bin/rsguard.js check comment.txt
```

Set `GITHUB_TOKEN` to include discussions, reviews and commit comments.

## The tricks it knows

<details>
<summary><b>"Run this command"</b></summary>
<br>

PowerShell, shell and Windows system tools that download something and run it. It also undoes the usual disguises: split
addresses, Base64, character codes, look-alike letters and invisible characters. When one step saves a script and a later
one runs it, rsGuard reads them together.
</details>

<details>
<summary><b>"Download the patched version"</b></summary>
<br>

"Patched" builds from other repositories, archive links posted with a password, file-sharing sites, editor extensions
from outside the store, and files attached to a comment so that their address looks like it belongs to a trusted
repository.
</details>

<details>
<summary><b>"Your account is at risk"</b></summary>
<br>

Fake security alerts with a link that gives an app access to your GitHub account.
</details>

<details>
<summary><b>Traps for AI assistants</b></summary>
<br>

Orders hidden in HTML comments or invisible text, and pull requests from outsiders that change files such as
`AGENTS.md`.
</details>

<details>
<summary><b>Traps that wait</b></summary>
<br>

Harmless posts edited into a lure later, the same text spread over several threads, and pull requests that add an editor
task which runs when someone opens the folder.
</details>

All 40 rules, with their points and where each trick has been seen, are in [docs/rules.md](docs/rules.md).

## When it gets one wrong

Unhide the comment. rsGuard remembers it and leaves it alone unless someone edits it. To keep rsGuard out of a whole
thread, add the label `rsguard-ignore`. It never deletes a post or blocks a user, and it skips owners, members and
collaborators.

Then please [report it](CONTRIBUTING.md), but never paste a working malicious command.

## Before you rely on it

- **New tricks can get through.** The two big campaigns it was built on are caught almost completely. How it does against
  the next one is unknown.
- **The email may already be out.** GitHub can notify people before the comment is hidden.
- **Only comments and reviews can be hidden.** Issue, pull request and discussion text gets the label and the warning.
  Release notes and commit comments are only reported.
- **Some checks run hourly:** pull request text and files, reviews and commit comments. In a public repository GitHub turns
  scheduled workflows off after 60 days without activity, and these checks stop until you turn rsGuard on again in the
  **Actions** tab.
- **Languages:** it knows the usual wording in English and 16 other languages, but it was only tested on real attacks in
  English.
- **It does not read** images, wikis or the pages behind links.

Other tools do some things better. [docs/comparison.md](docs/comparison.md) says which.

---

[Sources](docs/sources.md) | [Report a vulnerability](SECURITY.md) | [Changelog](CHANGELOG.md) | [MIT license](LICENSE)

<sub>rsGuard is not affiliated with GitHub.</sub>
