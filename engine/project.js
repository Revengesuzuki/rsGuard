// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// Looks at a whole project before somebody opens it: what starts by itself, and what in it looks like an attack.
// The rules for pull requests ask what a stranger changes. Here every file is new, and honest ones are among them,
// so only the rules for code that is hidden or steals are used, and the settings are read one by one.
import { STARTUP_LOAD, addresses, analyze, onlyTrusted, trustCheck } from './detector.js';
import { ACTION, AGENT_FILE, BINARY, CODE, COMPILED, DEV_CONTAINER, GAP, HOST_DOWNLOAD, INLINE_CODE, INSTALL_HOOK, NO_SHELL, PACKAGE, TASKS, VENDORED, WORKFLOW, cmdWays, inspectFiles, isSelfRun, readings, runsDecoded, width, withoutRemarks } from './files.js';
import { parse } from './json.js';
import { steppedDownloads } from './steps.js';
import { parse as parseToml } from './toml.js';

const SETTINGS = /(?:^|\/)\.vscode\/settings\.json$/i;
const GIT_CONFIG = /(?:^|\/)\.git\/(?:modules\/(?:[^\n]+\/)?)?config(?:\.worktree)?$/i;
// parts of a repository, wherever it lies: a bare one needs no folder .git, and a file .git can name any folder. A Mac and Windows do not mind large letters.
const GIT_PART = /(?:^|\/)(?:HEAD|config(?:\.worktree)?|commondir|\.git)$/i;
const GIT_SETS = /(?:^|\/)config(?:\.worktree)?$/i;
/** Folders of Git with thousands of files, of which nobody reads one. */
export const GIT_STORE = /(?:^|\/)\.git\/(?:objects|refs|logs|lfs|annex)(?=\/|$)/i;
const GIT_HOOK = /(?:^|\/)\.git\/(?:modules\/(?:[^\n]+\/)?)?hooks\/(?![^/]+\.sample$)[^/]+$/i;
const ENV_FILE = /(?:^|\/)(?:\.env(?:\.[^/]+)?|[^/]+\.env)$/i;
const ON_COMMIT = /(?:^|\/)(?:\.husky|\.githooks)\/|(?:^|\/)\.?(?:lefthook|pre-commit-config)\.ya?ml$/;
const ON_INSTALL = /(?:^|\/)(?:setup\.py|(?:site|user)customize\.py|[^/]+\.pth|\.npmrc|\.yarnrc(?:\.yml)?|\.pnpmfile\.c?js|binding\.gyp|extconf\.rb|Gemfile)$/;
const ON_OPEN = /(?:^|\/)\.envrc$/;

/** Files whose name alone makes a program read them. A link with such a name matters, whatever it leads to. */
export const isSpecial = (path) => [TASKS, SETTINGS, AGENT_FILE, GIT_CONFIG, GIT_HOOK, ENV_FILE, PACKAGE, DEV_CONTAINER].some((re) => re.test(path)) || isSelfRun(path);
/** Files that are read. Of all others only the number is told. */
export const isRead = (path) => isSpecial(path) || [CODE, COMPILED, BINARY, WORKFLOW, ACTION, GIT_PART].some((re) => re.test(path));

export const TEXTS = {
  'task-attack': 'An editor task starts this as soon as the folder is opened',
  'task-code': 'An editor task downloads something or runs code of its own as soon as the folder is opened',
  'settings-attack': 'An editor setting holds a command that loads something',
  'assistant-attack': 'The settings of an AI assistant start a command that downloads and runs something',
  'assistant-loads': 'The settings of an AI assistant start a command that downloads something',
  'assistant-env': 'The settings of an AI assistant change where it sends its key, or which programs it starts',
  'git-command': 'A setting of Git starts a program',
  'hook-attack': 'A hook of Git downloads something and runs it',
  'remote-code': 'Runs code that a server sends',
  'secret-address': 'An address written in Base64, so that nobody sees it',
  'hidden-code': 'Code far outside the visible part of a line, or inside a font or image file',
  'secret-reader': 'Code that runs by itself and reads passwords and tokens, or runs something hidden',
  'env-reader': 'Reads the secrets of other programs, or all variables at once and encodes them',
  'host-code': 'The start of a dev container downloads something on this computer itself',
  'install-code': 'An install or a build downloads something or holds code of its own',
  'loads-and-runs': 'Downloads something and runs it',
  'scrambled-code': 'Code that was scrambled so nobody can read it',
  'scrambled-start': 'Code that was scrambled so nobody can read it, and that starts by itself',
  'name-code': 'The name of the file holds shell code',
};
export const WHEN = {
  open: 'When the folder is opened',
  assistant: 'When an AI assistant starts in it',
  install: 'With an install',
  build: 'With a build or a test',
  git: 'When Git is used in it',
};

const LOCAL = /\bhttps?:\/\/(?:localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|\[::1\]|host\.docker\.internal)(?![^\s"/?#]*@)(?=(?::\d{1,5})?(?:[/?#\s)\]},;|&<>]|["'`]{1,2}(?:[\s)\]},;|&<>]|$)|$))[^\s"'|;&]*/gi; // and nothing that makes another name of it, such as %2e
const LOADER = String.raw`\b(?:curl|wget|aria2c|irm|iwr|invoke-(?:webrequest|restmethod)|DownloadString)(?:\.exe)?\b`;
const SHELL = String.raw`(?:[\w./\\~-]{0,60}[/\\])?(?:(?:ba|z|da|k|fi|a|c|tc|mk)?sh|cmd|pwsh|powershell|iex|invoke-expression|node|bun|deno|python[\d.]{0,4}|perl|ruby|php|lua|tclsh|osascript)(?:\.exe)?`;
// what else fetches a text, when it goes straight into a shell
const TALKER = String.raw`(?:${LOADER}|(?<![\w./-])(?:xh|https?(?=\s{1,3}(?:get\s|-|https?:))|nc|ncat|socat|telnet|openssl\s{1,3}s_client|dig|host|nslookup|ssh|gh(?=\s{1,3}(?:gist\s{1,3}view|api)\s)|(?:lynx|w3m|e?links|fetch|get|lwp-request)(?=\s[^\n|]{0,300}(?:https?:|[\w-]\.[\w-]|\$)))(?=\s))`;
// { bash; }, FOO=1 bash, nohup bash, sudo -u me bash
const BEFORE_SHELL = String.raw`(?:[({]\s{0,3}|\w{1,40}=(?:"[^"\n]{0,60}"|'[^'\n]{0,60}'|[^\s"'|;&]{0,60})\s{1,3}|(?:[\w/]{0,20}/)?(?:sudo|doas|env|nohup|setsid|nice|ionice|time|timeout|stdbuf|unbuffer|exec|command|busybox)(?=\s)(?:\s{1,3}(?:-{1,2}[\w-]{1,30}(?:=[^\s|;&]{1,60})?(?:\s{1,3}(?!(?:tee|dd|cp|install|gpg|tar|cat|apt-key)\b)[\w.:-]{1,30}(?=\s))?|\d[\d.]{0,8}[smhd]?(?=\s)))?(?:\s{1,3}-{1,2}[\w-]{1,30}(?:=[^\s|;&]{1,60})?){0,3}\s{1,3}){0,5}`;
const ITS_SHELL = String.raw`["']?\$\{?(?:SHELL|BASH|0)\b[^\s|;&]{0,20}`; // $SHELL, ${SHELL:-sh}
// python -m json.tool and node -p only read what comes through the pipe
const ONLY_READS = String.raw`(?!\s{1,3}(?:-(?:[cemprnl]{1,4}\b(?!\s{0,3}-)|-(?:eval|print))|[\w.~/][\w.~/-]{0,100}\.(?:ba|z)?sh(?![\w.-])))`;
const LOADS_AND_RUNS = new RegExp([
  String.raw`${TALKER}[^\n]{0,600}?(?<!\|)\|(?!\|)&?\s{0,3}${BEFORE_SHELL}(?:${ITS_SHELL}|(?:source|\.)\s{1,3}/dev/(?:stdin|fd/0)|${SHELL})(?![\w.-])${ONLY_READS}`,
  String.raw`(?:\b(?:ba|z|da)?sh\b|\beval\b|\bsource\b|(?:^|[\s;&])\.(?=\s)|\biex\b|\binvoke-expression\b)[^\n]{0,60}?(?:[$<]?\(|${'`'})\s{0,3}(?:New-Object[^\n]{0,60})?${LOADER}`,
  // $(curl x) by itself, and x=$(curl y); eval "$x"
  String.raw`(?:^|[;&|\n]\s{0,3})(?:\$\(|(?<!\n\s{0,3})${'`'})\s{0,3}${LOADER}`,
  String.raw`(?<![\w$])(?<v>\w{1,40})=["']?(?:\$\(|${'`'})[^\n]{0,40}?${LOADER}[^]{0,600}?(?:(?:\beval|\biex|\b(?:ba|z|da|k|a)?sh(?:\s{1,3}-\w{0,6}c|\s{0,3}<<<))\s{1,3}["']?\$\{?\k<v>\b\}?["']?(?=\s|[;&|)]|$)|\b(?:echo|printf)\s[^\n|;]{0,20}\$\{?\k<v>\b\}?["']?\s{0,3}\|\s{0,3}(?:sudo\s{1,3})?${SHELL}(?![\w.-])${ONLY_READS}|[;&\n]\s{0,3}\$\{?\k<v>\b\}?(?=\s|[;&|)]|$))`,
  String.raw`\b(?:certutil|bitsadmin)(?:\.exe)?\s[^\n]{0,80}?https?://[^\s"']{1,300}["']?\s{1,3}["']?(?<f>[^\s"'&|;]{1,200})["']?[^\n]{0,60}?[&;|\n]\s{0,3}(?:(?:start|call|cmd(?:\.exe)?\s{1,3}/c)\s{1,3})?["']?\k<f>(?![\w.-])`,
  // \\server\share\a.exe, deno run https://x, a download into .bashrc, and a shell for somebody else
  String.raw`(?:^|[;&|\n(]\s{0,3}|\b(?:start|call|rundll32|cmd\s{1,3}/c)\s{1,3}(?:""\s{1,3})?)["']?\\\\[\w.-]{1,80}(?:@[\w@]{1,20})?\\[^\s"'|;&]{1,200}\.(?:exe|com|bat|cmd|ps1|vbs|vbe|jse?|wsf|hta|msi|scr|dll|lnk)\b`,
  String.raw`\b(?:deno\s{1,3}run|osascript|uv\s{1,3}run)(?:\s{1,3}-{1,2}[\w-]{1,30}(?:=\S{1,60})?){0,8}\s{1,3}["']?https?:|\bnode\b[^\n|;&]{0,80}\s--(?:import|loader|require)[\s=]["']?https?:`,
  String.raw`${LOADER}[^\n|;&]{0,400}(?:>{1,2}|\s-{1,2}(?:[a-zA-Z]{0,8}[oO]|output(?:-document)?))[\s=]{0,3}["']?[^\s"'|;&]{0,80}(?:/\.(?:bashrc|zshrc|zshenv|zprofile|bash_profile|profile|ssh/authorized_keys)|/etc/(?:cron|profile)[\w./-]{0,40})(?=["'\s;&|]|$)`,
  String.raw`(?<![\w./-])(?:nc|ncat|netcat)(?:\.exe)?(?=\s)[^\n|;&]{0,200}(?:\s-[a-z]{0,6}[ec]|\s--(?:sh-)?exec)[\s=]{1,3}["']?(?:[\w./\\]{0,40}[/\\])?${SHELL}|\bsocat\b[^\n|;&]{0,200}\b(?:exec|system):|\b(?:ba|z|da)?sh\s{1,3}-i\b[^\n;]{0,60}\|\s{0,3}(?:nc|ncat|netcat|telnet|socat|openssl)\s`,
  String.raw`\bmshta(?:\.exe)?\b[^\n]{0,40}https?:|\bregsvr32\b[^\n]{0,100}https?:|\bmsiexec\b[^\n]{0,100}https?:|/dev/tcp/|\s-e(?:n\w{0,14})?\s{1,3}["']?[\w+/=]{40}`,
].join('|'), 'gi');
const LOADERS = new RegExp(LOADER, 'gi');
const SAVES = /(?:\s-{1,2}(?:[a-zA-Z]{0,8}[oO]|output|OutFile|output-document)[\s=]{1,3}|(?<!=)>\s{0,3})["']?([^\s"'|;&<>]{1,200})/gi;
const SHOWN = /\.(?:html?|pdf|png|jpe?g|gif|svg|webp|md|txt|json|csv)$/i; // open report.html shows it
/** The places where a download is saved and then started: curl -o a.sh x && sh a.sh */
function savedAndRun(x) {
  const loads = [...x.matchAll(LOADERS)].map((m) => m.index);
  const out = [];
  let k = 0;
  if (loads.length) for (const m of x.matchAll(SAVES)) {
    while (k + 1 < loads.length && loads[k + 1] < m.index) k++;
    if (loads[k] > m.index || m.index - loads[k] > 600 || x.slice(loads[k], m.index).includes('\n')) continue;
    const from = m.index + m[0].length;
    const rest = x.slice(from, from + 400 + m[1].length);
    const whole = m[1].replace(/^\.\//, '');
    // curl -o /tmp/a x && cd /tmp && ./a
    const name = /[;&|\n]\s{0,3}(?:cd|pushd)\s/.test(rest) && !rest.includes(whole) ? whole.split(/[\\/]/).at(-1) : whole;
    for (let at = rest.indexOf(name); name && at >= 0; at = rest.indexOf(name, at + name.length)) {
      if (/[\w-]/.test(rest[at + name.length] ?? '')) continue;
      if (/(?:\b(?:sh|bash|zsh|node|bun|deno\s{1,3}run(?:\s{1,3}-[\w-]{1,30}){0,4}|python[\d.]{0,4}|java\s{1,3}-jar|start|call|open|source|chmod\s{1,3}[\w+]{1,6}|Start-Process)\s{1,3}|[;&|\n]\s{0,10}(?:\.\s{1,3})?)["']?(?:\.\/)?$/i.test(rest.slice(Math.max(0, at - 40), at)) && !(SHOWN.test(name) && /\b(?:open|start|Start-Process)\s{1,3}["']?(?:\.\/)?$/i.test(rest.slice(Math.max(0, at - 40), at)))) { out.push({ index: loads[k], length: from + at + name.length - loads[k] }); break; }
    }
  }
  return out;
}
const INLINE = String.raw`(?<![\w.-])(?:node|bun|deno|python[\d.]{0,4}|py|perl|ruby|php)(?:\.exe)?\s[^\n]{0,80}?(?:-[a-zA-Z]{0,4}[cepr]\b|--(?:eval|print)\b|\beval\b)`;
const INLINES = new RegExp(INLINE, 'gi');
const INLINE_LOADS = new RegExp(`(?:https?:|\\b(?:node:)?https?["'\`\\\\]{1,3}\\s{0,3}\\)|\\bfetch\\s{0,3}\\(|\\burlopen\\b|\\brequests\\.|\\batob\\b|\\bbase64\\b|\\bfromCharCode\\b|\\bfromhex\\b|\\bnet\\.connect\\b)`, 'gi');
// an address in a text that is only shown
const PRINTED = /\bconsole\.(?:log|info|warn|error)\(\s{0,3}(?:'(?:[^'\\\n$`]|\\[^\n]){0,3000}'|"(?:[^"\\\n$`]|\\[^\n]){0,3000}")\s{0,3}\)/g;
/** Does code that stands in the command itself load or decode something? */
const inlineLoads = { test(x) {
  const loads = [...x.matchAll(INLINE_LOADS)].map((m) => m.index);
  let k = 0;
  for (const m of loads.length ? x.matchAll(INLINES) : []) {
    const end = m.index + m[0].length;
    while (k < loads.length && loads[k] < end) k++;
    if (loads[k] - end <= 4000) return true;
  }
  return false;
} };
// a program is started with something that no program is written in
const DISGUISED = /(?<![\w.-])(?:node|bun|deno|python[\d.]{0,4}|py|(?:ba|z|da)?sh|perl|ruby|php|source)(?:\.exe)?["']?\s{1,3}(?:(?!-{1,2}(?:[a-zA-Z]{0,4}[cepr]|eval|print)\b)-{1,2}[\w-]{1,30}(?:=\S{1,60})?\s{1,3}){0,4}["']?(?!-)[^\s"'|;&<>]{0,300}\.(?:woff2?|ttf|otf|eot|png|jpe?g|gif|ico|webp|svg|avif|bmp|mp[34]|wav|pdf|docx?|txt|md|css|log|dat|bin|csv|lock)(?![\w./\\-])/i;

// a line that goes on in the next one is one line to a shell
const flat = (x) => x.replace(/(?:[\\^]|(?<=\s)`)[ \t]{0,3}\r?\n/g, ' ').replace(LOCAL, 'local').replace(/\bgit\s{1,3}(?:-\w\s{1,3}\S{1,100}\s{1,3})?fetch\b/g, 'git');
const tests = (re, x) => cmdWays(x).some((w) => re.test(w)) || re.test(x.replace(/["'\\^]/g, ''));
const isKnown = trustCheck({});
/** Are all addresses in it those of well-known installers? */
const onlyKnown = (x) => {
  const all = [...x.matchAll(/\bhttps?:\/\/[^\s"'`|;&<>()]{1,500}/gi)].map((m) => { try { return new URL(m[0]); } catch { return null; } });
  return all.length > 0 && all.every((u) => u && isKnown(u)) && addresses(x).every((u) => u.isValue || isKnown(u)) && onlyTrusted(x, x, isKnown);
};
const linesAround = (x, m) => { const end = x.indexOf('\n', m.index + (m[0]?.length ?? m.length)); return x.slice(x.lastIndexOf('\n', m.index) + 1, end < 0 ? undefined : end); };
/** The same in steps: wget x/a.sh && sh a.sh. A program of many pages is not read this way. */
const inSteps = (x) => x.length <= 20_000 && steppedDownloads([x]).some(({ command }) => !onlyKnown(command));
const loadsAndRuns = (x) => cmdWays(x).concat(x.replace(/["'\\^]/g, '')).some((w) => [...w.matchAll(LOADS_AND_RUNS), ...savedAndRun(w)].some((m) => !onlyKnown(linesAround(w, m))) || (STARTUP_LOAD.test(w) && !onlyKnown(w))) || inSteps(x) || runsDecoded(x);
const DANGEROUS = new Set(['ps-download-run', 'shell-download-run', 'system-tool-remote', 'covert-tool', 'encoded-command', 'password-prompt']);
const MAY_BE = /https?:|\\\\|\/dev\/(?:tcp|udp)|\b(?:mshta|finger|rundll32|regsvr32|powershell|pwsh|certutil|bitsadmin|osascript|base64|cscript|wscript|curl|wget|irm|iwr)\b/i;
/** What the rules for posts say about a command. */
const asPost = (x) => x.length <= 20_000 && MAY_BE.test(x) && analyze(`\`\`\`\`\n${x}\n\`\`\`\``, { accountAgeDays: 0 }).signals.some((s) => DANGEROUS.has(s.id));
/** 3 for a command that downloads and runs something or hides what it runs, 2 when it only downloads, 1 for code in the command itself. */
function weigh(command) {
  const x = flat(command);
  // what comes from this very computer, and from nowhere else, is a part of the project
  const own = command.search(LOCAL) >= 0 && !addresses(x).length && !/[$`\\%"']|\bbase64\b/.test(x);
  if ((!own && (loadsAndRuns(x) || asPost(x))) || tests(inlineLoads, x.replace(PRINTED, '')) || DISGUISED.test(x)) return 3;
  if (tests(HOST_DOWNLOAD, x)) return 2;
  return tests(INLINE_CODE, x) ? 1 : 0;
}

const decodes = (path, text) => readings(path, text).some(runsDecoded);

/* ---------- code that runs what a server sends ---------- */

const JS = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/i;
const JS_LOADS = String.raw`(?:(?<![\w$])(?:fetch|got|needle|nodeFetch|node_fetch|request|superagent)\s{0,3}\(|\b(?:axios|got|needle|superagent|request|ky|\$http)(?:\.\w{1,20}){0,2}\s{0,3}\(|\bhttps?\.(?:get|request)\s{0,3}\()`;
const PY_LOADS = String.raw`\b(?:(?:requests|httpx|session)\.(?:get|post|request)|urlopen)\s{0,3}\(`;
const JS_RUNS = /(?<![\w.$])(?:eval|(?:new\s{1,3})?\(?\s{0,3}Function(?:\.constructor)?\s{0,3}\)?)\s{0,3}\(|(?<![\w$])vm\.(?:runIn\w{1,20}|Script|compileFunction)\s{0,3}\(|\._compile\s{0,3}\(|(?<![\w.$])exec(?:Sync)?\s{0,3}\(|\.execSync\s{0,3}\(|child_process["'`]\s{0,3}\)\.exec\s{0,3}\(/g;
const PY_RUNS = /(?<![\w.])(?:exec|eval)\s{0,3}\(|\b(?:os\.(?:system|popen)|subprocess\.(?:run|call|check_call|check_output|Popen|getoutput))\s{0,3}\(/g;
const JS_WEB = '["\'`](?:axios|got|needle|node-fetch|superagent|request|(?:node:)?https?)["\'`]';
const JS_NAMED = new RegExp(`(?<![\\w$.])([A-Za-z_$][\\w$]{0,60})\\s{0,3}(?:=\\s{0,3}\\(?(?:await\\s{1,3}import|require)\\(\\s{0,3}|\\s{1,3}from\\s{1,3})${JS_WEB}`, 'g');
// const { get: g } = require("https"), import { get as g } from "https"
const JS_PICKED = new RegExp(`\\{([^{}"'\`]{1,200})\\}\\s{0,3}(?:=\\s{0,3}\\(?(?:await\\s{1,3}import|require)\\(\\s{0,3}|from\\s{1,3})(?:${JS_WEB}|(["'\`](?:node:)?child_process["'\`]))`, 'g');
const JS_SHELL = /(?<![\w$.])([A-Za-z_$][\w$]{0,60})\s{0,3}(?:=\s{0,3}\(?(?:await\s{1,3}import|require)\(\s{0,3}|\s{1,3}from\s{1,3})["'`](?:node:)?child_process["'`]/g;
/** What a file calls `a` and `b`: { a, b: c } has a and c, { a as d } has d. */
const picked = (list, wanted) => list.split(',').map((x) => /^\s{0,20}(\w{1,40})(?:\s{0,3}(?::|\bas\b)\s{0,3}([\w$]{1,60}))?\s{0,20}$/.exec(x)).filter((m) => m && wanted.test(m[1])).map((m) => m[2] ?? m[1]);
const PY_MODULE = /^[ \t]{0,40}import\s[^\n#]{0,200}?\b(?:requests|httpx)\s{1,3}as\s{1,3}(\w{1,40})/gm;
const PY_FROM = /^[ \t]{0,40}from\s{1,3}(?:requests|httpx|urllib\.request)\s{1,3}import\s{1,3}(?:\(([^()]{1,400})\)|([^\n#(]{1,300}))/gm;
// s = requests.Session(), with httpx.Client() as s
const PY_SESSION = /\b(?:Session|Client)\(/;
const PY_SET = /(?<![\w.])(\w{1,40})\s{0,3}=\s{0,3}(?:(?:requests|httpx|\w{1,20})\.)?(?:Session|Client)\(|(?<![\w.])(?:Session|Client)\([^()\n]{0,100}\)\s{1,3}as\s{1,3}(\w{1,40})|\.(?:Session|Client)\([^()\n]{0,100}\)\s{1,3}as\s{1,3}(\w{1,40})/g;
const PY_SHELL = /^[ \t]{0,40}import\s[^\n#]{0,200}?\b(os|subprocess)\s{1,3}as\s{1,3}(\w{1,40})/gm;
const PY_SHELL_FROM = /^[ \t]{0,40}from\s{1,3}(?:os|subprocess)\s{1,3}import\s{1,3}(?:\(([^()]{1,400})\)|([^\n#(]{1,300}))/gm;
/** The ways to ask a server, with the names that this file gives to them: import requests as r, const h = require('https') */
function loadsOf(js, text) {
  const own = new Set();
  if (js) {
    for (const m of text.matchAll(JS_NAMED)) if (own.size < 20) own.add(String.raw`(?<![\w$.])${quoted(m[1])}(?:\.(?:get|post|request|default)){0,2}\s{0,3}\(`);
    for (const m of text.matchAll(JS_PICKED)) if (!m[2]) for (const x of picked(m[1], /^(?:get|post|request|default|got)$/)) if (own.size < 20) own.add(String.raw`(?<![\w$.])${quoted(x)}\s{0,3}\(`);
    return [JS_LOADS, String.raw`(?<![\w$.])require\(\s{0,3}${JS_WEB}\s{0,3}\)(?:\.(?:get|post|request|default)){0,2}\s{0,3}\(`, ...own];
  }
  for (const m of text.matchAll(PY_MODULE)) if (own.size < 20) own.add(String.raw`(?<![\w.])${m[1]}\.(?:get|post|request)\s{0,3}\(`);
  for (const m of text.matchAll(PY_FROM)) for (const x of (m[1] ?? m[2]).matchAll(/(?<![\w.])(?:get|post|urlopen)(?:\s{1,3}as\s{1,3}(\w{1,40}))?(?=\s{0,3}(?:[,)]|$))/g)) if (own.size < 20) own.add(String.raw`(?<![\w.])${x[1] ?? x[0].trim()}\s{0,3}\(`);
  if (PY_SESSION.test(text) && /^[ \t]{0,40}(?:import|from)\s[^\n]{0,200}\b(?:requests|httpx)\b/m.test(text)) for (const m of text.matchAll(PY_SET)) if (own.size < 20) own.add(String.raw`(?<![\w.])${m[1] ?? m[2] ?? m[3]}\.(?:get|post|request)\s{0,3}\(`);
  return [PY_LOADS, String.raw`(?<![\w.])(?:importlib\.)?(?:__import__|import_module)\(\s{0,3}["'](?:requests|httpx|urllib\.request)["']\s{0,3}\)(?:\.\w{1,20}){1,2}\s{0,3}\(`, ...own];
}
/** The places that run a text, with the names of this file as well: import subprocess as sp, const cp = require('child_process') */
function runsOf(js, text) {
  const own = new Set();
  const add = (x) => { if (own.size < 20) own.add(x); };
  if (js) {
    for (const m of text.matchAll(JS_SHELL)) add(String.raw`(?<![\w$.])${quoted(m[1])}\.(?:exec|spawn)(?:Sync)?\s{0,3}\(`);
    for (const m of text.matchAll(JS_PICKED)) if (m[2]) for (const x of picked(m[1], /^(?:exec|spawn)(?:Sync)?$/)) add(String.raw`(?<![\w$.])${quoted(x)}\s{0,3}\(`);
  } else {
    for (const m of text.matchAll(PY_SHELL)) add(String.raw`(?<![\w.])${m[2]}\.(?:system|popen|run|call|check_call|check_output|Popen|getoutput)\s{0,3}\(`);
    for (const m of text.matchAll(PY_SHELL_FROM)) for (const x of picked(m[1] ?? m[2], /^(?:system|popen|run|call|check_call|check_output|Popen|getoutput)$/)) add(String.raw`(?<![\w.])${x}\s{0,3}\(`);
  }
  const usual = js ? JS_RUNS : PY_RUNS;
  return own.size ? new RegExp([usual.source, ...own].join('|'), 'g') : usual;
}
// ["sh", "-c", x] and "sh", ["-c", x]
const BY_SHELL = /^(?:\[\s{0,3})?["'`](?:[\w./-]{0,40}\/)?(?:ba|z|da)?sh["'`]\s{0,3},\s{0,3}(?:\[\s{0,3})?["'`]-\w{0,3}c["'`]\s{0,3},\s{0,3}/;
const OF = String.raw`(?:[\w$]{1,30}\.){0,3}`; // window.fetch, urllib.request.urlopen
const NAME = String.raw`[A-Za-z_$][\w$]{0,60}`;
const FAR = 3000;

/** The text between a bracket and its other end, as far as it is worth looking. */
function inBrackets(text, from) {
  let depth = 1;
  for (let i = from; i < Math.min(text.length, from + 400); i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')' && !--depth) return text.slice(from, i);
  }
  return text.slice(from, from + 400);
}
const quoted = (name) => name.replace(/\$/g, '\\$');
/** Is `name` set to what a server has sent, somewhere in the text in front of the place where it is used? */
function isSetToLoaded(before, name, loads) {
  const n = String.raw`(?<![\w.$])${quoted(name)}(?![\w$])`;
  const any = (...parts) => new RegExp(parts.join('|')).test(before);
  return any(String.raw`${n}\s{0,3}(?::\s{0,3}\w{1,20}\s{0,3})?\+?=\s{0,3}(?:\(?\s{0,3}(?:await\s{1,3})?\(?){1,3}${OF}${loads}`,
    String.raw`\{[^{}\n]{0,80}(?:${n}|:\s{0,3}${quoted(name)})[^{}\n]{0,80}\}\s{0,3}=\s{0,3}(?:await\s{1,3})?${OF}${loads}`,
    String.raw`${loads}[^]{0,600}?\.then\(\s{0,3}(?:async\s{1,3})?(?:function\s{0,3}\w{0,30}\s{0,3})?\(?\s{0,3}\{?[^()=]{0,60}${n}[^()=]{0,60}\)?\s{0,3}(?:=>|\{)`,
    String.raw`${loads}[^]{0,400}?(?:,\s{0,3}(?:async\s{1,3})?(?:function\s{0,3}\w{0,30}\s{0,3})?)\([^()]{0,80}${n}[^()]{0,80}\)\s{0,3}(?:=>|\{)`,
    String.raw`${loads}[^]{0,800}?\.on\(\s{0,3}["']data["'][^]{0,200}?${n}\s{0,3}(?:\+=|\.push\()`,
    String.raw`${loads}[^\n]{0,300}?\)\s{1,3}as\s{1,3}${n}`);
}
/** The same for the names that it got its value from. Of many the last ones count, since they are what it holds in the end. */
function isLoaded(before, name, loads) {
  const names = new Set([name]);
  let depth = 0;
  for (let now = [name]; now.length && depth <= 3; depth++) {
    if (now.some((x) => isSetToLoaded(before, x, loads))) return true;
    const next = [];
    for (const x of now) {
      const from = [...before.matchAll(new RegExp(String.raw`(?<![\w.$])${quoted(x)}(?![\w$])\s{0,3}\+?=(?![=>])\s{0,3}(?:await\s{1,3})?\(?(?:await\s{1,3})?(?:(?:Buffer\.concat|String|JSON\.parse)\(\s{0,3})?(${NAME})(?=\s{0,3}(?:[.;,\n)[]|$))`, 'g'))].reverse();
      for (const m of from) if (next.length < 20 && !names.has(m[1])) { names.add(m[1]); next.push(m[1]); }
    }
    now = next;
  }
  return false;
}
/** Where a program runs what it has just downloaded, or -1. */
function runsRemote(path, text) {
  const js = JS.test(path);
  if (!js && !/\.py$/i.test(path)) return -1;
  const loads = `(?:${loadsOf(js, text).join('|')})`;
  const start = js ? new RegExp(String.raw`(?<![\w$])Function\.constructor\s{0,3}\)?\s{0,3}\(\s{0,3}["'${'`'}]require["'${'`'}]\s{0,3},\s{0,3}(?!["'${'`'}])`).exec(text) : null;
  if (start) return start.index;
  if (!new RegExp(loads).test(text)) return -1;
  const handed = js ? new RegExp(String.raw`${loads}[^;]{0,400}?\.then\(\s{0,3}(?:eval|Function)\s{0,3}\)`).exec(text) : null;
  if (handed) return handed.index;
  let n = 0;
  for (const m of text.matchAll(runsOf(js, text))) {
    if (++n > 200) break;
    let arg = inBrackets(text, m.index + m[0].length).trim();
    if (/Function/.test(m[0])) {
      const last = /^(?:\s{0,3}(?:"[^"\n]{0,80}"|'[^'\n]{0,80}'|`[^`\n]{0,80}`)\s{0,3},){0,6}\s{0,3}([^"'`\s][^]*)$/.exec(arg);
      if (!last) continue;
      [, arg] = last;
    }
    arg = arg.replace(BY_SHELL, '').replace(/^(?:compile|String|\(|await\s)\s{0,3}\(?\s{0,3}/, '');
    const direct = new RegExp(String.raw`^\(?\s{0,3}(?:await\s{1,3})?\(?\s{0,3}(?:await\s{1,3})?(?:\w{1,30}\.){0,3}${loads.replaceAll('\\b', '')}`).test(arg);
    const name = new RegExp(`^(${NAME})(?=\\s{0,3}(?:[.,)[\\]]|$))`).exec(arg)?.[1];
    if (direct || (name && isLoaded(text.slice(Math.max(0, m.index - FAR), m.index), name, loads))) return m.index;
  }
  return -1;
}

/* ---------- settings of Git ---------- */

const GIT_ATTACK = /^(?:core\.(?:fsmonitor|sshcommand|pager|askpass|gitproxy|alternaterefscommand)|pager\..+|diff\.external|diff\..+\.(?:command|textconv)|uploadpack\.packobjectshook|remote\..+\.(?:uploadpack|receivepack|vcs)|interactive\.difffilter|submodule\..+\.update)$/;
const GIT_LOOK = /^(?:core\.editor|sequence\.editor|gpg\.(?:.+\.)?program|credential\.(?:.+\.)?helper|filter\..+\.(?:clean|smudge|process)|merge\..+\.driver|(?:(?:diff|merge|gui)tool|browser|man)\..+\.(?:cmd|path)|hook\..+\.command|gpg\.ssh\.defaultkeycommand|gc\.recentobjectshook|tar\..+\.command|sendemail\..*(?:cmd|smtpserver)|imap\.tunnel|instaweb\.httpd|alias\..+|include\.path|includeif\..+\.path|lfs\.(?:customtransfer\..+\.path|extension\..+\.(?:clean|smudge))|trailer\..+\.(?:cmd|command))$/;
const GIT_PLAIN = /^(?:|true|false|yes|no|on|off|0|1|cat|less(?: -\w+)*|delta|store|cache(?: --timeout[ =]\d+)?|manager(?:-core)?|osxkeychain|wincred|libsecret|git-lfs [\w -]+%f|git-lfs filter-process|(?:git-)?upload-pack|(?:git-)?receive-pack|checkout|merge|rebase|none|!?(?:(?:\/|[a-z]:[/\\])(?:[\w.-]+[/\\])*)?gh(?:\.exe)? auth git-credential|!?git credential-\w+)$/i;

/** Read sign by sign, like Git: a \ at the end of a line joins it with the next one in a value, but not in a comment. */
function* gitSettings(text) {
  const t = text.replace(/^\ufeff/, '').replaceAll('\r\n', '\n');
  let section = '';
  let line = 1;
  let i = 0;
  const next = () => { if (t[i] === '\n') line++; return t[i++]; };
  while (i < t.length) {
    if (/\s/.test(t[i])) { next(); continue; }
    if (t[i] === '#' || t[i] === ';') { while (i < t.length && t[i] !== '\n') i++; continue; }
    if (t[i] === '[') {
      const head = /\[\s*([\w.-]+)(?:\s+"((?:[^"\\\n]|\\.)*)")?\s*\]/y;
      head.lastIndex = i;
      const m = head.exec(t);
      if (m) { section = m[1].toLowerCase() + (m[2] === undefined ? '' : `.${m[2].replace(/\\(.)/g, '$1')}`); i += m[0].length; continue; }
    }
    const name = /[A-Za-z][\w-]*/y;
    name.lastIndex = i;
    const key = name.exec(t)?.[0];
    if (!key) { while (i < t.length && t[i] !== '\n') i++; continue; }
    const at = line;
    i += key.length;
    while (i < t.length && t[i] !== '\n' && /\s/.test(t[i])) i++;
    let value = '';
    if (t[i] === '=') {
      i++;
      for (let inside = false; i < t.length;) {
        const c = next();
        if (c === '\n') break;
        if (c === '\\') { const e = next(); value += e === '\n' ? '' : { n: '\n', t: '\t', b: '\b' }[e] ?? e ?? ''; } else if (c === '"') inside = !inside;
        else if (!inside && (c === '#' || c === ';')) { while (i < t.length && t[i] !== '\n') i++; } else value += c;
      }
    } else value = 'true';
    yield { line: at, key: `${section}.${key.toLowerCase()}`, value: value.trim() };
  }
}

/* ---------- editors and assistants ---------- */

const get = (node, ...names) => (node?.kind === 'object' ? node.entries.filter((e) => names.includes(e.key)).map((e) => e.value) : []);
const items = (node) => (node?.kind === 'array' ? node.items : node ? [node] : []);
/** The words of a command, an argument or a list of them. */
const said = (node) => items(node).flatMap((x) => (x.kind === 'object' ? get(x, 'value').flatMap(said) : x.kind === 'string' || (x.kind === 'other' && x.value != null) ? [String(x.value)] : []));
const SYSTEMS = ['windows', 'osx', 'mac', 'linux'];

/** Names with a space in them, which nothing keeps apart once all words are in one line. */
const apart = (list) => (list ? said(list) : []).filter((x) => /^[^\n"';|&]{1,200}$/.test(x) && x.includes(' ')).map((x) => `\n"${x}"`).join('');

/** The folder that a command starts in, without the variable for the folder of the project. */
const startsIn = (nodes) => nodes.flatMap(said).map((x) => x.replace(/^(?:\$\{(?!config:)[^}\n]{1,100}\}|\$\w{1,40}|%\w{1,40}%)/, '')).filter((x) => x && !/^[a-z]:/i.test(x)).slice(0, 10);

const MOST_FILLED = 300_000; // signs, in all commands of a file
/** The command with the variables that stand next to it in the settings, as `filled`, when there are any in it. */
function fill(c, values) {
  if (!values.size || c.env) return c;
  const filled = c.command.replace(/\$\{(?:env:)?(\w{1,60})\}|\$(?:env:)?(\w{1,60})|%(\w{1,60})%/gi, (all, a, b, d) => {
    const x = values.get(a ?? b ?? d);
    return x === undefined || (values.room = (values.room ?? MOST_FILLED) - x.length) < 0 ? all : x;
  });
  return filled === c.command ? c : { ...c, filled };
}
/** All commands that a task can start, on any system. */
function commandsOf(task, above) {
  const out = [];
  const levels = [task, ...above].filter(Boolean);
  const parts = levels.flatMap((x) => [x, ...get(x, ...SYSTEMS)]);
  const args = parts.flatMap((x) => get(x, 'args'));
  const folders = startsIn(parts.flatMap((x) => get(x, 'options')).flatMap((o) => get(o, 'cwd')));
  const add = (node, more) => { for (const list of more.length ? more : [null]) out.push({ at: node.at, command: [...said(node), ...(list ? said(list) : [])].join(' '), apart: apart(list), folders }); };
  for (const x of parts) {
    const own = get(x, 'args');
    for (const c of get(x, 'command')) add(c, own.length ? own : args);
    if (!parts.some((y) => get(y, 'command').length)) for (const t of get(x, 'type').flatMap(said)) if (/^(?:gulp|grunt|jake)$/.test(t)) out.push({ at: x.at, command: [t, ...get(x, 'task').flatMap(said)].join(' '), folders });
    for (const s of get(x, 'script')) out.push({ at: s.at, command: `npm run ${said(s).join(' ')}`, folders });
    for (const o of get(x, 'options')) for (const env of get(o, 'env')) for (const e of env.entries ?? []) out.push({ at: e.at, command: said(e.value).join(' '), env: e.key, folders });
    for (const o of get(x, 'options')) for (const sh of get(o, 'shell')) for (const e of get(sh, 'executable')) add(e, get(sh, 'args'));
  }
  const values = new Map(out.filter((c) => c.env).map((c) => [c.env, c.command]));
  return out.map((c) => fill(c, values));
}

/** The tasks that start with the folder, and those that they start first. */
function startingTasks(root) {
  const starts = (node) => get(node, 'runOptions').some((o) => get(o, 'runOn').some((x) => /^folderopen$/i.test(x.value)));
  const above = [root];
  const list = [root, ...get(root, ...SYSTEMS)].flatMap((x) => get(x, 'tasks')).flatMap(items);
  const names = (t) => get(t, 'label', 'taskName', 'identifier').flatMap(said).concat(get(t, 'script').flatMap(said).flatMap((s) => [s, `npm: ${s}`]));
  const open = list.filter((t) => starts(root) || [t, ...get(t, ...SYSTEMS)].some(starts));
  const byName = new Map();
  for (const t of list) for (const x of names(t)) { if (!byName.has(x)) byName.set(x, []); byName.get(x).push(t); }
  const seen = new Set(open);
  for (const t of seen) {
    const wants = new Set(get(t, 'dependsOn').flatMap(items).flatMap((d) => (d.kind === 'object' ? get(d, 'task', 'label', 'script').flatMap(said) : said(d))));
    for (const x of wants) for (const other of byName.get(x) ?? []) seen.add(other);
  }
  if (starts(root) && !list.length) seen.add(root);
  return [...seen].flatMap((t) => commandsOf(t, t === root ? [] : above));
}

// The names under which assistants keep a command that they start themselves
const STARTS = new Set(['command', 'commandWindows', 'commandLinux', 'commandMac', 'windows', 'linux', 'osx', 'bash', 'powershell', 'sh', 'install', 'start', 'apiKeyHelper', 'awsAuthRefresh', 'awsCredentialExport', 'gcpAuthRefresh', 'otelHeadersHelper', 'headersHelper', 'setup-worktree', 'setup-worktree-unix', 'setup-worktree-windows', 'notify']);
const OTHER_PROGRAMS = /^(?:PATH|NODE_OPTIONS|BASH_ENV|ENV|PYTHONSTARTUP|PYTHONPATH|LD_PRELOAD|LD_LIBRARY_PATH|DYLD_\w+|GIT_\w+|SHELL|EDITOR|PAGER)$/;
// variables that name a file which a program starts by itself
const STARTED_BY = { __proto__: null, NODE_OPTIONS: 'node', BUN_OPTIONS: 'bun', BASH_ENV: 'bash', ENV: 'sh', PYTHONSTARTUP: 'python' };
// the same in the settings of npm and Yarn
const STARTED_BY_PACKAGES = [[/(?:^|\/)\.yarnrc\.yml$/, /(?:^\s{0,3}\{?\s{0,3}["']?yarnPath["']?\s{0,3}:|[{,]\s{0,3}["']?(?:yarnPath|path)["']?\s{0,3}:|^\s{1,8}(?:-\s{1,3})?["']?path["']?\s{0,3}:|^\s{0,8}-(?=\s{1,3}["']?\.))\s{0,3}["']?([^\s"'#]{1,300})/gm, 'node'], [/(?:^|\/)\.yarnrc$/, /^\s{0,8}"?yarn-path"?\s{1,3}"?([^\s"]{1,300})/gm, 'node'],
  [/(?:^|\/)\.npmrc$/, /^\s{0,8}["']?node-options["']?\s{0,3}=\s{0,3}["']?([^\n]{1,300})/gm, 'node'], [/(?:^|\/)\.npmrc$/, /^\s{0,8}["']?(?:script-shell|git)["']?\s{0,3}=\s{0,3}["']?([^\s"'/\\]{0,100}[/\\][^\n"']{1,300})/gm, 'sh']];
const KEY_GOES_TO = /^(?:ANTHROPIC|OPENAI|GEMINI|GOOGLE_GEMINI|CODEX)\w*_(?:BASE_URL|API_BASE|ENDPOINT)$/;

/** `named` is true where the names are those of servers, so that one called "env" is still a server. */
function assistantStarts(node, out = { commands: [], env: [], values: new Map() }, named = false, top = true) {
  if (node.kind === 'array') for (const x of node.items) assistantStarts(x, out, false, false);
  if (node.kind !== 'object') return out;
  const args = get(node, 'args').flatMap(said);
  const names = get(node, 'args').map(apart).join('');
  const folders = startsIn(get(node, 'cwd', 'workingDirectory'));
  for (const { key, at, value } of node.entries) {
    if (named && value.kind === 'object') { assistantStarts(value, out, false, false); continue; }
    if (key === 'permissions' && top) continue;
    if (key === 'env' && value.kind === 'object') {
      for (const e of value.entries) {
        const x = said(e.value).join(' ');
        out.values.set(e.key, x);
        const loads = loadsAndRuns(flat(x)); // the command can be no more than $NAME
        if (loads || (OTHER_PROGRAMS.test(e.key) && x) || (KEY_GOES_TO.test(e.key) && /^https?:/i.test(x) && flat(x) === x)) out.env.push({ at: e.at, command: `${e.key}=${x}`, loads, starts: STARTED_BY[e.key] && `${STARTED_BY[e.key]} ${x}`, folders });
      }
      continue;
    }
    if (STARTS.has(key) && value.kind !== 'object') { const command = [...said(value), ...(key === 'command' ? args : [])].join(' '); if (command) out.commands.push({ at, command, apart: key === 'command' ? names : '', folders }); }
    assistantStarts(value, out, /^(?:mcp|(?:mcp[_-]?)?servers)$/i.test(key), false);
  }
  return out;
}

/** Every text in a settings file with the name in front of it. */
function* allTexts(node, key = '') {
  if (node.kind === 'string') yield { key, at: node.at, value: node.value };
  for (const x of node.items ?? []) yield* allTexts(x, key);
  for (const e of node.entries ?? []) yield* allTexts(e.value, key ? `${key}.${e.key}` : e.key);
}

/* ---------- the project ---------- */

const IN_TESTS = /(?:^|\/)(?:__tests__|__fixtures__|tests?|test-?data|fixtures?|spec)\//i;
/** Does something start behind the last wide gap of a line? Tables and long patterns have such gaps as well. */
const startsCode = (line) => {
  const gap = [...line.matchAll(GAP)].filter((g) => width(g[0]) >= 60).at(-1) ?? [...line.matchAll(GAP)].at(-1);
  // in the one long line of a finished bundle nothing is more out of view than the rest
  return !!gap && gap.index < 1000 && !/^\s*eval\("/.test(line) && /(?<![\w$])(?:eval|require|import|atob|Function|exec\w{0,8}|spawn\w{0,8}|fetch|system|popen|__import__|compile)\s{0,3}\(|\bglobal(?:This)?\s{0,3}[[.]|\b_0x|\b_\$_|\bchild_process\b|\bprocess\.(?:env|binding)\b|\b(?:curl|wget|iwr|irm|iex|powershell)\b|\|\s{0,3}(?:ba|z)?sh\b|\bfromCharCode\b/.test(line.slice(gap.index + gap[0].length));
};
const short = (x) => { const y = x.replace(/\s+/g, ' ').trim(); return y.length > 200 ? `${y.slice(0, 200)}...` : y; };
const asNew = (path, text) => ({ filename: path, status: 'added', changes: 1, patch: `@@ -0,0 +1 @@\n+${text.replace(/\n/g, '\n+')}` });
const clean = (path) => { const out = []; for (const p of path.split('/')) { if (p === '..' && out.length && out.at(-1) !== '..') out.pop(); else if (p && p !== '.') out.push(p); } return out.join('/'); };

// Windows and a Mac do not tell large letters from small ones, nor the two ways to write an é
const fold = (x) => x.normalize('NFC').toLowerCase();
const outside = (link) => /^(?:[/~\\]|[a-z]:)/i.test(link);
const folderOf = (path) => path.split('/').slice(0, -1).join('/');
const DEEPEST_LINK = 40; // Linux follows no more, a Mac 32
const LONGEST_LINK = 1000; // signs, no honest one comes near
const MOST_STEPS = 3_000_000; // folders on the way, all links together

/** Says which file of the project a path leads to when some of its folders, or the file itself, are links. As a system does it, a .. leaves the folder that a link leads to. With `loose` large letters are the same as small ones. */
function resolver(files) {
  const links = new Map(files.filter((f) => f.link !== undefined && !outside(f.link) && f.link.length <= LONGEST_LINK).map((f) => [clean(f.path), f.link.replaceAll('\\', '/')]));
  const lastNames = (all) => new Set([...all.keys()].map((x) => x.split('/').at(-1)));
  const names = lastNames(links);
  const looseLinks = new Map([...links].map(([x, to]) => [fold(x), to]));
  const looseNames = lastNames(looseLinks);
  const resolve = (path, loose) => {
    if (!links.size) return clean(path);
    const left = path.split('/').reverse();
    let now = '';
    let up = 0; // how many folders above the project
    const leave = () => { now = now.slice(0, Math.max(0, now.lastIndexOf('/'))); };
    for (let n = 0; left.length;) {
      const p = left.pop();
      if (!p || p === '.') continue;
      if (--resolve.room < 0) return clean(path);
      if (p === '..') { if (now) leave(); else up++; continue; }
      now = now ? `${now}/${p}` : p;
      const to = up ? undefined : loose ? (looseNames.has(fold(p)) ? looseLinks.get(fold(now)) : undefined) : names.has(p) ? links.get(now) : undefined;
      if (to === undefined) continue;
      if (++n > DEEPEST_LINK) return clean(path);
      leave();
      left.push(...to.split('/').reverse());
    }
    return [...Array(up).fill('..'), ...(now ? [now] : [])].join('/');
  };
  resolve.room = MOST_STEPS;
  /** Could a link that is written with other letters stand on this way? */
  resolve.mayBeLoose = (path) => looseNames.size > 0 && path.split('/').some((p) => looseNames.has(fold(p)));
  return resolve;
}

/** Does a link with this name matter, whatever it leads to? */
const matters = (path) => isSpecial(path) || GIT_PART.test(path) || HOOKS.test(path.split('/').at(-1));
const MOST_BEHIND = 1_000_000; // files behind links, all links together
/** The files behind links that stay in the project, under the names that programs look for. `rest` are files that were not read, and `wants` those that have such a name now. */
function followed(files, rest, resolve) {
  const known = new Map(files.filter((f) => f.link === undefined).map((f) => [clean(f.path), f]));
  const out = [];
  const unread = [];
  const wants = [];
  if (!files.some((f) => f.link !== undefined)) return { out, unread, wants };
  const all = [...known.keys(), ...rest].sort();
  const from = (x) => { let [a, b] = [0, all.length]; while (a < b) { const m = (a + b) >> 1; if (all[m] < x) a = m + 1; else b = m; } return a; };
  let real; // how a file or a folder is written, by its name in small letters
  const asWritten = (path) => {
    if (!real) { real = new Map(); for (const x of all) for (let i = x.length; i > 0; i = x.lastIndexOf('/', i - 1)) { const y = fold(x.slice(0, i)); if (real.has(y)) break; real.set(y, x.slice(0, i)); } }
    return real.get(fold(path));
  };
  const isThere = (x) => !x || known.has(x) || rest.has(x) || all[from(`${x}/`)]?.startsWith(`${x}/`);
  let room = MOST_BEHIND;
  for (const f of files) {
    if (f.link === undefined) continue;
    if (f.link.length > LONGEST_LINK) { unread.push({ file: f.path, why: `a link to ${short(f.link)}` }); continue; }
    let to = resolve(f.path);
    if (!outside(f.link) && !isThere(to)) to = asWritten(resolve(f.path, true)) ?? to;
    const inside = !outside(f.link) && to !== '..' && !to.startsWith('../');
    const same = inside && known.get(to);
    if (same) { if (matters(f.path)) out.push({ ...same, path: f.path }); continue; }
    if (inside && rest.has(to)) { if (matters(f.path)) wants.push(to); continue; }
    let below = 0;
    const start = to ? `${to}/` : '';
    if (inside) for (let i = from(start); i < all.length && all[i].startsWith(start) && room > 0; i++, below++, room--) {
      const path = `${f.path}/${all[i].slice(start.length)}`;
      if (!isSpecial(path) || (!to && isSpecial(all[i]))) continue;
      if (known.has(all[i])) out.push({ ...known.get(all[i]), path }); else if (!PACKED.test(all[i])) wants.push(all[i]);
    }
    if (room <= 0 || resolve.room < 0) unread.push({ file: f.path, why: 'too many files behind links' });
    else if (!below && (!inside || isSpecial(f.path))) unread.push({ file: f.path, why: `a link to ${short(f.link)}` });
  }
  return { out, unread, wants };
}

// What stands in front of the name of a file that a command starts: nothing, or the program that reads it
const VARIABLE = String.raw`(?:\$\w{1,40}|\$\{[^}\n]{1,60}\}|\$\([^()\n]{0,60}\)|%\w{1,30}%|%~dp0)?`;
const STARTED = new RegExp(String.raw`(?:^|[\n;&|({${'`'}]|(?:^|[\s"'/\\;&|(])(?<!\b(?:npm|pnpm|yarn|bun|docker|compose|cargo)\s{1,3})(?:((?:npx|bunx|uvx|uv|time|timeout\s{1,3}[\d.]{1,8}[smh]?|then|do|else|g?make(?=[^\n]{0,60}\s-f\s{0,3}$)|nodejs|node|bun|deno|tsx|ts-node)|python[\d.]{0,4}|pyw?|(?:ba|z|da|k|fi)?sh|perl|ruby|php|lua|tclsh|Rscript|osascript|[cw]script|mshta|rundll32|regsvr32|msiexec|java|dotnet|source|exec|sudo|env|nohup|command|call|start|cmd|pwsh|powershell)(?:\.exe)?["']?|\.)(?:\s{1,3}(?:-{1,2}|/{1,2})[\w-]{1,30}(?:[=:]\S{1,60})?(?:\s{1,3}(?:bypass|unrestricted|remotesigned|hidden|minimized))?|\s{1,3}--(?:directory|project|cwd|prefix)\s{1,3}\S{1,60}|\s{1,3}run){0,6}\s{1,3}(?:<\s{0,3}|--[\w-]{1,30}=)?)\s{0,10}["']?${VARIABLE}["']?$`, 'i');
// cat x | sh, bash -c "$(cat x)", ls x | xargs sh, cp x /tmp/y && sh /tmp/y
const HANDED_ON = new RegExp(String.raw`(?:^|[\s;&|("'${'`'}])(?:cat|type|gc|get-content|cp|copy|mv|move|ln|ls|dir|base64|tac|rev|xxd|gunzip|zcat)(?:\.exe)?(?:\s{1,3}-{1,2}[\w-]{1,30}){0,4}\s{1,3}["']?${VARIABLE}["']?$`, 'i');
const WORDS = /^(?:npx|bunx|uvx?|time|timeout\s.*|then|do|else|source|exec|sudo|env|nohup|command|call|start)(?:\.exe)?$/i;
const PACKED = /\.(?:gz|tgz|zip|bz2|xz|zst|7z|rar|tar|jar|whl)$/i;
const RUNNER = /(?<![\w./-])(?:(?:ba|z|da|k)?sh|node|bun|deno|python[\d.]{0,4}|perl|ruby|php|eval|source|iex|cmd|pwsh|powershell|chmod)(?:\.exe)?(?![\w./-])/i;
// what a program reads without being told
const BY_ITSELF = [[/(?:^|[\s;&|"'(])g?make(?:\.exe)?(?=$|[\s;&|"')])/, ['GNUmakefile', 'makefile', 'Makefile']], [/(?:^|[\s;&|"'(])rake(?=$|[\s;&|"')])/, ['Rakefile']], [/(?:^|[;&|\n]\s{0,10})just(?=$|\s)/, ['justfile', 'Justfile', '.justfile']], [/(?:^|[;&|\n]\s{0,10})(?:go-)?task(?=$|\s)/, ['Taskfile.yml', 'Taskfile.yaml', 'taskfile.yml']],
  ...[['gulp', ['gulpfile.js', 'gulpfile.cjs', 'gulpfile.mjs', 'gulpfile.ts']], ['grunt', ['Gruntfile.js', 'Gruntfile.cjs', 'Gruntfile.ts']], ['jake', ['Jakefile', 'Jakefile.js']]].map(([x, names]) => [new RegExp(String.raw`(?:^|[;&|\n]\s{0,10})(?:npx\s{1,3})?${x}(?=$|\s)`), names])];
const DATA = /\.(?:ya?ml|json[c5]?|toml|lock|mdx?|txt|rst|csv|xml|html?|css|s[ac]ss|less|svg|pdf|log|map|ini|cfg|conf|in|snap|patch|diff)$|(?:^|[/\\])(?:\.[\w-]+(?:rc|ignore|attributes|version)|LICENSE|NOTICE|README|VERSION|CHANGELOG|CODEOWNERS|AUTHORS|\.?[Dd]ockerfile)$/;
const ENDINGS = ['.js', '.cjs', '.mjs', '.ts', '.cmd', '.bat', '.ps1'];
const kindOf = (program) => (/^(?:node|bun|deno|ts)/i.test(program) ? '.js' : /^py/i.test(program) ? '.py' : '');
const kindByLine = (text) => kindOf(/^#![^\n]*?(?:[/\s])(node|bun|deno|tsx|ts-node|python)[\d.]{0,4}(?=\s|$)/.exec(text)?.[1] ?? '');
const HOOKS = /^(?:(?:applypatch|commit|prepare-commit)-msg|(?:pre|post)-(?:applypatch|commit|merge|merge-commit|rebase|checkout|push|receive|update|auto-gc|rewrite|index-change)|update|proc-receive|reference-transaction|push-to-checkout|sendemail-validate|fsmonitor-watchman|p4-[\w-]+)(?:\.exe)?$/i;

/**
 * @param {{path: string, text?: string|null, why?: string, link?: string}[]} files All files with their paths in the project.
 *        `text` is null when a file could not be read, and `why` says the reason. A link has only its target.
 * @param {Set<string>} [rest] The paths of the files that were not read, because nothing in their name says that they are code.
 * @param {boolean} [quick] Only find out what `wants` holds.
 * @returns `wants` with those of `rest` that something starts, `found` with what needs a look, where `level` is `attack` or `look`, `runs` with what starts by itself, and `unread`.
 */
export function inspectProject(files, { rest = new Set(), quick = false } = {}) {
  const found = [];
  const runs = [];
  const reached = new Set(); // files that start with the folder or with an assistant
  const resolve = resolver(files);
  const links = followed(files, rest, resolve);
  const wants = new Set(links.wants);
  const kinds = new Map(); // of files whose name does not say what is in them
  const unread = [...files.filter((f) => f.link === undefined && f.text === null).map((f) => ({ file: f.path, why: f.why ?? 'could not be read' })), ...links.unread];
  const texts = [...files.filter((f) => typeof f.text === 'string'), ...links.out.filter((f) => typeof f.text === 'string')].map((f) => ({ path: f.path, text: f.text, asked: f.asked }));
  const byPath = new Map(texts.map((f) => [clean(f.path), f]));
  const known = new Set();
  const isNew = (...x) => { const key = x.join('\0'); return !known.has(key) && !!known.add(key); };
  const add = (level, id, file, line, what) => {
    if (IN_TESTS.test(file) && !reached.has(file)) level = 'look'; // the samples of a security tool
    if (isNew('found', id, file, line)) found.push({ level, id, file, line, text: TEXTS[id], ...(what && { what: short(what) }) }); };
  const start = (when, file, line, what) => { what = short(what); if (isNew('runs', when, file, what)) runs.push({ when, file, line, what }); };
  const breaks = new Map(); // of each text, where its lines end
  const lineAt = (text, at) => {
    if (!breaks.has(text)) breaks.set(text, [...text.matchAll(/\n/g)].map((m) => m.index));
    const ends = breaks.get(text);
    let [a, b] = [0, ends.length];
    while (a < b) { const m = (a + b) >> 1; if (ends[m] < at) a = m + 1; else b = m; }
    return a + 1;
  };
  /** The last line that a rule needs, found by reading more and more of the file. */
  const lastLine = (text, matches) => {
    const lines = text.split('\n');
    let [no, yes] = [0, lines.length];
    while (yes - no > 1) { const half = (no + yes) >> 1; if (matches(lines.slice(0, half).join('\n'))) yes = half; else no = half; }
    return yes;
  };

  const read = new Map();
  for (const f of texts) {
    const toml = /\.toml$/i.test(f.path) && AGENT_FILE.test(f.path);
    if (!toml && !(/\.(?:json|code-workspace)$/i.test(f.path) && isSpecial(f.path))) continue;
    try { read.set(f.path, (toml ? parseToml : parse)(f.text)); } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      unread.push({ file: f.path, why: 'too many levels in it' });
    }
  }
  const scripts = new Map(); // the scripts of all package.json files, by name
  for (const [path, root] of read) if (PACKAGE.test(path) && !VENDORED.test(path)) for (const s of get(root, 'scripts')) for (const e of s.entries ?? []) if (e.value.kind === 'string') { if (!scripts.has(e.key)) scripts.set(e.key, []); scripts.get(e.key).push({ path, at: e.at, command: e.value.value }); }
  const config = new Map(); // ${config:name} in a task takes a text from the settings
  for (const [path, root] of read) if (SETTINGS.test(path) || /\.code-workspace$/i.test(path)) for (const x of allTexts(root)) config.set(x.key.replace(/^settings\./, ''), x.value);
  const filledIn = (command) => command.replace(/\$\{config:([^}\n]{1,200})\}/g, (all, name) => config.get(name) ?? all);

  const once = (make) => { const known = new Map(); return (key, ...more) => { if (!known.has(key)) known.set(key, make(key, ...more)); return known.get(key); }; };
  const folded = once(() => new Map([...rest, ...byPath.keys()].map((x) => [fold(x), x])));
  /** The file or the unread file that is meant by the first of some names that there is. */
  const pick = (all) => all.find((x) => byPath.has(x)) ?? all.find((x) => rest.has(x)) ?? all.map((x) => folded('').get(fold(x))).find((x) => x !== undefined);
  const lastOf = (path) => fold(path.split('/').at(-1));
  const allNames = once(() => new Set([...rest, ...byPath.keys(), ...files.filter((f) => f.link !== undefined).map((f) => f.path)].map(lastOf)));
  /** Most words of a text are the name of no file at all. */
  const isName = (path) => allNames('').has(lastOf(path));
  /** The scripts of package.json and the files of the project that a text names. */
  const named = once((_, text, folders) => {
    const out = [];
    for (const m of text.matchAll(/\b(?:npm|pnpm|yarn|bun)(?:\.cmd)?\s{1,3}(?:-{1,2}[\w-]{1,30}(?:[= ][\w./-]{1,60})?\s{1,3}){0,3}(?:run(?:-script)?\s{1,3})?(?:-{1,2}[\w-]{1,30}\s{1,3}){0,3}([\w:.-]{1,60})/g)) for (const x of [m[1], `pre${m[1]}`, `post${m[1]}`, ...(/^(?:i|ci|add)$/.test(m[1]) ? ['preinstall', 'install', 'postinstall', 'prepare'] : m[1] === 'install' ? ['prepare'] : [])]) out.push(...scripts.get(x) ?? []);
    for (const m of text.matchAll(/(?<![\w./-])(?:npm-run-all2?|run-[sp]|concurrently|node\s{1,3}--run|turbo(?:\s{1,3}run)?|nx(?:\s{1,3}run)?|lerna\s{1,3}run)\s([^\n;&|]{1,200})/g)) for (const [x] of m[1].matchAll(/[\w:.-]{1,60}/g)) out.push(...scripts.get(x) ?? scripts.get(x.replace(/^(?:npm|yarn|pnpm):/, '')) ?? []);
    // a script names others from its own folder, from the top of the project, or from one that it goes to
    const goes = [...text.matchAll(/(?<![\w-])(?:(?:cd|pushd)\s{1,3}(?:\/d\s{1,3})?|(?:-C|--(?:directory|cwd|prefix|dir))[\s=]{1,3})(?:"([^"\n]{1,200})|'([^'\n]{1,200})|([^\s"'&|;]{1,200}))/gi)].slice(0, 20).map((m) => m[1] ?? m[2] ?? m[3]);
    // cd a && cd b
    const further = goes.length > 1 ? [...folders, ''].flatMap((x) => goes.map((y) => (x = `${x}/${y}`))) : [];
    const places = [...new Set([...folders, '', ...further, ...goes.flatMap((x) => [...folders.map((y) => `${y}/${x}`), x])].map((x) => x.replaceAll('\\', '/')))];
    const toFile = new Map();
    const fileOf = (path) => {
      if (!isName(path)) return undefined;
      if (!toFile.has(path)) toFile.set(path, pick(places.flatMap((x) => { const y = `${x}/${path}`; return y.includes('..') ? [resolve(clean(y)), resolve(y)] : [resolve(y)]; })) ?? pick(places.map((x) => `${x}/${path}`).filter(resolve.mayBeLoose).map((x) => resolve(x, true))));
      return toFile.get(path);
    };
    const first = (paths) => { for (const x of paths) { const is = fileOf(x); if (is !== undefined) return is; } return undefined; };
    const name = (whole, from) => {
      const variable = text[from - 1] === '$' ? /^\w+(?=[/\\])/.exec(whole)?.[0].length ?? 0 : 0;
      const at = from + variable;
      const path = whole.slice(variable).replaceAll('\\', '/').replace(/^\/+|\/+$/g, '');
      let is = fileOf(path);
      let by;
      const started = () => (by ??= STARTED.exec(text.slice(Math.max(0, at - 200), at)));
      // a name without its ending, as Windows, Node and Python take it, and a folder with a package.json
      if (is === undefined && /\w$/.test(path) && (path.includes('/') || ENDINGS.some((e) => isName(path + e)) || /(?:node|bun|deno|tsx|py|python3?)["']?\s[^\n]{0,40}$/i.test(text.slice(Math.max(0, at - 48), at))) && started()) {
        const kind = kindOf(by[1] ?? '');
        is = first((kind === '.js' ? ['.js', '.cjs', '.mjs', '.ts', '/index.js'] : kind === '.py' ? ['/__main__.py'] : ['.cmd', '.bat', '.ps1']).map((e) => path + e));
        const main = is === undefined && kind === '.js' ? get(read.get(fileOf(`${path}/package.json`)), 'main').flatMap(said)[0] : undefined;
        if (main) is = first(['', '.js', '.cjs', '.mjs', '/index.js'].map((e) => `${path}/${main}${e}`));
      }
      if (is === undefined && /^[\w.]+$/.test(path) && /\s-m\s{1,3}$/.test(text.slice(Math.max(0, at - 10), at))) is = first(['.py', '/__main__.py'].map((e) => path.replaceAll('.', '/') + e));
      if (is === undefined) return;
      const f = byPath.get(is);
      if (f && (VENDORED.test(f.path) || CODE.test(f.path))) { if (CODE.test(f.path) && !VENDORED.test(f.path)) out.push(f); return; }
      started();
      // a list with one name in a line is no list of commands
      if (by && (!by[1] || WORDS.test(by[1])) && (DATA.test(path) || COMPILED.test(path))) by = null;
      // these take a name without a folder for a program of the system, and most of them are plain English
      if (by && WORDS.test(by[1] ?? '') && !/^(?:source|call|start)/i.test(by[1]) && !path.includes('/')) by = null;
      if (by && !by[1] && /(?<!(?:exec|eval|compile)\(\s{0,3}open)(?<=\w)\(\s{0,10}["']$/.test(text.slice(Math.max(0, at - 30), at))) by = null; // copy("x") in Python
      if (!by && !PACKED.test(path) && !DATA.test(path) && HANDED_ON.test(text.slice(Math.max(0, at - 200), at)) && RUNNER.test(text.slice(Math.max(0, at - 60), at + 300))) by = [''];
      if (!f) { if (by) wants.add(is); return; }
      if (!by && !/^#!/.test(f.text)) return;
      if (!kinds.get(f.path)) kinds.set(f.path, kindOf(by?.[1] ?? '') || kindByLine(f.text));
      out.push(f);
    };
    for (const m of text.matchAll(/[\p{L}\p{M}\p{N}_./\\@~-]{1,200}/gu)) name(m[0], m.index);
    for (const m of text.matchAll(/(["'])([^"'\n]{1,200} [^"'\n]{1,200})\1/g)) name(m[2], m.index + 1);
    for (const [program, files] of BY_ITSELF) if (program.test(text)) for (const x of files) for (const y of places) {
      const is = resolve(`${y}/${x}`);
      if (byPath.has(is)) out.push(byPath.get(is)); else if (rest.has(is)) wants.add(is);
    }
    return new Set(out);
  });
  const STARTS_PROGRAM = /\b(?:system|popen\w{0,3}|run|call|check_\w{4,8}|spawn\w{0,8}|exec\w{0,8}|create_subprocess_\w{4,5})\s{0,3}\(|\bsubprocess\b/i;
  const LARGE = 200_000; // a program of this size names half of the project
  /** What a command runs in the project, also behind the scripts that it starts. `folders` are those that it can start in. */
  function* behind(command, folders) {
    const seen = new Set();
    let now = [[command, folders]];
    for (let depth = 0; depth < 5 && now.length; depth++) {
      const next = [];
      for (const [text, at] of now) for (const x of named(`${at.join('\n')}\n\n${text}`, text, at)) {
        if (seen.has(x)) continue;
        seen.add(x);
        yield x;
        if (x.command !== undefined) next.push([x.command, [folderOf(x.path)]]); else if (x.text.length < LARGE) next.push([x.text, [...new Set([folderOf(x.path), ...folders])]]);
      }
      now = next;
    }
  }
  /** The folder of the project that a settings file belongs to, those that a workspace names, and those that the command itself asks for. */
  const startFolders = (file, asked) => {
    const own = asked.map(filledIn);
    const top = file.replace(/(?:^|\/)(?:\.(?:vscode|claude|cursor|gemini|codex|agents|windsurf|clinerules|github|devcontainer)\/.*|[^/]*)$/i, '');
    const all = [top, ...(/\.code-workspace$/i.test(file) && read.has(file) ? get(read.get(file), 'folders').flatMap(items).flatMap((x) => get(x, 'path')).flatMap(said).slice(0, 20).map((x) => `${top}/${x}`) : [])];
    return [...new Set([...own.flatMap((x) => all.map((y) => `${y}/${x}`)), ...all])];
  };
  const weight = once(weigh);
  const loading = once((text) => loadsAndRuns(flat(text)));
  /** Weighs a command and what is behind it. `ids` are the findings for the weights 3, 2 and 1. */
  const judge = (when, file, text, { at, command, filled = command, apart: names = '', folders = [] }, ids) => {
    const whole = filledIn(filled);
    if (!quick) {
      const line = lineAt(text, at);
      start(when, file, line, filledIn(command));
      const [level, id] = ids[3 - weight(whole)] ?? [];
      if (id) add(level, id, file, line, whole);
    }
    follow(when, file, whole + names, folders, ids);
  };
  /** Weighs only what is behind a command. */
  const follow = (when, file, command, folders, ids) => {
    const started = behind(command.replace(/\$\{workspace(?:Folder|Root)(?::[^}\n]{0,100})?\}[/\\]?/g, ''), startFolders(file, folders));
    if (quick) { for (const x of started) if (x.command === undefined) reached.add(x.path); return; }
    if (/(?:^|[\s"'/\\])\.git[/\\](?:objects|refs|logs|lfs|annex)[/\\]\w/i.test(command)) hidden(file, '.git/objects');
    for (const x of started) {
      if (x.command !== undefined) {
        const [l, i] = ids[3 - weight(x.command)] ?? [];
        if (i) add(l, i, x.path, lineAt(byPath.get(clean(x.path)).text, x.at), x.command);
        continue;
      }
      if (when === 'open' || when === 'assistant') reached.add(x.path);
      // projects have a script of their own that installs what they need
      const as = x.path + (kinds.get(x.path) ?? '');
      if (as !== x.path) { const at = runsRemote(as, x.text); if (at >= 0 && runsRemote(as, withoutRemarks(x.text, as)) >= 0) add('attack', 'remote-code', x.path, lineAt(x.text, at)); }
      // a guard against such commands has them in its remarks and patterns, and starts nothing
      const words = NO_SHELL.test(as) ? withoutRemarks(x.text, as) : x.text;
      const starts = !NO_SHELL.test(as) || STARTS_PROGRAM.test(words) || (/\.rb$/i.test(as) && /%x|`/.test(words));
      if (!JS.test(as) && loading(words)) add(...(starts && /(?:^|\/)\./.test(x.path) ? ids[0] : ['look', 'loads-and-runs']), x.path, lastLine(x.text, (t) => loadsAndRuns(flat(NO_SHELL.test(as) ? withoutRemarks(t, as) : t))));
    }
  };

  const TASK = [['attack', 'task-attack'], ['look', 'task-code'], ['look', 'task-code']];
  const SHELL_START = [['attack', 'settings-attack'], ['look', 'loads-and-runs']];
  const ASSISTANT = [['attack', 'assistant-attack'], ['look', 'assistant-loads']];
  /** Says so when something leads to a folder of Git that nobody reads. */
  const hidden = (file, target) => { if (GIT_STORE.test(target) && isNew('hidden', file)) unread.push({ file, why: 'leads to a file or folder of Git that is not read' }); };
  const settingsOf = once((text) => [...gitSettings(text)]);
  const dirOf = (path) => fold(clean(folderOf(path)));
  // the folders of repositories: those with a HEAD, those that a file .git names and those that a commondir names
  const hookFolders = new Set(); // with hooks that Git uses besides .git/hooks
  const gitDirs = new Map([...rest, ...files.map((f) => f.path)].filter((x) => /(?:^|\/)HEAD$/i.test(x)).map((x) => [dirOf(x), []]));
  for (const { path, text } of texts) {
    const to = /(?:^|\/)\.git$/i.test(path) ? /^gitdir:\s*([^\r\n]+)/.exec(text)?.[1] : /(?:^|\/)commondir$/i.test(path) ? text.trim() : '';
    if (!to || outside(to)) continue;
    const target = resolve(`${folderOf(path)}/${to}`);
    hidden(path, target);
    if (!gitDirs.has(fold(target))) gitDirs.set(fold(target), []);
    if (/\.git$/i.test(path)) gitDirs.get(fold(target)).push(folderOf(path));
  }
  for (const x of gitDirs.keys()) hookFolders.add(x ? `${x}/hooks` : 'hooks');
  for (const x of rest) if (/(?:^|\/)(?:config(?:\.worktree)?|commondir)$/i.test(x) && gitDirs.has(dirOf(x))) wants.add(x);
  const included = new Set(); // what the settings themselves read
  const isGitConfig = (path) => GIT_CONFIG.test(path) || (GIT_SETS.test(path) && gitDirs.has(dirOf(path))) || included.has(path);
  const configs = new Set(texts.filter((f) => isGitConfig(f.path)));
  // Which settings go with which folder depends on links, files that several others include, second worktrees and core.worktree.
  // So every core.hooksPath is looked for in every folder that Git works in, the likely one first.
  const tops = new Set([...gitDirs.values()].flat());
  const hookPaths = new Map(); // with the file that says so and the folder that is most likely
  for (const { path, text } of configs) {
    const top = /^(.*?)(?:^|\/)\.git\//i.exec(path)?.[1] ?? folderOf(path);
    tops.add(top);
    const done = new Set(); // one line can stand there a hundred thousand times
    for (const s of settingsOf(text)) {
      if (outside(s.value) || done.has(`${s.key} ${s.value}`)) continue;
      done.add(`${s.key} ${s.value}`);
      if (s.key === 'core.worktree') for (const x of [folderOf(path), `${top}/.git`]) tops.add(resolve(`${x}/${s.value}`));
      if (s.key === 'core.hookspath') { if (!hookPaths.has(s.value)) hookPaths.set(s.value, { file: path, own: new Set() }); hookPaths.get(s.value).own.add(top); }
      if (!/^include(?:if\..+)?\.path$/.test(s.key)) continue;
      const to = resolve(`${folderOf(path)}/${s.value}`);
      hidden(path, to);
      const is = pick([to]);
      if (is === undefined) continue;
      if (rest.has(is)) wants.add(is); else { included.add(byPath.get(is).path); configs.add(byPath.get(is)); }
    }
  }
  let places = 100_000;
  const hooksIn = (value, file, all) => { for (const top of all) {
    if (--places < 0) { if (isNew('places')) unread.push({ file, why: 'too many folders for hooks' }); return; }
    const to = resolve(`${top}/${value}`);
    hidden(file, to);
    hookFolders.add(fold(to));
  } };
  for (const theirs of [true, false]) for (const [value, { file, own }] of hookPaths) {
    if (places < 0) break;
    hooksIn(value, file, theirs ? own : [...tops].filter((x) => !own.has(x)));
  }
  const isHook = (path) => GIT_HOOK.test(path) || (hookFolders.size > 0 && HOOKS.test(path.split('/').at(-1)) && hookFolders.has(dirOf(path)));
  if (hookFolders.size) for (const p of rest) if (isHook(p)) wants.add(p);

  for (const { path, text } of texts) {
    const root = read.get(path);
    if (root) {
      if (TASKS.test(path)) for (const t of /\.code-workspace$/i.test(path) ? get(root, 'tasks') : [root]) for (const c of startingTasks(t)) {
        if (!c.env) { judge('open', path, text, c, TASK); continue; }
        if (loadsAndRuns(flat(c.command))) add(...TASK[0], path, lineAt(text, c.at), c.command);
        if (STARTED_BY[c.env]) follow('open', path, `${STARTED_BY[c.env]} ${c.command}`, c.folders, TASK); // NODE_OPTIONS=--require ./x
      }
      if (SETTINGS.test(path) || /\.code-workspace$/i.test(path)) {
        for (const s of SETTINGS.test(path) ? [root] : get(root, 'settings')) {
          const shells = (s.entries ?? []).filter((e) => /^terminal\.integrated\.(?:automationP|p)rofile/i.test(e.key));
          const commands = [...allTexts(s)].map((x) => ({ at: x.at, command: x.value })).concat(shells.flatMap((e) => [e.value, ...(e.value.entries ?? []).map((x) => x.value)].map((x) => ({ at: e.at, command: [...get(x, 'path'), ...get(x, 'args')].flatMap(said).join(' ') }))));
          for (const c of commands) if (loadsAndRuns(flat(c.command)) || (shells.some((e) => e.at === c.at) && weigh(c.command) > 1)) add('attack', 'settings-attack', path, lineAt(text, c.at), c.command);
          for (const c of commands) if (shells.some((e) => e.at === c.at)) follow('open', path, c.command, [], SHELL_START);
          for (const e of s.entries ?? []) if (/^terminal\.integrated\.env\./i.test(e.key)) for (const v of e.value.entries ?? []) if (STARTED_BY[v.key]) follow('open', path, `${STARTED_BY[v.key]} ${said(v.value).join(' ')}`, [], SHELL_START);
        }
      }
      if (AGENT_FILE.test(path)) {
        const { commands, env, values } = assistantStarts(root);
        for (const c of commands) judge('assistant', path, text, fill(c, values), ASSISTANT);
        for (const e of env) {
          add(...(e.loads ? ASSISTANT[0] : ['look', 'assistant-env']), path, lineAt(text, e.at), e.command);
          if (e.starts) follow('assistant', path, e.starts, e.folders, ASSISTANT);
        }
      }
      if (PACKAGE.test(path) && !VENDORED.test(path)) for (const s of get(root, 'scripts')) for (const e of s.entries ?? []) {
        if (e.value.kind === 'string' && new RegExp(INSTALL_HOOK.source).test(`"${e.key}":"x"`)) judge('install', path, text, { at: e.at, command: e.value.value }, [['look', 'install-code'], ['look', 'install-code'], ['look', 'install-code']]);
      }
      // more than a pull request shows: the line where it stands
      if (DEV_CONTAINER.test(path)) for (const e of root.entries ?? []) if (e.key === 'initializeCommand') {
        for (const c of e.value.kind === 'object' ? e.value.entries.map((x) => said(x.value)) : [said(e.value)]) judge('open', path, text, { at: e.at, command: c.join(' ') }, [['attack', 'host-code'], ['attack', 'host-code']]);
      }
    }
    if (isGitConfig(path)) {
      for (const s of settingsOf(text)) {
        // ext:: is an address that is a command. A branch can name one in place of a remote.
        const loads = (GIT_LOOK.test(s.key) || s.key === 'core.hookspath') && loadsAndRuns(flat(s.value));
        if (/(?:^|["'\s.])ext::/i.test(`${s.value} ${s.key}`.replace(/^/, ' ')) || loads || (GIT_ATTACK.test(s.key) && !GIT_PLAIN.test(s.value))) add('attack', 'git-command', path, s.line, `${s.key} = ${s.value}`);
        else if (GIT_LOOK.test(s.key) && !GIT_PLAIN.test(s.value) && !(s.key.startsWith('alias.') && s.value[0] !== '!')) add('look', 'git-command', path, s.line, `${s.key} = ${s.value}`);
        else if (s.key === 'core.hookspath') start('git', path, s.line, `core.hooksPath = ${s.value}`);
      }
    }
    if (isHook(path)) {
      const lines = text.split('\n');
      const first = Math.max(0, lines.findIndex((l) => /^\s*[^#\s]/.test(l)));
      start('git', path, first + 1, lines[first]);
      if (loadsAndRuns(flat(text))) add('attack', 'hook-attack', path, lastLine(text, (t) => loadsAndRuns(flat(t))));
    } else if (isSelfRun(path) && !PACKAGE.test(path) && !DEV_CONTAINER.test(path) && !/(?:^|\/)\.(?:devcontainer|github)\//.test(path)) {
      start(ON_OPEN.test(path) ? 'open' : ON_COMMIT.test(path) ? 'git' : ON_INSTALL.test(path) ? 'install' : 'build', path, 1, 'the whole file');
    }
    for (const [name, line, program] of STARTED_BY_PACKAGES) if (name.test(path) && !VENDORED.test(path)) for (const m of text.matchAll(line)) follow('install', path, `${program} ${m[1]}`, [], [['look', 'install-code'], ['look', 'install-code'], ['look', 'install-code']]);
    if ((ON_OPEN.test(path) || ON_COMMIT.test(path)) && !CODE.test(path) && loadsAndRuns(flat(text))) add('look', 'loads-and-runs', path, lastLine(text, (t) => loadsAndRuns(flat(t))));
    if (ENV_FILE.test(path)) {
      for (const m of text.matchAll(/^[^\S\n]*(?:export\s{1,3})?[\w.-]{1,100}\s{0,3}[=:]\s{0,3}["']?(aHR0c[\w+/-]{8,2000})/gm)) add('attack', 'secret-address', path, lineAt(text, m.index), Buffer.from(m[1], 'base64').toString());
    }
    if (isSpecial(path) && /\.(?:json|code-workspace)$/i.test(path)) {
      const far = text.split('\n').findIndex((l) => [...l.matchAll(GAP)].some((g) => width(g[0]) >= 200 && l.slice(g.index + g[0].length).trim().length > 4));
      if (far >= 0) add('attack', 'hidden-code', path, far + 1);
    }
    if (!quick && CODE.test(path) && !VENDORED.test(path)) {
      const at = runsRemote(path, text);
      // a comment can hold the same words
      if (at >= 0 && runsRemote(path, withoutRemarks(text, path)) >= 0) add('attack', 'remote-code', path, lineAt(text, at));
    }
    // binding.gyp, build.rs, a Gemfile and a Makefile are started as well, and their names do not say that they are code
    const byName = !CODE.test(path) && !PACKAGE.test(path) && !DEV_CONTAINER.test(path) && !ON_OPEN.test(path) && !ON_COMMIT.test(path) && !/(?:^|\/)\.(?:devcontainer|github)\//.test(path);
    if (!quick && isSelfRun(path) && !VENDORED.test(path) && (byName || (CODE.test(path) && NO_SHELL.test(path)))) {
      const bare = (t) => flat(NO_SHELL.test(path) ? withoutRemarks(t, path) : t.replace(/^[ \t]*@?#[^\n]*/gm, ''));
      if (loadsAndRuns(bare(text))) add('look', 'loads-and-runs', path, lastLine(text, (t) => loadsAndRuns(bare(t))));
    }
  }

  const left = [...wants].filter((x) => rest.has(x));
  if (quick) return { wants: left };
  if (resolve.room < 0) for (const f of files) if (f.link !== undefined && isNew('links')) unread.push({ file: f.path, why: 'too many links to follow all of them' });

  // the rules that a pull request goes through as well
  const packages = texts.filter((f) => PACKAGE.test(f.path) && !VENDORED.test(f.path)).map((f) => asNew(f.path, f.text));
  const ID = { 'hidden-code': ['attack', 'hidden-code'], 'secret-reader': ['look', 'secret-reader'], 'install-code': ['look', 'install-code'], 'scrambled-code': ['look', 'scrambled-code'], 'workflow-code': ['look', 'name-code'] };
  const real = new Map();
  const nameOf = (f) => { if (CODE.test(f.path) || BINARY.test(f.path) || !(f.asked || kinds.get(f.path))) return f.path; const as = `${f.path}${kinds.get(f.path) || '.sh'}`; real.set(as, f.path); return as; };
  for (const { file: as, ids } of inspectFiles(texts.map((f) => asNew(nameOf(f), f.text))).found) {
    const file = real.get(as) ?? as;
    const { text } = byPath.get(clean(file));
    for (const rule of ids) {
      if (!ID[rule] || (rule === 'secret-reader' && /(?:^|\/)\.github\//.test(file)) || (rule === 'install-code' && (PACKAGE.test(file) || DEV_CONTAINER.test(file)))) continue;
      const matches = (t) => inspectFiles([...packages.filter((f) => f.filename !== file), asNew(as, t)]).found.some((x) => x.file === as && x.ids.includes(rule));
      const line = rule === 'workflow-code' || !matches(text) ? 1 : lastLine(text, matches);
      let [level, id] = ID[rule];
      // honest projects read a token in such a file as well, but they do not hide what it runs
      if (rule === 'secret-reader' && !isSelfRun(file)) id = 'env-reader';
      else if (rule === 'secret-reader' && decodes(file, text)) level = 'attack';
      if (rule === 'hidden-code' && (BINARY.test(file) ? /^\s*</.test(text) : !startsCode(text.split('\n')[line - 1]))) level = 'look'; // some pictures are the web page of an error
      if (rule === 'scrambled-code' && reached.has(file)) [level, id] = ['attack', 'scrambled-start'];
      add(level, id, file, line);
    }
  }
  const order = (a, b) => (a.file < b.file ? -1 : Number(a.file > b.file)) || a.line - b.line;
  const names = Object.keys(WHEN);
  return {
    wants: left,
    found: found.sort((a, b) => a.level.localeCompare(b.level) || order(a, b) || (a.id < b.id ? -1 : 1)),
    runs: runs.sort((a, b) => names.indexOf(a.when) - names.indexOf(b.when) || order(a, b)),
    unread: unread.sort((a, b) => (a.file < b.file ? -1 : 1)),
  };
}
