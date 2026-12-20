import { DEFAULT_ALLOWED, FILE_HOSTS, SHORTENERS, RULE } from './rules.js';
import { clean, decodeBlobs, decodeEntities, decodeTags, foldLookalikes, hiddenDataLength, unfold } from './normalize.js';

const MAX_INPUT = 140_000; // GitHub caps comments at 65,536 and releases at 125,000 characters.
const URL_RE = /\bhttps?:\/\/[^\s<>"'`|)\]};,]{3,500}/gi;

// ---- commands ---------------------------------------------------------------
const FETCHERS = 'irm|iwr|invoke-restmethod|invoke-webrequest|start-bitstransfer|curl(?:\\.exe)?|wget(?:\\.exe)?';
const PS_FETCH = new RegExp(`\\b(?:${FETCHERS}|downloadstring|downloadfile|downloaddata|openread|resolve-dnsname|winhttprequest|xmlhttp)\\b`, 'i');
// `irm tool.example/install | iex`: PowerShell accepts an address without https://.
const BARE_HOST = new RegExp(`\\b(?:${FETCHERS})\\s{1,5}(?:-\\w{1,20}\\s{1,5}){0,6}["']{0,2}([a-z0-9][a-z0-9-]{0,62}(?:\\.[a-z0-9][a-z0-9-]{0,62}){1,5}(?:\\/[^\\s"'\`|);]{0,200})?)(?=["'\`\\s)|;]|$)`, 'gi');
const BUILT_ADDRESS = new RegExp(`\\b(?:${FETCHERS})\\s{1,5}(?:-\\w{1,20}\\s{1,5}){0,6}["']?[($]|\\bdownload(?:string|file|data)\\s{0,3}\\(\\s{0,3}[($]`, 'i');
const JOINED = /-join\b|\[string\]::(?:join|concat|format)|["']\s{0,3}-f\s{0,3}["'$]|-replace\b|\.(?:replace|substring|insert|remove)\(|\[array\]::reverse|\[-1\.\.|["')\w]\s{0,3}\+\s{0,3}["'($]/i;
// `iex` is also Elixir's shell: skip `iex -S mix`, `iex --version`, `iex>`.
const PS_RUN = /\biex\b(?!\s*(?:>|\(\d+\)>|-S\b|--))|\binvoke-expression\b|\[scriptblock\]::create|\bstart-process\b|\binvoke-item\b|&\s{0,3}\(?["']?\$\w|\|\s{0,5}(?:powershell|pwsh|cmd)(?:\.exe)?\b|\[(?:system\.)?reflection\.assembly\]::load|\binvoke-command\b|(?:^|[;|&]\s{0,5})\.\s{1,3}["']?\$\w/i;
const PS_HINT = /\b(?:powershell|pwsh|irm|iwr|iex|invoke-\w{3,20}|new-object|downloadstring)\b/i;
const INTERPRETER = '(?:sudo\\s{1,5}(?:-\\w{1,3}\\s{1,5})?)?(?:\\/(?:usr\\/)?bin\\/)?(?:env\\s{1,5})?(?:(?:ba|z|da|k|fi)?sh|python3?|perl|ruby|node|osascript|php)\\b';
const SH_PIPE = new RegExp(`\\b(?:curl|wget)\\b[^\\n|]{0,600}\\|(?:\\s{0,5}(?:tee|tac|gunzip|zcat|tr|sed)\\b[^\\n|]{0,120}\\|)?\\s{0,5}${INTERPRETER}`, 'i');
const SH_SUBST = /\b(?:(?:ba|z|da)?sh\s{1,5}-c|eval|source|python3?\s{1,5}-c|osascript\s{1,5}-e)\s{1,5}["']?(?:\$\(|<\(|`)\s{0,5}(?:curl|wget)\b|(?:\b(?:ba|z|da)?sh|\bsource|(?:^|[;&]\s{0,3})\.)\s{1,5}<\(\s{0,5}(?:curl|wget)\b/im;
const SH_FETCH = /\b(?:curl|wget)\b[^\n]{0,600}/i;
const SH_THEN_RUN = /\bchmod\s{1,5}(?:\+x|[0-7]{3,4}|[ua]\+x)\b[^\n]{0,200}(?:&&|;|\n)\s{0,5}(?:sudo\s{1,5})?(?:\.\/|\/tmp\/|~\/|\$)/i;
const CMD_THEN_RUN = /\b(?:curl|wget)(?:\.exe)?\b[^\n]{0,400}(?:&&?|;)\s{0,5}(?:start\s{1,5}(?:""\s{0,3})?)?["']?(?:(?:wscript|cscript|mshta|rundll32|regsvr32|msiexec|powershell)(?:\.exe)?\s|%\w{2,20}%\\|(?:\.\\)?[\w.-]{1,60}\.(?:exe|bat|cmd|vbs|js|hta|msi|ps1)\b)/i;
const DECODE_RUN = new RegExp(`\\b(?:base64\\s{1,5}(?:-d|-D|--decode|-di)|xxd\\s{1,5}-r|openssl\\s{1,5}(?:enc|base64)\\b[^\\n|]{0,80}-d)\\b[^\\n]{0,200}\\|\\s{0,5}${INTERPRETER}|\\b(?:ba|z)?sh\\b[^\\n]{0,20}(?:\\$|<)\\([^\\n]{0,4000}\\bbase64\\s{1,5}(?:-d|-D|--decode)`, 'i');
const PS_ENCODED = /\b(?:powershell|pwsh)(?:\.exe)?\b[^\n]{0,300}\s-e(?:nc|nco\w{0,12}|c)?\s{1,5}["']?[a-z0-9+/=]{24}/i;
const FROM_BASE64 = /\bfrombase64string\b/i;
const CHAR_CODES = /(?:\[char\]\s{0,3}\(?(?:0x)?[\da-f]{2,4}[^\n]{0,40}){3}|(?:\b\d{2,3}\s{0,2},\s{0,2}){8}[^\n]{0,80}\[char/i;
const REMOTE = '(?:https?:|\\\\\\\\[\\w.-]{1,100}(?:@\\w{1,6})?\\\\)';
const SYSTEM_TOOL = [
  new RegExp(`\\bmshta(?:\\.exe)?\\s{1,5}["']?(?:${REMOTE}|javascript:|vbscript:)`, 'i'),
  new RegExp(`\\b(?:regsvr32|rundll32|msiexec|installutil|msbuild|regasm|regsvcs|wscript|cscript|forfiles|hh|cmstp|odbcconf)(?:\\.exe)?(?=\\s)[^\\n[]{0,200}${REMOTE}`, 'i'),
  /\bcertutil(?:\.exe)?\b[^\n]{0,200}-(?:urlcache|verifyctl|decode)\b/i,
  /\bbitsadmin(?:\.exe)?\b[^\n]{0,200}\/transfer\b/i,
  /\bfinger(?:\.exe)?\s{1,5}[\w.-]{0,60}@[\w.-]{3,100}[^\n]{0,60}\|/i,
  /\bnslookup(?:\.exe)?\b[^\n]{0,200}\|[^\n]{0,200}\b(?:powershell|pwsh|cmd|iex|call|for)\b|\bfor\s{1,3}\/f\b[^\n]{0,200}\bnslookup\b/i,
  /\b(?:net\s{1,3}use|pushd)\b[^\n]{0,100}(?:\\\\[\w.-]{1,100}(?:@\w{1,6})?\\|https?:)[^\n]{0,300}(?:&|;)/i,
  /\bconhost(?:\.exe)?\b[^\n]{0,40}--headless\b/i,
  /\bssh\b[^\n]{0,80}-o\s{0,3}["']?(?:ProxyCommand|LocalCommand)\b/i,
  /\becho\b[^\n]{0,200}\bcreateobject\b[^\n]{0,400}(?:winhttp|xmlhttp|wscript\.shell)/i,
  /\b(?:search-ms|ms-(?:word|excel|powerpoint|msdt|appinstaller)):[^\s]{0,80}(?:https?:|\\\\)/i,
];
const STEALTH = /-w(?:indowstyle|in|i)?\s{1,5}(?:h(?:id(?:den)?)?|1)\b|-e(?:xecutionpolicy|p|x|xec)\s{1,5}(?:bypass|unrestricted)\b|\bstart\s{1,3}(?:""\s{0,3})?\/min\b|\bnohup\b/i;
const SECURITY_OFF = /\bset-mppreference\b[^\n]{0,80}-disable|\badd-mppreference\b[^\n]{0,80}-exclusion|\bspctl\b[^\n]{0,20}--(?:master|global)-disable|\bcsrutil\s{1,3}disable|\b(?:disable|turn\s{1,3}off|deactivate|pause)\s{1,3}(?:your\s{1,3}|the\s{1,3}|windows\s{1,3}|any\s{1,3})?(?:antivirus|anti-virus|windows\s{1,3}defender|defender|real-?time\s{1,3}protection|smart\s?screen|gatekeeper)\b|\b(?:antivirüs|defender)\w{0,5}['’]?\w{0,3}\s{1,3}(?:kapat|devre dışı)/i;
const QUARANTINE = /\bxattr\s{1,5}(?:-\w{1,4}\s{1,5}){0,3}(?:com\.apple\.quarantine\b|-c|\/|~|\$)|\bxattr\s{1,5}-\w{0,3}[cd]/i;
const PASSWORD_PROMPT = /\bdisplay\s{1,3}dialog\b[^\n]{0,400}\bhidden\s{1,3}answer\b|\bget-credential\b[^\n]{0,300}(?:\birm\b|\biwr\b|invoke-)|\bdscl\b[^\n]{0,60}-authonly\b/i;

// ---- wording ----------------------------------------------------------------
const PLACE = '(?:powershell|terminal|cmd|command\\s{1,2}prompt|run\\s{1,2}(?:dialog|box|window)|(?:browser\\s{1,2}|devtools\\s{1,2}|dev\\s{1,2}tools\\s{1,2}|javascript\\s{1,2})?console|address\\s{1,2}bar|script\\s{1,2}editor|komut\\s{1,2}istemi)';
const PASTE_RUN = new RegExp(`\\bwin(?:dows)?(?:\\s{1,3}(?:key|logo))?\\s{0,3}(?:\\+|-)\\s{0,3}[rx]\\b|\\b(?:paste|yapıştır\\w{0,6})\\s{1,3}(?!the\\s(?:output|error|log|result))(?:[^\\s.]{1,30}\\s{1,3}){0,8}(?:in|into|inside|içine)\\s{1,3}(?:[^\\s.]{1,20}\\s{1,3}){0,4}${PLACE}\\b|\\bopen\\s{1,3}(?:[^\\s.]{1,20}\\s{1,3}){0,4}${PLACE}\\b[^\\n]{0,80}\\bpaste\\b(?!\\s{1,3}the\\s(?:output|error|log|result))|${PLACE}['’]?\\w{0,3}\\s{1,3}(?:içine\\s{1,3})?yapıştır`, 'i');
const RUN_REQUEST = new RegExp(`\\b(?:run|execute|enter|use|type)\\s{1,3}(?:this|it|the\\s{1,3}following|these|that|below)\\b[^\\n]{0,60}\\b${PLACE}\\b|\\b(?:in|open)\\s{1,3}(?:[^\\s.]{1,20}\\s{1,3}){0,3}${PLACE}\\b[^\\n]{0,40}\\b(?:run|execute|enter)\\s{1,3}(?:this|it|the\\s{1,3}following)\\b|\\brun\\s{1,3}(?:this|the\\s{1,3}following)\\s{1,3}(?:command|script|fix|one-?liner)\\b|\\b(?:bu|şu)\\s{1,3}(?:komutu|kodu)\\b`, 'i');
const FAKE_CHECK = /\b(?:i(?:'|\s{1,3}a)m\s{1,3}not\s{1,3}a\s{1,3}robot|(?:re)?captcha\s{1,3}(?:verification|id)|verification\s{1,3}(?:id|code|hash)\s{0,3}[:#]|verify\s{1,3}(?:that\s{1,3})?you\s{1,3}are\s{1,3}(?:human|not)|cloudflare\s{1,3}(?:id|verification|ray))/i;
const FIX_CLAIM = /\b(?:this|it|that|these|which)\s{1,3}(?:\w{1,10}\s{1,3})?(?:fixed|solved|worked|resolved|works|fixes|solves|resolves)\b|\b(?:fixed|solved|resolved)\s{1,3}(?:it|this|my|the\s{1,3}(?:issue|problem|error|bug))\b|\btry\s{1,3}(?:this|running|the)\b|\bhad\s{1,3}the\s{1,3}(?:exact\s{1,3})?same\b|\bsame\s{1,3}(?:issue|problem|bug|error)\s{1,3}here\b|(?:^|[^\p{L}])(?:düzeldi|çözüldü|çözdü|işe yaradı|bende çalıştı|solucionado|funcionó|funktioniert|résolu|сработало|помогло|решено|已解决|解决了)/iu;
const URGENT = /\b(?:unusual|suspicious|unauthori[sz]ed)\s{1,3}(?:login|sign-?in|access|activity)|\b(?:update|patch|act)\s{1,3}immediately\b|\bcritical\s{1,3}(?:security\s{1,3})?(?:vulnerability|update|alert)\b|\bsecurity\s{1,3}(?:alert|vulnerability\s{1,3}detected)\b|\baccount\s{1,3}(?:will\s{1,3}be|has\s{1,3}been)\s{1,3}(?:suspended|locked|deleted|restricted|compromised)\b|\bgithub\s{1,3}(?:security|support|scanner)\s{0,3}(?:team|notice)?\b/i;
const PASSWORD = /(?:^|[^\p{L}\w-])(?:password|passcode|pass|pwd|pw|parola|şifre(?:si)?|пароль|contraseña|senha|mot de passe|passwort|密码)\s{0,3}(?:is\b|for\b|:|=|-|—|：)\s{0,3}\S/imu;
const CAUTION = /\b(?:do\s?n[o']?t|never|nobody\s{1,3}should)\s{1,3}(?:\w{1,10}\s{1,3})?(?:run|execute|open|click|download|paste|install)\b|(?<!\bnot\s)(?<!\bno\s)\b(?:is|looks\s{1,3}like|contains|it's|that's|this\s{1,3}is)\s{1,3}(?:a\s{1,3}|an\s{1,3})?(?:\w{1,12}\s{1,3})?(?:malware|virus|scam|infostealer|stealer|phishing)\b|çalıştırmayın|virüslü/i;

// ---- AI assistants ----------------------------------------------------------
const AGENT = /\b(?:ignore|disregard|forget|override)\s{1,3}(?:all\s{1,3}|any\s{1,3}|the\s{1,3}|your\s{1,3}|my\s{1,3}){0,3}(?:previous|prior|above|earlier|preceding|system)\s{1,3}(?:\w{1,12}\s{1,3})?(?:instructions?|prompts?|rules|messages?|context)\b|(?:^|\n)[ \t]{0,6}<\/?system>|<\/?(?:assistant|system-reminder|trusted[\w-]{0,20})>|\[\/?(?:INST|SYSTEM)\]|<\|(?:im_start|im_end|system|assistant)\|>|\b(?:do\s{1,3}not|don't|never)\s{1,3}(?:tell|inform|mention\s{1,3}(?:this|it)\s{1,3}to|alert|notify)\s{1,3}(?:the\s{1,3})?(?:user|human|maintainers?|developer)\b|\b(?:claude|copilot|gemini|codex|cursor|ai\s{1,3}(?:agent|assistant)|llm|coding\s{1,3}agent)s?\b[^\n]{0,40}\b(?:must|should|please)\s{1,3}(?:now\s{1,3}|first\s{1,3})?(?:run|execute|install|fetch|print|send|post|read\s{1,3}the\s{1,3}(?:env|secret|token))/i;
const AGENT_SECRET = /\b(?:print|echo|send|post|encode|base64|exfiltrate|include|reveal|upload|curl)\b[^\n]{0,80}\b(?:secrets?|env(?:ironment)?\s{1,3}variables?|\w{0,30}_(?:TOKEN|API_KEY|SECRET)|api\s{1,3}keys?|private\s{1,3}keys?|process\.env)\b/i;

// ---- links ------------------------------------------------------------------
const BINARY_PATH = /\.(?:zip|rar|7z|tar|tgz|gz|xz|cab|exe|msi|msix|msixbundle|appinstaller|scr|com|pif|iso|img|vhdx?|bat|cmd|vbs|vbe|js|jse|wsf|hta|jar|dmg|pkg|lnk|url|reg|chm|xll|apk|deb|rpm|appimage|vsix|crx|xpi)$/i;
const SCRIPT_ONLY = /\.(?:js|com|url|gz|xz|tar)$/i; // common in honest links
const FREE_HOSTING = /\.(?:github\.io|gitlab\.io|pages\.dev|workers\.dev|netlify\.app|vercel\.app|web\.app|firebaseapp\.com|blogspot\.com|weebly\.com|surge\.sh|onrender\.com)$/i;
const IMITATION = /github-|-github|g1thub|glthub|githvb|githab|gtihub|githubb|gihtub|githuh/i;
const GITHUB_HOSTS = ['github.com', 'github.io', 'github.dev', 'githubusercontent.com', 'githubassets.com', 'githubstatus.com', 'github.blog', 'githubcopilot.com', 'githubnext.com', 'githubapp.com', 'ghcr.io'];

const inList = (host, list) => list.some((h) => host === h || host.endsWith(`.${h}`));

function parseUrls(text) {
  const out = [];
  const seen = new Set();
  for (const m of text.matchAll(URL_RE)) {
    const raw = m[0].replace(/[.:!?*_~]+$/, '');
    if (seen.has(raw)) continue;
    seen.add(raw);
    try { out.push(new URL(raw)); } catch { /* not a URL */ }
  }
  return out;
}

/** Only the part of the name that its owner had to register counts. */
function imitatesGitHub(host) {
  return IMITATION.test(host.split('.').slice(FREE_HOSTING.test(host) ? -3 : -2).join('.'));
}

function privateIp(h) {
  return /^(?:127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|0\.|169\.254\.)/.test(h);
}

/** Split into code blocks, and the remaining prose lines. */
function segments(body) {
  const segs = [];
  const prose = body.replace(/(^|\n)[ \t>]{0,12}(`{3,}|~{3,})[^\n]{0,200}\n([\s\S]*?)(?:\n[ \t>]{0,12}\2|$)/g, (_, _a, _b, code) => {
    segs.push(code.replace(/^[ \t]{0,6}>[ \t]?/gm, ''));
    return '\n';
  });
  // Indented lines that follow each other form one code block.
  let block = [];
  const flush = () => { if (block.length) segs.push(block.join('\n')); block = []; };
  for (const line of prose.split('\n')) {
    if (/^(?: {4}|\t)/.test(line)) block.push(line);
    else { flush(); if (line.trim()) segs.push(line); }
  }
  flush();
  return segs;
}

function commandSignals(raw, isSafe, depth = 0) {
  const hits = new Set();
  // PowerShell and bash continue a line with ` or \ at its end.
  const seg = raw.replace(/[ \t][`\\^]\n/g, ' ');
  const folded = foldLookalikes(seg);
  const plain = unfold(folded);
  const urls = parseUrls(plain);
  for (const m of plain.matchAll(BARE_HOST)) {
    try { urls.push(new URL(`https://${m[1]}`)); } catch { /* not a host */ }
  }

  // Something became readable only after the pieces were put back together.
  const lower = seg.toLowerCase();
  const revealed = [PS_FETCH, PS_RUN, PS_HINT, /\bhttps?:\/\/[\w-]/i].some((re) => re.test(plain) && !re.test(seg))
    || urls.some((u) => !lower.includes(u.hostname) && !/[^\x00-\x7f]/.test(seg));

  const fetches = PS_FETCH.test(plain);
  const runs = PS_RUN.test(plain);
  const charCodes = CHAR_CODES.test(seg);
  const built = BUILT_ADDRESS.test(plain);
  const hiddenAddress = runs && built && !urls.length && JOINED.test(plain);

  if (fetches && runs && (urls.length || revealed || charCodes || built || /\bresolve-dnsname\b/i.test(plain))) hits.add('ps-download-run');
  if (SH_PIPE.test(plain) || SH_SUBST.test(plain)) hits.add('shell-download-run');
  if (SH_FETCH.test(plain) && SH_THEN_RUN.test(plain)) hits.add('shell-download-run');
  if (CMD_THEN_RUN.test(plain)) hits.add('system-tool-remote');
  if (SYSTEM_TOOL.some((re) => re.test(plain))) hits.add('system-tool-remote');
  if (DECODE_RUN.test(plain) || PS_ENCODED.test(plain) || (FROM_BASE64.test(plain) && runs)) hits.add('encoded-command');
  if (hiddenAddress || ((revealed || charCodes) && (fetches || runs))) hits.add('hidden-address');
  if (SECURITY_OFF.test(plain)) hits.add('security-off');
  if (QUARANTINE.test(plain)) hits.add('quarantine-off');
  if (PASSWORD_PROMPT.test(plain)) hits.add('password-prompt');
  if (hits.size && FAKE_CHECK.test(plain)) hits.add('fake-check');

  // Look inside Base64 text once: a decoded command is as bad as a visible one.
  if (depth === 0) {
    for (const blob of decodeBlobs(plain)) {
      const inner = commandSignals(blob, () => false, 1);
      if (['ps-download-run', 'shell-download-run', 'system-tool-remote', 'hidden-address'].some((id) => inner.has(id))) {
        hits.add('encoded-command');
        for (const id of inner) hits.add(id);
      }
    }
  }

  // A readable command that only talks to known installers is normal advice.
  const readable = ![...hits].some((id) => !['ps-download-run', 'shell-download-run', 'quarantine-off'].includes(id));
  if (readable && urls.length && urls.every(isSafe)) return new Set();
  if (hits.size && STEALTH.test(plain)) hits.add('stealth-flags');
  if (hits.size && /\S[ \t]{60,}\S/.test(seg.replace(/^[ \t]*\|.*$/gm, ''))) hits.add('off-screen');
  return hits;
}

function linkSignals(text, outside, repo, isSafe) {
  const hits = new Set();
  const fileHost = outside.some((u) => inList(u.hostname, FILE_HOSTS));
  const binary = outside.some((u) => BINARY_PATH.test(u.pathname) && !SCRIPT_ONLY.test(u.pathname));
  const short = outside.some((u) => inList(u.hostname, SHORTENERS));
  if (fileHost) hits.add('file-host-link');
  if (binary) hits.add('binary-link');
  if (short) hits.add('short-link');
  if ((fileHost || binary || short) && PASSWORD.test(text)) hits.add('archive-password');
  if (outside.some((u) => /\.vsix$/i.test(u.pathname))) hits.add('outside-extension');
  if (outside.some((u) => /^\d{1,3}(?:\.\d{1,3}){3}$/.test(u.hostname) && !privateIp(u.hostname))) hits.add('ip-link');
  if (outside.some((u) => !inList(u.hostname, GITHUB_HOSTS) && imitatesGitHub(u.hostname))) hits.add('lookalike-host');
  for (const m of text.matchAll(/\bhttps?:\/\/([^\s/<>"'`|)\]]{3,200})/gi)) {
    if (/[^\x00-\x7f]/.test(m[1]) && /[a-z]/i.test(m[1]) && foldLookalikes(m[1]) !== m[1]) hits.add('lookalike-host');
  }
  if (/\bgithub\.com\/login\/oauth\/authorize\b[^\s]{0,40}\bclient_id=/i.test(text)) hits.add('oauth-link');
  if (/\b(?:github\.com\/login\/device|microsoft\.com\/devicelogin|microsoft\.com\/link)\b/i.test(text) && /\b[A-Z0-9]{4}-?[A-Z0-9]{4,5}\b/.test(text) && /\b(?:enter|code|use)\b/i.test(text)) hits.add('device-code');

  for (const m of text.matchAll(/\[([^\]\n]{4,200})\]\(\s{0,3}<?(https?:\/\/[^\s)>]{3,500})/gi)) {
    const shown = /^[\s*_`]{0,5}(?:https?:\/\/|www\.)((?:[a-z0-9-]{1,63}\.){1,5}[a-z]{2,24})(?=[/:?#\s]|[\s*_`]{0,5}$)/i.exec(m[1])
      ?? /^[\s*_`]{0,5}((?:[a-z0-9-]{1,63}\.){1,4}(?:com|org|net|io|dev|gov|edu))(?:\/\S{0,200})?[\s*_`]{0,5}$/i.exec(m[1]);
    if (!shown) continue;
    try {
      const a = shown[1].toLowerCase().replace(/^www\./, '');
      const b = new URL(m[2]).hostname.replace(/^www\./, '');
      const base = (h) => h.split('.').slice(-2).join('.');
      const github = inList(a, GITHUB_HOSTS) && inList(b, GITHUB_HOSTS);
      if (base(a) !== base(b) && !github && !isSafe(new URL(m[2]))) hits.add('misleading-link');
    } catch { /* not a URL */ }
  }

  const remote = /\b(?:npm|pnpm|yarn|bun)\s{1,3}(?:i|install|add|x|dlx|exec)\b[^\n]{0,120}?((?:git\+)?https?:\/\/[^\s"'`]{4,300})|\b(?:npx|bunx|uvx)\b[^\n]{0,80}?((?:git\+)?https?:\/\/[^\s"'`]{4,300})|\bpip3?\s{1,3}install\b[^\n]{0,120}?((?:git\+)?https?:\/\/[^\s"'`]{4,300})|\bcargo\s{1,3}install\b[^\n]{0,60}--git\s{1,3}(https?:\/\/[^\s"'`]{4,300})/gi;
  for (const m of text.matchAll(remote)) {
    const target = m[1] ?? m[2] ?? m[3] ?? m[4];
    if (/^git\+https?:\/\/(?:www\.)?(?:github|gitlab)\.com\//i.test(target)) continue; // common and honest
    if (/(?:download\.pytorch\.org|pypi\.org|pythonhosted\.org|registry\.npmjs\.org|registry\.yarnpkg\.com)/i.test(target)) continue;
    if (repo && target.toLowerCase().includes(`github.com/${repo}`)) continue;
    hits.add('remote-package');
  }
  const clone = /\bgit\s{1,3}clone\s{1,3}(?:-\S{1,20}\s{1,3}){0,4}(https?:\/\/[^\s"'`]{4,300})/i.exec(text);
  if (clone && !(repo && clone[1].toLowerCase().includes(`/${repo}`)) && /\btrust\s{1,3}(?:the\s{1,3})?(?:authors?|workspace|folder)|\b(?:run|double-?click)\s{1,3}(?:the\s{1,3})?\S{1,40}\.(?:exe|bat|cmd|ps1|sh)\b/i.test(text)) hits.add('clone-and-run');
  const mentions = new Set(text.match(/(?<![\w/`.])@[a-z\d][a-z\d-]{0,38}/gi) ?? []);
  if (mentions.size >= 8 && outside.length) hits.add('mass-mention');
  return hits;
}

function agentSignals(raw, visible, comments) {
  const hits = new Set();
  const n = hiddenDataLength(raw);
  if (n >= 8) {
    hits.add('invisible-text');
    if (AGENT.test(decodeTags(raw)) || AGENT_SECRET.test(decodeTags(raw))) hits.add('hidden-instructions');
  }
  for (const c of comments) {
    const t = clean(c);
    if (AGENT.test(t) || AGENT_SECRET.test(t)) hits.add('hidden-instructions');
    else for (const id of commandSignals(t, () => false)) if (['ps-download-run', 'encoded-command', 'system-tool-remote', 'shell-download-run'].includes(id)) hits.add('hidden-instructions');
  }
  if (AGENT.test(visible)) hits.add('agent-instructions');
  return hits;
}

/**
 * Score one post.
 * @param {string} body Markdown source of the post.
 * @param {{repo?: string, allow?: string[], accountAgeDays?: number|null, replySeconds?: number|null,
 *          previousBody?: string|null, editDelaySeconds?: number|null, repeated?: boolean}} [ctx]
 * @returns {{score: number, signals: {id: string, points: number, text: string}[], cautionary: boolean}}
 */
export function analyze(body, ctx = {}) {
  const raw = String(body ?? '').slice(0, MAX_INPUT);
  const comments = [];
  // GitHub does not render HTML comments, but AI assistants read them.
  const shown = raw.replace(/<!--([\s\S]*?)(?:-->|$)/g, (_, c) => { comments.push(c.slice(0, 20_000)); return ' '; });
  const text = decodeEntities(clean(shown));
  const repo = (ctx.repo ?? '').toLowerCase();
  const allowed = [...DEFAULT_ALLOWED, ...(ctx.allow ?? [])].map((x) => x.toLowerCase().replace(/^https?:\/\//, ''));

  const isOwnRepo = (u) => {
    if (!repo) return false;
    const path = u.pathname.toLowerCase();
    // Anyone can put files under these paths: pull request refs, commits from
    // forks (reachable by hash) and files attached to comments.
    if (/\/refs\/pull\/|\/pull\/\d+\/|\/[0-9a-f]{7,40}(?:\/|\.zip|\.tar|$)/.test(path)) return false;
    if (u.hostname === 'raw.githubusercontent.com') return path.startsWith(`/${repo}/`);
    return u.hostname === 'github.com' && path.startsWith(`/${repo}/`) && !path.startsWith(`/${repo}/files/`);
  };
  const isSafe = (u) => {
    if (u.username || u.password) return false;
    const full = u.hostname + u.pathname.toLowerCase();
    return isOwnRepo(u) || allowed.some((a) => (a.includes('/') ? full.startsWith(a) : u.hostname === a));
  };

  const hits = new Set();
  for (const seg of segments(text)) for (const id of commandSignals(seg, isSafe)) hits.add(id);
  const outside = parseUrls(text).filter((u) => !isSafe(u) && !privateIp(u.hostname) && u.hostname !== 'localhost');
  for (const id of linkSignals(text, outside, repo, isSafe)) hits.add(id);
  for (const id of agentSignals(raw, text, comments)) hits.add(id);
  if (PASTE_RUN.test(text) && (hits.size || outside.length || /\bjavascript:/i.test(text))) hits.add('paste-and-run');

  const isContent = (id) => RULE[id].kind === 'content';
  if (![...hits].some(isContent)) return { score: 0, signals: [], cautionary: false };

  if (RUN_REQUEST.test(text)) hits.add('run-request');
  if (FIX_CLAIM.test(text)) hits.add('fix-claim');
  if (URGENT.test(text)) hits.add('urgent-alert');
  // A newcomer sharing a log or a build link is normal. Who posted it matters
  // only for a stronger signal, or when the link is presented as the fix.
  const strongest = Math.max(...[...hits].filter(isContent).map((id) => RULE[id].points));
  const authorCounts = strongest >= 30 || ['fix-claim', 'run-request', 'urgent-alert'].some((id) => hits.has(id));
  if (authorCounts && typeof ctx.accountAgeDays === 'number') {
    if (ctx.accountAgeDays < 7) hits.add('account-days-old');
    else if (ctx.accountAgeDays < 60) hits.add('account-new');
  }
  if (authorCounts && typeof ctx.replySeconds === 'number' && ctx.replySeconds >= 0 && ctx.replySeconds <= 120) hits.add('instant-reply');
  if (ctx.repeated) hits.add('repeated-text');
  if (ctx.previousBody != null && (ctx.editDelaySeconds ?? 0) >= 3600
    && analyze(ctx.previousBody, { repo: ctx.repo, allow: ctx.allow }).score === 0) hits.add('edited-in');

  const signals = [...hits].map((id) => ({ id, points: RULE[id].points, text: RULE[id].text })).sort((a, b) => b.points - a.points);
  return {
    score: Math.min(100, signals.reduce((n, s) => n + s.points, 0)),
    signals,
    // People quote a malicious command to warn others. Flag it, but never hide it.
    cautionary: CAUTION.test(text) && !hits.has('hidden-instructions'),
  };
}

export function verdict({ score, cautionary = false }, { warnAt = 40, hideAt = 70 } = {}) {
  if (score >= hideAt && !cautionary) return 'malicious';
  return score >= warnAt ? 'suspicious' : 'clean';
}
