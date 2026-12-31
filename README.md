<picture><source media="(prefers-color-scheme: light)" srcset="docs/images/art/banner-light.webp"><img width="100%" src="docs/images/art/banner-dark.webp" alt="rsGuard. A medicine bottle labelled fix, with a skull."></picture>

# Malware is posted as bug fixes. rsGuard finds it.

[![Tests](https://github.com/Revengesuzuki/rsguard/actions/workflows/test.yml/badge.svg)](https://github.com/Revengesuzuki/rsguard/actions/workflows/test.yml)
[![License: GPL-3.0-or-later](https://img.shields.io/badge/license-GPL--3.0--or--later-a8443a)](LICENSE)

Open an issue in a popular repository and you may get a reply within a minute: same error here, this command fixed it.
Run the command and you have installed malware. On 19 December 2026 alone, Unit 42 counted
[516 of these replies in 386 repositories](https://github.com/PaloAltoNetworks/Unit42-timely-threat-intel/blob/main/2026-12-22-%28Tuesday%29-Remus-Stealer-Activity.txt).
Half of them came within 48 seconds.

rsGuard catches the reply, hides it in your repository and tells readers not to run it. It works from fixed rules, so it
needs no AI service, no API key and no server.

On 725,352 real posts from 120 randomly chosen days, version 1.0.0 hid two. Both were attacks. Checks of later versions on
other days found four honest comments that were hidden, and each mistake was fixed in the next version. The rules that
came with 2.5 only ask for a review. On 12.8 million posts that no check had used, they labelled 15 honest ones. Eight of these mistakes are fixed.
[How that was measured](docs/accuracy.md)

<picture><source media="(prefers-color-scheme: light)" srcset="docs/images/art/how-light.webp"><img width="100%" src="docs/images/art/how-dark.webp" alt="Three steps. Somebody posts a “fix” under an issue. rsGuard looks for danger, a lure and proof. The reply is hidden and readers are warned."></picture>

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
that it is not normal advice. Only a command that nobody but malware uses needs no lure. From 40 points it is *suspicious* and gets a label for you to check. That is why an install
command, a password in a log or a new account is not a problem by itself.

These always stay visible: comments that quote or warn about an attack or ask "is this safe?", and comments by the person
who opened the thread. An attacker can write such a sentence too, so if the command in it is dangerous, rsGuard posts its
warning in the thread.

<sub>The screenshots show real rsGuard output on invented posts, on a test page.</sub>

<picture><source media="(prefers-color-scheme: light)" srcset="docs/images/art/divider-light.webp"><img width="100%" src="docs/images/art/divider-dark.webp" alt=""></picture>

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

<picture><source media="(prefers-color-scheme: light)" srcset="docs/images/art/action-light.webp"><img align="right" width="110" src="docs/images/art/action-dark.webp" alt=""></picture>

1. Try it on your last 30 days. Copy [`examples/try.yml`](examples/try.yml) into `.github/workflows/`, open the **Actions**
   tab, pick **rsGuard trial** and press **Run workflow**. The page of that run lists what rsGuard would have done. It
   changes nothing.
2. When you agree with the result, replace that file with two others.
   - [`examples/protect.yml`](examples/protect.yml) as `rsguard.yml` checks each new post.
   - [`examples/protect-sweep.yml`](examples/protect-sweep.yml) as `rsguard-sweep.yml` checks pull requests, reviews,
     releases and commit comments. It is planned every 15 minutes and also runs after a push to your default branch. It
     reads the files of a pull request again only after a new commit.

   Now rsGuard hides malicious comments, adds a label and posts one warning per thread. Suspicious posts get the label
   `needs-security-review`. To watch new posts for a while without any change, use [`report.yml`](examples/report.yml) and
   [`report-sweep.yml`](examples/report-sweep.yml) first.

   <picture><source media="(prefers-color-scheme: light)" srcset="docs/images/summary-light.webp"><img src="docs/images/summary-dark.webp" width="620" alt="Job summary with three flagged posts, their scores, reasons and the action taken"></picture>

3. If you do not want to wait for the sweep, add [`examples/pull-requests.yml`](examples/pull-requests.yml). It checks a pull
   request as soon as it gets a commit. It uses `pull_request_target`, which GitHub blocks in public repositories until you
   allow it for this one file under **Settings > Actions > Policies**. Until then every commit shows a
   failed run. After you have allowed it, the next commit starts it. It never checks out the code of the pull request.

   To keep your own files short, use [`shared.yml`](examples/shared.yml) and [`shared-sweep.yml`](examples/shared-sweep.yml)
   instead. They do the same with steps that live in this repository, and take only the settings `mode`, `allow` and
   `alert-issue`. For any other setting use the longer files, and also when your repository requires lockfiles or full
   commit SHAs for actions.
4. Check the setup. Copy [`examples/check.yml`](examples/check.yml), and run **rsGuard check** from the **Actions** tab. It
   says what works, what is broken and what it cannot see.

rsGuard trusts [259 well-known installers](engine/installers.js) and the install commands in your README. If yours is
written down somewhere else, add its address:

```yaml
with:
  mode: protect
  allow: get.example.com
```

In protect mode, `alert-issue: true` also lists what rsGuard did in one open issue for the maintainers. A malicious post opens
the issue, and so does one that may have reached the secrets of a workflow. While it is open, posts that only need a review get
a line too. It repeats nothing from the lure. In a public repository everybody can read it.

More settings are in [`action.yml`](action.yml).

#### Before an AI assistant reads the thread

If your repository has an assistant that answers issues or comments, let rsGuard look first.
[`examples/before-ai.yml`](examples/before-ai.yml) starts it only when the output `result` is `not-flagged`. The other values are
`flagged` and `unchecked`, when something could not be read. rsGuard finds commands, disguised links and hidden text. It does
not understand orders written in plain words, so do not give the assistant secrets that a stranger must not have. A comment that is
posted or edited after the check is not covered by it, so let the assistant leave out what is newer than the comment that started it.

After a false alarm, read the thread and add the label `rsguard-ignore`. With `maintainer-approval: true` that approves the
posts which were there before. A later post or an edit counts again, and so do the files of a pull request. In discussions it does not work,
because GitHub keeps no record of their labels.

<details>
<summary><b>Why it asks for these permissions</b></summary>
<br>

| Permission | Used for |
|---|---|
| `contents: read` | Reading your README, to learn your own install commands, and files that a pull request changes when GitHub does not show enough of them |
| `issues: write` | Hiding comments, adding labels and posting the warning in issues |
| `pull-requests: write` | The same in pull requests |
| `discussions: write` | The same in discussions |

Report mode needs `read` only. rsGuard never checks out or runs code from your repository or from a pull request.
</details>

#### Updates

The examples name an exact version, so nothing changes in your repository until you change it. To hear about new versions,
save this as `.github/dependabot.yml`. Dependabot then opens a pull request for a new version, by default no sooner than three
days after the release. That delay also holds back a fix for a security problem, unless GitHub lists it as an advisory. So also watch this repository: **Watch > Custom > Releases**.

```yaml
version: 2
updates:
  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: weekly
```

### Before you open a project

A "coding test" from a recruiter or a repository with a fix can be the trap itself. Opening the folder in an editor is
enough: a task starts with it, downloads a program and runs it. `rsguard repo owner/name` reads the repository first, without
cloning it. `rsguard folder my-project` does the same for a folder that you already have, such as an unpacked zip.

```text
Looks like an attack:
  .vscode/tasks.json:12  An editor task starts this as soon as the folder is opened
      node ./public/fonts/fa-solid-400.woff2
  public/fonts/fa-solid-400.woff2:1  Code far outside the visible part of a line, or inside a font or image file

Runs by itself:
  When the folder is opened
    .vscode/tasks.json:12  node ./public/fonts/fa-solid-400.woff2
  With an install
    package.json:9  husky

Found 2 things in 48 files. Read those lines before you open, install or build the project.
```

It lists what starts by itself when you open the folder, install, build, test, use Git or start an AI assistant in it. Above
that stands what looks like an attack, and what you should look at yourself because honest projects do it too. It runs nothing,
writes nothing and follows no link. Nothing found does not mean that a project is safe. It reads no packages that an install
fetches, no compiled programs and no workflows, and a new trick can get through. [How it was measured](docs/accuracy.md#whole-projects).

### Browser extension

Download `rsguard-extension.zip` from the [latest release](https://github.com/Revengesuzuki/rsguard/releases/latest) and
unpack it into a folder that you keep. The browser reads it from there at every start.

1. In Chrome, open `chrome://extensions`. In Edge, open `edge://extensions`.
2. Turn on **Developer mode**, click **Load unpacked** and pick the folder that has `manifest.json` in it. Leave Developer mode on,
   because the browser switches the extension off without it.
3. Reload the GitHub pages that are already open.
4. Open [this page](docs/try-extension.md) to see whether it works. It shows a harmless lure and what to do when nothing happens.

In Firefox 140 or newer, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and pick `manifest.json`.
Firefox removes it when it closes, because the extension is not signed by Mozilla.

It does not update itself. For a new version, replace the files in the folder and press the reload button of the extension. It runs on github.com and gist.github.com, stores nothing and sends nothing. It reads posts, the
title of a thread, README files, commit messages and the files of a gist. In a post that looks like malware it blocks copying
and dragging text out of it, and a link asks before it opens. In lists and search results it marks a title that looks like malware, and asks before you copy it.

### Command line

<picture><source media="(prefers-color-scheme: light)" srcset="docs/images/art/use-light.webp"><img align="right" width="110" src="docs/images/art/use-dark.webp" alt=""></picture>

With Git and Node.js 22 or newer, and nothing to install:

```bash
npx --allow-git=root github:Revengesuzuki/rsGuard repo owner/name
npx --allow-git=root github:Revengesuzuki/rsGuard folder my-project
npx --allow-git=root github:Revengesuzuki/rsGuard scan owner/name --hours 168
npx --allow-git=root github:Revengesuzuki/rsGuard check comment.txt
```

`repo` and `folder` look at a [whole project](#before-you-open-a-project). `scan` checks the recent posts of a repository, and `check` one text.

npm 12 fetches a package from GitHub only with `--allow-git`. Without it the command stops with `EALLOWGIT`. npm 10 and 11 work
with the option too.

Set `GITHUB_TOKEN` to include discussions, reviews and commit comments. If you use the GitHub CLI, `gh auth token` prints one.
Without a token GitHub allows 60 requests an hour, which is enough for a small repository.

<picture><source media="(prefers-color-scheme: light)" srcset="docs/images/art/divider-light.webp"><img width="100%" src="docs/images/art/divider-dark.webp" alt=""></picture>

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
repository. Replies that only link a `fix.zip` or `fix.apk` get a label for review, and so do links that hide their address
behind codes such as `%2E`, and archives from new accounts with a random name or a link that calls them something else.
</details>

<details>
<summary><b>"Your account is at risk"</b></summary>
<br>

Fake security alerts with a link that gives an app access to your GitHub account, or whose links to "GitHub Support" and
"change your password" lead somewhere else. Replies that send you to a "support" chat on a free web host, issues that tell you
to move the money of a leaked wallet, offers of free coins or funding that want your wallet, and invoices with a number to call. Offers of side income that want to
continue in a private call get a label too. Some of them ask you to sit in job interviews for somebody else. Ads for people who
get lost or stolen coins back, for betting, for sex or for the personal data of others get one as well.
</details>

<details>
<summary><b>Traps for AI assistants</b></summary>
<br>

Orders hidden in HTML comments or invisible text, orders to give out secrets, and pull requests from outsiders that change settings, hooks or scripts of
an AI assistant, such as `.claude/settings.json`. When files need a second look, rsGuard leaves a short note in the pull
request. A change to written instructions such as `AGENTS.md` is only listed in the report.
</details>

<details>
<summary><b>Projects that attack whoever opens them</b></summary>
<br>

Editor tasks that start with the folder, hooks of AI assistants, settings of Git that start a program, programs that pose as a font or a
picture, code that runs whatever a server sends, and install scripts. [`rsguard repo`](#before-you-open-a-project) looks for them in a whole repository.
</details>

<details>
<summary><b>Traps that wait</b></summary>
<br>

Harmless posts edited into a lure later, the same text spread over several threads, and pull requests that add an editor
task which runs when someone opens the folder, or code pushed so far to the right that no reviewer sees it.
</details>

<details>
<summary><b>Attacks on your workflows</b></summary>
<br>

Shell code in a title, an HTML comment, a branch or a file name. It runs when one of your workflows pastes that text into a
script, and can take your secrets. Pull requests from outsiders get a label when they take a protection out of a workflow, or
add code that reads tokens during an install, a build or a test. So do those that make an install or a build download something, in
`package.json`, a dev container or a Visual Studio project. This is an alarm. The workflow may have run
already, so look at its log and change the secrets it could read.
</details>

All 60 rules, with their points and where each trick has been seen, are in [docs/rules.md](docs/rules.md).

## When it gets one wrong

Unhide the comment and remove the label. rsGuard leaves the comment alone unless someone edits it. It remembers that in its
own warning. In issues and pull requests you can delete the warning too, because GitHub keeps a trace of that. In
discussions it does not, so leave the warning there. With `reply: false` the label is all rsGuard has to go by, and in
discussions it has nothing.

To keep rsGuard out of a whole thread, add the label `rsguard-ignore`. It skips posts by owners, members, collaborators
and bots, but not their releases. It never blocks a user, and the only comment it can delete is its own, when two runs posted a warning at the same moment.

Then please [report it](https://github.com/Revengesuzuki/rsguard/issues/new/choose), but never paste a working malicious command.

## Before you rely on it

<picture><source media="(prefers-color-scheme: light)" srcset="docs/images/art/limits-light.webp"><img align="right" width="110" src="docs/images/art/limits-dark.webp" alt=""></picture>

- **New tricks can get through.** The two big campaigns it was built on are caught almost completely. How it does against
  the next one is unknown.
- **The email may already be out.** GitHub can notify people before the comment is hidden.
- **It is young.** Hiding, unhiding, labelling and warning work in a live test repository with one account. Pull requests
  from forks were only tested against a simulated GitHub. Start with report mode.
- **Hidden team membership:** members of an organization can keep their membership private and then look like strangers. rsGuard
  asks GitHub for their rights before it acts, but whether the answer is right for them was not tested live.
- **Only comments and reviews can be hidden.** Issue, pull request and discussion text gets the label and the warning.
  Release notes and commit comments are only reported.
- **Some checks wait for the next sweep:** pull request text and files, reviews and commit comments. It is planned every
  15 minutes, but GitHub often starts it hours late or skips a run. The next one then goes back to where the last one stopped. A push to
  your default branch starts it too, and after a quiet hour a new comment gets the newest 20 pull requests checked. Bad
  code that is pushed and removed again in between is missed. In a public repository GitHub turns scheduled workflows off
  after 60 days without activity, until you turn the sweep on again in the **Actions** tab. When the last complete sweep was two
  or more days ago, the check of a new post says so in its summary and as a warning.
- **It cannot read every file.** GitHub lists no more than 3,000 files of a pull request and leaves out the changes of large
  ones. rsGuard fetches the risky ones up to 3 MB. The report says how many were not read. In a Visual Studio project, a
  command that stands in a file which the pull request does not change can be missed.
- **Languages:** it knows the usual wording in English and 16 other languages, but nearly all real attacks it was tested on are in English. In the other languages only
  ads turned up, for stolen coins, betting and the like, and no fake fix. False alarms were measured there: [9 labels on 101,092 posts, and nothing hidden](docs/accuracy.md#honest-posts-in-other-languages).
  Hindi is the weakest of them, with only 113 posts read.
- **It does not read** images, wikis or the pages behind links.

Other tools do some things better. [docs/comparison.md](docs/comparison.md) says which.

## License

<picture><source media="(prefers-color-scheme: light)" srcset="docs/images/art/license-light.webp"><img align="right" width="110" src="docs/images/art/license-dark.webp" alt=""></picture>

rsGuard is free software under the [GNU General Public License](LICENSE), version 3 or later. [NOTICE](NOTICE) has additional terms: copies
keep the author's name and the link to this project, and a changed version says that it was changed and does not pose as the original.
Versions up to 2.5.0 stay under the MIT license they were released with.

---

[Sources](docs/sources.md) | [Report a vulnerability](SECURITY.md) | [Changelog](CHANGELOG.md) | [GPL-3.0-or-later](LICENSE)

<sub>rsGuard is not affiliated with GitHub.</sub>
