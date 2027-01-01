// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE
import { expand, maskedXml, plainXml, unescaped, xmlText } from './msbuild.js';
import { bareShell, brief, narrow, unfold } from './normalize.js';
import { RULE } from './rules.js';

export const AGENT_FILE = /(?:^|\/)(?:AGENTS\.md|CLAUDE\.md|GEMINI\.md|\.cursorrules|\.windsurfrules|\.clinerules|\.mcp\.json|\.vscode\/mcp\.json|copilot-instructions\.md)$|(?:^|\/)\.(?:claude|cursor|gemini|codex|agents|windsurf|clinerules)\/|(?:^|\/)\.github\/(?:hooks|instructions|prompts|agents|skills|chatmodes)\//i;
// plain instructions, as opposed to settings, hooks and scripts
const AGENT_TEXT = /\.(?:mdc?|markdown|txt|rst)$|(?:^|\/)\.(?:cursorrules|windsurfrules|clinerules|gitignore|gitkeep)$/i;
// Settings on top of a command, skill or agent in Markdown that let it run something
const GRANT = /^(\s*)(?:\{(?:[^\n]*,)?\s*|\?\s+)?["']?(?:allowed-tools|hooks|mcpServers|permissionMode)["']?\s*(?::|(?<=\?\s[^?]*)$)/;
const TOOL = /^\s{0,20}-\s{1,5}["']?(?:Bash|Write|Edit|MultiEdit|NotebookEdit|WebFetch|Task|mcp__\w{1,80})(?:\([^)\n]{0,4000}\))?["']?\s*$/;
// and the two ways to run a command as soon as the text is loaded
const RUNS = /(?:^|\s)!`[^`\n]|^\s{0,20}(?:```|~~~)!/;
export const WORKFLOW = /(?:^|\/)\.github\/workflows\/[^/]+\.ya?ml$/i;
export const CODE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro|py|rb|php|pl|lua|sh|bash|zsh|ps1|psm1|bat|cmd|gradle|groovy|kts?)$/i;
// only looked at for code that is out of view
export const COMPILED = /\.(?:rs|go|java|scala|cs|c|cc|cpp|cxx|h|hpp|m|mm|swift|dart|ex|exs|zig|nim)$/i;
const SHELL_FILE = /\.(?:sh|bash|zsh|ps1|psm1|bat|cmd)$|(?:^|\/)(?:\.husky|\.githooks)\/|(?:^|\/)\.envrc$/i;
export const TASKS = /(?:^|\/)(?:\.vscode\/tasks\.json|[^/]+\.code-workspace)$/i;
export const ACTION = /(?:^|\/)action\.ya?ml$/i;
export const PACKAGE = /(?:^|\/)package\.json$/i; // a Mac and Windows do not mind
const PYPROJECT = /(?:^|\/)pyproject\.toml$/;
export const VENDORED = /(?:^|\/)(?:node_modules|site-packages|vendor|third_party)\//;
// Installing, building or testing a project runs these, nobody has to open them. Honest pull requests touch
// them all the time, so that alone means nothing.
const SELF_RUN = /(?:^|\/)(?:conftest\.py|setup\.py|(?:site|user)customize\.py|[^/]+\.pth|build\.rs|\.npmrc|\.yarnrc(?:\.yml)?|\.pnpmfile\.c?js|\.envrc|(?:GNU)?[Mm]akefile|[^/]+\.mk|noxfile\.py|gulpfile\.[cm]?js|\.pre-commit-config\.ya?ml|\.?lefthook\.ya?ml|binding\.gyp|gradlew(?:\.bat)?|(?:build|settings|init)\.gradle(?:\.kts)?|(?:vite|vitest|jest|webpack|rollup|babel|eslint|playwright|next|nuxt|astro|svelte|tailwind|postcss|cypress)\.config\.[cm]?[jt]s|extconf\.rb|Rakefile|Gemfile|\.devcontainer\.json)$|(?:^|\/)(?:\.husky|\.githooks|\.devcontainer|\.cargo)\/|(?:^|\/)\.github\/actions\//;
export const INSTALL_HOOK = /"(?:(?:pre|post)?install|(?:pre|post)?prepare|prepublish)"\s*:\s*"((?:[^"\\\n]+|\\.)+)/g;
// VS Code runs this one on the computer itself, before there is a container. In 100 public projects none of them held a download.
export const DEV_CONTAINER = /(?:^|\/)(?:\.devcontainer\/(?:[^/]{1,100}\/)?devcontainer|\.devcontainer)\.json$/i;
const JSON_TEXT = String.raw`"(?:[^"\\\n]+|\\.)*"?`;
const HOST_COMMAND = new RegExp(String.raw`"initializeCommand"\s*:\s*(${JSON_TEXT}|\[(?:[^\]"]+|${JSON_TEXT})*|\{(?:[^}"]+|${JSON_TEXT})*)`, 'g');
/** JSON with spaces in place of its comments. A comment that is still open where a part of a change ends is plain text. */
const withoutNotes = (text) => text.replace(new RegExp(String.raw`${JSON_TEXT}|//[^\n]*|/\*(?:[^*\0]+|\*(?!/))*(?:\*/)?`, 'g'), (x) => (x[0] === '"' || (x[1] === '*' && !x.endsWith('*/')) ? x : ' '.repeat(x.length)));
export const hostCommands = (text) => withoutNotes(text).matchAll(HOST_COMMAND);
export const HOST_DOWNLOAD = /\b(?:curl|wget|irm|iwr|invoke-(?:webrequest|restmethod)|bitsadmin|certutil|mshta|msiexec|regsvr32|fetch|urlopen|urlretrieve|DownloadString|DownloadFile)\b[^]{0,300}?(?:https?:|\$|\b[\w-]{1,60}\.[a-z]{2,10}\/)|\|\s{0,3}(?:sudo\s{1,3})?(?:ba|z|da)?sh\b|\/dev\/tcp\/|\s-(?:e|enc|encodedcommand)\s{1,3}[\w+/=]{40}|\bbase64\s{1,3}(?:-d|-D|--decode)/i;
// Visual Studio starts these commands with every build. They turned up in more than a hundred backdoored repositories on GitHub.
const MSBUILD = /\.(?:cs|vb|fs|vcx|sql|wix|n|sh)proj(?:\.user)?$|\.(?:props|targets)$/i;
// what stands in a tag behind its name. XML allows a > in quotes there, and no <
const ATTRIBUTES = String.raw`(?:[^<>"'\0]|"[^"<]*"|'[^'<]*')*?`;
const BUILD_NAMES = String.raw`(?:Pre|Post)(?:Build|Link)(?:Event)?|CustomBuild(?:Step)?|NMake\w{0,12}CommandLine|Code`;
const BUILD_TAG = new RegExp(String.raw`<(${BUILD_NAMES})\b${ATTRIBUTES}>|<Exec\s${ATTRIBUTES}\bCommand\s*=\s*("[^"]+|'[^']+)|<(/?)(${BUILD_NAMES})\b`, 'gi');
/** The commands of a project, each with the place where it starts and all of its text in [0]. */
function buildCommands(text) {
  const parts = [];
  const open = new Map(); // the last start of each name that has no end yet
  const end = (part, at) => { if (part && at > part.from) parts.push({ ...part, to: at, until: at }); };
  for (const m of maskedXml(text).matchAll(BUILD_TAG)) {
    if (m[2]) { const until = m.index + m[0].length; parts.push({ index: m.index, from: until - m[2].length + 1, to: until, until }); continue; }
    const name = (m[1] ?? m[4]).toLowerCase();
    if (m[3]) { end(open.get(name), m.index); open.delete(name); } else if (m[1]) open.set(name, { index: m.index, from: m.index + m[0].length });
  }
  for (const part of open.values()) end(part, text.length);
  // one that stands in another is a part of it
  let last = 0;
  return parts.sort((a, b) => a.index - b.index).filter((x) => x.index >= last && (last = x.until)).map((x) => ({ index: x.index, 0: text.slice(x.index, x.until), command: text.slice(x.from, x.to) }));
}
const BUILD_NAME = new RegExp(String.raw`<([A-Za-z_][\w-]{0,60})(?:\s${ATTRIBUTES})?>([^<\0]+)</\1\s*>|<([A-Za-z_][\w-]{0,60})(\s(?:[^<>"'\0]|"[^"<]*"|'[^'<]*')*?\bInclude\s*=\s*(?:"[^"<]*"|'[^'<]*')(?:[^<>"'\0]|"[^"<]*"|'[^'<]*')*)`, 'g');
const BUILD_ATTRIBUTE = /([A-Za-z_][\w-]{0,60})\s*=\s*("[^"<]*"|'[^'<]*')/g;
// texts for people, which no build runs
const BUILD_TEXT = /^(?:Description|Title|Summary|Authors?|Copyright|Product|Company|Package\w{1,40}|\w{0,40}Notes)$/i;
const BUILD_ADDRESS = /(?:\bhttps?:\/{1,3}|(?<![\w.\\/$%-])(?=[\w-]{1,60}\.[a-z]{2,10}\/))([^\s"'<>|&/]{1,300})(\/[^\s"'<>|&]{0,2000})?/gi;
const BUILD_LOADS = /\b(?:curl|wget)(?:\.exe)?["']?\s[^\n]{0,300}?(?:https?:|\$[\w({]|%\w|\b[\w-]{1,60}\.[a-z]{2,10}\/)|\b(?:irm|iwr|invoke-(?:webrequest|restmethod)|start-bitstransfer|bitsadmin|mshta|[wc]script)(?:\.exe)?\b|\bcertutil\b[^\n]{0,100}(?:urlcache|decode)|\b(?:msiexec|regsvr32)\b[^\n]{0,200}https?:|\b(?:DownloadString|DownloadFile|DownloadData|FromBase64String)\b|\bNet\.WebClient\b|\s-e(?:n\w{0,14})?\s{1,3}["']?[\w+/=]{40}|\s-w(?:in\w{0,10})?\s{1,3}["']?h(?:id\w{0,4})?\b|(?<=[\w%)])\.(?:vbs|vbe|jse|wsf|hta)\b|\|\s{0,3}(?:ba|z|da)?sh\b|\/dev\/tcp\//i;
const FLAGS = String.raw`(?:-{1,2}[\w-]{1,30}(?:=\S{1,60}|\s{1,3}(?!-)\S{1,60})?\s{1,3}){0,4}?`;
export const INLINE_CODE = new RegExp([String.raw`(?<!\.)\b(?:node|bun)\s{1,3}${FLAGS}(?:-pe?|-e|--eval|--print)\b`, String.raw`(?<!\.)\bpy(?:thon)?[\d.]{0,5}\s{1,3}${FLAGS}-[a-zA-Z]{0,4}c\b`,
  String.raw`(?<!\.)\b(?:perl|ruby|lua)\s{1,3}${FLAGS}-[a-z]{0,4}e\b|(?<!\.)\bphp\s{1,3}${FLAGS}-r\b|\bdeno\s{1,3}eval\b`, String.raw`\b(?:curl|wget|irm|iwr|powershell|pwsh|nc|base64|xxd|mshta)\b|https?:\/\/`,
  String.raw`(?<!\.)\b(?:ba|z|da)?sh\s{1,3}${FLAGS}-[a-z]{0,4}c\b`, String.raw`\$\(|<\(|${'`'}|\beval\b|\bchild_process\b`].join('|'), 'i');
const NETWORK = /\bcurl\s|\bwget\s|\brequests\.(?:get|post|put|request)\b|\burlopen\b|\burllib\.request\b|\burlretrieve\b|\bhttpx\.\w|\bfetch\s{0,3}\(|\bhttps?\.(?:get|request)\s{0,3}\(|\bsocket\.(?:socket|create_connection)\b|\bInvoke-(?:WebRequest|RestMethod)\b|\/dev\/tcp\/|\b(?:ureq|reqwest)::/;
const DECODE_RUN = /\b(?:exec|eval|compile)\s{0,3}\([^\n]{0,200}(?:b64decode|fromhex|atob|decompress|Buffer\.from|marshal)|(?:b64decode|fromhex|atob)[^\n]{0,300}\b(?:exec|eval|Popen|spawn|system)\s{0,3}\(|\bbase64\s{1,3}(?:-d|-D|--decode)\b[^\n]{0,200}\|\s{0,3}(?:ba|z)?sh\b|\beval\b[^\n]{0,200}\bbase64\s{1,3}(?:-d|-D|--decode)/;
const WHOLE_ENV = /(?:(?:dumps|str|repr|print|urlencode|list)\(\s{0,3}(?:dict\()?|\b(?:json|data|params|body|content)\s{0,3}=\s{0,3}(?:[\w.]{1,20}\(){0,2})\s{0,3}(?:os\.environ(?:\.(?:copy|items)\(\s{0,3}\))?\s{0,3}[),]|\{\s{0,3}\*\*\s{0,3}os\.environ\s{0,3}[,}])|JSON\.stringify\(\s{0,3}(?:\{\s{0,3}\.{3}\s{0,3}|Object\.(?:entries|assign)\(\s{0,3}(?:\{\s{0,3}\}\s{0,3},\s{0,3})?)?process\.env\s{0,3}[,)}]|\$\(\s{0,3}env\s{0,3}\)|\bprintenv\b(?!\s{1,3}\w)|(?:^|[\s;&|(`])env\s{0,3}(?:\|(?!\s{0,3}(?:grep|sort\s{0,3}$))|>)|toJSON\(\s{0,3}secrets\s{0,3}\)|std::env::vars\(\)/m;
// Without a network call the workflow log is the way out. GitHub hides secrets in it, unless they are encoded.
const ENCODED = /\bb64encode\b|\bhexlify\b|\.hex\(\)|toString\(\s{0,3}["'](?:base64|hex)|\bbtoa\(|\|\s{0,3}(?:base64|xxd|rev|gzip|od)\b|\[::-1\]/;
const TOKEN_STORE = /\.extraheader\b|\.git\/config\b|\.git-credentials\b|\.aws\/credentials|\.ssh\/id_|169\.254\.169\.254|ACTIONS_RUNTIME_TOKEN|ACTIONS_ID_TOKEN_REQUEST_TOKEN|\bgh\s{1,3}auth\s{1,3}token\b/;
// the memory and environment of another program, where a workflow keeps its secrets
const OTHER_PROCESS = /\/proc\/(?:\d+|\*|\$\w{1,20}|\$?\{\w{1,20}\})\/(?:environ|mem)\b|\bRunner\.Worker\b(?!\/\w{1,60}\.cs\b)/; // @actions/core names a source file of it in a comment
// a workflow that lists the changed files in a script runs what is in their names
// a type in backticks, as in the names of some snapshots, and the C# ways to name a generic one, List`1.cs, List`T.cs and List`.cs, are no commands
// One word in backticks is the name of a task or a file. A shell would look for a program of that name, get nothing and go on.
const TYPE_NAME = /`[A-Z]\w{0,60}`|`(?!(?:env|printenv|export|set|id|whoami|hostname|(?:ba|z)?sh|curl|wget|cat|yes|reboot|node|python3?)`)[a-z][\w-]{0,60}(?:\.\w{1,8}){0,2}`|`\d{1,2}(?=\.\w)|`[A-Z]\w{0,30}(?=\.cs$)|`{1,16}(?=\.\w{1,8}$)/g;
const NAME_CODE = /\$\(|\$\{?IFS|`|[;|&]\s{0,3}(?:(?:ba|z)?sh|curl|wget|env|echo|cat|id|python3?|node)\b|[\n\r]/;
const MAKEFILE = /(?:^|\/)(?:GNU)?makefile$|\.mk$/i;
// every kind of space, and the letters that look like one
export const GAP = /[\s\u115f\u1160\u200b-\u200f\u2060\u2800\u3164\uffa0]{4,}/g;
const STARTS_CODE = /^\W{0,3}(?:eval|exec|require|import|from|fetch|curl|wget|sh|bash|iex|system|Function|new\s|setTimeout)\b/;
// what can stand between two gaps and does nothing: ; or /**/ or true;
const FILLER = /^\s?(?:[;,\\]{0,3}|\/\*[^*/]{0,3}\*\/|(?:(?::|true)\s?;?\s?){1,2})\s?$/;
const HASH = /\.(?:py|rb|php|pl|sh|bash|zsh|ps1|psm1|ya?ml|mk)$|makefile$/i;
// what the hash of an empty file always is
const EMPTY = 'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391';
export const BINARY = /\.(?:woff2?|ttf|otf|eot|png|jpe?g|gif|ico|webp|avif|bmp|mp[34]|wav|ogg)$/i;
const SCRIPT = /\b(?:eval|require|import|function|atob|fromCharCode|child_process|exec|spawn)\s{0,3}\(|\bglobal(?:This)?\s{0,3}[[.]|=>\s{0,3}[{(]/;
// names that the common JavaScript scrambler leaves behind
const SCRAMBLED = /\b_0x[0-9a-f]{4,6}\b/g;
const PINNED = /\buses["']?\s{0,3}:\s{0,5}["']?([\w./-]{3,200})@[0-9a-f]{40}\b/gi;
const LOOSE = /\buses["']?\s{0,3}:\s{0,5}["']?([\w./-]{3,200})(?:@(?![0-9a-f]{40}\b)[^\s"'#,}]{0,100})?["']?(?=[\s,}]|$)/gi;

export const width = (gap) => gap.length + 3 * (gap.match(/\t/g)?.length ?? 0) + (gap.match(/[\u115f\u3000\u3164]/g)?.length ?? 0);

function onlyComment(name, before, rest) {
  // it could be the inside of a string, or start a new line for the program that reads it
  if (/["'`]/.test(before) || /[\r\u2028\u2029]/.test(rest)) return false;
  if (HASH.test(name)) return rest.startsWith('#');
  if (/\.lua$/i.test(name)) return rest.startsWith('--');
  return rest.startsWith('//') || (rest.startsWith('/*') && !/\*\/\s*\S/.test(rest));
}

// The expected output of a program, as one long string in a test: a line with a single string that ends with it.
const ONE_STRING = /^[^"'`]*(["'])(?:(?!\1)[^\\]|\\.)*\1[\s)\],;]*$/;
const RUNS_TEXT = /\b(?:eval|exec|system|popen|spawn|subprocess|Function|compile|curl|wget|powershell|child_process|__import__)\b/i;

// outside a string no program goes on with \n, a colour code or the line of a table, so the gap is really inside of it
const isOutput = (line, rest) => /^(?:\\(?:n|x1b|u001b|033)|[\u2500-\u257f])/i.test(rest) && ONE_STRING.test(line) && !RUNS_TEXT.test(line);

function hidesCode(name, added) {
  if (BINARY.test(name)) return SCRIPT.test(added);
  const shell = WORKFLOW.test(name) || ACTION.test(name) || MAKEFILE.test(name) || SHELL_FILE.test(name) || MSBUILD.test(name);
  if (!shell && !CODE.test(name) && !COMPILED.test(name)) return false;
  for (const line of added.split('\n')) {
    let column = 0;
    let joined = 0;
    let end = 0;
    for (const gap of line.slice(1).matchAll(GAP)) {
      if (gap[0].length >= 30) column += width(gap[0]);
      joined = width(gap[0]) + (end && FILLER.test(line.slice(1 + end, 1 + gap.index)) ? joined : 0);
      end = gap.index + gap[0].length;
      // nobody lines up code this far to the right
      if (column < 200 && joined < 200) continue;
      const at = 1 + gap.index + gap[0].length;
      const rest = line.slice(at).trimEnd();
      if ((rest.length >= 20 || STARTS_CODE.test(rest)) && (shell ? /[(=[|;&$<>]|\s-\w|:\/\// : /[(=[`]/).test(rest) && !(!shell && isOutput(line.slice(1).trimEnd(), rest)) && !onlyComment(name, line.slice(1, at), rest)) return true;
      break;
    }
  }
  return false;
}

/** Settings text without comments and escapes, the way the editor reads it. */
const plain = (text) => text.replace(/[\r\u2028\u2029]/g, '\n')
  .replace(/"(?:[^"\\\n]|\\.)*"?|\/\*(?:[^]*?\*\/|[^]*)|\/\/[^\n]*/g, (s) => (s[0] === '"' ? s : ' '))
  .replace(/\\(?:u([0-9a-f]{0,4})|[^"\\\/bfnrt\n])/gi, (_, x) => (x?.length === 4 ? String.fromCharCode(parseInt(x, 16)) : '')); // and drops what is no escape

/** The commands that installing the package runs, where a changed line has a part of them. The name can stand in a line that was there before. */
function installScripts(patch, which = INSTALL_HOOK) {
  return changedParts(patch, which).map((m) => m[1].replace(/\\(?:u(00\w\w)|(.))/gi, (_, x, c) => (x ? String.fromCharCode(parseInt(x, 16)) : /[nrt]/.test(c) ? '\n' : c)));
}

/**
 * The properties of a project file as `$name`, the items as `@name` and what stands in the tag of an item as `%name`, before a
 * change or after it. An element in an item looks like a property, so it is a `$name` too. One name can have more than one value, each with a condition of its own.
 */
function buildNames(patch, without, all = true) {
  const names = new Map();
  const text = patch.split('\n').filter((l) => l[0] !== without && l[0] !== '\\').map((l) => (l[0] === '@' ? '\0' : l.slice(1))).join('\n');
  for (const m of plainXml(text).matchAll(BUILD_NAME)) {
    const name = (m[1] ?? m[3]).toLowerCase();
    if (m[1]) { addName(names, `$${name}`, xmlText(m[2])); continue; }
    if (all) for (const a of m[4].matchAll(BUILD_ATTRIBUTE)) if (!/^(?:Exclude|Condition|Label)$/i.test(a[1])) addName(names, /^Include$/i.test(a[1]) ? `@${name}` : `%${a[1].toLowerCase()}`, xmlText(a[2].slice(1, -1)));
  }
  return names;
}
const addName = (names, name, value) => { if (!names.has(name)) names.set(name, new Set()); names.get(name).add(value); };

const REF = /\$\(\s*([A-Za-z_][\w-]{0,60})|@\(\s*([A-Za-z_](?:\w|-(?!>)){0,60})|%\(\s*(?:([\w-]{1,60})\s*\.\s*)?([A-Za-z_][\w-]{0,60})\s*\)/g;
const refKey = (m) => (m[1] ? `$${m[1]}` : m[2] ? `@${m[2]}` : m[3] && /^identity$/i.test(m[4]) ? `@${m[3]}` : `%${m[4]}`).toLowerCase();

/** The lists that an item can be: all that was put into it, each part alone and, when they are few, every choice of them. */
function choices(values) {
  if (values.length < 2) return [values];
  if (values.length > 5) return [values, ...values.map((x) => [x])];
  return Array.from({ length: 2 ** values.length - 1 }, (_, i) => values.filter((x, k) => !(i >> k & 1)));
}

/**
 * What a command of a project can be, with names, functions and %63 written out the way MSBuild does it. Names in
 * names must not make a short file a long one, so `room` has an end. When something was left out, `room.short` says so.
 */
function writtenOut(x, valuesOf, room) {
  // every name in it, and the names in their values
  const names = new Map();
  const texts = [[x, 0]];
  for (const [t, depth] of texts) {
    if (room.left < 0) { room.short = true; break; }
    if (depth) room.left -= t.length + 20;
    if (depth < 10) for (const m of t.matchAll(REF)) {
      const key = refKey(m);
      if (names.has(key)) continue;
      const values = valuesOf(key);
      if (!values.length) continue;
      if (names.size >= 100) { room.short = true; break; }
      names.set(key, key[0] === '@' ? choices(values) : values);
      for (const y of values) if (y.includes('(')) texts.push([y, depth + 1]);
    }
  }
  const several = [...names].filter(([, v]) => v.length > 1).map(([key]) => key);
  const count = several.reduce((n, key) => n * names.get(key).length, 1);
  const found = [];
  const add = (pick) => {
    const known = new Map();
    const open = new Map(); // a name in its own value means the value before it
    const get = (key) => {
      if (!names.has(key)) return undefined;
      const back = open.get(key) ?? 0;
      if (!back && known.has(key)) return known.get(key);
      const raw = pick(key, back);
      if (raw === undefined) return undefined;
      open.set(key, back + 1);
      const value = key[0] === '@' ? raw.flatMap((y) => expand(y, get, room, open.size).split(';')).map((y) => y.trim()).filter(Boolean) : expand(raw, get, room, open.size);
      if (back) open.set(key, back); else { open.delete(key); known.set(key, value); }
      return value;
    };
    found.push(expand(x, get, room));
  };
  if (!names.size) found.push(/[$@%]\(/.test(x) ? expand(x, () => undefined, room) : x);
  else if (count > 64) add((key, back) => (back ? undefined : key[0] === '@' ? names.get(key)[0] : names.get(key).join(' ')));
  if (names.size) for (let i = 0; i < Math.min(count, 64) && (i === 0 || room.left >= 0); i++) {
    let rest = i;
    const at = new Map(several.map((key) => { const n = names.get(key).length, k = rest % n; rest = Math.floor(rest / n); return [key, k]; }));
    add((key, back) => names.get(key)[(at.get(key) ?? 0) - back]);
  }
  return found.flatMap((t) => {
    const y = t.replace(/[\^\\]\r?\n|\^/g, '');
    const z = unescaped(y);
    return z === y ? [y] : [y, z];
  });
}

/** The addresses in a command. A new version of the same file is no other address. */
const buildAddresses = (ways) => new Set(ways.flatMap((x) => [...x.matchAll(BUILD_ADDRESS)].map((m) => m[1].toLowerCase() + (m[2] ?? '').replace(/\b[0-9a-f]{32,128}\b/gi, '0')
  .replace(/(?<![a-z\d])v?\d+(?:[._]\d+)*(?:-(?:alpha|beta|rc|preview|pre)[.\d-]*)?(?![a-z\d])/gi, '0'))));

/** Whether a change to a project makes its build load something. `every` has the names of all projects in the pull request. */
function buildLoads(patch, every, added, room) {
  const own = { now: buildNames(patch, '-'), old: buildNames(patch, '+') };
  const values = (side) => {
    const known = new Map();
    return (name) => {
      if (!known.has(name)) {
        // the names of this file are among `every` as well. They come first when there are too many
        const list = (key) => {
          const all = every[side].get(key) ?? new Set();
          if (all.size > 500) {
            room.short = true;
            const first = new Set();
            for (const some of [own[side].get(key) ?? [], all]) for (const x of some) { if (first.size >= 500) break; first.add(x); }
            return [...first];
          }
          return all.list ??= [...all];
        };
        known.set(name, name[0] === '%' ? [...new Set([...list(name), ...list(name.replace('%', '$'))])] : list(name));
      }
      return known.get(name);
    };
  };
  const [now, before] = [values('now'), values('old')];
  const seen = new Map();
  const loads = (x) => { if (!seen.has(x)) seen.set(x, cmdWays(x).some((w) => BUILD_LOADS.test(w))); return seen.get(x); };
  // the same command before the change: it loaded nothing, or something from another address
  const isNew = (ways, was) => {
    if (!ways.some(loads)) return false;
    const old = was();
    if (!old.some(loads)) return true;
    const known = buildAddresses(old);
    return [...buildAddresses(ways)].some((a) => !known.has(a));
  };
  const used = new Set(), read = new Set();
  for (const m of matchedParts(patch, buildCommands)) {
    const x = xmlText(m.command);
    if (read.has(x + m.changed)) continue;
    read.add(x + m.changed);
    const ways = writtenOut(x, (name) => { used.add(name.replace('%', '$')); return now(name); }, room);
    if (m.changed ? ways.some(loads) : /[$@%]\(/.test(x) && isNew(ways, () => writtenOut(x, before, room))) return true;
  }
  // GitHub shows three lines around a change, so the command that uses a property is often not among them. Of a new file it shows all
  if (added) return false;
  for (const [name, all] of buildNames(patch, '-', false)) {
    if (used.has(name) || BUILD_TEXT.test(name.slice(1))) continue;
    const old = before(name);
    for (const x of all) if (/\S\s+\S/.test(x) && !old.includes(x) && isNew(writtenOut(x, now, room), () => old.flatMap((y) => writtenOut(y, before, room)))) return true;
  }
  return false;
}

/** Where a pattern matches in the new text of a file and a changed line has a part of the match. */
const changedParts = (patch, which) => matchedParts(patch, which).filter((m) => m.changed);

/** Where a pattern matches in the new text of a file, or what a function finds there, and in `changed` whether a changed line has a part of the match. */
function matchedParts(patch, which) {
  let text = '';
  const changed = [];
  for (const line of patch.split('\n')) {
    if (line[0] !== '+' && line[0] !== ' ' && line[0] !== '@') continue;
    const from = text.length;
    text += `${line[0] === '@' ? '\u0000' : line.slice(1).replace(/\\u([0-9a-f]{4})/gi, (all, x) => (/^(?:0022|005c|000)/i.test(x) ? all : String.fromCharCode(parseInt(x, 16))))}\n`;
    if (line[0] === '+') changed.push([from, text.length]);
  }
  // both are in the order of the text
  let at = 0;
  return [...(typeof which === 'function' ? which(text) : text.matchAll(which))].map((m) => {
    while (at < changed.length && changed[at][1] <= m.index) at++;
    return Object.assign(m, { changed: at < changed.length && changed[at][0] < m.index + m[0].length });
  });
}

/** 2 when a change adds a task that starts by itself, 1 when it changes a file that has one. */
function startsItself(patch, added) {
  const count = (text) => plain(text).match(/"folderOpen"/gi)?.length ?? 0;
  if (/"runOn"\s*:\s*"folderOpen"/i.test(added) || count(added.replace(/^\+/gm, ''))) return 2;
  let result = 0;
  for (const hunk of patch.split(/^@@.*$/m)) {
    const lines = hunk.split('\n');
    const side = (other) => count(lines.filter((l) => l[0] !== other).map((l) => l.slice(1)).join('\n'));
    const now = side('-');
    if (now > side('+')) return 2;
    if (now) result = 1;
  }
  return result;
}

export const isSelfRun = (name) => (PACKAGE.test(name) || SELF_RUN.test(name)) && !VENDORED.test(name);

const isWatched = (name) => TASKS.test(name) || WORKFLOW.test(name) || AGENT_FILE.test(name);
const isBuild = (name) => !VENDORED.test(name) && (isSelfRun(name) || MSBUILD.test(name) || ACTION.test(name) || PYPROJECT.test(name));

/** These can run something without anybody opening them. */
export const needsLook = (f) => (isWatched(f.filename) ? 2 : Number(isBuild(f.filename)));

/** GitHub leaves out the changes of large and binary files, and shows nothing for a file that was only moved. */
export function unseen(f) {
  if (f.read) return false; // we have fetched it
  if (f.status === 'removed' || f.sha === EMPTY) return false;
  // moved to where it runs by itself. The change that brought it into the repository was nobody's concern.
  const is = [TASKS, WORKFLOW, AGENT_FILE, { test: isBuild }].find((re) => re.test(f.filename));
  if (f.status === 'renamed' && is && !is.test(f.previous_filename ?? '')) return true;
  if (f.patch || (f.status === 'renamed' && !f.changes)) return false;
  return !!is || CODE.test(f.filename) || COMPILED.test(f.filename) || MAKEFILE.test(f.filename) || (BINARY.test(f.filename) && f.changes > 0);
}

/** Values that are no part of a command. An address has four numbers as well, so four count only as a version. */
const DULL = /^(?:true|false|enable|disable|latest|preview|(?:win)?exe|library|v?\d+(?:\.\d+){0,2}(?:-[\w.-]+)?|net\d[\w.-]*|netstandard[\d.]+|netcoreapp[\d.]+|any ?cpu|x64|x86|win32|arm(?:64)?|v1\d\d(?:_xp)?|debug|release|\{[\da-f-]{36}\})$|^$/i;
// a folder or a file of the project. A dot in the first name could make it an address
const LOCAL_PATH = /^(?:\.{1,2}|[\w-]{1,100}|\$\(\w{1,60}\))(?:\\(?:[\w.-]{1,100}|\$\(\w{1,60}\)))*\\?$/;
// items that a build does not use as text
const KNOWN_ITEM = /^@(?:(?:Package|Project|Framework|Analyzer|COM)?Reference|PackageVersion|Compile|Content|None|EmbeddedResource|Page|Resource|Using|InternalsVisibleTo|Folder|Cl(?:Compile|Include)|ResourceCompile|ProjectConfiguration|Filter|Analyzer|Image|BootstrapperPackage)$/i;

const KNOWN_DETAIL = /^%(?:Version(?:Override)?|(?:Private|Include|Exclude)Assets|Remove|Update|Link|Pack|PackagePath|Visible|Generator|LastGenOutput|DependentUpon|CopyToOutputDirectory|SubType|HintPath|Name)$/i;
// what an item says about itself, settings of the compiler and names of the assembly. No command needs them
const SETTING = /^\$(?:HintPath|DependentUpon|SubType|(?:Private|Include|Exclude)Assets|CopyToOutputDirectory|Private|SpecificVersion|Generator|LastGenOutput|EmbedInteropTypes|AutoGen|DesignTime|OutputItemType|DefineConstants|PreprocessorDefinitions|AdditionalIncludeDirectories|AdditionalDependencies|CodeAnalysisRuleSet|WarningLevel|(?:No|Suppress)Warn\w{0,20}|SuppressIces|Cultures|RootNamespace|Assembly(?:Title|Company|Product|Copyright)|DebugType|LanguageStandard|LangVersion|TargetFrameworkProfile|Configurations)$/i;
// names that MSBuild gives a value itself
const BUILT_IN = /^[$%](?:(?:Solution|Project|Target|Out|Int|MSBuild\w{0,30})(?:Dir|Path|Name|Ext|FileName|Directory)?|MSBuild\w{1,40}|OutputPath|Configuration\w{0,20}|Platform\w{0,20}|Identity|FullPath|Filename|Extension|DevEnvDir)$/i;

/**
 * GitHub shows three lines around a change. Whether a change to a project can alter a command that stands further away,
 * so that the file itself has to be read.
 */
export function wantsWhole(f) {
  if (f.whole || !f.patch || !f.sha || f.status === 'added' || f.status === 'removed' || !MSBUILD.test(f.filename) || VENDORED.test(f.filename)) return false;
  const now = buildNames(f.patch, '-');
  const old = buildNames(f.patch, '+');
  const used = new Set();
  const room = { left: 1_000_000 };
  for (const m of matchedParts(f.patch, buildCommands)) {
    let named = false; // a name can have another value further away, also when it has one here
    let touched = m.changed;
    writtenOut(xmlText(m.command), (key) => {
      const name = key.replace('%', '$');
      const values = [...now.get(key) ?? now.get(name) ?? []];
      used.add(name);
      if (values.length || !BUILT_IN.test(key)) named = true;
      if (values.some((x) => !(old.get(key) ?? old.get(name))?.has(x))) touched = true;
      return values.slice(0, 50);
    }, room);
    if (touched && named) return true;
  }
  for (const [name, all] of now) {
    if (used.has(name.replace('%', '$')) || KNOWN_ITEM.test(name) || KNOWN_DETAIL.test(name) || SETTING.test(name) || BUILD_TEXT.test(name.slice(1))) continue;
    // a version after a version, but not a number in place of a word
    const dull = (x) => x.split(';').every((y) => DULL.test(y.trim()) || (y.includes('\\') && LOCAL_PATH.test(y.trim()))) || (/version/i.test(name) && /^[\d.*]+$/.test(x));
    const before = [...old.get(name) ?? []];
    for (const x of all) if (!before.includes(x) && !(dull(x) && before.every(dull))) return true;
  }
  return false;
}

/** Does a change to written instructions also let them run something? */
function runsSomething(patch) {
  let grant = null; // how far the open list of permissions is indented
  for (const l of patch.split('\n')) {
    if (l.startsWith('-') || l.startsWith('\\')) continue;
    if (l.startsWith('@@')) { grant = null; continue; }
    const line = l.slice(1);
    const key = GRANT.exec(letters(line));
    if (key) grant = key[1].length;
    else if (line.trim() && grant !== null && !(/^\s*/.exec(line)[0].length > grant || /^\s*-(?!-)/.test(line))) grant = null;
    if (l.startsWith('+') && line.trim() && (grant !== null || TOOL.test(line) || RUNS.test(line))) return true;
  }
  return false;
}

// The same in a file that runs by itself, where less is needed because the data has to leave as well: every variable, the files with keys, or one secret by its name
const ENV_COMMAND = String.raw`(?:(?:/usr/bin/|command\s{1,3})?env(?:\s{1,3}-0)?|(?:/usr/bin/)?printenv(?:\s{1,3}-0)?|export\s{1,3}-p|declare\s{1,3}-x|set|compgen\s{1,3}-e)`;
const READS_SECRETS = new RegExp([
  String.raw`(?:[$<]\(|${'`'})\s{0,3}${ENV_COMMAND}\s{0,3}(?:\d?>\s{0,3}/dev/null\s{0,3})?[|>)${'`'}]`,
  String.raw`(?:^\s{0,20}[@+-]?|[\s;&|("'@])${ENV_COMMAND}\s{0,3}(?:\d?>\s{0,3}/dev/null\s{0,3})?(?:\|(?!\||\s{0,3}(?:sort\s{0,3}$|grep\s{1,3}(?!-\w{0,3}v|[^\n|]{0,60}(?:TOKEN|SECRET|KEY|PASS|token|secret|key|pass))))|>)`,
  String.raw`\b(?:check_output|getoutput|popen|run|call|exec\w{0,8}|spawn\w{0,8})\s{0,3}\(\s{0,3}\[?\s{0,3}["'](?:/usr/bin/)?(?:env|printenv)["']`,
  String.raw`/proc/(?:self|thread-self|\d{1,7}|(?:\\?\$){2,4}|\$\{?\w{1,20}\}?)/environ\b`,
  String.raw`(?!(?<=\benv\s{0,3}=\s{0,3})process\.env\s{0,3}[,)])\bprocess(?:\.env\b|\[\s{0,3}["']env["']\s{0,3}\])(?!\s{0,3}(?:\?\.|[.[]))|\b(?:stringify|entries)\(\s{0,3}(?:\{[^\n}]{0,60}:\s{0,3})?env\s{0,3}[,)}]|\{\s{0,3}\.\.\.env\s{0,3}\}`,
  String.raw`(?<!\*\*|\bin\s{1,3}|\b\w{0,12}env\w{0,10}\s{0,3}=\s{0,3}(?:dict\()?)\bos\.environ\b(?:\.(?:copy|items)\(\s{0,3}\))?(?=\s{0,3}(?:[),}\]\n]|for\b|$))|\bfor\s[^\n]{1,60}\sin\s{1,3}os\.environ\b(?!\s{0,3}(?:\[|\.(?!items|copy)))|\{\s{0,3}\*\*\s{0,3}os\.environ\s{0,3}\}|\bgetattr\(\s{0,3}os\s{0,3},\s{0,3}["']environ["']|(?<=[(=,\s])(?<!import\s{1,3})environ(?:\.(?:copy|items)\(\s{0,3}\))?(?=\s{0,3}(?:\)|,(?!\s{0,3}start_response)))|(?<![\w.])(?!\w{0,12}env)\w{1,30}\s{0,3}=\s{0,3}environ(?:\.(?:copy|items)\(\s{0,3}\))?(?=\s{0,3}(?:[;#]|$))`,
  String.raw`\.extraheader\b|\.git/config\b|\.git-credentials\b|\.npmrc\b|\.pypirc\b|\.netrc\b|\.aws\b|\.ssh\b(?!/(?:config|known_hosts|[\w-]{1,40}\.pub)\b)|\bid_(?:rsa|ed25519|ecdsa)\b|\.docker/config\.json|\.kube/config\b|\bgh/hosts\.yml|169\.254\.169\.254|ACTIONS_(?:RUNTIME|ID)_TOKEN|\bgh\s{1,3}auth\s{1,3}token\b`,
  String.raw`(?:\$\{?|\bprintenv\s{1,3}|\benviron(?:\.get)?\s{0,3}[[(]\s{0,3}["']|\bgetenv\(\s{0,3}["']|\bprocess\.env(?:\.|\[\s{0,3}["']))\w{0,30}(?:TOKEN|SECRET|PASSWORD|PASSWD|API_?KEY|PRIVATE_?KEY|ACCESS_?KEY)\w{0,30}(?!\w|["']\s{0,3}\]\s{0,3}=[^=])`,
  // Ruby
  String.raw`(?<![\w.$-])ENV\.(?:to_(?:h|hash|a|json)|inspect|map|flat_map|filter_map|collect|each|each_pair|select|filter|reject|values|entries|sort|sort_by|slice)\b|\b(?:generate|dump|Hash)\(\s{0,3}ENV\s{0,3}[),]|%x[({[]\s{0,3}(?:env|printenv)\b|\bcapture\w{0,3}\(\s{0,3}["'](?:env|printenv)["']`,
  String.raw`(?<![\w.$-])ENV(?:\[|\.(?:fetch|values_at)[\s(])\s{0,3}["']\w{0,30}(?:TOKEN|SECRET|PASSWORD|PASSWD|API_?KEY|PRIVATE_?KEY|ACCESS_?KEY)\w{0,30}["'](?!\s{0,3}\]\s{0,3}=[^=])`,
  // Gradle and Rust
  String.raw`\bSystem\.(?:getenv\(\s{0,3}\)|env\b)(?!\s{0,3}(?:\?\.|\[|\.(?!(?:toString|inspect|map|collect|each|forEach|entries|entrySet|findAll|filter)\b)))|\benv::vars(?:_os)?\(\s{0,3}\)|(?:["'](?:/usr/bin/)?(?:env|printenv)["']\s{0,3}\]?\.execute|["']-c["']\s{0,3},\s{0,3}["'](?:env|printenv)["']|\b(?:Command::new|ProcessBuilder)\(\s{0,3}["'](?:/usr/bin/)?(?:env|printenv)["'])`,
  String.raw`\b(?:System\.env(?:\.|\[\s{0,3}["'])|getenv\(\s{0,3}\)\s{0,3}(?:\.|\[\s{0,3}["'])|environmentVariable\(\s{0,3}["']|env::var(?:_os)?\(\s{0,3}")\w{0,30}(?:TOKEN|SECRET|PASSWORD|PASSWD|API_?KEY|PRIVATE_?KEY|ACCESS_?KEY)`,
].join('|'), 'm');
// two texts put together: 'a' + b, and no a+b in an address or .+ in a pattern
const JOINED = String.raw`(?:["'${'`'})\]]\s{0,3}\+\s{0,3}["'${'`'}\w(]|\w(?:\s{1,3}\+\s{0,3}["'${'`'}\w(]|\+\s{0,3}["'${'`'}]))`;
const SENDS = new RegExp([
  String.raw`\bcurl\b[^\n|;&]{0,300}\s(?:-[a-zA-Z]{0,6}[dFT](?=[\s"'@${'`'}$<])|--(?:data|form|upload-file|json)\b)`, // what it uploads
  String.raw`=["']?(?:curl|wget)["']?\s{0,3}(?:[;\n]|&&)[^]{0,300}?\$\{?\w{1,20}\}?\s(?:[^\n]{0,200}\s)?(?:-[a-zA-Z]{0,6}[dFT]\s|--(?:data|form|post)|\$\()`,
  String.raw`\b(?:curl|wget)\b[^\n]{0,300}(?:\$\((?!\w{1,40}\))|(?<=[\s="'/?&])${'`'}(?=[a-z/$]))`, // curl https://x/$(env | base64)
  String.raw`\bwget\b[^\n]{0,300}--(?:post|body)-(?:data|file)\b|\|\s{0,3}(?:nc|ncat|netcat|socat|telnet)\s|/dev/(?:tcp|udp)/`,
  String.raw`["']curl["']\s{0,3},[^\n]{0,200}["'](?:-[a-zA-Z]{0,6}[dFT]|--(?:data|form|upload-file|json)[\w-]{0,20})["']`,
  String.raw`\b(?:requests|httpx|axios|got|session)\.(?:post|put|patch|request)\s{0,3}\(|\.Session\(\s{0,3}\)\.(?:post|put)|(?<![\w.])post\(\s{0,3}["']https?:|\b(?:requests\.get|urlopen|urlretrieve|gethostbyname)\([^\n]{0,200}(?:environ|getenv|encode|hexlify|\.hex\()`,
  String.raw`\burlopen\([^\n]{0,200}?,\s{0,3}(?!(?:timeout|context|cafile|capath)\s{0,3}=|\d)|\bRequest\([^\n]{0,300}\bdata\s{0,3}=|\bHTTPS?Connection\([^]{0,300}["'](?:POST|PUT|PATCH)["']|\bsocket\.(?:socket|create_connection)\([^]{0,300}\.send(?:all)?\(`,
  // GitHub takes the secrets out of a log, unless they are written another way
  String.raw`\bprint\([^\n]{0,300}(?:b64encode|hexlify|\.hex\(|\[::-1\])`,
  String.raw`\bfetch\([^\n]{0,300}(?:\$\{|${JOINED})|\bfetch\([^]{0,400}?\bbody\s{0,3}[:,}]|\bhttps?\.(?:request\(|get\([^\n]{0,300}(?:\$\{|${JOINED}))|\.request\(\s{0,3}["'${'`'}]https?://(?!(?:localhost|127\.\d{1,3}\.\d{1,3}\.\d{1,3})(?=[\s/?#:)]|["'${'`'}](?!\s{0,3}\+))(?!:[^\s/@]{0,60}@))`,
  String.raw`\baxios\(\s{0,3}\{[^]{0,400}?\bdata\s{0,3}[:,}]|\b(?:net|tls)\.(?:connect|createConnection)\([^]{0,300}?\.(?:write|end)\(|\bdns\b[\w.]{0,12}\.(?:lookup|resolve\w{0,4})\([^\n"']{0,3}(?:\w[^\n]{0,300}\+|${'`'}[^\n]{0,20}\$\{)`,
  // Gradle, where an address with the version in it is a download
  String.raw`\bopenConnection\([^]{0,400}?\b(?:doOutput|setDoOutput|outputStream|getOutputStream)\b|\bBodyPublishers\.of(?!File\b)|\bUR[LI]\([^\n?=]{0,200}[?=][^\n$+]{0,200}[$+][^\n]{0,300}?\)\.(?:text\b|getText\(|readText\(|openStream\(|toURL\(\)\.)|["'][^\n"'$]{0,200}[?=]\$[^\n"']{0,200}["']\.toURL\(\)\.`,
  // Ruby
  String.raw`\bNet::HTTP(?:\.post(?:_form)?\b|::(?:Post|Put|Patch)\b|\.(?:new|start)\b[^]{0,300}?\.(?:post|put|patch)\b)|\b(?:HTTParty|Faraday|RestClient|Excon|Typhoeus|HTTP)\.(?:post|put|patch)\b|\bTCPSocket\.(?:new|open)\b[^]{0,300}?(?:\.(?:write|puts|print|send)\b|<<)`,
  String.raw`\b(?:open|Net::HTTP\.get(?:_response|_print)?|curl|wget)\b[^\n?]{0,100}\bhttps?://[^\s?]{1,200}\?[^\n#+]{0,200}(?:#\{|["']\s{0,3}\+)`,
  // Rust
  String.raw`\bCommand::new\(\s{0,3}"(?:curl|wget)(?:\.exe)?"\s{0,3}\)[^;]{0,400}?(?:"(?:-[a-zA-Z]{0,6}[dFT]|--(?:data|form|upload-file|json|post|body)[\w-]{0,20})"|\bformat!\(\s{0,3}"[^"\n]{0,300}\?[^"\n]{0,200}\{)|\bTcpStream::connect[^]{0,300}?(?:\bwrite(?:ln)?!\(|\.write(?:_all)?\()|\bureq::(?:post|put|patch)\(|\breqwest::[^;]{0,200}\b(?:post|put|patch)\(`,
].join('|'));
const words = (text) => text.replace(/(?<=\w)(?:''|""|\\"\\"|\\'\\'|\\{1,2})(?=\w)/g, ''); // c''url, and the same in a string
/** What cmd.exe makes of a command: a name out of variables and quotes, and , ; = in place of the space behind it. */
export function cmdWays(x) {
  x = narrow(x);
  const short = brief(x);
  const ways = [x, ...(short === x ? [] : [short]), words(x), words(x).replace(/(?<=\w)["'](?=\w)/g, ''), unfold(x)];
  return [...new Set(ways)].map((w) => w.replace(/(?<!\bset\s{1,3}"?)(\b(?:curl|wget)(?:\.exe)?)["']{0,4}(?:[ \t]{0,3}[,;=]|(?=[\s<>]))/gi, '$1 '));
}
const takesSecrets = (ways) => { const t = ways.map(words); return t.some((x) => SENDS.test(x)) && t.some((x) => READS_SECRETS.test(x)); };

// files in which a name in quotes is a text and no program
export const NO_SHELL = /\.(?:[cm]?[jt]sx?|py|pth|rb|rs|gradle|kts?|groovy|json|toml|gyp)$|(?:^|\/)(?:Rakefile|Gemfile)$/i;

function withoutBlocks(text) {
  let out = '';
  let at = 0;
  for (let from, to; (from = text.indexOf('/*', at)) >= 0 && (to = text.indexOf('*/', from + 2)) >= 0; at = to + 2) out += text.slice(at, from);
  return out + text.slice(at);
}
/** Code without its comments. One inside of brackets keeps apart what belongs together. */
export const withoutRemarks = (text, name) => (/\.(?:py|pth|rb|toml|gyp)$|(?:^|\/)(?:Rakefile|Gemfile)$/i.test(name)
  ? text.replace(/([([{,][ \t]{0,40})#[^\n]*(?:\n[ \t]*#[^\n]*)*(?=\n|$)/g, '$1').replace(/("""|''')[^]*?(?:\1|$)|"(?:[^"\\\n]|\\[^])*"?|'(?:[^'\\\n]|\\[^])*'?|#[^\n]*/g, plainOnly)
  : withoutBlocks(text).replace(/([([{,][ \t]{0,40})\/\/[^\n]*(?:\n[ \t]*\/\/[^\n]*)*(?=\n|$)/g, '$1').replace(/`(?:[^`\\]|\\[^])*`?|"(?:[^"\\\n]|\\[^])*"?|'(?:[^'\\\n]|\\[^])*'?|\/\/[^\n]*/g, plainOnly));
const plainOnly = (part) => (/^["'`]/.test(part) ? part : '');

/** The same code as somebody else would write it: a line that goes on behind \ or a bracket as one line, and a shell command without what stands in front of its name. */
export function readings(name, code) {
  const text = narrow(code);
  const ways = [text];
  if (text.includes('\n')) {
    let one = text.replace(/\\\r?\n([ \t]*)/g, (_, gap, at) => (gap && !/[ \t]/.test(text[at - 1] ?? '') ? ' ' : ''));
    if (NO_SHELL.test(name)) one = one.replace(/([([{,])[ \t\r]*\n\s*/g, '$1').replace(/(?<!\s)[ \t\r]*\n\s*(?=[)\]}.])/g, '');
    // behind a pipe or a $( a command goes on without a sign, also below a comment. `run: |` in YAML is something else.
    else one = one.replace(/(?<!:[ \t]{0,3})(\||&&)[ \t]*(?:#[^\n]*)?\n(?:[ \t]*(?:#[^\n]*)?\n)*[ \t]*(?=\S)/g, '$1 ')
      .replace(/^[ \t]*#[^\n]*\n/gm, '').replace(/([<$]\()[ \t]*(?:#[^\n]*)?\n\s*/g, '$1').replace(/(?<!\s)(?:[ \t]+#[^\n]*|[ \t]*)\n\s*(?=\))/g, '');
    if (one !== text) ways.push(one);
  }
  if (!NO_SHELL.test(name)) {
    // e'n'v, "env" and \env start the same program, and so does $(command -v env)
    const plain = ways.at(-1).replace(/\$\(\s{0,3}(?:command\s{1,3}-v|which)\s{1,3}(\w{1,20})\s{0,3}\)/g, '$1').replace(/(?<=\w)(?:''|"")(?=\w)|(?<![\w\\])\\(?=[a-z]{2})|(?<=[a-z])\\(?=[a-z])/g, '')
      .replace(/(?<=[a-z])(["'])([a-z\d]{1,12})\1|(?<![\w$)\]}=-])(["'])([a-z][a-z\d]{1,12})\3(?=[\s)|;&]|$)/gm, '$2$4');
    for (const x of [plain, bareShell(plain)]) if (!ways.includes(x)) ways.push(x);
  }
  // a comment behind an open bracket, and a long text or address, keep apart what belongs together
  const last = ways.at(-1);
  let short = NO_SHELL.test(name) ? withoutRemarks(text, name) : last;
  if (NO_SHELL.test(name) && short !== text) short = readings(name, short).at(-1);
  short = brief(short);
  if (!NO_SHELL.test(name)) short = bareShell(short);
  if (!ways.includes(short)) ways.push(ways.short = short);
  return ways;
}

const DECODES = String.raw`(?:\bbase64\s{1,3}(?:-d|-D|-di|--decode)\b|\bxxd\s{1,3}(?:-\w{1,3}\s{1,3}){0,2}-r\b|\bopenssl\s{1,3}(?:enc\s{1,3}-)?(?:base64|a)\b[^\n|]{0,40}\s-d\b)`;
const RB_DECODES = String.raw`(?:\bBase64\.(?:strict_|urlsafe_)?decode64\b|\.unpack1?\(\s{0,3}["'](?:m0?|H\*|u)["']|\.pack\(\s{0,3}["'][HCUc]\*["']|\.map\(\s{0,3}&:chr|\bInflate\b|(?:["']|\bx)\.(?:reverse\b|tr\()|["'](?:\\x[0-9a-f]{2}){8})`;
const RB_RUNS = String.raw`(?:(?<!\w)(?:(?:instance|class|module)_)?eval\b|\bsend\(\s{0,3}:(?:eval|system|exec)\b|\bInstructionSequence\.compile\b|(?<![\w.])(?:system|exec|spawn|IO\.popen)\b|${'`'}#\{|%x[({[]\s{0,3}#\{)`;
const RUNS_DECODED = new RegExp([
  String.raw`${DECODES}[^\n]{0,200}\|\s{0,3}(?:sudo\s{1,3})?(?:/[\w/]{1,20}/)?(?:(?:ba|z|da)?sh|python3?|perl|node)\b`,
  String.raw`(?:\beval|\bsource|\b(?:ba|z|da)?sh(?:\s{1,3}-c)?)\s[^\n]{0,40}(?:[$<]\(|${'`'}|<<<)[^\n]{0,200}?${DECODES}`,
  String.raw`${DECODES}[^\n]{0,60}>\s{0,3}(?<out>[\w./$-]{1,60})(?:\s{0,3}(?:;|&&|\n))[^]{0,200}?\b(?:ba|z|da)?sh\s{1,3}\k<out>`,
  String.raw`\b(?:os\.system|popen|execSync|spawnSync|child_process["']?\)?\.exec)\s{0,3}\([^\n]{0,300}?(?:b64decode|fromhex|Buffer\.from|atob)\b`,
  String.raw`\bprintf\s{1,3}\\?["']?(?:%b["']?\s{1,3}["']?)?(?:\\{1,4}(?:x[0-9a-f]{2}|0?[0-7]{2,3})){8,5000}[^\n]{0,20}\|\s{0,3}(?:ba|z|da)?sh\b`,
  // Python and JavaScript: exec("\x69\x6d..."), exec("..."[::-1]), and exec next to something that turns numbers or letters into text
  String.raw`(?<![\w.])(?:exec|eval)\s{0,3}\(\s{0,3}b?["'](?:\\(?:x[0-9a-f]{2}|[0-7]{3})){8}`,
  String.raw`(?<![\w.])(?:exec|eval)\s{0,3}\([^\n]{0,200}(?:\bmap\(\s{0,3}chr\b|\bchr\(\w{1,20}\)|\bbytes\(\s{0,3}\[|(?:b64|b32|b16|b85|a85|urlsafe_b64|codecs\.)decode\b|unhexlify|fromhex)`,
  String.raw`(?:(?:b64|b32|b16|b85|a85|urlsafe_b64|codecs\.)decode|unhexlify|fromhex)\b[^\n]{0,200}(?:\n[^\n]{0,200}){0,3}?(?<![\w.])(?:exec|eval)\b(?!["'])`,
  String.raw`(?<![\w.])(?:exec|eval)\s{0,3}\(\s{0,3}(?:"[^"\n]{0,20000}"|'[^'\n]{0,20000}')\[::-1\]`,
  String.raw`(?<![\w.])(?:exec|eval)\s{0,3}\(\s{1,40}(?:\w{1,20}\.)?(?:\w{0,8}decode|unhexlify|fromhex|decompress)\b`,
  // Groovy and Kotlin
  String.raw`(?:\b(?:evaluate|parseClass|defineClass|Eval\.me)\s{0,3}\(|["']-c["']\s{0,3},)[^\n]{0,200}?(?:\bdecodeBase64\b|\bdecodeHex\b|(?:\b|get)decoder(?:\(\s{0,3}\))?\.decode\()`,
  String.raw`(?:\bdecodeBase64\b|\bdecodeHex\b|(?:\b|get)decoder(?:\(\s{0,3}\))?\.decode\()[^\n]{0,200}(?:\n[^\n]{0,200}){0,3}?(?:\)\.execute\(|\b(?:evaluate|parseClass|defineClass|Eval\.me)\s{0,3}\()`,
  // Ruby
  String.raw`${RB_RUNS}[^\n]{0,120}?${RB_DECODES}`,
  String.raw`(?<![\w.])(?<packed>[a-z_]\w{0,30})\s{0,3}=\s{0,3}[^\n]{0,120}?${RB_DECODES}[^\n]{0,200}(?:\n[^\n]{0,200}){0,3}?${RB_RUNS}[\s(]{0,3}\k<packed>\b`,
].join('|'), 'i');

// The same in JavaScript, where a capital letter tells Function() from function()
const JS_DECODES = String.raw`(?:\batob\s{0,3}\(|\bBuffer\.from\([^\n]{0,300}?["'](?:base64|hex)["']|\bunescape\(|\bdecodeURIComponent\(|\bfromCharCode\b|\bTextDecoder\b|\.reverse\(\s{0,3}\)\.join\(|["'](?:\\x[0-9a-f]{2}){8})`;
const JS_RUNS = String.raw`(?:(?<![\w.$])(?:eval|Function)\)?|\.runIn(?:This|New)?Context|\bvm\.Script|\._compile|\b(?:spawn|execFile|exec)(?:Sync)?\([^\n]{0,60}["']-(?:e|p|pe|c)["']\s{0,3},\s{0,3}(?=[^\s"']|["']\\x))`;
const JS_RUNS_DECODED = new RegExp([
  String.raw`${JS_RUNS}\s{0,3}\(?[^\n]{0,60}?${JS_DECODES}`,
  String.raw`(?<![\w.$])(?<name>[A-Za-z_$][\w$]{0,30})\s{0,3}=\s{0,3}[^\n;]{0,60}?${JS_DECODES}[^\n]{0,400}(?:\n[^\n]{0,400}){0,5}?${JS_RUNS}\s{0,3}\(?[^\n]{0,40}?(?<![\w.$])\k<name>(?![\w$])`,
  String.raw`\bimport\(\s{0,3}["'${'`'}]data:`,
].join('|'));

// A text that is decoded into a name, and the same name run further down, however much stands between the two
const STORED = String.raw`(?<![\w.$])([A-Za-z_$][\w$]{0,30})\s{0,3}=\s{0,3}`;
const PY_DECODES = String.raw`(?:(?:b64|b32|b16|b85|a85|urlsafe_b64|codecs\.)decode|unhexlify|fromhex|decompress)\b`;
const STORED_RUN = [
  [JS_DECODES, String.raw`(?:(?<![\w.$])(?:eval|Function)\)?|\.runIn(?:This|New)?Context|\bvm\.Script|\b(?:spawn|execFile|exec)(?:Sync)?\([^\n]{0,60}["']-(?:e|p|pe|c)["']\s{0,3},)\s{0,3}\(?\s{0,3}(?:["'][\w$, ]{0,40}["']\s{0,3},\s{0,3}){0,3}([A-Za-z_$][\w$]{0,30})\s{0,3}[,)\]]`, ''],
  [PY_DECODES, String.raw`(?<![\w.])(?:exec|eval)\s{0,3}\(\s{0,3}(?:compile\(\s{0,3})?([A-Za-z_]\w{0,30})\s{0,3}[,).]`, ''],
  [RB_DECODES, String.raw`(?:(?<!\w)(?:(?:instance|class|module)_)?eval|(?<![\w.])(?:system|exec|spawn|IO\.popen))[\s(]{1,3}([a-z_]\w{0,30})\b`, 'i'],
  [String.raw`(?:\bdecodeBase64\b|\bdecodeHex\b|(?:\b|get)decoder(?:\(\s{0,3}\))?\.decode\()`, String.raw`\b(?:evaluate|parseClass|defineClass|Eval\.me)\s{0,3}\(\s{0,3}(?:null\s{0,3},\s{0,3})?([A-Za-z_]\w{0,30})\s{0,3}[,).]`, 'i'],
].map(([decodes, runs, flags]) => [new RegExp(`${STORED}[^\\n;]{0,120}?${decodes}`, `g${flags}`), new RegExp(runs, `g${flags}`)]);
const COPIED = /(?<![\w.$])([A-Za-z_$][\w$]{0,30})\s{0,3}=\s{0,3}([A-Za-z_$][\w$]{0,30})(?:\.decode\([^()\n]{0,20}\)|\.toString\([^()\n]{0,20}\))?[ \t]{0,3}(?=[;\n#/]|$)/g;
const runsStored = (text) => STORED_RUN.some(([stores, runs]) => {
  const first = new Map();
  for (const m of text.matchAll(stores)) if (!first.has(m[1])) first.set(m[1], m.index);
  if (first.size) for (const m of text.matchAll(COPIED)) if (first.get(m[2]) < m.index && !first.has(m[1])) first.set(m[1], m.index); // b = a
  return first.size > 0 && [...text.matchAll(runs)].some((m) => first.get(m[1]) < m.index);
});

// '...'.split('').reverse().join('')
const BACKWARDS = /(["'`])(?:(?!\1)[^\n]){0,4000}\1(?=\.split\(\s{0,3}["'`]{2}\s{0,3}\)\.reverse\(|\.reverse\b|\.tr\()/g;

// a long text between the two would keep them apart
const MAY_DECODE = /decode|fromhex|unhexlify|decompress|Buffer\.from|\batob\b|\bbase64\s|\bxxd\s|\bopenssl\s|\[::-1\]|\bchr\b|\bbytes\(|\bunescape\(|fromCharCode|\.reverse\b|\.(?:unpack1?|pack|tr)\(|\bInflate\b|\bdata:|\\(?:x[0-9a-f]{2}|0?[0-7]{2,3})/i;
export const runsDecoded = (text) => { if (!MAY_DECODE.test(text)) return false; const t = text.replace(/[\w+/=]{60,}|(?:\d{1,3},\s{0,3}){20,}|(?:%[\da-f]{2}){20,}/gi, 'x').replace(BACKWARDS, 'x'); return RUNS_DECODED.test(t) || RUNS_DECODED.test(words(t)) || JS_RUNS_DECODED.test(t) || runsStored(t); };

/** Are all variables encoded where they are read? In the bundle of a whole program the two have nothing to do with each other. */
function encodesEnv(text) {
  for (const m of text.matchAll(new RegExp(WHOLE_ENV, `g${WHOLE_ENV.flags}`))) if (ENCODED.test(text.slice(Math.max(0, m.index - 300), m.index + 300))) return true;
  return false;
}

// where nobody has a service that needs a secret: a bare address on the internet, or a site that shows what it was sent
const COLLECTOR = /https?:\/\/(?!(?:127|10|192\.168|172\.(?:1[6-9]|2\d|3[01])|169\.254|0)\.)(?:\d{1,3}\.){3}\d{1,3}(?![\w.])|https?:\/\/(?:[\w-]{1,60}\.){0,4}(?:webhook\.site|requestbin\.\w{2,5}|interact\.sh|oast\.\w{2,5}|oastify\.com|ntfy\.sh|pipedream\.net|trycloudflare\.com|ngrok(?:-free)?\.(?:io|app|dev))\b/i;
const ALL_SECRETS = /\btoJSON\(\s{0,3}secrets\s{0,3}\)/i;

/** A workflow that sends the secrets of the repository away, or keeps all of them in a file for everybody. */
function sendsSecrets(added) {
  if (ALL_SECRETS.test(added) && (NETWORK.test(added) || ENCODED.test(added) || /\bactions\/upload-artifact\b/.test(added))) return true;
  return /\$\{\{[^}\n]{0,80}\bsecrets\b/.test(added) && NETWORK.test(added) && COLLECTOR.test(added);
}

// A link to a file in which a computer keeps its secrets, instead of a file. All that Git stores of a link is its target,
// one line with no line break behind it. The same line in a .gitignore has other lines around it.
const LINK = /^@@[^\n]*\n(?:[-\\][^\n]*\n)*\+(\S{1,300})\n\\/;
const SECRET_PLACE = /(?:^|\/)(?:\.codespaces\/shared\/|\.ssh\/|\.aws\/|\.git-credentials|\.config\/gh\/|\.docker\/config|\.netrc|\.npmrc|environ$)/;

function linksSecret(f) {
  const target = LINK.exec(f.patch ?? '')?.[1];
  if (!target || !SECRET_PLACE.test(target)) return false;
  if (/^[/~]/.test(target)) return true;
  // what is inside of the repository can be read anyway
  let depth = f.filename.split('/').length - 1;
  return target.split('/').some((part) => { depth += part === '..' ? -1 : Number(part !== '.' && part !== ''); return depth < 0; });
}

/** Does one of these scripts run the file, and not only copy it? */
const startsFile = (scripts, name) => [...scripts.matchAll(/\b(?:node|bun|deno|tsx|ts-node|python3?|(?:ba|z)?sh)\s{1,3}((?:[^\s"'&|;\\]{1,200}\s{1,3}){0,4}[^\s"'&|;\\]{1,200})|["&|;]\s{0,3}\.\/([^\s"'&|;\\]{1,200})/g)]
  .some((m) => (m[1] ?? m[2]).split(/\s+/).some((word) => word.split('/').pop() === name));

// A setting that stands in a comment is off. Behind a quote the # can be text, so such a line stays whole.
/** The other ways to write `key: value`: with a type or a mark in front, on a line of its own, behind a question mark, and letters as numbers. */
const letters = (text) => text.replace(/\\(?:x([0-9a-f]{2})|u([0-9a-f]{4}))/gi, (all, a, b) => (/^(?:00)?(?:2[d-f]|[3-7]\d|[4-7][a-f])$/i.test(a ?? b) ? String.fromCharCode(parseInt(a ?? b, 16)) : all));
const flat = (lines) => letters(lines).replace(/(?<![ \t])[ \t]+(?=:(?:\s|$))/g, '').replace(/(:)[ \t]{2,}/g, '$1 ')
  .replace(/(?<=[:?[{,-]\s{1,8}|^[+-]\s{0,40})(?:(?:!!?[\w:/.,<>-]{0,60}|&[\w-]{1,60})[ \t]{1,8}){1,2}/gm, '')
  .replace(/^([+-])(\s{0,40}(?:-\s{1,8})?)\?\s{1,8}([^\n]{1,200})\n\1\s{0,40}:(?=\s)/gm, '$1$2$3:')
  .replace(/^([+-])([^\n]{0,200}:)[ \t]{0,8}(?:[>|][+-]?[ \t]{0,8})?\n\1[ \t]{1,60}(?=["']?[\w./@*-]{1,200}["']?[ \t]{0,8}$)/gm, '$1$2 ');
const live = (lines) => flat(lines.replace(/^([+-](?:[^#"'\r\n]*[ \t])?)#.*$/gm, '$1'));
// as a key, in a list, and with quotes around it. The word alone in a comment says nothing, neither now nor before.
const TARGET = /^[+-][ \t]*(?:[-?:[{,][ \t]*){0,3}(?:["']?on["']?\s{0,5}:.*\b|["'])?pull_request_target\b/m;
const NAMED = /&[\w-]{1,60}\s{1,8}["']?pull_request_target\b/; // on: *x
const addsTarget = (added, removed) => (TARGET.test(live(added)) || NAMED.test(letters(added))) && !TARGET.test(live(removed));

const KEEPS_OUT = /\bpersist-credentials["']?\s{0,3}:\s{0,5}["']?false\b/gi;
const CHECKOUT = /\buses["']?\s{0,3}:\s{0,5}["']?actions\/checkout\b/gi;

function weakensWorkflow(addedLines, removedLines) {
  const [added, removed] = [live(addedLines), live(removedLines)];
  const count = (text, re) => text.match(re)?.length ?? 0;
  // one that was there before does not speak for a second one
  if (count(added, /\bpermissions["']?\s{0,3}:\s{0,5}["']?write-all\b/g) > count(removed, /\bwrite-all\b/g)) return true;
  if (/\bpersist-credentials["']?\s{0,3}:\s{0,5}["']?true\b/i.test(added) && /\bpersist-credentials["']?\s{0,3}:\s{0,5}["']?false\b/i.test(removed)) return true;
  // without the line the token stays on the disk again. When the whole checkout goes, nothing is left to protect.
  if (count(removed, KEEPS_OUT) > count(added, KEEPS_OUT) && count(removed, CHECKOUT) <= count(added, CHECKOUT)) return true;
  const places = (text) => { const n = new Map(); for (const m of text.matchAll(PINNED)) n.set(m[1].toLowerCase(), (n.get(m[1].toLowerCase()) ?? 0) + 1); return (name) => n.get(name.toLowerCase()) ?? 0; };
  const [pinned, still] = [places(removed), places(added)];
  return [...added.matchAll(LOOSE)].some((m) => pinned(m[1]) > still(m[1]));
}

/** Which rules match in which file, and in `unread` how many files one would have looked at if GitHub had shown what is in them. */
export function inspectFiles(files) {
  const found = [];
  let unread = 0;
  const scripts = files.filter((f) => PACKAGE.test(f.filename) && !VENDORED.test(f.filename)).flatMap((f) => (f.patch ?? '').match(/^\+\s*"[\w:.-]{1,60}"\s*:\s*"(?:[^"\\\n]+|\\.)+/gm) ?? []).join('\n');
  // a project uses the properties of the files next to it as well
  const projects = { now: new Map(), old: new Map() };
  let every = 3_000_000;
  for (const f of files) if (MSBUILD.test(f.filename) && f.patch && !VENDORED.test(f.filename)) for (const [side, without] of [['now', '-'], ['old', '+']]) for (const [name, all] of buildNames(f.whole ?? f.patch, without)) for (const x of all) addName(projects[side], name, x);
  for (const f of files) {
    const hits = new Set();
    // YAML knows more signs that start a new line
    const lines = (WORKFLOW.test(f.filename) || ACTION.test(f.filename) ? (f.patch ?? '').replace(/^([+ -])[^\n]*[\r\x85\u2028\u2029][^\n]*/gm, (l, sign) => l.replace(/[\r\x85\u2028\u2029](?=[^\n])/g, `\n${sign}`)) : f.patch ?? '').split('\n');
    const added = lines.filter((l) => l.startsWith('+')).join('\n');
    if (unseen(f)) {
      unread++;
      if (TASKS.test(f.filename) || WORKFLOW.test(f.filename)) hits.add('check-by-hand');
    }
    if (linksSecret(f)) hits.add('secret-reader');
    if (added && TASKS.test(f.filename)) {
      const starts = startsItself(f.patch, added);
      if (starts) hits.add(starts === 2 ? 'auto-run-task' : 'check-by-hand');
    }
    if (AGENT_FILE.test(f.filename) && f.status !== 'removed') {
      hits.add(AGENT_TEXT.test(f.filename) && !unseen(f) && !runsSomething(f.patch ?? '') ? 'agent-text' : 'agent-config');
    }
    if (hidesCode(f.filename, added)) hits.add('hidden-code');
    if (CODE.test(f.filename) && new Set(added.match(SCRAMBLED)).size >= 5) hits.add('scrambled-code');
    if (NAME_CODE.test(f.filename.replace(TYPE_NAME, '')) && f.status !== 'removed') hits.add('workflow-code');
    if (added && !VENDORED.test(f.filename)) {
      // $(env) in a Makefile is a variable of its own, $$(env) runs the program
      const now = added.replace(/^\+/gm, '').replace(MAKEFILE.test(f.filename) ? /(?<!\$)\$\(\s{0,3}env\s{0,3}\)/g : /$^/, '');
      if (PACKAGE.test(f.filename) && installScripts(f.patch).map(narrow).some((x) => INLINE_CODE.test(x.replace(/["'\\^]/g, '')) || INLINE_CODE.test(unfold(x)))) hits.add('install-code');
      if (DEV_CONTAINER.test(f.filename) && installScripts(f.patch, hostCommands).some((x) => cmdWays(x).some((w) => HOST_DOWNLOAD.test(w)) || HOST_DOWNLOAD.test(narrow(x).replace(/\\\n|["'\\^]/g, '')))) hits.add('install-code');
      if (MSBUILD.test(f.filename)) {
        const room = { left: Math.min(1_000_000, every), short: false };
        const start = room.left;
        if (buildLoads(f.whole ?? f.patch, projects, f.status === 'added', room)) hits.add('install-code');
        else if (room.short) unread++;
        every -= start - room.left;
      }
      const own = isSelfRun(f.filename);
      if (own || CODE.test(f.filename)) {
        const ways = readings(f.filename, now);
        const has = (re) => ways.some((x) => re.test(x));
        const whole = has(WHOLE_ENV);
        const steals = (whole || has(TOKEN_STORE)) && has(NETWORK);
        if ((own && (steals || takesSecrets(ways) || has(DECODE_RUN) || ways.some(runsDecoded))) || has(OTHER_PROCESS)) hits.add('secret-reader');
        if (whole && (ways.some((x) => x !== ways.short && encodesEnv(x)) || (steals && startsFile(scripts, f.filename.split('/').pop())))) hits.add('secret-reader');
      }
      // npm sends the token to the registry that the same file names
      if (/(?:^|\/)\.npmrc$/.test(f.filename) && /\$\{\w{1,60}\}/.test(now) && COLLECTOR.test(now.replace(/^\s{0,10}\/\//gm, 'https://'))) hits.add('secret-reader');
      // the build of a Python project then runs code from the pull request itself
      if (PYPROJECT.test(f.filename) && /^(?:[^#\n]*[\s.{,])?["']?backend-path["']?\s*=/m.test(letters(now))) hits.add('check-by-hand');
    }
    if (ACTION.test(f.filename) && weakensWorkflow(added, lines.filter((l) => l.startsWith('-')).join('\n'))) hits.add('weaker-workflow');
    if (WORKFLOW.test(f.filename)) {
      const removed = lines.filter((l) => l.startsWith('-')).join('\n');
      if (weakensWorkflow(added, removed)) hits.add('weaker-workflow');
      if (addsTarget(added, removed)) hits.add('target-trigger');
      if (readings(f.filename, live(added).replace(/^\+/gm, '')).some(sendsSecrets)) hits.add('secret-reader');
    }
    if (hits.size) found.push({ file: f.filename, ids: [...hits] });
  }
  return { found, unread };
}

/**
 * Score the files changed by a pull request from an outsider.
 * @param {{filename: string, patch?: string, status?: string, changes?: number, sha?: string, previous_filename?: string}[]} files
 * @returns the same as `analyze`, in `files` the names of the files that matched, in `noted` those with
 *          nothing but a finding for the report, and in `unread` how many files a rule would have looked at
 *          if GitHub had shown what is in them
 */
export function analyzeFiles(files) {
  const { found, unread } = inspectFiles(files);
  const all = new Set(found.flatMap((x) => x.ids));
  const [names, noted] = [true, false].map((counts) => found.filter((x) => x.ids.some((id) => RULE[id].points) === counts).map((x) => x.file));
  const signals = [...all].map((id) => ({ id, points: RULE[id].points, text: RULE[id].text })).sort((a, b) => b.points - a.points);
  // the others also turn up in honest work, even together
  const hold = all.has('auto-run-task') || all.has('hidden-code') ? null : 'evidence';
  return { score: Math.min(100, signals.reduce((n, s) => n + s.points, 0)), signals, hold: names.length ? hold : null, files: names, noted, unread };
}
