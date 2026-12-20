# Rules

rsGuard adds up the points of every rule that matches. 40 is `suspicious`, 70 is `malicious`.
Context rules count only when a content rule matched first. Author rules also need a content rule worth at least 30 points, or a post that claims to be a fix.

Evidence says where the trick has been reported, as far as we know on 20 December 2026. "Precaution" means we found no reported case. Sources are in [sources.md](sources.md).

## Commands

| Rule | Points | Kind | Evidence | Meaning |
|---|---|---|---|---|
| `ps-download-run` | 50 | content | Seen on GitHub | PowerShell command that downloads code and runs it |
| `hidden-address` | 40 | content | Seen on GitHub | Command or address split up or disguised so it is hard to read |
| `encoded-command` | 60 | content | Seen elsewhere | Command hidden in encoded text and then run |
| `system-tool-remote` | 60 | content | Seen elsewhere | Windows system tool used to fetch or run something remote |
| `shell-download-run` | 30 | content | Seen elsewhere | Shell command that downloads code and runs it |
| `password-prompt` | 70 | content | Seen elsewhere | Script that asks for your computer password |
| `security-off` | 45 | content | Seen elsewhere | Turns off or bypasses a security protection |
| `quarantine-off` | 15 | content | Seen elsewhere | Removes the macOS download warning from a file |
| `stealth-flags` | 10 | context | Seen elsewhere | Hides the window or skips script checks |
| `off-screen` | 20 | context | Seen on GitHub | Long run of spaces that pushes part of a command out of view |

## Wording

| Rule | Points | Kind | Evidence | Meaning |
|---|---|---|---|---|
| `paste-and-run` | 40 | content | Seen on GitHub | Tells you to paste something into Run, a terminal or the browser console |
| `fake-check` | 30 | content | Seen elsewhere | Command dressed up as a "not a robot" or verification step |
| `mass-mention` | 25 | content | Seen on GitHub | Many people mentioned next to an outside link |
| `fix-claim` | 10 | context | Seen on GitHub | Claims that the fix worked |
| `run-request` | 10 | context | Seen on GitHub | Asks you to run the command |
| `urgent-alert` | 20 | context | Seen on GitHub | Poses as an urgent security alert |

## Downloads

| Rule | Points | Kind | Evidence | Meaning |
|---|---|---|---|---|
| `archive-password` | 75 | content | Seen on GitHub | Download link posted together with a password |
| `file-host-link` | 25 | content | Seen on GitHub | Link to a public file-sharing site |
| `binary-link` | 20 | content | Seen on GitHub | Link to a program or archive outside this repository |
| `short-link` | 15 | content | Seen on GitHub | Shortened link that hides its target |
| `remote-package` | 20 | content | Precaution | Installs a package from an unusual address instead of the registry |
| `outside-extension` | 25 | content | Seen on GitHub | Editor extension offered outside the official store |
| `clone-and-run` | 20 | content | Seen on GitHub | Asks you to clone another repository and run or trust it |

## Links

| Rule | Points | Kind | Evidence | Meaning |
|---|---|---|---|---|
| `misleading-link` | 30 | content | Precaution | Link text shows one site but the link opens another |
| `lookalike-host` | 40 | content | Seen elsewhere | Address imitates another site |
| `ip-link` | 15 | content | Seen elsewhere | Link to a bare IP address |

## Account theft

| Rule | Points | Kind | Evidence | Meaning |
|---|---|---|---|---|
| `oauth-link` | 45 | content | Seen on GitHub | Link that gives an app access to your GitHub account |
| `device-code` | 45 | content | Precaution | Asks you to enter a sign-in code for someone else's device |

## AI assistants

| Rule | Points | Kind | Evidence | Meaning |
|---|---|---|---|---|
| `agent-instructions` | 25 | content | Shown by researchers | Text that gives orders to an AI assistant |
| `hidden-instructions` | 75 | content | Shown by researchers | Invisible text that gives orders to an AI assistant or holds a command |
| `invisible-text` | 60 | content | Precaution | Message encoded in invisible characters |

## Pull request files

| Rule | Points | Kind | Evidence | Meaning |
|---|---|---|---|---|
| `auto-run-task` | 75 | content | Seen on GitHub | Adds an editor task that runs by itself when the folder is opened |
| `agent-config` | 40 | content | Shown by researchers | Outsider changes a file that AI assistants take orders from |

## Who posted it, and when

| Rule | Points | Kind | Evidence | Meaning |
|---|---|---|---|---|
| `account-days-old` | 20 | context | Seen on GitHub | Account is less than 7 days old |
| `account-new` | 10 | context | Seen on GitHub | Account is less than 60 days old |
| `instant-reply` | 15 | context | Seen on GitHub | Posted within 2 minutes of the thread being opened |
| `edited-in` | 20 | context | Precaution | Harmless post that was edited later to add this |
| `repeated-text` | 20 | context | Seen on GitHub | Almost the same text was posted in several threads |

[Back to rsGuard](../README.md)
