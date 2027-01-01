# Rules

rsGuard adds up the points of every rule that matches. From 40 a post is suspicious. From 60 a comment can be hidden, but
only with at least one rule of each kind: **danger**, **lure** and **proof**. A covert command, or a PowerShell download
with a disguised address, needs no lure. Rules marked with a dash only add points.

`patched-build`, `fix-archive`, `odd-archive`, `disguised-link`, `support-chat`, `side-job`, `shady-ad`, `coin-recovery`,
`fake-notice`, `wallet-prize`, `wallet-alarm`, `phone-scam`, `agent-secret` and `workflow-code` only ask for a review. The first three are left out when a post also contains something dangerous, so they never help to hide a comment.

A download command without any sales talk scores nothing, because developers post those all day. A reply is
judged more strictly. A shell command that runs a download gets the label there when the account is younger than 7 days, or younger than 60 days
and answering within 2 minutes. A PowerShell command that does so gets it from any account, unless the README or rsGuard knows the address. When the account is the only proof, "same
error here" or "run this" is not enough to hide a comment either, because honest newcomers write that too.

A post stays visible when it asks "is this safe?", warns others, quotes somebody or comes from the author of the thread. If
it scores high enough to be hidden, the thread gets the public warning, because an attacker can arrange all of that too. A question that the author answers right away does
not count, and neither does a warning that the page does not show, for example in an HTML comment or in a closed `<details>`. What stands in a coloured box such as `[!TIP]` is no quote.

The wording rules know English and 16 other languages, listed in [engine/languages.js](../engine/languages.js). Lures in
other languages have hardly been reported on GitHub so far, so the lists are a precaution.

Evidence says where the trick has been reported, as far as known on 26 December 2026. "Precaution" means no report was
found. The reports are listed in [sources.md](sources.md).

## Commands

| Rule | Points | Kind | Evidence | Meaning |
|---|---:|---|---|---|
| `ps-download-run` | 30 | danger | Seen on GitHub | PowerShell command that downloads code and runs it |
| `hidden-address` | 30 | proof | Seen on GitHub | Command or address split up or disguised so it is hard to read |
| `encoded-command` | 30 | danger, proof | Seen elsewhere | Command hidden in encoded text and then run |
| `system-tool-remote` | 30 | danger | Seen elsewhere | Windows tool used to download or install something from a link |
| `covert-tool` | 45 | danger, proof | Seen elsewhere | Uses a system tool in a way that only malware does |
| `shell-download-run` | 20 | danger | Seen elsewhere | Shell command that downloads code and runs it |
| `password-prompt` | 45 | danger, proof | Seen elsewhere | Script that asks for your computer password |
| `security-off` | 25 | - | Seen elsewhere | Turns off or bypasses a security protection |
| `quarantine-off` | 10 | proof | Seen elsewhere | Removes the macOS download warning from a file |
| `unknown-script` | 10 | - | Precaution | PowerShell runs a script from an address that neither this project nor rsGuard knows |
| `stealth-flags` | 10 | proof | Seen elsewhere | Hides the window or skips script checks |
| `off-screen` | 15 | proof | Seen on GitHub | Long run of spaces that pushes part of a command out of view |

## Wording

| Rule | Points | Kind | Evidence | Meaning |
|---|---:|---|---|---|
| `paste-and-run` | 25 | lure | Seen on GitHub | Tells you to paste something into Run, a terminal or the browser console |
| `fake-check` | 20 | lure, proof | Seen elsewhere | Command dressed up as a "not a robot" or verification step |
| `mass-mention` | 10 | - | Seen on GitHub | Many people mentioned next to an outside link |
| `fix-claim` | 15 | lure | Seen on GitHub | Claims that the fix worked |
| `run-request` | 15 | lure | Seen on GitHub | Asks you to run the command |
| `urgent-alert` | 20 | lure | Seen on GitHub | Poses as an urgent security alert |

## Downloads

| Rule | Points | Kind | Evidence | Meaning |
|---|---:|---|---|---|
| `archive-password` | 60 | danger, lure, proof | Seen on GitHub | Download link posted together with a password |
| `file-host-link` | 15 | - | Seen on GitHub | Link to a public file-sharing site |
| `binary-link` | 5 | - | Seen on GitHub | Link to a program or archive outside this repository |
| `patched-build` | 40 | - | Seen on GitHub | Offers a "patched" or "fixed" build from outside the project |
| `fix-archive` | 40 | - | Seen on GitHub | Offers a "fix" or "patch" archive from a file-sharing site or another repository, or attached by an account younger than 60 days |
| `odd-archive` | 40 | - | Seen on GitHub | Archive from an account younger than 60 days with a random name, or behind a link that gives it another name |
| `short-link` | 15 | - | Seen on GitHub | Shortened link that hides its target |
| `outside-extension` | 15 | - | Seen on GitHub | Editor extension offered outside the official store |
| `clone-and-run` | 25 | - | Seen on GitHub | Asks you to clone another repository and run or trust it |

## Links

| Rule | Points | Kind | Evidence | Meaning |
|---|---:|---|---|---|
| `disguised-link` | 40 | - | Seen on GitHub | Link that writes parts of its address as numbers so it is hard to read |
| `misleading-link` | 30 | - | Precaution | Link text shows one site but the link opens another |
| `lookalike-host` | 20 | - | Seen elsewhere | Address imitates another site |

## Account theft

| Rule | Points | Kind | Evidence | Meaning |
|---|---:|---|---|---|
| `oauth-link` | 25 | - | Seen on GitHub | Link that gives an app access to your GitHub account |
| `device-code` | 25 | - | Seen elsewhere | Asks you to enter a sign-in code for someone else's device |
| `side-job` | 40 | - | Seen on GitHub | Offers side income to a stranger and moves the talk to a private call or mailbox |
| `shady-ad` | 40 | - | Seen on GitHub | Advertises betting, sex or personal data of others |
| `coin-recovery` | 40 | - | Seen on GitHub | Advertises somebody who gets lost or stolen coins back |
| `support-chat` | 40 | - | Seen on GitHub | Sends you to a "support" chat on a free web host |
| `phone-scam` | 40 | - | Seen on GitHub | Says that you were charged for something and wants you to call a number |
| `fake-notice` | 40 | - | Seen on GitHub | Poses as a security notice from GitHub, but its links lead somewhere else |
| `wallet-prize` | 40 | - | Seen on GitHub | Offers free coins or funding and wants your wallet or a deposit |
| `wallet-alarm` | 40 | - | Seen on GitHub | Says that a wallet is in danger and tells you to move the money or check the key on another site |

## AI assistants

| Rule | Points | Kind | Evidence | Meaning |
|---|---:|---|---|---|
| `agent-instructions` | 10 | - | Shown by researchers | Text that gives orders to an AI assistant |
| `agent-secret` | 40 | - | Seen on GitHub | Tells an AI assistant to give out secrets or to install something first |
| `hidden-instructions` | 45 | proof | Shown by researchers | Invisible text that gives orders to an AI assistant or holds a command |
| `invisible-text` | 45 | - | Precaution | Message encoded in invisible characters |

## Pull request files

Only `auto-run-task` and `hidden-code` lead to the public warning. The others ask for a review, also when several match,
because honest pull requests do these things as well. The two rules without points add a line to the report and no label.

`secret-reader` looks at files that run when a project is installed, built or tested, such as `setup.py`, `Makefile`, `vite.config.js`,
`build.gradle`, `build.rs` or `Rakefile`. That a pull request changes such a file means nothing. In nine well-known projects about 1 in 12 commits did. The rule also matches a workflow that
sends secrets to a bare IP address or a collector site, or that takes all secrets at once and sends or uploads them, and a link that points to
a file with secrets.

`install-code` puts a command in a Visual Studio project together the way MSBuild does, with its properties, items and functions. It does not
follow a command that stands in a file which the pull request leaves alone, or a text that comes from another file, the registry or the environment.

A Markdown file that belongs to an AI assistant counts as `agent-config` when it sets `allowed-tools`, `hooks`, `mcpServers`
or `permissionMode`, or runs a command with an exclamation mark in front of the backticks.

| Rule | Points | Kind | Evidence | Meaning |
|---|---:|---|---|---|
| `auto-run-task` | 75 | - | Seen on GitHub | Adds an editor task that runs by itself when the folder is opened |
| `hidden-code` | 60 | - | Seen on GitHub | Adds code far outside the visible part of a line, or inside a font or image file |
| `scrambled-code` | 40 | - | Seen on GitHub | Adds code that was scrambled so nobody can read it |
| `install-code` | 40 | - | Seen on GitHub | Adds a command that downloads something or holds code to the install scripts in package.json, the start of a dev container or the build of a Visual Studio project |
| `secret-reader` | 40 | - | Seen on GitHub | Adds code that runs by itself and reads passwords and tokens, or runs something hidden |
| `weaker-workflow` | 40 | - | Seen on GitHub | Outsider takes a protection out of a workflow |
| `check-by-hand` | 40 | - | Precaution | Changes a workflow or an editor task file in a way that rsGuard cannot judge |
| `agent-config` | 40 | - | Shown by researchers | Outsider changes settings, hooks or scripts of an AI assistant |
| `agent-text` | 0 | - | Shown by researchers | Outsider changes written instructions for AI assistants |
| `target-trigger` | 0 | - | Seen on GitHub | Outsider starts a workflow with pull_request_target, which can reach secrets |

## Workflows

| Rule | Points | Kind | Evidence | Meaning |
|---|---:|---|---|---|
| `workflow-code` | 40 | - | Seen on GitHub | Shell code in a title, text, HTML comment, branch or file name, aimed at this project's own workflows |

## Who posted it, and when

| Rule | Points | Kind | Evidence | Meaning |
|---|---:|---|---|---|
| `account-days-old` | 20 | proof | Seen on GitHub | Account is less than 7 days old |
| `account-new` | 10 | - | Seen on GitHub | Account is less than 60 days old |
| `instant-reply` | 15 | proof | Seen on GitHub | Posted within 2 minutes of the thread being opened |
| `edited-in` | 15 | lure, proof | Precaution | Harmless post that was edited later to add this |
| `repeated-text` | 20 | - | Seen on GitHub | The author posted almost the same text in several threads |

[Back to rsGuard](../README.md)
