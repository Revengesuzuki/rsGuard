// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// Finds a download in one step and the command that runs it in another. Each step looks
// harmless alone: save a script, make it executable, start it.
import { foldLookalikes, unfold } from './normalize.js';

const PROMPT = /^[ \t>]{0,12}(?:(?:[-*+]|\d{1,2}[.)])[ \t]{1,4})?(?:(?:PS(?:[ \t][^\n>]{0,80})?>|[$#%>]|[\w.-]{1,30}@[\w.-]{1,40}[^\n$#]{0,40}[$#])[ \t]{1,3})?/;

/** The commands of a post, one per line: code blocks, inline code, and lines that are a command themselves. */
function commandLines(segments) {
  const out = [];
  for (const seg of segments) {
    for (const line of seg.replace(/[ \t][`\\^]\n/g, ' ').split('\n')) {
      const inline = [...line.matchAll(/(?<!`)`([^`\n]{2,2000})`(?!`)/g)].map((m) => m[1]);
      out.push(...(inline.length ? inline : [line]).map((l) => l.replace(PROMPT, '').trim()).filter(Boolean));
    }
  }
  return out;
}

const FETCH = /(?:^|[\s;&|($`"'=])(curl|wget|irm|iwr|invoke-restmethod|invoke-webrequest|start-bitstransfer)(?:\.exe)?\s/i;
const PS = /\b(?:irm|iwr|invoke-\w|start-bitstransfer|new-object|downloadfile|downloadstring)/i;
const SHELL = '(?:(?:ba|z|da|k|fi)?sh|source|\\.|python3?|perl|ruby|node|osascript|php)';

const WORD = '["\']?([^\\s"\';|&<>]{1,200})';
const SAVES = {
  method: new RegExp(`\\.downloadfile\\([^,\\n]{1,500},\\s{0,3}${WORD}`, 'i'),
  option: new RegExp(`\\s(?:-OutFile|-Destination|--output(?:-document)?)[\\s=]{1,3}${WORD}`, 'i'),
  curl: new RegExp(`\\s-[a-zA-Z]{0,8}o\\s{0,3}${WORD}`),
  wget: new RegExp(`\\s-[a-zA-Z]{0,8}O\\s{0,3}${WORD}`),
  powershell: new RegExp(`\\s-o(?:ut\\w{0,3})?\\s{1,3}${WORD}`, 'i'),
  redirect: new RegExp(`(?:(?<![\\d&>])|(?<=(?:^|\\s)1))>{1,2}\\s{0,3}${WORD}`),
  bits: new RegExp(`\\bstart-bitstransfer\\s{1,3}["']?https?://[^\\s"']{1,500}["']?\\s{1,3}(?!-)${WORD}`, 'i'),
  pipe: new RegExp(`\\|\\s{0,3}(?:sudo\\s{1,3})?(?:tee|out-file|set-content)\\s{1,3}(?:-(?:filepath|path)\\s{1,3})?${WORD}`, 'i'),
};

/** Name of the file that this command saves, without its folder. */
function savedFile(line) {
  const m = SAVES.method.exec(line)
    ?? SAVES.option.exec(line)
    ?? (/\bcurl\b/i.test(line) ? SAVES.curl.exec(line) : null)
    ?? (/\bwget\b/i.test(line) ? SAVES.wget.exec(line) : null)
    ?? (/\b(?:iwr|invoke-webrequest)\b/i.test(line) ? SAVES.powershell.exec(line) : null)
    ?? SAVES.bits.exec(line)
    ?? SAVES.redirect.exec(line)
    ?? SAVES.pipe.exec(line);
  // wget keeps the name from the address, curl only does so when asked
  const own = m ?? (/\bwget\b/i.test(line) || /\bcurl\b[^\n]{0,300}\s(?:-[a-zA-Z]{0,8}O|--remote-name)/.test(line) ? /https?:\/\/[^\s"'?#]{3,400}\/([\w.%+-]{1,120})/i.exec(line) : null);
  const path = own?.[1].replace(/[)}\],]+$/, '') ?? '';
  const name = path.split(/[\\/]/).pop();
  if (/^(?:null|nul|-|\$null)?$/i.test(name)) return null;
  // a one-letter name is only safe to look for together with its folder
  return name.length > 1 ? name : name === path ? null : path;
}

// Each download has another file name or variable. A pattern of its own for each of them would cost far too much time in a
// long post, so the name is replaced by this mark, and one pattern does for all.
const STAND_IN = '\u0001';
const FIRST = '(?:^|[;&|]\\s{0,3}|\\b(?:sudo|then|do)\\s{1,3})';
const FILE_PATH = `["']?(?:[^\\s"';|&<>]{0,200}[\\\\/])?${STAND_IN}(?=["'\\s;&|)]|$)`;
const RUNS_FILE = new RegExp([
  `${FIRST}(?:/\\S{1,20}/)?${SHELL}\\s{1,3}(?:-\\w{1,8}\\s{1,3}){0,3}${FILE_PATH}`,
  `${FIRST}(?:cmd(?:\\.exe)?\\s{1,3}/[ck]\\s{1,3})?(?:start\\s{1,3}(?:""\\s{1,3})?)?(?:powershell|pwsh)(?:\\.exe)?\\s[^\\n;|]{0,120}?${FILE_PATH}`,
  `${FIRST}(?:&|start(?:-process)?(?![\\w-])|saps|invoke-item|ii|cmd(?:\\.exe)?\\s{1,3}/[ck]|wscript|cscript|mshta|msiexec(?:\\.exe)?\\s{1,3}/\\w{1,3}|rundll32|regsvr32)(?:\\.exe)?\\s{0,3}(?:(?:/\\w{1,8}|-\\w{1,12}|"")\\s{1,3}){0,3}${FILE_PATH}`,
  `(?:invoke-expression|\\biex)\\b[^\\n;]{0,60}(?:gc|cat|type|get-content)\\s{1,3}(?:-raw\\s{1,3})?${FILE_PATH}`,
  `(?:gc|cat|type|get-content)\\s{1,3}(?:-raw\\s{1,3})?${FILE_PATH}[^\\n;]{0,40}\\|\\s{0,3}(?:iex|invoke-expression|(?:ba|z)?sh)\\b`,
  `${FIRST}["']?(?:\\.{1,2}[\\\\/]|~/|/(?:tmp|var|home|opt|usr)/|\\$\\w{1,20}[\\\\/]|\\$env:\\w{1,20}[\\\\/]|%\\w{1,20}%[\\\\/])(?:[^\\s"';|&<>]{0,200}[\\\\/])?${STAND_IN}(?=["'\\s;&|)]|$)`,
].join('|'), 'im');
const RUNS_BY_NAME = new RegExp(`${FIRST}${FILE_PATH}`, 'im');
const RUNS_PATH = new RegExp(`${FIRST}["']?${STAND_IN}(?=["'\\s;&|)]|$)`, 'im'); // /tmp/a
const RUNS_VARIABLE = new RegExp([
  `(?:\\biex|\\binvoke-expression|\\[scriptblock\\]::create\\(|\\beval|\\b(?:ba|z|da)?sh\\s{1,3}-c|\\b(?:ba|z|da)?sh\\s{0,3}<<<)[\\s("'&{$]{0,8}${STAND_IN}`,
  `${STAND_IN}(?:\\.content)?["']?\\)?\\s{0,3}\\|\\s{0,3}(?:sudo\\s{1,3})?(?:iex|invoke-expression|(?:ba|z|da)?sh|python3?)\\b`,
].join('|'), 'i');

/** Is this file started by one of these commands? `lines` is in lower case. */
function runsFile(name, lines) {
  const parts = lines.split(name.toLowerCase());
  if (parts.length < 3) return false; // named by the download alone
  const marked = parts.join(STAND_IN);
  return RUNS_FILE.test(marked) || (/[\\/]/.test(name) && RUNS_PATH.test(marked)) || (/\.(?:exe|bat|cmd|ps1|msi|vbs|hta|com|scr)$/i.test(name) && RUNS_BY_NAME.test(marked));
}

/** Is the text that was put into this variable run later? `lines` is in lower case. */
function runsVariable(name, lines) {
  const v = name.toLowerCase();
  if (!lines.includes(`$${v}`) && !lines.includes(`\${${v}`)) return false;
  return RUNS_VARIABLE.test(lines.replace(/\$\{?(\w+)\}?/g, (all, word) => (word === v ? STAND_IN : all)));
}

/**
 * @param {string[]} segments code blocks and lines of the post
 * @returns {{id: string, command: string}[]} the downloads that a later step runs
 */
export function steppedDownloads(segments) {
  if (!segments.some((s) => FETCH.test(s) || /downloadfile|downloadstring/i.test(s))) return [];
  const lines = unfold(foldLookalikes(commandLines(segments).join('\n').slice(0, 60_000))).replaceAll(STAND_IN, ' ').split('\n');
  const lower = lines.map((l) => l.toLowerCase());
  const out = [];
  for (const [i, line] of lines.entries()) {
    if (out.length >= 5) break;
    if (line.length > 4000 || !(FETCH.test(line) || /\.download(?:file|string)\(/i.test(line))) continue;
    const id = PS.test(line) ? 'ps-download-run' : 'shell-download-run';
    const rest = lower.slice(i, i + 60).join('\n');
    const variable = /^(?:\$|export\s{1,3}|local\s{1,3})?(\w{1,40})\s{0,3}=\s{0,3}(?=.{0,200}(?:curl|wget|irm|iwr|invoke-|downloadstring))/i.exec(line)?.[1];
    const file = savedFile(line);
    // "| iex" alone in the next step
    const piped = /^\|\s{0,3}(?:sudo\s{1,3})?(?:iex|invoke-expression|(?:ba|z|da)?sh|python3?)\b/i.test(lines[i + 1] ?? '');
    if (piped || (variable && runsVariable(variable, rest)) || (file && runsFile(file, rest))) out.push({ id, command: line });
  }
  return out;
}
