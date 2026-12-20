<picture><source media="(prefers-color-scheme: light)" srcset="docs/images/banner-light.webp"><img src="docs/images/banner-dark.webp" width="100%" alt="rsGuard. A red comment claiming to fix a bug stands out from the other replies in an issue."></picture>

# Malware is posted as bug fixes. rsGuard finds it.

[![Tests](https://github.com/Revengesuzuki/rsguard/actions/workflows/test.yml/badge.svg)](https://github.com/Revengesuzuki/rsguard/actions/workflows/test.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-a8443a)](LICENSE)

Open an issue in a popular repository and you may get a reply within a minute: same error here, this command fixed it.
Run the command and you have installed malware. A researcher counted
[50 of these replies across 45 repositories](https://www.bleepingcomputer.com/news/security/fake-fixes-in-openai-codex-claude-code-github-issues-push-malware/)
in December 2026.

rsGuard catches the reply, hides it in your repository and tells readers not to run it. It works from fixed rules, so it
needs no AI service, no API key and no server.

## One fake fix, taken apart

<picture><source media="(prefers-color-scheme: light)" srcset="docs/images/issue-light.webp"><img src="docs/images/issue-dark.webp" width="100%" alt="An issue thread. The reply from dev-helper-7731 carries a red rsGuard warning above its command."></picture>

| What the reply does | Points |
|---|---:|
| Downloads code with PowerShell and runs it | 50 |
| Cuts the address into pieces, so nobody can read where it leads | 40 |
| Asks you to run it | 10 |
| Claims it worked | 10 |
| **Total, capped at 100** | **100** |

From 40 points a post is *suspicious* and gets a label. From 70 it is *malicious* and gets hidden. A brand-new account or
an instant reply adds points too, but only if the text is already dangerous. Nobody is flagged for being new.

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
   adds the label `possible-malware` and posts one warning per thread.

   <picture><source media="(prefers-color-scheme: light)" srcset="docs/images/summary-light.webp"><img src="docs/images/summary-dark.webp" width="620" alt="Job summary with three flagged posts, their scores, reasons and the action taken"></picture>

Does your project have its own install script? Trust its address, or rsGuard may flag people who recommend it:

```yaml
with:
  mode: protect
  allow: get.example.com
```

More settings are in [`action.yml`](action.yml).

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
addresses, Base64, character codes, look-alike letters and invisible characters.
</details>

<details>
<summary><b>"Download the patched version"</b></summary>
<br>

Archive links posted with a password, file-sharing sites, editor extensions from outside the store, and files attached
to a comment so that their address looks like it belongs to a trusted repository.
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

All 38 rules, with their points and where each trick has been seen, are in [docs/rules.md](docs/rules.md).

## When it gets one wrong

Unhide the comment and add the label `rsguard-ignore`. rsGuard then leaves that thread alone. It never deletes a post or
blocks a user. Owners, members and collaborators are skipped, and [well-known installers](engine/rules.js) are trusted.

Then please [send us the case](CONTRIBUTING.md), but never paste a working malicious command.

## Before you rely on it

- **We do not know how many real attacks it catches.** [docs/accuracy.md](docs/accuracy.md) shows what we have measured.
- **The email may already be out.** GitHub can notify people before the comment is hidden.
- **Only comments and reviews can be hidden.** Issue, pull request and discussion text gets the label and the warning.
  Release notes are only reported.
- **Some checks run hourly:** pull request text and files, reviews and commit comments.
- **It does not read** images, wikis or the pages behind links.

Other tools do some things better. [docs/comparison.md](docs/comparison.md) says which.

---

[Sources](docs/sources.md) | [Report a vulnerability](SECURITY.md) | [Changelog](CHANGELOG.md) | [MIT license](LICENSE)

<sub>rsGuard is not affiliated with GitHub.</sub>
