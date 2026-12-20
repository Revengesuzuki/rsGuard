// Trusted install sources. An entry is an exact hostname, optionally with a path
// prefix. Hosts that also serve content uploaded by others need the prefix.
export const DEFAULT_ALLOWED = [
  'astral.sh', 'sh.rustup.rs', 'win.rustup.rs', 'static.rust-lang.org', 'get.scoop.sh',
  'community.chocolatey.org/install.ps1', 'deno.land/install', 'deno.land/x/install/', 'bun.sh', 'bun.com',
  'get.pnpm.io', 'install.python-poetry.org', 'get.docker.com', 'claude.ai/install', 'ollama.com/install',
  'nixos.org/nix/install', 'aka.ms', 'install.ohmyz.sh', 'apt.llvm.org', 'get.sdkman.io', 'starship.rs/install.sh',
  'get.helm.sh', 'sh.brew.sh', 'raw.githubusercontent.com/homebrew/install/', 'raw.githubusercontent.com/nvm-sh/nvm/',
  'raw.githubusercontent.com/ohmyzsh/ohmyzsh/', 'raw.githubusercontent.com/helm/helm/',
];

export const FILE_HOSTS = [
  'mediafire.com', 'mega.nz', 'mega.io', 'mega.co.nz', 'gofile.io', 'dropbox.com', 'dropboxusercontent.com',
  'drive.google.com', 'drive.usercontent.google.com', 'onedrive.live.com', '1drv.ms', 'cdn.discordapp.com',
  'media.discordapp.net', 'anonfiles.com', 'pixeldrain.com', 'workupload.com', 'send.cm', 'krakenfiles.com',
  'catbox.moe', 'transfer.sh', 'limewire.com', 'wetransfer.com', 'we.tl', 'box.com', 'icedrive.net',
  'sendspace.com', 'zippyshare.com', 'file.io', 'tmpfiles.org', 'buzzheavier.com', 'disk.yandex.ru', 'yadi.sk',
];

export const SHORTENERS = [
  'bit.ly', 'tinyurl.com', 'cutt.ly', 'is.gd', 'v.gd', 'rb.gy', 't.co', 'goo.gl', 'ow.ly', 'shorturl.at',
  'rebrand.ly', 'clck.ru', 't.ly', 'buff.ly', 'tr.im', 'soo.gd', 'bl.ink', 'lnkd.in', 'shorte.st', 'qr.ae', 's.id',
];

// evidence:
//   github      seen in a reported attack on GitHub
//   elsewhere   seen in a reported attack, but not on GitHub
//   research    demonstrated on GitHub by researchers
//   precaution  no reported case known to us; kept low unless clearly dangerous
// kind:
//   content  found in the text itself; only these can start a score
//   context  raises a score that a content signal has started
const r = (id, points, kind, group, evidence, text) => ({ id, points, kind, group, evidence, text });

export const RULES = [
  r('ps-download-run', 50, 'content', 'command', 'github', 'PowerShell command that downloads code and runs it'),
  r('hidden-address', 40, 'content', 'command', 'github', 'Command or address split up or disguised so it is hard to read'),
  r('encoded-command', 60, 'content', 'command', 'elsewhere', 'Command hidden in encoded text and then run'),
  r('system-tool-remote', 60, 'content', 'command', 'elsewhere', 'Windows system tool used to fetch or run something remote'),
  r('shell-download-run', 30, 'content', 'command', 'elsewhere', 'Shell command that downloads code and runs it'),
  r('password-prompt', 70, 'content', 'command', 'elsewhere', 'Script that asks for your computer password'),
  r('security-off', 45, 'content', 'command', 'elsewhere', 'Turns off or bypasses a security protection'),
  r('quarantine-off', 15, 'content', 'command', 'elsewhere', 'Removes the macOS download warning from a file'),
  r('paste-and-run', 40, 'content', 'lure', 'github', 'Tells you to paste something into Run, a terminal or the browser console'),
  r('fake-check', 30, 'content', 'lure', 'elsewhere', 'Command dressed up as a "not a robot" or verification step'),
  r('archive-password', 75, 'content', 'download', 'github', 'Download link posted together with a password'),
  r('file-host-link', 25, 'content', 'download', 'github', 'Link to a public file-sharing site'),
  r('binary-link', 20, 'content', 'download', 'github', 'Link to a program or archive outside this repository'),
  r('short-link', 15, 'content', 'download', 'github', 'Shortened link that hides its target'),
  r('remote-package', 20, 'content', 'download', 'precaution', 'Installs a package from an unusual address instead of the registry'),
  r('outside-extension', 25, 'content', 'download', 'github', 'Editor extension offered outside the official store'),
  r('clone-and-run', 20, 'content', 'download', 'github', 'Asks you to clone another repository and run or trust it'),
  r('misleading-link', 30, 'content', 'link', 'precaution', 'Link text shows one site but the link opens another'),
  r('lookalike-host', 40, 'content', 'link', 'elsewhere', 'Address imitates another site'),
  r('ip-link', 15, 'content', 'link', 'elsewhere', 'Link to a bare IP address'),
  r('oauth-link', 45, 'content', 'account', 'github', 'Link that gives an app access to your GitHub account'),
  r('device-code', 45, 'content', 'account', 'precaution', 'Asks you to enter a sign-in code for someone else\'s device'),
  r('agent-instructions', 25, 'content', 'agent', 'research', 'Text that gives orders to an AI assistant'),
  r('hidden-instructions', 75, 'content', 'agent', 'research', 'Invisible text that gives orders to an AI assistant or holds a command'),
  r('invisible-text', 60, 'content', 'agent', 'precaution', 'Message encoded in invisible characters'),
  r('auto-run-task', 75, 'content', 'files', 'github', 'Adds an editor task that runs by itself when the folder is opened'),
  r('agent-config', 40, 'content', 'files', 'research', 'Outsider changes a file that AI assistants take orders from'),
  r('mass-mention', 25, 'content', 'lure', 'github', 'Many people mentioned next to an outside link'),
  r('fix-claim', 10, 'context', 'lure', 'github', 'Claims that the fix worked'),
  r('run-request', 10, 'context', 'lure', 'github', 'Asks you to run the command'),
  r('urgent-alert', 20, 'context', 'lure', 'github', 'Poses as an urgent security alert'),
  r('stealth-flags', 10, 'context', 'command', 'elsewhere', 'Hides the window or skips script checks'),
  r('off-screen', 20, 'context', 'command', 'github', 'Long run of spaces that pushes part of a command out of view'),
  r('account-days-old', 20, 'context', 'author', 'github', 'Account is less than 7 days old'),
  r('account-new', 10, 'context', 'author', 'github', 'Account is less than 60 days old'),
  r('instant-reply', 15, 'context', 'author', 'github', 'Posted within 2 minutes of the thread being opened'),
  r('edited-in', 20, 'context', 'author', 'precaution', 'Harmless post that was edited later to add this'),
  r('repeated-text', 20, 'context', 'author', 'github', 'Almost the same text was posted in several threads'),
];
export const RULE = Object.fromEntries(RULES.map((x) => [x.id, x]));
