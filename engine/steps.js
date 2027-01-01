// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// Finds a download in one step and the command that runs it in another. Each step looks
// harmless alone: save a script, make it executable, start it.
import { FOLD_LIMIT, HAS_VARIABLE, Values, foldLookalikes, narrow, oneLine, unfold } from './normalize.js';

const PROMPT = /^(?![ \t]{0,6}>{1,2}(?:nul|[\w%\\-]{1,40}\.(?:log|txt))[ \t]|[ \t]{0,6}>{1,2}(?:"[^"\n]{1,100}"|[^\s>]{1,200})[ \t]{1,3}[^\n]{0,12}?(?:c\W{0,2}u\W{0,2}r\W{0,2}l|w\W{0,2}g\W{0,2}e\W{0,2}t)\b|[ \t]{0,6}>{1,2}(?!\S{0,40}\/(?:env|sudo|(?:ba|z|da)?sh|open)[ \t])(?:"[^"\n]{1,100}"|[^\s>]{0,100}[\/~$.][^\s>]{0,100})[ \t]{1,3}"?\$\{?\w{1,20}\}?[ \t$\w"][^\n]{0,200}?\w[.:][\w\/]|[ \t]{0,6}>{1,2}(?:"[^"\n]{1,60}\.\w{2,3}"|[^\s>]{0,200}(?:[%\\]|\.(?:bat|cmd|ps1|vbs|js|hta|exe|msi|txt|dat|tmp)\b)))[ \t>]{0,12}(?:(?:[-*+]|\d{1,2}[.)])[ \t]{1,4})?(?:(?:PS(?:[ \t][^\n>]{0,80})?>|[$#%>]|[\w.-]{1,30}@[\w.-]{1,40}[^\n$#]{0,40}[$#]|#{2,6})[ \t]{1,3})?/;

/** The commands of a post, one per line: code blocks, inline code, and lines that are a command themselves. */
function commandLines(segments) {
  const out = [];
  for (const seg of segments) {
    // s=`curl a` and eval "`cat a`" are for the shell, any other `...` is code inside of a sentence
    for (const line of narrow(oneLine(seg)).split('\n')) {
      const inline = [...line.matchAll(/(?<!`|=["']?|\beval\s["']?)`([^`\n]{2,2000})`(?!`)/g)].map((m) => m[1]);
      // curl `echo x.example` in a code block, and Ne`w-Obje`ct
      if (inline.length && (/[a-z]`[a-z]/i.test(line) || FETCH.test(line.slice(0, line.indexOf('`')).replace(/[\\"']/g, '').replace(/\$\{?IFS\b|[{},]/g, ' ').replace(/([a-z])\d?[<>]/gi, '$1 ')))) inline.push(line);
      // system("curl -o a x\nsh a") in Python and others
      if (/\\["$n]/.test(line)) {
        const code = /\b(?:system|popen|subprocess|do\s?(?:shell\s?)?script)\b/i.test(line);
        if (code || /\\["$]/.test(line)) inline.push(...line.replace(/\\{1,7}(["'$])/g, '$1').split(code ? '\\n' : '\n'), line);
      }
      out.push(...(inline.length ? inline : [line]).map((l) => l.replace(PROMPT, '').trim()).filter(Boolean));
    }
  }
  return out;
}

const FETCH = /(?:^|[\s;&|({$`"'=/\\@,^])(curl|wget2?|aria2c|axel|irm|iwr|invoke-restmethod|invoke-webrequest|start-bitstransfer)(?:\.exe)?["')`]{0,2}\s/i;
// before c\url and curl>a are put into shape
const MAY_FETCH = /\b(?:lwp-(?:download|mirror)|rsync|scp|[st]ftp|l?ftp)(?:\.exe)?\s|c\W{0,2}u\W{0,2}r\W{0,2}l|w\W{0,2}g\W{0,2}e\W{0,2}t|aria2c|axel|irm|iwr|invoke-|bitstransfer|downloadfile|downloadstring|downloaddata|webrequest|httpclient|openread|do\s{1,3}(?:shell\s{1,3})?script|\$\w{1,20}\$\w|\}(?:\$\{|[a-z])|\$\((?:echo|printf)\s/i;
// a file from another computer without curl. `scp a me@x:` sends one, so the place that it comes from has to stand in front of another word.
const COPIES = /(?:^|[\s;&|({"'`\/])(lwp-(?:download|mirror)|rsync|scp|[st]ftp|l?ftp)(?:\.exe)?\s/i;
const AWAY = /^(?:rsync:\/\/|(?:[\w.-]{1,60}@)?[\w-]{1,63}(?:\.[\w-]{1,63}){1,8}::?(?=[\w.~\/]))/;
/** Names of the files that such a command brings. */
function copiedFiles(command) {
  const tool = COPIES.exec(command.slice(0, 2000))?.[1].toLowerCase();
  if (!tool) return [];
  const words = command.slice(0, 2000).replace(/["']/g, '').trim().split(/\s+/);
  if (tool.startsWith('lwp')) return words.slice(-2).map(fileName); // the second one may be missing
  if (tool === 'tftp') { const at = words.findIndex((w) => /^get$/i.test(w)); return at < 0 ? [] : words.slice(at + 1, at + 3).map(fileName); }
  if (/^l?ftp$/.test(tool)) return words.flatMap((w, i) => (/^(?:ftps?|https?):\/\/[^/]+\/./i.test(w) ? [w] : words[i - 1] === '-o' ? [w] : [])).map(fileName);
  const from = words.filter((w, i) => AWAY.test(w) && (tool === 'sftp' || i < words.length - 1));
  const to = words.at(-1);
  return !from.length ? [] : [...from.map((w) => w.replace(AWAY, '/')), ...(AWAY.test(to) || /[/\\.]$/.test(to) ? [] : [to])].map(fileName);
}
const METHOD = /\bdownload(?:file|string|data)|webrequest\]::create|httpclient|\.openread/i;
const FETCH_OR_METHOD = new RegExp(`${FETCH.source}|${METHOD.source}`, 'i');
const PS = /\b(?:irm|iwr|invoke-\w|start-bitstransfer|new-object|downloadfile|downloadstring|downloaddata|webrequest|httpclient|set-content|out-file|writeall(?:text|lines|bytes))/i;
const SHELL = '(?:(?:ba|z|da|k|fi|c|tc|a)?sh|source|\\.|python[\\d.]{0,5}|perl|ruby|node|tsx|bun|deno|lua|osascript|php)';

// the folder can stand in front: (Join-Path $HOME a.ps1)
const WORD = '(?:\\(?\\s{0,3}join-path\\s{1,3}[^\\s;|]{1,80}\\s{1,3}(?:-childpath\\s{1,3})?)?["\']?([^\\s"\';|&<>]{1,200})';
const SAVES = {
  method: new RegExp(`\\.downloadfile\\([^,\\n]{1,500},\\s{0,3}${WORD}`, 'i'),
  option: new RegExp(`\\s(?:-OutFile|-Destination|--output(?:-document)?)[\\s=:]{1,3}${WORD}`, 'i'),
  curl: new RegExp(`\\s-(?!join\\b)[a-zA-Z]{0,8}o\\s{0,3}${WORD}`),
  wget: new RegExp(`\\s-[a-zA-Z]{0,8}O\\s{0,3}${WORD}`),
  powershell: new RegExp(`\\s-o(?:ut\\w{0,3})?\\s{1,3}${WORD}`, 'i'),
  redirect: new RegExp(`(?<!>|(?:^|[\\s;&|])(?:[02-9]|\\d\\d)\\d?)>{1,2}\\s{0,3}${WORD}`),
  bits: new RegExp(`\\bstart-bitstransfer\\s{1,3}["']?https?://[^\\s"']{1,500}["']?\\s{1,3}(?!-)${WORD}`, 'i'),
  writes: new RegExp(`(?:^|[\\s;{(|])(?:tee-object|out-file|(?:set|add)-content|[as]c)\\s{1,3}(?:-(?:filepath|path|literalpath)[\\s:]{1,3})?${WORD}`, 'i'),
  text: new RegExp(`writeall(?:text|bytes|lines)\\(\\s{0,3}${WORD}`, 'i'),
  pipe: new RegExp(`\\|\\s{0,3}(?:sudo\\s{1,3})?(?:tee|out-file|set-content)\\s{1,3}(?:-(?:filepath|path)\\s{1,3})?${WORD}`, 'i'),
};

/** Name of the file that this command saves, without its folder. */
function savedFile(line) {
  line = line.replace(/\d?>{1,2}\s{0,3}(?:\/dev\/null|\$null|nul)\b/gi, ' ');
  // -o - writes to where a > can catch it
  const all = line;
  line = line.replace(/\s-[a-zA-Z]{0,8}o\s{0,3}-(?=\s|$)/gi, ' ');
  const curl = line.search(/\b(?:curl|aria2c|axel)\b/i);
  const m = SAVES.method.exec(line)
    ?? SAVES.option.exec(line)
    ?? (curl < 0 ? null : SAVES.curl.exec(line.slice(curl)))
    ?? (/\bwget2?\b/i.test(line) ? SAVES.wget.exec(line) : null)
    ?? (/\b(?:iwr|irm|invoke-(?:webrequest|restmethod))\b/i.test(line) ? SAVES.powershell.exec(line) : null)
    ?? SAVES.bits.exec(line)
    ?? SAVES.writes.exec(line)
    ?? SAVES.text.exec(line)
    ?? SAVES.redirect.exec(line)
    ?? SAVES.pipe.exec(line);
  // wget keeps the name from the address, curl only does so when asked
  const own = m ?? (line === all && (/\b(?:wget2?|aria2c|axel)\b/i.test(line) || /\b[cC][uU][rR][lL](?:\.exe)?\b[^\n]{0,300}\s(?:-[a-zA-Z]{0,8}O|--remote-name)/.test(line)) ? /https?:\/\/[^\s"'?#]{3,400}\/([\w.%+-]{1,120})/i.exec(line) : null);
  return fileName(own?.[1]);
}

// the commands of a line. What stands in quotes, and the & of 2>&1, ends none.
const COMMANDS = /(?:"(?:[^"\\\n]|\\[^\n])*"|'[^'\n]*'|\$\([^()\n]*\)|(?<=>)&|&(?=>)|[^;&\n])+/g;
const every = (re) => new RegExp(re.source, `g${re.flags}`);
const [EVERY_METHOD, EVERY_OPTION, EVERY_CURL, EVERY_WGET, EVERY_PS, EVERY_REDIRECT] = ['method', 'option', 'curl', 'wget', 'powershell', 'redirect'].map((x) => every(SAVES[x]));
const TEES = /\|\s{0,3}(?:sudo\s{1,3})?tee\s([^|;&<>\n]{1,2000})/gi;
const NO_FILE = /\d?>{1,2}\s{0,3}(?:\/dev\/null|\$null|nul)\b/gi;
/** Every file that the commands of this line save. A harmless one in front must not stand for the others. */
function savedFiles(line) {
  const names = new Set();
  const add = (found) => { for (const x of found) names.add(fileName(x)); };
  for (const command of line.match(COMMANDS) ?? []) {
    if (!FETCH.test(command) && !METHOD.test(command)) continue;
    names.add(savedFile(command));
    const x = command.replace(NO_FILE, ' ');
    const has = (re) => re.test(x);
    const [curl, wget] = [has(/\b(?:curl|aria2c|axel)\b/i), has(/\bwget2?\b/i)];
    for (const [re, may] of [[EVERY_METHOD, true], [EVERY_OPTION, true], [EVERY_CURL, curl], [EVERY_WGET, wget], [EVERY_PS, has(/\b(?:iwr|irm|invoke-(?:webrequest|restmethod))\b/i)], [EVERY_REDIRECT, true]]) if (may) add([...x.matchAll(re)].map((m) => m[1]));
    for (const m of x.matchAll(TEES)) add(m[1].split(/\s+/).filter((w) => w && w[0] !== '-').map((w) => w.replace(/["']/g, '')));
    if ((curl && has(/\s(?:-[a-zA-Z]{0,8}O|--remote-name)/)) || (wget && !has(/\s(?:-[a-zA-Z]{0,8}O|--output-document)/))) add([...x.matchAll(/https?:\/\/[^\s"'?#]{3,400}\/([\w.%+-]{1,120})/gi)].map((m) => m[1]));
  }
  if (!names.size) names.add(savedFile(line)); // a quote that is open may hold all of it
  names.delete(null);
  return names;
}

/** Name of a file without its folder, or null when there is none to look for. */
function fileName(found) {
  const path = found?.replace(/[)}\],]+$/, '') ?? '';
  const name = path.split(/[\\/]/).pop();
  if (/^(?:null|nul|-|\$null)?$/i.test(name)) return null;
  return name.length > 1 ? name : path;
}

// Each download has another file name or variable. A pattern of its own for each of them would cost far too much time in a
// long post, so the name is replaced by this mark, and one pattern does for all.
const STAND_IN = '\u0001';
const BEGINS = '(?:^[ \\t]{0,3}|[;&|{]\\s{0,3}|\\$\\w{1,40}\\s{0,3}=\\s{0,3}|\\b(?:sudo|then|do|else)\\s{1,3}|\\s-c\\s{1,3}["\']\\s{0,3}|\\bsu\\s[^\\n;|]{0,30}-c\\s{1,3}|\\btmux\\s{1,3}(?:new|neww|send)[^\\n;|"\']{0,60}["\']\\s{0,3}|\\bif\\s{1,3}exist\\s{1,3}\\S{1,200}\\s{1,3})@?';
// words in front of a command that change nothing about what it runs: sudo -E, nohup, env A=1
const WRAP = '(?:(?:(?:sudo|doas|(?:/usr/bin/)?env|exec|command|nohup|time|(?:io)?nice|setsid|systemd-run|stdbuf|busybox|xargs|watch|timeout|call|npx|screen|unbuffer|run0|pkexec|chronic|caffeinate)(?:\\s{1,3}(?:-(?:u|dmS)\\s{1,3}\\w{1,30}|-{1,2}[\\w-]{1,20}(?:=\\S{1,40})?|\\d{1,5}[smh]?)){0,4}|\\w{1,30}=[^\\s;&|(`]{0,80})\\s{1,3}){0,4}';
// not the bracket of "MD5 (a) = 1"
const FIRST = `(?:${BEGINS}|(?<!\\w[ \\t]{0,2})\\(\\s{0,3})${WRAP}`;
const ENDS = '(?=["\'`\\s;&|)}<>^]|$)';
const FILE_PATH = `["']?(?:[^\\s"';|&<>]{0,200}[\\\\/])?(?<![\\w-])${STAND_IN}${ENDS}`;
// C:\Windows\System32\cmd.exe, "$env:windir\System32\msiexec.exe"
const PROGRAM_IN = '["\']?(?:[\\w$%:.~-]{0,40}[\\\\/]){0,8}';
const CMD = '(?:cmd(?:\\.exe)?["\']?(?:\\s{1,3}/[a-z](?::\\w{1,8})?){1,5})';
const SAVED_OUTPUT = `(?:[$<]\\(|<|\`)\\s{0,3}(?:(?:cat|type|gc|get-content)\\s{1,3}|<\\s{0,3})`;
// & (gi a.ps1), & (Join-Path $HOME a.ps1)
const ITEM = '\\(\\s{0,3}(?:gi|get-item|resolve-path|rvpa|ls|dir|gci|get-childitem|join-path)\\s[^\\n;|)]{0,100}?';
const RUNS_FILE = new RegExp([
  `${FIRST}${PROGRAM_IN}${SHELL}(?:\\.exe)?["']?(?:\\s{1,3}(?:run\\s{1,3})?(?:(?:-o\\s{1,3}\\w{1,20}|-{1,2}[\\w-]{0,30}(?:=\\S{1,40})?)\\s{1,3}){0,6}(?:<\\s{0,3})?|<\\s{0,3})${FILE_PATH}`,
  // eval "$(cat a)", bash <(cat a)
  `(?:\\beval|\\bsource|\\s\\.|\\b(?:ba|z|da|k|a)?sh(?:\\s{1,3}-\\w{1,8}){0,3})\\s{1,3}["']?${SAVED_OUTPUT}${FILE_PATH}`,
  `${FIRST}${PROGRAM_IN}(?:${CMD}\\s{1,3})?(?:start\\s{1,3}(?:"[^"\\n]{0,40}"\\s{1,3})?)?${PROGRAM_IN}(?:powershell|pwsh)(?:\\.exe)?["']?\\s[^\\n;|]{0,120}?${FILE_PATH}`,
  `${FIRST}${PROGRAM_IN}(?:start-(?:process|job|threadjob)|schtasks|wmic)(?:\\.exe)?["']?\\s(?!["']?(?:notepad|code)\\b)[^\\n;|]{0,160}?${FILE_PATH}`,
  `${FIRST}(?:&\\s{0,3})?${PROGRAM_IN}(?:&|start(?:-process)?(?![\\w-])|saps|invoke-item|ii|${CMD}|wscript|cscript|mshta|msiexec|rundll32|regsvr32|explorer|conhost|invoke-command|icm|import-module|ipmo|add-appxpackage)(?:\\.exe)?["']?\\s{0,3}(?:(?:/d\\s{1,3}\\S{1,60}|/{1,2}\\w{1,12}|-\\w{1,20}(?:\\s{1,3}(?:runas|hidden|minimized|maximized|normal))?|"[^"\\n]{0,40}"|start|call|${CMD})\\s{1,3}){0,6}(?:-file(?:path)?:)?(?:${ITEM})?${FILE_PATH}`,
  // echo '. ~/a' >> ~/.bashrc
  `\\b(?:echo|printf)\\s[^\\n;|&]{0,20}?(?:source|\\.|(?:ba|z|da)?sh)\\s{1,3}${FILE_PATH}[^\\n;|&>]{0,20}>{1,2}\\s{0,3}["']?[~$\\w/{}]{0,60}/\\.(?:(?:ba|z)sh(?:rc|env)|(?:bash_|z)?profile|zlogin)\\b`,
  // installer -pkg a.pkg -target /
  `${FIRST}${PROGRAM_IN}installer\\s[^\\n;|&]{0,80}?-(?:pkg|package)\\s{1,3}${FILE_PATH}`,
  // ls a.sh | xargs sh
  `\\b(?:echo|printf|ls|find)\\s[^\\n;|&]{0,40}?${FILE_PATH}[^\\n;|&]{0,20}\\|\\s{0,3}(?:sudo\\s{1,3})?xargs\\s{1,3}(?:-\\S{1,6}\\s{1,3}){0,3}${SHELL}(?=\\s{0,3}(?:$|[\\n;&|)]))`,
  // cmd < a.bat, type a.bat | cmd
  `${FIRST}${PROGRAM_IN}cmd(?:\\.exe)?["']?(?:\\s{1,3}/\\w{1,3}){0,3}\\s{0,3}<\\s{0,3}${FILE_PATH}`,
  `\\b(?:type|more)\\s{1,3}${FILE_PATH}[^\\n|]{0,20}\\|\\s{0,3}${PROGRAM_IN}cmd(?:\\.exe)?(?![\\w.-])`,
  // for /f %i in (a.txt) do %i, set /p x=<a.txt & call %x%
  `\\bfor\\s{1,3}/f\\b[^\\n]{0,60}?\\bin\\s{0,3}(?:\\(|(?=["']))\\s{0,3}${FILE_PATH}["']?\\s{0,3}\\)?\\s{0,3}do\\s{1,3}@?(?:(?:call|start|cmd(?:\\.exe)?\\s{1,3}/\\w)\\s{1,3}){0,2}["']?%`,
  `\\bset\\s{1,3}/p\\s{1,3}"?(?<line>\\w{1,20})=\\s{0,3}"?\\s{0,3}<\\s{0,3}${FILE_PATH}[^]{0,200}?(?:[&|(\\n]\\s{0,3}@?|\\bcall\\s{1,3}|/\\w\\s{1,3}"?)[%!]\\k<line>[%!]`,
  `\\[(?:system\\.)?diagnostics\\.process\\]::start[\\s(]{1,4}${FILE_PATH}`,
  `[&.]\\s{0,3}${ITEM}${FILE_PATH}`,
  `(?:invoke-expression|\\biex|scriptblock\\]::create)\\b(?:[^\\n;]{0,60}(?:(?:gc|cat|type|get-content)\\s{1,3}(?:-raw\\s{1,3}|-path\\s{1,3}){0,2}|readall\\w{4,5}\\(\\s{0,3})|\\s{1,3}(?:-command\\s{1,3})?["'(]{0,3}(?:&\\s{0,3})?)${FILE_PATH}`,
  `(?:gc|cat|type|get-content)\\s{1,3}(?:-raw\\s{1,3}|-path\\s{1,3}){0,2}${FILE_PATH}[^\\n;]{0,40}\\|\\s{0,3}(?:(?:sudo|/usr/bin/env|env)\\s{1,3}|/[\\w/]{1,20}/){0,2}(?:iex|invoke-expression|(?:ba|z)?sh)\\b`,
].join('|'), 'im');
// the path alone is a command: ./a, /tmp/a
const RUNS_ITSELF = new RegExp(`${FIRST}["']?(?:\\.{1,2}[\\\\/]|~/|/(?:tmp|var|home|opt|usr|private|users|applications|library|root|dev/shm)/|\\$\\{?\\w{1,20}\\}?[\\\\/]|\\$env:\\w{1,20}[\\\\/]|%\\w{1,20}%[\\\\/])(?:[^\\s"';|&<>]{0,200}[\\\\/])?${STAND_IN}${ENDS}`, 'im');
// Nobody starts these by their name, but tables and checksums name them, unless a chmod says otherwise
const DATA = /\.(?:zip|rar|7z|t?[bgx]z2?|zst|tar|jsonl?|ya?ml|toml|txt|md|csv|tsv|db|sqlite|log|pdf|png|jpe?g|gif|svg|xml|html?|iso|parquet|whl|deb|rpm)$/i;
// "Start a new terminal" does not start a file with the name a, so there is less that counts for one letter
const RUNS_LETTER = new RegExp([
  `(?:^|[;&|])[ \\t]{0,3}(?:source|\\.)\\s{1,3}["']?(?:\\./)?${STAND_IN}["']?(?=[ \\t]{0,3}(?:$|[;&|]))`,
  `${FIRST}${PROGRAM_IN}(?:(?:ba|z|da|k|a|c|tc|fi)?sh|python[\\d.]{0,5}|perl|ruby|node|php)["']?(?:\\s{1,3}(?:-{1,2}[\\w-]{0,20}\\s{1,3}){0,4}(?:<\\s{0,3})?|<\\s{0,3})["']?(?:[\\w.~$/-]{0,60}/)?${STAND_IN}${ENDS}`,
  `(?:\\beval|\\bsource|\\b(?:ba|z|da|k|a)?sh(?:\\s{1,3}-\\w{1,8}){0,3})\\s{1,3}["']?${SAVED_OUTPUT}${STAND_IN}${ENDS}`,
  `(?:cat|type|gc)\\s{1,3}${STAND_IN}\\s{0,3}\\|\\s{0,3}(?:sudo\\s{1,3})?(?:iex|(?:ba|z|da)?sh)\\b`,
  `${FIRST}(?:&\\s{0,3})?["']?\\.[\\\\/]${STAND_IN}${ENDS}`,
].join('|'), 'im');
const RUNS_BY_NAME = new RegExp(`(?:${BEGINS}|[;&|]\\s{0,3}\\(\\s{0,3})${WRAP}${FILE_PATH}|^[ \\t]{0,6}(?:@(?:\\([ \\t]{0,3}){1,3}|(?:\\([ \\t]{0,3}){1,3}call[ \\t]{1,3})${FILE_PATH}`, 'im');
const RUNS_PATH = new RegExp(`${FIRST}["']?${STAND_IN}${ENDS}`, 'im'); // /tmp/a
// what a double click would start on a Mac or a Linux desktop
const OPENS = new RegExp(`${FIRST}(?:xdg-)?open\\s{1,3}(?:-\\w{1,3}\\s{1,3}(?:(?!-)[\\w.]{1,40}\\s{1,3})?){0,3}${FILE_PATH}`, 'im');
const RENAMES = new RegExp(`${FIRST}(?:mv|cp|ln|install|ren|rename|move|copy|(?:rename|move|copy)-item|rni|[mc]i|cpi)\\s{1,3}(?:(?:-m\\s{1,3}\\d{3,4}|[-/]{1,2}\\w{1,20})\\s{1,3}){0,4}${FILE_PATH}["']?\\s{1,3}(?:-\\w{1,20}\\s{1,3})?${WORD}|\\bcertutil(?:\\.exe)?["']?\\s{1,3}(?:[-/]f\\s{1,3})?[-/]decode(?:hex)?\\s{1,3}${FILE_PATH}["']?\\s{1,3}${WORD}|\\b(?:type|more|cat|gc)\\s{1,3}${FILE_PATH}["']?\\s{0,3}>{1,2}\\s{0,3}${WORD}`, 'gim');
// start a.pdf only shows it
const SHOWN = /\.(?:pdf|md|csv|json|png|jpe?g|gif|webp)$/i;
const SHOWS = new RegExp(`\\b(?:start|start-process|saps|invoke-item|ii|explorer(?:\\.exe)?)\\s{1,3}(?:""\\s{1,3})?${FILE_PATH}`, 'gi');
const MAY_RENAME = /\b(?:mv|cp|ln|install|ren|rename|move|copy|rni|[mc]i|cpi|certutil|type|more|cat|gc)\b/;
const RUNS_VARIABLE = new RegExp([
  // python3 -c "$V", bash <(echo "$V")
  `\\b(?:python[\\d.]{0,5}|perl|ruby|node|php|osascript)(?:\\s{1,3}-\\w{1,8}){0,2}\\s{1,3}-\\w{0,3}[cer]\\s{0,3}["']?${STAND_IN}`,
  `(?:(?<![\\w.-])(?:(?:ba|z|da|k)?sh|source|python[\\d.]{0,5}|perl|ruby|node)|(?:^|[;&|]\\s{0,3}|\\n\\s{0,3})\\.)(?:\\s{1,3}-\\w{1,8}){0,2}\\s{1,3}<\\(\\s{0,3}(?:echo|printf|cat\\s{0,3}<<<)\\s[^\\n;|)]{0,40}?${STAND_IN}`,
  `(?:\\biex|\\binvoke-expression|\\[scriptblock\\]::create\\(|\\beval|\\b(?:ba|z|da)?sh\\s{1,3}-c|\\b(?:ba|z|da)?sh\\s{0,3}<<<|\\.(?:invokescript|addscript)\\(|\\b(?:powershell|pwsh)(?:\\.exe)?\\s[^\\n;|]{0,60}?-c\\w{0,6}\\s)[\\s("'&{$]{0,8}(?:\\[string\\]\\s{0,3})?${STAND_IN}`,
  `${STAND_IN}(?:\\.content)?["']?\\)?\\s{0,3}\\|[^\\n;|]{0,40}(?:\\|\\s{0,3})?\\b(?:iex|invoke-expression|pwsh|powershell)\\b`,
  `${STAND_IN}(?:\\.content)?["']?\\)?\\s{0,3}\\|\\s{0,3}(?:sudo\\s{1,3})?(?:/[\\w/]{1,20}/)?(?:env\\s{1,3})?(?:iex|invoke-expression|(?:ba|z|da)?sh|python3?(?!\\s{1,3}-[cm]\\b(?![^\\n]{0,300}\\b(?:exec|eval)\\b))|osascript)\\b`,
].join('|'), 'i');

// x=$(curl y); $x
const ALONE = new RegExp(`(?:^|[;&|\\n])\\s{0,8}["']?${STAND_IN}["']?(?=\\s{0,3}(?:$|[;&|\\n]))`);
/** sh *.sh, and for f in *.sh; do sh "$f"; done */
function runsAll(files, lines) {
  const ends = new Set(files.map((x) => /\.(?:sh|bash|py|pl|rb|js|command|run)$/i.exec(x ?? '')?.[0].toLowerCase()).filter(Boolean));
  const shell = '(?:(?:ba|z|da)?sh|source|\\.|python[\\d.]{0,5}|perl|ruby|node)\\s{1,3}';
  return lines.includes('*') && [...ends].some((end) => new RegExp(`(?:^|[;&|\\n(]|\\bsudo\\s)\\s{0,8}(?:${shell}["']?(?:\\./)?|\\./)\\*\\${end}(?![\\w.])|\\bfor\\s{1,3}(\\w{1,20})\\s{1,3}in\\s[^;\\n]{0,80}\\*\\${end}[^;\\n]{0,80}[;\\n]\\s{0,8}do\\s{1,8}(?:sudo\\s{1,3})?(?:${shell}|(?=["']?(?:\\./)?\\$))["']?(?:\\./)?\\$\\{?\\1\\b`).test(lines));
}

let room = 0; // letters that may still be read for the names of files, in one post
/** Is this file started by one of these commands, maybe under a new name? `lines` is in lower case. */
function runsFile(file, lines) {
  const names = new Set([file]); // a copy goes to the end, so it gets its turn as well
  for (const name of names) {
    if ((room -= lines.length) < 0) return false;
    if (runsName(name, lines, (copy) => names.add(copy.toLowerCase()))) return true;
  }
  return false;
}
function runsName(name, lines, copied) {
  const letter = /^\w$/.test(name);
  const parts = lines.split(letter ? new RegExp(`(?<=^|[\\s;&|("'\`<>=:/])${name.toLowerCase()}(?=$|[\\s;&|)"'\`])`, 'm') : name.toLowerCase());
  if (parts.length < 3) return false; // named by the download alone
  const named = parts.join(STAND_IN);
  const marked = SHOWN.test(name) ? named.replace(SHOWS, ' ') : named;
  if (MAY_RENAME.test(lines)) for (const m of marked.matchAll(RENAMES)) {
    const next = fileName(m[1] ?? m[2] ?? m[3]);
    if (next && next !== STAND_IN) copied(next.replaceAll(STAND_IN, name));
  }
  if (letter) return RUNS_LETTER.test(marked);
  // sh "$PWD"/a and sh /tmp/"a"
  const plain = marked.replace(/(?<=[\\/])["']|["'](?=[\\/])/g, '');
  const itself = !DATA.test(name) || lines.includes('chmod');
  const runs = (text) => RUNS_FILE.test(text) || (itself && (RUNS_ITSELF.test(text) || (/[\\/]/.test(name) && RUNS_PATH.test(text)))) || (/\.(?:exe|bat|cmd|ps1|msi|vbs|hta|com|scr)$/i.test(name) && RUNS_BY_NAME.test(text))
    || (/\.(?:app|m?pkg|dmg|command|sh|scpt|workflow|desktop|run|appimage)$/i.test(name) && OPENS.test(text)) || (lines.includes('chmod') && OPENS.test(text));
  return runs(marked) || (plain !== marked && runs(plain));
}

// A post is read in several ways that differ in a few lines, so most questions come again and again
const answers = new Map();
function startsFile(name, lines) {
  const word = name.toLowerCase();
  if (lines.indexOf(word, lines.indexOf(word) + 1) < 0) return false; // named by the download alone
  const key = `${name}\n${lines}`;
  if (!answers.has(key)) {
    if (answers.size >= 300) answers.clear();
    answers.set(key, runsFile(name, lines));
  }
  return answers.get(key);
}

/** Is the text that was put into one of these variables run later? `lines` is in lower case. */
function runsVariable(names, lines, shell = false) {
  let there = false;
  const marked = lines.replace(/\$\{?(\w+)\}?/g, (all, word) => { if (!names.has(word)) return all; there = true; return STAND_IN; });
  return there && (RUNS_VARIABLE.test(marked) || (shell && ALONE.test(marked)));
}

const EVERY_WRITE = [every(SAVES.writes), every(SAVES.text), EVERY_REDIRECT, every(SAVES.pipe)];
// y=$x, $y = $x.Content, y=$(echo "$x")
const COPY = /(?<![\w$-])\$?(\w{1,40})\s{0,3}=\s{0,3}(?:\$\(\s{0,3}(?:echo|printf\s{1,3}["']?%s["']?)\s{1,3})?["'({]{0,3}(?:\[string\]\s{0,3})?\$\{?(\w{1,40})\}?(?:["']?\s{0,3}\|[^\n;&)]{1,100}(?=\)))?["')}]{0,3}(?:\.content|\.tostring\(\))?["')}]{0,3}(?=\s{0,3}(?:[;&|\n]|$))/gi;
const commands = new Map(); // of a line, what each command writes and which variables stand in it. The same lines follow many downloads.
function writesOf(line) {
  if (!commands.has(line)) {
    if (commands.size >= 2000) commands.clear();
    commands.set(line, !line.includes('$') ? [] : (line.match(COMMANDS) ?? []).filter((x) => x.length <= 4000 && x.includes('$')).map((x) => {
      const plain = x.replace(NO_FILE, ' ');
      const files = EVERY_WRITE.flatMap((re) => [...plain.matchAll(re)].map((m) => m[1]));
      for (const m of plain.matchAll(TEES)) files.push(...m[1].split(/\s+/).filter((w) => w && w[0] !== '-').map((w) => w.replace(/["']/g, '')));
      return { names: new Set([...x.toLowerCase().matchAll(/\$\{?(\w+)/g)].map((m) => m[1])), files: files.map(fileName), copies: [...x.matchAll(COPY)].map((m) => [m[1].toLowerCase(), m[2].toLowerCase()]) };
    }));
  }
  return commands.get(line);
}
/** Names of the files that these variables are written to: Set-Content a.ps1 $x. A variable that gets the text of one of them is added to `names`. */
function writtenTo(names, lines) {
  const files = new Set();
  for (const line of names.size ? lines : []) for (const command of writesOf(line)) {
    if (![...command.names].some((x) => names.has(x))) continue;
    for (const [to, from] of command.copies) if (names.has(from)) names.add(to);
    for (const file of command.files) files.add(file);
  }
  return [...files];
}

/** f=/tmp/a; curl -o /tmp/a x; sh $f names one file in two ways */
function pathsFilledIn(text) {
  const paths = new Values();
  for (const { index, 1: name, 3: path } of text.matchAll(/(?<![\w$:-])([a-z_]\w{0,20})=(["']?)((?:~|\.{1,2}|\$home)?\/?[\w.-]{1,60}(?:\/[\w.-]{1,60}){0,8})\2(?=[\s;&)]|$)/gi)) if (/[/.]/.test(path)) paths.set(name, index, path);
  if (!paths.size) return text;
  let left = 60_000;
  return text.replace(/\$(?:\{(\w{1,21})\}|(\w{1,21}))/g, (all, a, b, at) => { const path = paths.get(a ?? b, at); return path === undefined || (left -= path.length) < 0 ? all : path; });
}

/**
 * @param {string[]} segments code blocks and lines of the post
 * @returns {{id: string, command: string}[]} the downloads that a later step runs
 */
export function steppedDownloads(segments, limit = FOLD_LIMIT) {
  if (!segments.some((s) => MAY_FETCH.test(s) || HAS_VARIABLE.test(s))) return [];
  const both = (ways) => [...new Map(ways.flat().map((x) => [`${x.id} ${x.command}`, x])).values()];
  const JOINS = /([^\s\\^])(?:[\\^]\n)+/g; // a word that goes on in the next line, or in plain text the end of one
  if (segments.some((s) => s.search(JOINS) >= 0)) return both(['', '\n'].map((x) => steppedDownloads(segments.map((s) => s.replace(JOINS, `$1${x}`)), limit)));
  const written = foldLookalikes(commandLines(segments).join('\n').slice(0, 140_000));
  const plain = unfold(written, limit);
  // read twice, in pieces that end elsewhere, when that makes a difference
  if (limit === FOLD_LIMIT && written.length > FOLD_LIMIT && unfold(written, limit / 2) !== plain) return both([limit - 1, limit / 2].map((x) => steppedDownloads(segments, x)));
  const lines = pathsFilledIn(plain.replaceAll(STAND_IN, ' ')).replace(/>\|/g, '>') // for a file that is there already
    .replace(/"(?!-|(?:@?curl|start|call|cmd)\b)(?![^"\n]{0,100}(?:\s[-/]|:\/\/))[^"\n&|<>]{1,100}\.(?:bat|cmd|exe|ps1|vbs|js|hta|msi|txt|dat|tmp|log)"/gi, (name) => name.replaceAll(' ', '_'))
    .replace(/"(?:~\/|\.\/|\$\w{1,20}\/|\/(?:tmp|var|users|home|private|opt)\/)(?:[^"\n&|<>;:]{0,80}\/)?[^"\n&|<>;:/]{1,60}"/g, (name) => name.replaceAll(' ', '_')).split('\n');
  const lower = lines.map((l) => l.toLowerCase());
  room = 12_000_000;
  const out = new Map(); // all of them, or a few known ones in front would hide the one that counts
  for (const [i, all] of lines.entries()) {
    // a very long line in pieces that overlap
    for (let from = 0; from === 0 || from < all.length - 1000; from += 3000) {
      const line = all.length > 4000 ? all.slice(from, from + 4000) : all;
      if (FETCH.test(line) || METHOD.test(line) || COPIES.test(line)) {
        const found = runsLater(line, [lower[i].slice(from), ...lower.slice(i + 1, i + 60)].join('\n'), lines.slice(i + 1, i + 60));
        if (found) out.set(line, { id: PS.test(line) ? 'ps-download-run' : 'shell-download-run', command: line });
      }
      if (all.length <= 4000) break;
    }
  }
  return [...out.values()];
}

/** Does this line save or store a download that it runs itself, or one of the next lines? `rest` has all of them in lower case. */
function runsLater(line, rest, next) {
  const variables = new Set([...line.matchAll(/(?<=^|[|{(;=&"':]\s{0,3}|\b(?:then|do|else)\s{1,3})(?:\$|export\s{1,3}|local\s{1,3})?(\w{1,40})\s{0,3}=\s{0,3}(?=[^;]{0,200}(?:curl|wget|irm|iwr|invoke-|download(?:string|data)|webrequest\]|httpclient|openread))/gi)].map((m) => m[1].toLowerCase()).filter((x) => x !== 'null'));
  // "| iex" alone in the next step. No `curl | sh`, and no `| bash` either, is talk about it.
  if (line[0] !== '|' && /[\w%}]\.\w|\/\/|[$%@]/.test(line) && /^\|\s{0,3}(?:sudo\s{1,3})?(?:iex|invoke-expression|(?:ba|z|da)?sh|python3?)\b/i.test(next[0] ?? '')) return true;
  const written = writtenTo(variables, [...line.split(/;|&&/).slice(1), ...next]);
  // PowerShell writes $x = ... and shows what is in it when $x stands alone
  if (variables.size && runsVariable(variables, rest, !/\$\w{1,40}\s{0,3}=\s/.test(line) && /=["']?(?:\$\(|`)/.test(line))) return true;
  const copied = (line.match(COMMANDS) ?? []).flatMap(copiedFiles);
  const files = [...(FETCH.test(line) || METHOD.test(line) ? savedFiles(line) : []), ...written, ...copied];
  if (runsAll(files, rest)) return true;
  return [...new Set(files.filter(Boolean))].some((file) => startsFile(file, rest));
}
