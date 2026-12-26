// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE
import { splitComments } from './comments.js';
import { INSTALLERS } from './installers.js';
import { isAsked, says } from './languages.js';
import { FILE_HOSTS, SHORTENERS, RULE } from './rules.js';
import { clean, decodeBlobs, decoded, decodeTags, foldLookalikes, hiddenDataLength, plainLinks, plainSigns, unfold, withoutMarks, withoutTags } from './normalize.js';
import { steppedDownloads } from './steps.js';

const MAX_INPUT = 140_000; // the longest GitHub text is a release note, 125,000 characters
// brackets count in pairs, as in fix(1).zip
const URL_RE = /https?:\/\/(?:\[[\da-f:.]{2,45}\][^\s<>"'`|)\]};,]{0,500}|(?:\([^\s<>"'`|()\]};,]{0,100}\)|[^\s<>"'`|)\]};,]){3,500})/gi;
const TARGET = '(https?:\\/\\/(?:\\([^\\s()<>]{0,100}\\)|[^\\s)>]){3,500})';

const FETCHERS = 'irm|iwr|invoke-restmethod|invoke-webrequest|start-bitstransfer|curl(?:\\.exe)?|wget(?:\\.exe)?';
const PS_FETCH = new RegExp(`\\b(?:${FETCHERS}|downloadstring|downloadfile|downloaddata|openread|getstringasync|getbytearrayasync|resolve-dnsname|winhttprequest|xmlhttp)\\b`, 'i');
// PowerShell is fine with an address that has no https://
const LABEL = '[a-z0-9\\u00a1-\\uffff][a-z0-9\\u00a1-\\uffff-]{0,62}';
// a name, or an address as [2001:db8::1], 3405803781 or 0xCB007105
const HOST = `(?:${LABEL}(?:[.\\u3002]${LABEL}){1,5}|\\[[\\da-f:.]{2,45}\\]|\\d{8,10}|0x[\\da-f]{8})`;
const BARE_HOST = new RegExp(`\\b(?:${FETCHERS})\\s{1,5}(?:-\\w{1,20}(?:\\s{1,5}|:\\s{0,3})){0,6}["']{0,2}(${HOST}(?::\\d{1,5})?(?:[/?][^\\s"'\`|);]{0,200})?)(?=["'\`\\s)|;]|$)`, 'gi');
// the word has to be the command itself, not "curl" in a sentence
const COMMAND_FETCH = new RegExp(`(?:^|[^\\w.-])(?:${FETCHERS})(?=["']?(?:\\s|$))([\\s\\S]{0,4000})`, 'i');
const BUILT_ADDRESS = new RegExp(`\\b(?:${FETCHERS})\\s{1,5}(?:-\\w{1,20}\\s{1,5}){0,6}["']?[($]|\\bdownload(?:string|file|data)\\s{0,3}\\(\\s{0,3}[($]`, 'i');
const JOINED = /-join\b|\[string\]::(?:join|concat|format)|["']\s{0,3}-f\s{0,3}["'$]|-replace\b|\.(?:replace|substring|insert|remove)\(|\[array\]::reverse|\[-1\.\.|["')\w]\s{0,3}\+\s{0,3}["'($]/i;
// iex is also the Elixir shell, so leave `iex -S mix` and `iex>` prompts alone
const PS_RUN = /\biex\b(?!\s*(?:>|\(\d+\)>|-S\b|--))|\binvoke-expression\b|\[scriptblock\]::create|\bstart-process\b|\bsaps\b|\binvoke-item\b|&\s{0,3}\(?["']?\$\w|\|\s{0,5}(?:powershell|pwsh|cmd)(?:\.exe)?\b|\[(?:system\.)?reflection\.assembly\]::load|\binvoke-command\b|(?:^|[;|&]\s{0,5})\.\s{1,3}["']?\$\w|[&.]\s{0,3}\(\s{0,3}(?:gcm|gal|get-command|get-alias)\s{1,3}["']?[\w-]{0,20}[*?[]|[&.]\s{0,3}\(\s{0,3}['"][^\n|;]{1,20}[^\n;]{1,60}\)\s{0,3}\(\s{0,3}(?:irm|iwr|invoke-(?:rest|web)\w{3,10})\b|\.(?:invokescript|addscript)\s{0,3}\(/i;
const PS_HINT = /\b(?:powershell|pwsh|irm|iwr|iex|invoke-\w{3,20}|new-object|downloadstring)\b/i;
const FOLDER = '(?:\\/[\\w./-]{0,60}\\/)?';
// "| python3 -c 'print(...)'" and "| python3 parse.py" only read the answer, unless the code runs what it gets
const READS = `(?![\\d.]{0,5}\\s{1,5}(?:-m\\s{1,3}json\\.tool\\b|(?:-\\w{1,8}\\s{1,3}){0,3}-\\w{0,6}[cep]\\b(?![\\s\\S]{0,1500}(?:exec|eval|\\b(?:system|popen|spawn|subprocess|child_process|passthru|qx|vm|runpy|importlib|getattr|globals|__\\w{1,20}__|new\\s{1,3}function)\\b))|[\\w./~-]{1,100}\\.(?:py|m?js|rb|pl|php)\\b))`;
const STARTERS = 'sudo|doas|exec|nohup|command|time|timeout|nice|setsid|stdbuf|busybox';
const INTERPRETER = `(?:[({]\\s{0,3}(?:cd\\s[^\\n|&;]{1,60}(?:&&|;)\\s{0,3})?)?(?:(?:${STARTERS})\\s{1,5}(?:(?:-[ugpn]\\s{1,3}[\\w-]{1,32}|-[\\w=-]{1,30}|\\d{1,6}[smhd]?)\\s{1,5}){0,4}){0,3}(?:${FOLDER}env\\s{1,5})?(?:\\w{1,40}=\\S{0,80}\\s{1,5}){0,4}["'\\\\]?${FOLDER}(?:(?:(?:ba|z|da|k|fi|a|c|tc)?sh|osascript)\\b|\\$\\{?SHELL\\b|(?:\\.|source)\\s{1,3}/dev/(?:stdin|fd/0)\\b|(?:python3?|perl|ruby|node|php)\\b${READS})`;
// they pass on what they get
const FILTER = `\\s{0,5}(?:sudo\\s{1,5})?${FOLDER}(?:tee|tac|rev|cat|head|tail|gunzip|g?zip|zcat|xz|unxz|xzcat|bunzip2|bzip2|bzcat|zstd|unzstd|zstdcat|lz4|brotli|funzip|tar|gpg|pv|tr|sed|awk|grep|cut|jq|sort|uniq|fold|iconv|dos2unix|base64|base32|xxd|openssl|perl|python3?|ruby|node|php)\\b`;
// a | in quotes does not end the command, as in sed 's|a|b|'. A \| does, because a table on GitHub needs the \ and does not show it.
const QUOTED = `(?:[^\\n|'"\\\\]|\\\\(?:[^\\n|]|(?=\\|))|'(?:[^'\\n]{0,300}'|(?![^'\\n]{0,300}'))|"(?:(?:[^"\\\\\\n]|\\\\[^\\n]){0,300}"|(?!(?:[^"\\\\\\n]|\\\\[^\\n]){0,300}")))`;
const pipeInto = (before, char) => new RegExp(`${before}\\b(?:curl|wget)\\b${char}{0,600}(?:\\|&?(?:${FILTER}${char}{0,120}\\|&?){0,20}(?:\\s{0,5}tee\\b${char}{0,120}>\\()?|>\\s{1,3}>\\()\\s{0,5}${INTERPRETER}`, 'i');
// where the whole command stands in quotes, the next quote ends it: echo 'curl ...' | sh
const SH_PIPES = [pipeInto('', QUOTED), pipeInto(`["'][^"'\\n|]{0,80}`, '[^\\n|]')];
const CURL_TALK = /\b(?:curl|wget)(?:\s{1,3}-{1,2}[\w-]{1,20}){0,4}\s{0,3}(?:\.{2,3}|<[\w -]{1,20}>|url)?\s{0,3}\|/i;
const SH_SUBST = /\b(?:(?:ba|z|da)?sh\s{1,5}-c|eval|source|python3?\s{1,5}-c|osascript\s{1,5}-e)\s{1,5}["']?(?:\$\(|<\(|`)\s{0,5}(?:curl|wget)\b|(?:\b(?:ba|z|da)?sh|\bsource|(?:^|[;&]\s{0,3})\.)\s{1,5}<\(\s{0,5}(?:curl|wget)\b|\b(?:ba|z|da)?sh\s{0,3}<<<\s{0,3}["']?(?:\$\(|`)\s{0,5}(?:curl|wget)\b/im;
const SH_FETCH = /\b(?:curl|wget)\b[^\n]{0,600}/i;
const SH_THEN_RUN = /\bchmod\s{1,5}(?:\+x|[0-7]{3,4}|[ua]\+x)\b[^\n]{0,200}(?:&&|;|\n)\s{0,5}(?:sudo\s{1,5})?(?:\.\/|\/tmp\/|~\/|\$)/i;
// curl -o a.dmg ... && hdiutil attach ... && open /Volumes/...
const DISK_THEN_RUN = /\b(?:curl|wget)\b[^\n]{0,400}\.(?:dmg|iso)\b[^\n]{0,300}(?:&&|;|\n)\s{0,5}hdiutil\s{1,3}(?:attach|mount)\b[^\n]{0,300}(?:&&|;|\n)\s{0,5}open\b/i;
const PYTHON_FETCH = /\bpython[\d.]{0,5}(?:\.exe)?\s{1,3}(?:-\w{1,3}\s{1,3}){0,2}-\w{0,3}c\s(?=[^\n]{0,600}https?:\/\/\w)[^\n]{0,400}\b(?:exec|eval)\s{0,2}\([^\n]{0,200}\b(?:urlopen|requests\s{0,2}\.\s{0,2}get|httpx\s{0,2}\.\s{0,2}get)\b/i;
const CMD_THEN_RUN = /\b(?:curl|wget)(?:\.exe)?\b[^\n]{0,400}(?:&&?|;)\s{0,5}(?:start\s{1,5}(?:""\s{0,3})?)?["']?(?:explorer(?:\.exe)?\s{1,3}\/select,\S{1,200}\.(?:msi|exe|js|vbs|hta|bat|cmd|lnk)\b|(?:wscript|cscript|mshta|rundll32|regsvr32|msiexec|powershell)(?:\.exe)?\s|%\w{2,20}%\\|(?:\.\\)?[\w.-]{1,60}\.(?:exe|bat|cmd|vbs|js|hta|msi|ps1)\b)/i;
const DECODE_RUN = new RegExp(`\\b(?:base64\\s{1,5}(?:-i?d\\w{0,2}|-D|--d\\w{0,5})|xxd\\s{1,5}-r|openssl\\s{1,5}(?:enc|base64)\\b[^\\n|]{0,80}-d)\\b[^\\n]{0,200}\\|\\s{0,5}${INTERPRETER}|\\b(?:ba|z)?sh\\b[^\\n]{0,20}(?:\\$|<)\\([^\\n]{0,4000}\\bbase64\\s{1,5}(?:-d|-D|--decode)`, 'i');
// printf '\x63\x75...' | sh
const BYTES_RUN = new RegExp(`\\b(?:printf|echo)\\b[^\\n|]{0,200}(?:\\\\x[\\da-f]{2}|\\\\0?[0-7]{3}){3}[^\\n|]{0,4000}\\|\\s{0,5}${INTERPRETER}`, 'i');
const PS_ENCODED = /\b(?:powershell|pwsh)(?:\.exe)?\b[^\n]{0,300}\s[-/]e(?:n(?:c(?:o\w{0,12})?)?|c)?\s{1,5}["']?[a-z0-9+/=]{24}/i;
const FROM_BASE64 = /\bfrombase64string\b/i;
const CHAR_CODES = /(?:\[char\]\s{0,3}\(?(?:0x)?[\da-f]{2,4}[^\n]{0,40}){3}|(?:\b\d{2,5}\s{0,2},\s{0,2}){8}[^\n]{0,80}\[char/i;
const REMOTE = '(?:https?:|\\\\\\\\[\\w.-]{1,100}(?:@\\w{1,6}){0,2}\\\\)';
const COVERT_TOOL = [
  new RegExp(`\\bmshta(?:\\.exe)?["']?\\s{1,5}["']?(?:${REMOTE}|javascript:|vbscript:)`, 'i'),
  new RegExp(`\\b(?:regsvr32|rundll32|wscript|cscript|regasm|installutil|cmstp|odbcconf)(?:\\.exe)?["']?(?=\\s)[^\\n[\\]\\x60]{0,200}${REMOTE}`, 'i'),
  /\bfinger(?:\.exe)?\s{1,5}[\w.-]{0,60}@[\w.-]{3,100}[^\n]{0,60}\|/i,
  /\bnslookup(?:\.exe)?\b[^\n]{0,200}\|[^\n]{0,200}\b(?:powershell|pwsh|cmd|iex)\b/i,
  /\b(?:net\s{1,3}use|pushd)\b[^\n]{0,60}\\\\[\w.-]{1,100}@(?:ssl|\d{2,5})\b[^\n]{0,300}&/i,
  /\bconhost(?:\.exe)?\b[^\n]{0,40}--headless\b[^\n]{0,60}\b(?:powershell|pwsh|cmd|mshta|curl)\b[^\n]{0,200}\b(?:irm|iwr|invoke-|curl|https?:|-enc)/i,
  /\becho\b[^\n]{0,200}\bcreateobject\b[^\n]{0,400}(?:winhttp|xmlhttp|wscript\.shell)/i,
  /\b(?:search-ms|ms-(?:word|excel|powerpoint|msdt)):[^\s]{0,80}(?:https?:|\\\\)/i,
  /\bcurl\b[^\n|]{0,400}\|\s{0,5}(?:nohup\s{1,5})?osascript\b/i,
  // finger, or a program named only by where f*n*er, whose answer is run line by line
  /\bfor\s{1,3}\/f\b[^\n]{0,80}?\bin\s{0,3}\(?[^\n]{0,60}?(?:\bfinger(?:\.exe)?\s{1,5}[\w.-]{0,60}@|\bwhere(?:\.exe)?\s[^'\n]{0,40}?[*?][\w.]{1,12}[*?])/i,
  /\bpcalua(?:\.exe)?["']?\s{1,5}-a\s[^\n]{0,200}(?:\\\\|https?:|\b(?:mshta|powershell|pwsh|cmd|rundll32|wscript|cscript|msiexec)\b|%(?:public|temp|appdata|localappdata)%)/i,
  // a program from a remote folder, under a harmless name
  /\bpushd\s{1,3}["']?\\\\[\w.-]{3,100}\\[^\n&]{0,200}&{1,2}[^\n]{0,20}\b(?:rundll32|regsvr32|mshta|wscript|cscript)\b/i,
  /[\w.-]{3,100}@ssl(?:@\d{1,5})?\\[^\s&|]{0,300}(?:["']?\s{0,3}&|\.(?:lnk|exe|hta|js|vbs|cmd|bat|dll)\b)/i,
  /\bnet\s{1,3}use\s{1,3}[a-z*]:?\s{1,3}["']?https?:[^\n]{0,300}&\s{0,3}["']?[a-z]:\\/i,
  // a script that the page has left in the cache of the browser
  /\bfor\s{1,3}\/r\b[^\n]{0,300}\bcopy\b[^\n]{0,100}\.(?:bat|cmd|ps1|exe|js|vbs)\b[^\n]{0,60}&/i,
  /\b(?:powershell|pwsh)\b[^\n]{1,200}\b(?:get-clipboard\b[^\n]{0,200}\|\s{0,3}(?:iex|invoke-expression)\b|(?:iex|invoke-expression)[\s("$]{1,5}get-clipboard\b)/i,
  /\bwindowsinstaller\.installer\b[^\n]{0,300}\binstallproduct\s{0,3}\(/i,
  /\bapplescript:\/\/com\.apple\.scripteditor\S{0,60}[?&]script=/i,
];
const SYSTEM_TOOL = [
  new RegExp(`\\b(?:msiexec|msbuild|forfiles|hh)(?:\\.exe)?(?=\\s)[^\\n[]{0,200}${REMOTE}`, 'i'),
  /\bcertutil(?:\.exe)?\b[^\n]{0,200}[-/](?:urlcache\b|verifyctl\b[^\n]{0,100}https?:)/i,
  /\bbitsadmin(?:\.exe)?\b[^\n]{0,200}\/transfer\b/i,
  /\bcurl(?:\.exe)?\s(?=[^\n|]{0,300}[.:])[^\n|]{0,400}\|\s{0,5}cmd(?:\.exe)?(?![\w.-])/i,
  /\bfor\s{1,3}\/f\b[^\n]{0,80}?\bin\s{0,5}\(?\s{0,3}["'`]{0,2}\s{0,3}(?:curl|powershell|pwsh|mshta|certutil)\b(?=[^\n]{0,300}(?:https?:|\.\w))[^\n]{0,400}?[)"'`]\s{0,3}do\s{1,3}@?\(?\s{0,3}(?:(?:call|start|cmd(?:\.exe)?\s{1,3}\/\w)\s{1,3})?["']?%/i,
  /\bssh\b[^\n]{0,80}-o\s{0,3}["']?LocalCommand\b/i,
];
const STEALTH = /-w(?:i(?:n(?:d\w{0,9})?)?)?\s{1,5}(?:h(?:id(?:den)?)?|1)\b|-e(?:xecutionpolicy|p|x|xec)\s{1,5}(?:bypass|unrestricted)\b|\bstart\s{1,3}(?:""\s{0,3})?\/min\b|\bnohup\b/i;
const SECURITY_OFF = /\bset-mppreference\b[^\n]{0,80}-disable|\badd-mppreference\b[^\n]{0,80}-exclusion|\bspctl\b[^\n]{0,20}--(?:master|global)-disable|\bcsrutil\s{1,3}disable|\b(?:disable|turn\s{1,3}off|deactivate|pause)\s{1,3}(?:your\s{1,3}|the\s{1,3}|windows\s{1,3}|any\s{1,3})?(?:antivirus|anti-virus|windows\s{1,3}defender|defender|real-?time\s{1,3}protection|smart\s?screen|gatekeeper)\b/i;
const QUARANTINE = /\bxattr\s{1,5}(?:-\w{1,4}\s{1,5}){0,3}(?:com\.apple\.quarantine\b|-c|\/|~|\$)|\bxattr\s{1,5}-\w{0,3}[cd]/i;
const PASSWORD_PROMPT = /\bdisplay\s{1,3}dialog\b[^\n]{0,400}\bhidden\s{1,3}answer\b|\bget-credential\b[^\n]{0,300}(?:\birm\b|\biwr\b|invoke-)|\bdscl\b[^\n]{0,60}-authonly\b/i;

const PLACE = '(?:powershell|terminal|cmd|command\\s{1,2}prompt|run\\s{1,2}(?:dialog|box|window)|(?:browser\\s{1,2}|devtools\\s{1,2}|dev\\s{1,2}tools\\s{1,2}|javascript\\s{1,2})?console|address\\s{1,2}bar|script\\s{1,2}editor)';
const PASTE_RUN = new RegExp(`\\bwin(?:dows)?(?:\\s{1,3}(?:key|logo))?\\s{0,3}(?:\\+|-)\\s{0,3}[rx]\\b|\\bpaste\\s{1,3}(?!the\\s(?:output|error|log|result))(?:[^\\s.]{1,30}\\s{1,3}){0,8}(?:in|into|inside)\\s{1,3}(?:[^\\s.]{1,20}\\s{1,3}){0,4}${PLACE}\\b|\\bopen\\s{1,3}(?:[^\\s.]{1,20}\\s{1,3}){0,4}${PLACE}\\b[^\\n]{0,80}\\bpaste\\b(?!\\s{1,3}the\\s(?:output|error|log|result))`, 'i');
// in a browser console the pasted script is the attack, no download needed
const BROWSER_PASTE = /\bjavascript:\s{0,3}\S|\bfetch\(\s{0,3}["'`]https?:[^\n]{0,200}\beval\b|\beval\(\s{0,3}(?:atob|await)\b/i;
const RUN_REQUEST = new RegExp(`\\b(?:run|execute|enter|use|type)\\s{1,3}(?:this|it|the\\s{1,3}following|these|that|below)\\b[^\\n]{0,60}\\b${PLACE}\\b|\\b(?:in|open)\\s{1,3}(?:[^\\s.]{1,20}\\s{1,3}){0,3}${PLACE}\\b[^\\n]{0,40}\\b(?:run|execute|enter)\\s{1,3}(?:this|it|the\\s{1,3}following)\\b|\\brun\\s{1,3}(?:this|the\\s{1,3}following)\\s{1,3}(?:command|script|fix|one-?liner)\\b|\\b(?:in|with|using|via)\\s{1,3}(?:an?\\s{1,3})?(?:\\w{1,13}\\s{1,3})?${PLACE}(?:\\s{1,3}\\([^)\\n]{1,60}\\))?\\s{0,3}:|\\bpaste\\s{1,3}(?:this|it|the\\s{1,3}(?:code|line|command))\\b`, 'i');
const FAKE_CHECK = /\b(?:i(?:'|\s{1,3}a)m\s{1,3}not\s{1,3}a\s{1,3}robot|(?:re)?captcha\s{1,3}(?:verification|id)|verification\s{1,3}(?:id|code|hash)\s{0,3}[:#]|verify\s{1,3}(?:that\s{1,3})?you\s{1,3}are\s{1,3}(?:human|not)|cloudflare\s{1,3}(?:id|verification|ray))/i;
const FIX_CLAIM = /\b(?:this|it|that|which)\s{1,3}(?:\w{1,10}\s{1,3})?(?:fixed|solved|resolved|cleared|sorted)\s{1,3}(?:it|this|that|my|the|everything|for\s{1,3}me)\b|\b(?:this|that)\s{1,3}(?:fixes|solves|resolves)\s{1,3}(?:it|the\s{1,3}(?:issue|problem|error|bug|crash))\b|\bit\s{1,3}worked\s{1,3}after\s{1,3}(?:i|that|this|running)\b|\b(?:fixed|solved|resolved|sorted|cleared)\s{1,3}(?:it|this|that|my\s{1,3}\w{1,15}|the\s{1,3}(?:same\s{1,3})?(?:issue|problem|error|bug|crash))\b|\b(?:worked|works|did\s{1,3}the\s{1,3}trick)\s{1,3}for\s{1,3}me\b|\b(?:hasn|haven)['’]?t\s{1,3}(?:\w{1,12}\s{1,3}){1,3}since\b|\bstopped\s{1,3}(?:right\s{1,3}after|completely|after\s{1,3}that)\b|\bto\s{1,3}fix\s{1,3}your\s{1,3}\w{1,12}\b|\b(?:download|use|try)\s{1,3}(?:the|this)\s{1,3}(?:patched|fixed|fix|patch)\b/i;
const SAME_HERE = /\b(?:had|got|hit)\s{1,3}the\s{1,3}(?:exact\s{1,3})?same\b|\bsame\s{1,3}(?:issue|problem|bug|error|thing)\s{1,3}here\b/i;
const URGENT = /\b(?:unusual|suspicious|unauthori[sz]ed)\s{1,3}(?:login|sign-?in|access|activity)|\b(?:update|patch|act)\s{1,3}immediately\b|\bcritical\s{1,3}(?:security\s{1,3})?(?:vulnerability|update|alert|exploit)\b|\b(?:severe|serious)\s{1,3}(?:security\s{1,3})?(?:vulnerability|exploit)\b|\b(?:immediate|urgent)\s{1,3}(?:security\s{1,3})?(?:update|action|patch)\s{1,3}(?:is\s{1,3})?(?:required|needed|necessary)\b|\bsecurity\s{1,3}(?:alert|vulnerability\s{1,3}detected)\b|\baccount\s{1,3}(?:will\s{1,3}be|has\s{1,3}been)\s{1,3}(?:suspended|locked|deleted|restricted|compromised)\b|\bgithub\s{1,3}(?:security|support|scanner)\s{0,3}(?:team|notice)?\b/i;
const PATCHED = /\b(?:patched|fixed|repaired|hot-?fix(?:ed)?|cracked)\s{1,3}(?:[\w.-]{1,14}\s{1,3}){0,2}(?:builds?|version|release|binary|binaries|exe|dll|zip|archive|installer|package|client|copy|apk|jar)\b|\b(?:download|grab|get|install)\s{1,3}(?:[\w.-]{1,12}\s{1,3}){0,2}(?:patch(?:ed)?|fix(?:ed)?|hot-?fix)\b/i;
const PASSWORD = /(?:^|[^\p{L}\w-])(?:password|passcode|pass|pwd|pw)\s{0,3}(?:is\s|:|-\s|：)[\s*_`]{0,4}(?![!$<{(*[]|(['"])\1(?!\w))\S/imu;
// "password for the zip is x" and "password → x". A "password=x" is mostly somebody's settings.
const PASSWORD_BARE = /(?:^|[\s(*_`])(?:password|passcode|pass|pwd|pw)(?:\s{1,3}(?:for|of|to)\s{1,3}(?:\w{1,12}\s{1,3}){0,2}(?:archive|zip|rar|7z|files?|folder|download|it)\s{0,3}(?:is\s|:)|\s{0,3}(?:→|[-=]>))\s{0,3}(?![=!$<{(*[]|(['"])\1(?!\w))\S/im;
// "password: required" is an error message
const NO_PASSWORD = /(?:\bis|\bmust|[:：=-]|\best|\bist|\bes|\bjest|\bé|\blà|是|は|는|은)\s{0,3}["'“«*_`]{0,3}\s{0,2}(?:(?:be|required|missing|invalid|incorrect|wrong|empty|blank|null|none|undefined|too|not|expired|changed|must|cannot|should|visible|hidden|shown|displayed|masked|saved|stored|sent|logged|printed|leaked|exposed|entered|typed|accepted|rejected|refused|checked|verified|encrypted|hashed|salted|reset|requested|needed|optional|correct|valid|hard-?coded|longer|shorter|in|sent|being|always|never|still|the|a|field|shows|visible|sichtbar|im)(?![\p{L}\d_])|visible|erforderlich|requis|obligator|obrigat|obbligator|wymagan|обязател|обов|bắt buộc|wajib|gerekli|zorunlu|必填|必须|必須|필수|مطلوب|आवश्यक|अनिवार्य)/giu;
// "PASS: Lint check." is a test result, when there are more lines like it
const TEST_LINE = /^[ \t]{0,8}(?:[-*]\s{1,3})?(?:PASS|FAIL)(?:ED)?:\s/gm;
const PASSED = /^([ \t]{0,8}(?:[-*]\s{1,3})?)PASS(?:ED)?:(?=\s{1,3}[A-Za-z-]{2,20}\s)|\bpass(?:ed)?:(?=\s{0,3}\d{1,6}\s{0,3}[|,;/]\s{0,3}fail)/gim;
// a password for a test account is no password for an archive
const LOGIN = /\b(?:log-?ins?|sign-?in|user(?:name)?|e-?mail|admin|(?:test|demo)\s{1,3}(?:account|user)|usuari[oa]|usuário|utilisateur|benutzer\p{L}{0,8}|utente|kullanıcı\p{L}{0,5}|giriş|użytkownik\p{L}{0,3}|akun)(?![\p{L}\d])|логин|логін|пользовател|користувач|用户|用戶|账[号户]|帳[號戶]|登[录錄入]|ユーザー|ログイン|アカウント|계정|사용자|로그인|아이디|المستخدم|यूज़र|यूजर|tài khoản/iu;
// "here is a disk image, authenticate with the password x"
const LOGIN_WITH = /\b(?:authenticate|log\s?in|sign\s?in)\s{1,3}(?:with|using)\s{1,3}(?:the\s{1,3})?(?:password|passcode)\b/i;
const ARCHIVE = /\.(?:zip|rar|7z|exe|msi|iso|dmg|jar|apk)\b/i;
const FIX_ARCHIVE = /(?:^|[^a-z])(?:hot)?(?:fix|patch|update|repair|solution|solved|workaround)(?:e[ds]|er)?(?:[^a-z][^/]{0,80})?\.(?:zip|rar|7z|exe|msi|apk)$/i;
// logs, examples and fonts are not offered as a fix
const NO_FIX = /(?:^|[^a-z])(?:logs?|repro\w{0,10}|failed|before|after|manual|docs?|tests?|samples?|examples?|screenshots?|fonts?|diff|sources?|src)(?:[^a-z]|$)/i;
const DESK = '(?:(?:web|live|online|customer|official)\\s{1,3})?(?:support|help\\s?desk|customer\\s{1,3}(?:care|service)|live\\s{1,3}(?:chat|agents?))';
const SUPPORT = new RegExp(`\\b(?:contact|reach(?:\\s{1,3}out)?(?:\\s{1,3}to)?|message|(?:chat|talk|speak|connect)\\s{1,3}(?:to|with)|write\\s{1,3}to)\\s{1,3}(?:[\\w'’-]{1,12}\\s{1,3}){0,3}${DESK}\\b|\\b(?:via|through|visit|open|start)\\s{1,3}(?:(?:an?|the|our|their|this)\\s{1,3})?(?:(?:web|live|online|customer|official)\\s{1,3}(?:support|chat)|support\\s{1,3}(?:ticket|chat|desk|portal|page))\\b`, 'i');
const AGENT_CHAT = /\b(?:to\s{1,3}an?\s{1,3}agent\b|(?:initiate|start)\s{1,3}(?:an?\s{1,3})?(?:live\s{1,3})?(?:chat|conversation)\b|(?:live\s{1,3})?chat\s{1,3}(?:icon|button)\b|support\s{1,3}(?:line|agents?|team)\b)/i;
const LINK_TEXT = /\[([^\][\n]{1,80})\]\s?\(\s{0,3}<?https?:\/\/$/i;
const SUPPORT_NAME = /\[[^\][\n]{0,60}\b(?:support|help\s?(?:cent(?:er|re)|desk)|live\s?chat)(?:\s{1,3}(?:page|portal|request|team))?[\s*_]{0,3}\]\s?\(\s{0,3}<?https?:\/\/$/i;
const CAUTION = /\b(?:do\s?n[o']?t|never|nobody\s{1,3}should|(?:won|wouldn)['’]?t)\s{1,3}(?:\w{1,10}\s{1,3}){0,2}(?:run|execute|open|click|download|paste|install|trust)\b|(?<!\bnot\s)(?<!\bno\s)(?<!\bnot\sa\s)(?<!\banti[ -]?)\b(?:malware|malicious|virus(?:es)?|trojan|scam(?:mer)?s?|infostealer|stealer|phishing|obfuscated|spam|rat\s{1,3}malware)\b/i;
// The words above turn up in lures too ("don't open a new issue"). When a post also
// sells a command, the warning has to be about that command.
const BAD = '(?:malware|malicious|virus(?:es)?|trojan|scam(?:mer)?s?|infostealer|stealer|phishing|obfuscated|spam)';
const AIMED = new RegExp([
  '\\b(?:do\\s?n[o\']?t|never|nobody\\s{1,3}should|(?:i|we)\\s{1,3}(?:won|wouldn)[\'’]?t)\\s{1,3}(?:\\w{1,10}\\s{1,3}){0,2}(?:run|execute|open|click|download|paste|install|trust)\\s{1,3}(?:on\\s{1,3})?(?:(?:this|that|it|them|these|those|any\\s{1,3}of\\s{1,3}(?:this|these|it))\\b|(?:the\\s{1,3}|any\\s{1,3}|random\\s{1,3}|unknown\\s{1,3})(?:\\w{1,12}\\s{1,3}){0,2}(?:commands?|scripts?|links?|files?|code|archives?|zip|comments?)\\b)(?!\\s{1,3}(?:twice|again|as|with|without|unless|until|before|while|more|in|from|on|if)\\b)',
  `\\b(?:this|that|it|these|those|above|links?|commands?|scripts?|comments?|files?|accounts?|users?|contains?|careful|beware|warning|reported|nice|obvious|likely|probably|possibly)\\b[^\\n.!?]{0,80}\\b${BAD}\\b`,
  `^\\W{0,10}(?:\\w{1,12}\\s{1,3}){0,2}${BAD}\\W{0,10}$`,
].join('|'), 'im');
// "it is not a virus", "Defender calls it a trojan, that is a false positive"
const REASSURED = new RegExp(`\\bfalse\\s{1,3}(?:positive|alarm)|\\b(?:not|no|isn['’]?t|without|zero|free\\s{1,3}of)\\s{1,3}(?:\\w{1,10}\\s{1,3}){0,2}${BAD}\\b`, 'i');
// "this command removes the malware" sells a command, it does not warn about it
const CLEANUP = new RegExp(`\\b(?:remov|clean|delet|stop|block|prevent|fix|kill|scan|eliminat)\\w{0,4}\\s{1,3}(?:\\w{1,12}\\s{1,3}){0,4}${BAD}\\b|\\b(?:log|console|error|warning)\\s{1,3}spam\\b`, 'gi');
// "is this legit?", "looks like an attack", "now my sessions are gone"
const DOUBT = /\b(?:is|are|was)\s{1,3}(?:this|that|it|these|the\s{1,3}(?:\w{1,12}\s{1,3}){1,2}?)\s{0,3}(?:\w{1,12}\s{1,3}){0,2}(?:legit\w{0,6}|safe|malware|malicious|scam|virus|trustworthy)\b[^.!\n]{0,60}\?|^\W{0,5}(?:legit|safe|scam|malware)\s?\?|\blooks?\s{1,3}like\s{1,3}(?:an?\s{1,3})?(?:attack|malware|scam|phishing)\b|\bi(?:['’]ve)?\s{1,3}(?:have\s{1,3})?reported\s{1,3}(?:this|that|the|both)\s{1,3}(?:user|account|comment|reply|post|spam|scam|malware)\b|\b(?:got|been|was|were)\s{1,3}(?:hacked|compromised|infected)\b|\bsessions?\s{1,3}(?:are|were|got)\s{1,3}(?:gone|stolen|hijacked)\b/im;
// "Is this safe? Sure" and "worked for me, is it legit?" are the seller talking
const SELF_SOLD = /\?\s{0,3}(?:yes|yep|yeah|sure|of\s{1,3}course|i\s{1,3}(?:think\s{1,3}so|checked|reviewed)|it\s{1,3}(?:is|was)|works?|for\s{1,3}me|no\s{1,3}problems?|sí|sim|oui|ja|tak|evet|да|はい|네|安全)(?![\p{L}])|\b(?:fixed|solved|sorted|worked|works|did\s{1,3}the\s{1,3}trick)\b[^.\n]{0,20}\bfor\s{1,3}me\b(?![^\n]{0,60}\b(?:but|until|then|now)\b)/iu;
const ASSURED = /\b(?:yes|yep|yeah|totally|perfectly|completely|100\s?%)\b[^\n]{0,20}\b(?:safe|legit|clean|official)\b|\b(?:it|this|that)(?:['’]s|\s{1,3}is)\s{1,3}(?:\w{1,10}\s{1,3})?(?:safe|legit|clean|official|real|not\s{1,3}(?:an?\s{1,3})?(?:scam|malware|virus|attack))\b(?![^\n]{0,60}\?)/i;
// replies sent by mail drag the whole thread along
const MAIL_REPLY = /(?<!-)-{2,}\s{0,3}(?:replied|original|forwarded)\s{1,3}message\s{0,3}-{2,}|\*{3}@\*{3}\.\*{3}|^On\s[^\n]{5,200}\bwrote:\s*$/im;

// English is above, the other languages are in languages.js
// "this never fixed it for me", "nobody has solved it" and "not sure this fixes it" claim nothing
const NO_FIX_CLAIM = new RegExp('(?:(?:\\b(?:not|cannot|no\\s{1,3}longer|never|nothing|nobody|no\\s{1,3}one|hardly|barely|partly|partially|sometimes|(?:none\\s{1,3}of|not\\s{1,3}even|nothing\\s{1,3}(?:in|on|from|of|here|above|below|about))(?:\\s{1,3}(?!(?:but|until|except|unless|then|so)\\b)\\w{1,15}){0,5}|no\\s{1,3}(?:version|solution|fix|answer|command|script|suggestion|workaround|update|comment|advice|tip|method|option|patch|amount)(?:\\s{1,3}(?!(?:but|until|except|unless|then|so|this|that|it)\\b)\\w{1,15}){0,5}|(?:none|neither|not\\s{1,3}(?:a\\s{1,3}single\\s{1,3})?one)(?:\\s{1,3}of\\s{1,3}(?:this|that|these|those|them|it))?|neither\\s{1,3}\\w{1,12}|neither(?:\\s{1,3}[\\w.-]{0,19}\\w){1,3}?\\s{1,3}nor(?:\\s{1,3}(?!(?:but|until|except|unless|then|so|this|that|it)\\b)[\\w.-]{0,19}\\w){1,3}|nothing\\s{1,3}(?:i|we)(?:[\'’]ve)?(?:\\s{1,3}\\w{1,12}){1,3})|n[\'’]t)'
  + '|\\b(?:not\\s{1,3}sure|unsure|unclear|wonder|doubt|can(?:not|[\'’]t)\\s{1,3}say|don[\'’]t\\s{1,3}(?:think|believe))\\s{1,3}(?:(?:if|that|whether)\\s{1,3})?(?:this|that|it))\\s{1,3}'
  + '(?:(?:have|has|had|been|be|really|actually|yet|fully|completely|even|ever|seem|appear|to)\\s{1,3}){0,3}(?:fix(?:ed|es)?|solve[ds]?|resolve[ds]?|cleared|sorted|work(?:s|ed)?)\\b', 'gi');
// a sentence ends at an empty line, and at a line break when the next line starts with a capital
const claimsInEnglish = (t) => FIX_CLAIM.test(t) && t.split(/\n[^\S\n]*(?:\n|(?=[A-Z]))/).some((part) => {
  const said = part.replace(NO_FIX_CLAIM, ' - ');
  return [...said.matchAll(new RegExp(FIX_CLAIM, 'gi'))].some((m) => !isAsked(said.slice(m.index + m[0].length, m.index + m[0].length + 80)));
});
const claimsFix = (t) => claimsInEnglish(t) || says('fix', t);
// "same error here" is how honest bug reports start as well
const sameHere = (t) => SAME_HERE.test(t) || says('same', t);
const asksToRun = (t) => RUN_REQUEST.test(t) || says('run', t);
const asksToPaste = (t) => PASTE_RUN.test(t) || says('paste', t);
const sellsIt = (t) => claimsFix(t) || sameHere(t) || asksToRun(t) || asksToPaste(t) || PATCHED.test(t) || says('patched', t);
const sellsInEnglish = (t) => [FIX_CLAIM, SAME_HERE, RUN_REQUEST, PASTE_RUN, PATCHED].some((re) => re.test(t));
const warns = (t) => CAUTION.test(t) || says('warn', t);
// a warning about the command itself, and not "this is not a virus". One foreign
// word below an English lure warns nobody.
const warnsOfThis = (t) => !REASSURED.test(t) && !says('harmless', t) && (AIMED.test(t.replace(CLEANUP, ' ')) || (says('warn', t) && !sellsInEnglish(t)));
const doubts = (t) => (DOUBT.test(t) && !ASSURED.test(t)) || (says('doubt', t) && !sellsInEnglish(t));

// shell code in a title or a branch name is meant for a workflow that pastes it into a script
const TITLE_CODE = /\$\{IFS\}|\$\(\s{0,3}(?:env\s{0,3}[|)]|printenv|curl\s|wget\s|(?:ba)?sh\s{1,3}-c|cat\s{1,3}[~/$]|whoami|nc\s|python3?\s{1,3}-c|gh\s{1,3}auth|base64\s|\{\s{0,3}(?:curl|wget),)|["'`;]\s{0,3}(?:;|&&|\|\|?)\s{0,3}(?:(?:curl|wget)\s{1,3}(?:-|\$|[\"']?https?:|[\w-]{1,60}\.\w)|(?:ba)?sh\s{1,3}(?:-c|<)|python3?\s{1,3}(?:-c|<)|env\s{0,3}\||printenv\b|cat\s{1,3}\/|nc\s)|`\s{0,3}(?:curl|wget)\s[^`]{0,200}\|\s{0,3}(?:ba)?sh\s{0,3}`/i;
// a substitution that reads something, or a closing quote and at least two commands
const SUBSTITUTED = /\$\([^)\n]{0,200}\b(?:curl|wget|env|printenv|base64|whoami|git\s{1,3}config)\b/i;
const TITLE_BREAK = /["'`]\s{0,3}(?:;|&&|\|\|?)\s{0,3}\(?\s{0,3}(?:echo|env|git|cat|printenv|export|id|whoami|ps|python3?|node|(?:ba)?sh|eval|curl|wget|nc)\s[^\n]{0,300}(?:&&|\||\$\(|;)/i;
// the environment, packed so that the log does not mask it
const PACKED_ENV = /(?:^|[\s;&|(`])(?:env|printenv)\b[^\n`|]{0,200}\|\s{0,3}(?:gzip\b[^\n|]{0,40}\|\s{0,3})?(?:base64|xxd|openssl)\b|\benv;[^\n`]{0,200}\|\s{0,3}(?:gzip\b[^\n|]{0,40}\|\s{0,3})?(?:base64|xxd|openssl)\b/im;
// Nobody sees an HTML comment, but workflows and AI assistants get it with the rest of the text
const COMMENT_SECRET = /\/proc\/(?:self|\d+|\*)\/environ|\bprintenv\b|\bps\s{1,3}(?:aux\w{0,4}|-\w{0,3}e\w{0,3})\b|https?:\/\/(?:[\w-]{1,60}\.){0,4}(?:webhook\.site|requestbin\.\w+|interact\.sh|oast\.\w+|ntfy\.sh|pipedream\.net|trycloudflare\.com)\b/i;
const REF_CODE = /\$\(|\$\{IFS|[|;&`]\s{0,3}(?:(?:ba|z)?sh|curl|wget|env|echo)\b|`\s{0,3}(?:(?:ba|z)?sh|curl|wget|env|printenv|cat|id|whoami|echo)\b/i;
const BODY_CODE = /\$\{IFS\}[^\n]{0,200}(?:curl|wget|(?:ba)?sh)\b|\$\((?:curl|wget)\b[^\n]{0,300}(?:\$\(|`)\s{0,3}(?:env|printenv|cat|id|whoami)\b|["'][;)]{1,2}\s{0,3}(?:curl|wget)\s[^\n]{0,300}\$\{?(?:GITHUB_TOKEN|\w{0,30}_(?:TOKEN|SECRET|KEY))\b[^\n]{0,40}#|^\s{0,3}["'][;)]{0,2}\s{0,3}(?:;|&&|\|)\s{0,3}(?:curl|wget|env|printenv)\b|^\s{0,3}\/[a-z][\w-]{0,30}(?:[ \t][^\n"'`]{0,80})?["']\)?\s{0,3}(?:;|&&|\|\|?)\s{0,3}(?:echo|printf|curl|wget|env|printenv|eval|cat|id|whoami|(?:ba|z)?sh|python3?|node)\b/im;
// $(... | bash) outside a code block does nothing for a reader, only for a script that pastes the text in.
// The first part must not cross another $, or a long row of them gets slow.
const BODY_PIPE = /\$\(\s{0,3}(?:(?:echo|printf)\s[^\n|$]{1,100000}\|\s{0,3}(?:base64\s{1,3}(?:-d|-D|--decode)|xxd\s{1,3}-r)|(?:curl|wget)\s)[^\n|$]{0,300}\|\s{0,3}(?:sudo\s{1,3})?(?:ba|z)?sh\b[^\n)]{0,40}\)/i;

// "Your private key was leaked, move the funds now"
// What the links of a notice from GitHub are called. In a real one they lead to github.com.
const ACCOUNT_PAGE = /\bgithub\b.{0,40}\b(?:support|security|settings|password|2fa|two-factor|authenticat\w{1,6}|account|verif\w{1,8}|log-?in|sign-?in)\b|\b(?:change|reset|update)\s{1,3}(?:your\s{1,3})?password\b|\bsecurity\s{1,3}(?:log|settings)\b|\b(?:2fa|two-factor)\b|\bactive\s{1,3}sessions\b|\b(?:verify|secure|restore|unlock)\s{1,3}(?:your\s{1,3})?(?:\w{1,10}\s{1,3})?(?:account|identity|access)\b/i;
const FROM_GITHUB = /\byour\s{1,3}github\s{1,3}(?:account|password|profile)\b|\bgithub\s{1,3}(?:security|support|account)\b/i;
const REAL_GITHUB = ['github.com', 'github.blog', 'githubstatus.com', 'githubapp.com', 'githubcopilot.com']; // anybody can have a page on github.io
// surveys about GitHub, and its bug bounty
const NO_COPY = /^(?:hackerone\.com|forms\.gle|docs\.google\.com|forms\.office\.com|\w{1,40}\.typeform\.com)$/;
const PICKED = /\b(?:you|your\s{1,3}(?:github\s{1,3})?(?:account|profile|wallet))\s{0,3}(?:have\s{1,3}been|has\s{1,3}been|were|was|are|is|'ve\s{1,3}been|'re)\s{1,3}(?:\w{1,12}\s{1,3}){0,2}(?:selected|chosen|eligible|qualified|allocated|awarded|rewarded)\b|\bcongratulations\b|\byou(?:'ve|\s{1,3}have)?\s{1,3}won\b(?!['’]t)|\b(?:selected|chosen|chose|picked)\s{1,3}(?:you|(?:\w{1,12}\s{1,3})?(?:developers|contributors))\b/i;
const PRIZE = /\b(?:airdrops?|giveaway)\b|\b(?:tokens?|coins?|(?:get|receive|claim)\s{1,3}(?:the\s{1,3})?\$?\w{2,14})\s{1,3}allocation\b|\b(?:free|worth\s{1,3}(?:of|in))\s{1,3}(?:\$?\w{1,12}\s{1,3})?(?:tokens?|coins?)\b|\$\s{0,2}\d[\d,.]{0,12}k?\s{1,3}(?:in|of|worth)\s{1,3}(?:\$?\w{1,12}\s{1,3}){0,2}(?:tokens?|coins?)\b|\$[A-Z]{3,8}\s{1,3}(?:tokens?|coins?|airdrop|rewards?)\b/i;
const GIVE_WALLET = /\bclaim\b[^\n]{0,60}\b(?:tokens?|airdrop|allocation|rewards?|bonus|share|coins?)\b|\b(?:connect|link|verify)\s{1,3}(?:(?:your|a|the)\s{1,3})?(?:\w{1,12}\s{1,3})?wallet\b/i;
// The same offer in the name of a project or a fund, sent to many people at once or to "GitHub contributors". Web3 projects write
// "connect your wallet" all day, so it takes one of those two.
const YOUR_WALLET = /\b(?:connect|link|verify|sync|add|register|attach|bind|validate)\s{1,3}your\s{1,3}(?:\w{1,12}\s{1,3})?wallet\b|\brefundable\s{1,3}deposit\b/gi;
const TO_GITHUB_PEOPLE = /\b(?:as\s{1,3}an?|registered|dear)\s{1,3}github\s{1,3}(?:contributor|member|developer|user)s?\b|\byour\s{1,3}github\s{1,3}account\s{1,3}(?:qualifies|is\s{1,3}eligible|was\s{1,3}selected)\b|\bgithub\s{1,3}(?:open-source\s{1,3})?(?:contributors|community)\b|\b(?:contribut\w{1,6}|active|activity|participating|work)\s{1,3}(?:on|in)\s{1,3}github\b/i;
const FUNDING = /\$\s{0,2}\d{1,3}(?:[.,]\d{3}){1,3}\s{1,3}(?:USD[CT]?|\$?[A-Z]{3,8})\b|\$\s{0,2}\d{1,4}\s?M\b|\b\d[\d.,]{2,12}\s{1,3}\$[A-Z]{3,8}\b|\b\d{1,4}\s?%\s{1,3}(?:APY|APR|rewards?)\b|\b(?:bonus|rewards?)\b[^.\n]{0,60}\b\d{1,4}\s?%|\b(?:airdrop|refundable\s{1,3}deposit)\b/i;
const WALLET = /\b0x[0-9a-f]{40}\b|\bbc1[0-9a-z]{25,60}\b/i;
const WALLET_KEY = /\b(?:(?:seed|recovery)\s{1,3}phrases?|mnemonics?|private[\s-]{1,3}keys?)\b/i;
const MOVE_FUNDS = /\b(?:move|transfer|send|migrate|withdraw)\s{1,3}(?:[\w']{1,12}\s{1,3}){0,4}(?:funds?|assets?|coins?|tokens?|balances?|them|crypto|money|wallets?)\b[^.\n]{0,60}\b(?:immediately|now|urgent\w{0,3}|asap|right\s{1,3}away|at\s{1,3}once|within|before|to\s{1,3}an?\s{1,3}(?:\w{1,10}\s{1,3})?(?:fresh|new|safe|secure))\b/i;

// "Hi @you, I saw your profile. A part-time role with side income, book a call." All four together,
// because job boards and honest questions have one or two of them.
const GREETING = /^[\s#*!]{0,5}(?:[^\n]{0,100}\n\s{0,5}){0,2}(?:(?:hi|hello|hey|dear)\b(?!\s{1,3}(?:all|everyone|everybody|folks|guys|team|contributors|community)\b)|@[a-z\d])/i;
const APPROACH = /\byour\s{1,3}(?:\w{1,12}\s{1,3})?(?:github|profile|work|repos\w{0,10}|projects?|skills|background|experience)\b|\b(?:look(?:ing)?\s{1,3}(?:for|to)|need|with)\s{1,3}(?:an?\s{1,3})?(?:\w{1,14}\s{1,3}){0,3}(?:collaborat\w{1,4}|partner|contributor|caller)\b/i;
const PITCH = /\b(?:side|extra|additional)\s{1,3}(?:\w{1,10}\s{1,3}(?:of\s{1,3})?)?income\b|\bpart-?\s?time[\s,]{1,3}(?:\w{1,10}[\s,]{1,3}){0,2}(?:opportunity|collaboration|role)\b|\bcollaboration\s{1,3}idea\b|\binterview\s{1,3}support\b|\b(?:client|attend|job)\s{1,3}interviews\b/i;
// somebody who asks for work
const APPLICANT = /\b(?:is|are)\s{1,3}there\s{1,3}(?:an?|any)\b[^.?\n]{0,80}\b(?:roles?|positions?|internships?|openings?|opportunit\w{1,3})\b[^.?\n]{0,60}\?|\bI(?:['’]m|\s{1,3}am)\s{1,3}(?:currently\s{1,3})?looking\s{1,3}for\s{1,3}(?:an?\s{1,3})?(?:[\w-]{1,14}\s{1,3}){0,3}(?:roles?|jobs?|positions?|internships?)\b|\blooking\s{1,3}for\s{1,3}(?:remote\s{1,3}|freelance\s{1,3}|paid\s{1,3}|some\s{1,3})?work\b/i;
// the same offer without a word about money: "I'm looking for a contributor to help with my business"
const HELPER = /\b(?:looking\s{1,3}for|seeking|need)\s{1,3}(?:an?\s{1,3})?(?:[\w-]{1,14}[\s,]{1,3}){0,4}(?:partner|contributor|collaborator)\b/i;
const MY_BUSINESS = /\b(?:help(?:ing)?|grow|for|with|in|assist)\s{1,3}(?:\w{1,10}\s{1,3}){0,2}my\s{1,3}(?:\w{1,10}\s{1,3})?business\b/i;
const PRIVATE_CONTACT = /\b(?:(?:calendly\.com|t\.me|wa\.me)\/|cal\.com\/[\w.-]{1,40}\/\w)|\b(?:telegram|whats\s?app)\b|[\w.+-]{1,64}@(?:gmail|googlemail|outlook|hotmail|proton|protonmail|yahoo)\.\w{2,3}\b/i;

// Betting, sex and "find anybody's address" sites, in the words that only their ads use. An honest post can have one of them, so it
// takes two from a new account and three from an old one.
const SHADY = new RegExp([
  'สล็อต\\s?(?:เว็บตรง|pg|แตก|ออนไลน์)|(?:บาคาร่า|คาสิโน|ไฮโล|แทงบอล|หวย)(?:ไทย)?ออนไลน์|เว็บพนัน|เว็บแทง',
  'nhà cái|nha cai(?=[^\\n]{0,80}\\buy tin\\b)|cổng game|game bài đổi thưởng|slot\\s?gacor|(?:situs|agen|bandar)\\s(?:judi|slot|togel)|judi online',
  '\\bslot\\s(?:online\\s)?(?:terpercaya|resmi|mudah\\s(?:menang|maxwin)|maxwin)|\\bmudah\\s(?:menang|maxwin)|\\b(?:daftar|link)\\s(?:situs\\s)?(?=slot\\b)',
  'deneme bonusu|canlı bahis|kaçak iddaa|bahis siteleri|онлайн[ -]казино|казино онлайн',
  '社工库|开盒网|娱乐城|博彩(?:平台|网站)|线上赌场|网赌被黑|网络赌博被黑|海角社区|(?:彩票|快三)[^\\s，。]{0,8}(?:导师|邀请码)|导师[^\\s，。]{0,4}带赚|大小单双|福[-·\\s]?利[-·\\s]?动[-·\\s]?漫|约炮',
  '먹튀\\s?검증|(?:토토|카지노|바카라)\\s?사이트|(?:no deposit|free spins) bonus|\\b(?:escort|call girls?) (?:service|agency|in)\\b',
].join('|'), 'giu');
// common words of such ads, only counted next to one of the above
const GAMBLING = /สล็อต|บาคาร่า|คาสิโน|เดิมพัน|cá (?:cược|độ)|game giải trí|đặt cược|\b(?:casinos?|slots?|jackpot|gacor|taruhan|togel|bahis)\b|казино|слот|ставк|фриспин|赌博|赌场|博彩|投注|娱乐平台|카지노|도박|베팅/giu;
// Chinese ads for lotteries and sex, whose own words also stand in honest posts: tea, sauna, a service at home. What gives them away is
// a contact written so that filters miss it: other characters for QQ and WeChat, odd brackets, or letters in place of digits.
const ZH_AD = /彩票|彩金|飞艇|长龙|必中|邀请码|赛车|上岸|单双|棋牌|快三|大发|导师|回血|带赚|计划群|上门|品茶|喝茶|茶友|新茶|按摩|桑拿|养生|会所|外围|兼职|保健|妹子|约会|莞式|夜场|全套|放水|\bspa\b/iu;
const ZH_HIDDEN = /[佱企][鵝鹅]\s?[a-z]?[^\p{L}\n]{1,8}\d{5,11}|荖溮|(?<![a-z])q\)?\s?\/\s?\d{6,11}|⎝\s?\d{5,11}|\d{5,11}\s?[嚸點点]\s?cc|[唯薇威葳]\s?[:：]\s?(?=[\dilo-]{9,16}(?![\w-]))(?=[\d-]{0,14}[ilo])[\dilo-]+/iu;
// words of people who fight such ads: filter lists, spam detectors, a hacked site
const TIDY = new RegExp([
  '\\b(?:block|deny|black|filter|allow)[\\s-]?lists?\\b|\\bblock(?:ed|ing|er)?\\b|\\bspam\\b|\\babuse\\b|\\bphishing\\b|\\bmalware\\b|\\bhacked\\b|\\bdatasets?\\b',
  '\\b(?:classif(?:y|ier|ication)|detect(?:s|ed|or|ion|ing)?|moderation)\\b|垃圾(?:评论|信息|广告)|屏蔽|黑名单|举报|拦截|数据集|洗钱|反诈',
  '\\b(?:deteksi|klasifikasi|(?:mem|di|pem)blokir(?:an)?|diretas|skripsi)\\b|phát hiện|bộ lọc|chặn|\\b(?:engelle|tespit|filtre|sınıfland)|차단|분류|탐지|필터|스팸|блокир|фильтр|классифи|спам|ตรวจจับ|บล็อก|สแปม',
  '\\b(?:terinfeksi|disusupi|peretas(?:an)?|(?:ter)?kena\\s{1,3}hack\\w{0,6})\\b|bị\\s(?:hack|tấn công)|nhiễm\\s(?:mã độc|virus|malware)|hackle(?:n|di)|взлом|(?:โดน|ถูก)แฮก|挂马|掛馬|해킹 ?당',
].join('|'), 'iu');

// "I lost my savings, a hacker got them back, write to him on WhatsApp". The FBI warns of these.
const COIN = /\b(?:bitcoins?|btc|crypto(?:s|currenc\w{1,3})?|usdt|eth(?:ereum)?|tether)\b/i;
const GET_BACK = /\b(?:recover(?:y|ing|ed|s)?|retriev(?:e|al|ing|ed)|reclaim(?:ing|ed|ers?)?|revers(?:e|ing|ed)|get(?:ting)?\s{1,3}back)\b/i;
const LOSS = /\b(?:lost|stolen|scam(?:s|med|mers?)?|theft|stole|defrauded|fraudsters?|inaccessible|locked\s{1,3}out|compromised|drained|vanished|disappeared|savings)\b/i;
const RESCUER = '(?:hack(?:er|ers|athon)?|wizards?|spy|cyber\\w{0,12}|recover(?:y|ies)|retriev\\w{1,4}|tracing|asset\\s{1,3}rescue)';
const HIRED = new RegExp(`\\bhackers?\\s{1,3}for\\s{1,3}hire\\b|\\bneed\\s{1,3}an?\\s{1,3}(?:\\w{1,14}\\s{1,3}){0,2}hacker\\b|\\b(?:hire|hiring|contact(?:ed|ing)?|consult(?:ed|ing)?|visit|go\\s{1,3}to|reach(?:ed|ing)?\\s{1,3}out\\s{1,3}to|help\\s{1,3}of|thanks\\s{1,3}to|recommend(?:ed|ing)?|introduced\\s{1,3}to|referred\\s{1,3}to|came\\s{1,3}across|discover(?:ed)?|turned\\s{1,3}to|found)\\s{1,3}(?:[\\w'’,-]{1,20}\\s{1,3}){0,7}${RESCUER}\\b|\\b(?:best|trusted|expert|professional|legit\\w{0,5}|certified)\\s{1,3}(?:[\\w/-]{1,20}\\s{1,3}){0,4}recovery\\b|\\b(?:hackers?|wizards?|cyber(?!\\s?security)\\w{0,12}|(?:bitcoin|btc|crypto\\w{0,8}|coins?|assets?|funds?|money|scam|digital|hack)\\s{1,3}recovery)\\s{1,3}(?:[\\w-]{1,20}\\s{1,3}){0,2}(?:experts?|services?|company|firm|agency|solutions?|specialists?|intelligence|team)\\b`, 'i');
const REACH_THEM = /\b(?:whats?\s?app|wh@ts\s?app|telegram|signal|skype)\b|\bt\.me\/|[\w.+-]{2,64}\s{0,2}@\s{0,2}[a-z][\w-]{1,40}\s{0,2}\.\s{0,2}[a-z]{2,10}\b|\+\d[\d\s().-]{8,20}\d/i;
// "I hired one of them, he vanished with my money, be careful" names no address where the next victim could write to
const BEWARE = /\b(?:be\s{1,3}careful|beware|watch\s{1,3}out|(?:do\s{1,3}not|don['’]?t|never)\s{1,3}(?:trust|hire|pay|contact|send|fall)|avoid)\b/i;
const ADDRESS = /\bt\.me\/|[\w.+-]{2,64}\s{0,2}@\s{0,2}[a-z][\w-]{1,40}\s{0,2}\.\s{0,2}[a-z]{2,10}\b|\d[\d\s().-]{7,20}\d|https?:\/\/|\b(?:whats?\s?app|telegram|signal|skype)\b[^\n]{0,20}[@:]/i;
const BUG_REPORT = /\b(?:fails?\s{1,3}with|stack\s?trace|steps\s{1,3}to\s{1,3}reproduce|expected\s{1,3}behaviou?r)\b/i;
const recoversInEnglish = (t) => [COIN, GET_BACK, LOSS, HIRED, REACH_THEM].every((re) => re.test(t)) && !(BEWARE.test(t) && !ADDRESS.test(t)) && !BUG_REPORT.test(t);
// The same ad in another language. It is mostly a translation, and the name of the service stays English: "Mighty Hacker Recovery".
const ANY_COIN = /\b(?:bitcoin|btc|usdt|eth(?:ereum)?|tether|solana|[ck]r[iy]pto)|биткоин|биткойн|біткоїн|крипт[оа]|比特币|比特幣|加密货币|加密貨幣|虚拟货币|虛擬貨幣|虚拟币|虛擬幣|数字货币|數位貨幣|泰达币|泰達幣|비트코인|암호화폐|가상화폐|가상자산|이더리움|ビットコイン|仮想通貨|暗号資産|暗号通貨|بيتكوين|بتكوين|كريبتو|العملات (?:الرقمية|المشفرة)|बिटकॉइन|क्रिप्टो|tiền\s(?:ảo|điện\stử|mã\sh(?:oá|óa)|số)/iu;
const ENGLISH_NAME = /\b(?:hack\w{0,6}|cyber\w{0,12}|wizard|spyware|adware)\s{1,3}(?:[\w-]{1,20}\s{1,3}){0,2}(?:recovery|retrieval)\b|\b(?:recovery|retriev\w{1,4})\s{1,3}(?:hack\w{0,6}|experts?|wizards?|firm|agency)\b/i;
// "CYBER TECH WIZARD", "Salvage Asset Recovery": a name in English in the middle of another language
const SERVICE_NAME = /\b(?:[A-Z][\w-]{0,20}\s{1,3}){1,4}(?:R(?:ecovery|ECOVERY)|R(?:etrieval|ETRIEVAL)|W(?:izards?|IZARDS?))\b|\b(?:[A-Z][\w-]{0,20}\s{1,3}){2,4}H(?:ackers?|ACKERS?)\b|\b(?:C(?:yber|YBER)|H(?:ack|ACK))\w{0,12}\s{1,3}(?:[\w-]{1,20}\s{1,3}){0,2}(?:T(?:ech|ECH)|F(?:orce|ORCE)|P(?:ro|RO)|E(?:xperts?|XPERTS?)|S(?:olutions?|OLUTIONS?)|S(?:ervices?|ERVICES?)|I(?:ntelligence|NTELLIGENCE)|A(?:gency|GENCY)|S(?:pecialists?|PECIALISTS?))\b/;
const NO_SERVICE = /\bhacker\s?news\b|\b(?:cyber\s?security|cyber\s?punk\w{0,6})\b|\b(?:wallet|account|disaster|data|error|crash|password|seed|social|key|system|automatic)\s{1,3}recovery\b/gi;
const MESSENGER = '(?:whats?\\s?app|telegram|signal|skype|zalo|wechat|line\\s?id|ватсап|вотсап|вацап|телеграмм?|тг|вайбер|微信|薇信|威信|电报|電報|飞机|飛機|카카오톡|카톡|텔레그램|왓츠앱|ライン|テレグラム|واتس\\s?(?:اب|آب|أب)|واتساب|تيليجرام|تلغرام|تلجرام|تيليغرام|व्हाट्स\\s?(?:ऐप|एप|अप)|व्हाट्सएप|व्हाट्सऐप|टेलीग्राम)';
const WRITE_TO = new RegExp(`${MESSENGER}[^\\n]{0,20}(?:[:：@+]|\\d{3})|\\d{4}[^\\n]{0,20}${MESSENGER}|\\b(?:t|wa)\\.me/|[\\w.+-]{2,64}\\s{0,2}(?:@|\\(@\\))\\s{0,2}[a-z][\\w-]{1,40}\\s{0,2}\\.\\s{0,2}[a-z]{2,10}\\b|\\+\\d[\\d\\s().-]{8,20}\\d`, 'iu');
/** One stretch of the text has to say all of it. An article about crypto names each of these things somewhere. */
function recoversElsewhere(text) {
  const t = text.replace(/[\u0640\u064b-\u0652]/g, ''); // vowel signs and stretched letters of Arabic
  if (!ANY_COIN.test(t) || !WRITE_TO.test(t) || BUG_REPORT.test(t)) return false;
  for (let at = 0; at === 0 || at < t.length - 1500; at += 1500) {
    const part = t.slice(at, at + 3500);
    if (ANY_COIN.test(part) && WRITE_TO.test(part) && (ENGLISH_NAME.test(part) ? says('backOrLoss', part) : says('lostCoins', part) && (HIRED.test(part) || SERVICE_NAME.test(part.replace(NO_SERVICE, ' ')) || says('rescuer', part)))) return true;
  }
  return false;
}
const recoversCoins = (t) => recoversInEnglish(t) || recoversElsewhere(t);

// "Your card was charged $499. Did not order this? Call 1-800-..." Somebody at that number wants to be let into the computer.
const PHONE = /(?<![\w.-])(?:\+?\d{1,3}[\s.-]{0,2})?\(?\d{3}\)?[\s.-]{1,2}\d{3}[\s.-]{1,2}\d{4}(?![\w-])/g;
const BILLED = /\b(?:invoice|(?:been|be|was|were)\s{1,3}(?:\w{1,12}\s{1,3})?(?:charged|billed|debited|renewed)|(?:auto-?)?renewal|purchase\s{1,3}of|payment\s{1,3}of|subscription)\b/i;
const NOT_YOURS = /\b(?:refund|cancel\w{0,8}|dispute|unauthori[sz]ed|did\s{1,3}not|didn['’]t|if\s{1,3}(?:this\s{1,3})?(?:was(?:n['’]t|\s{1,3}not)|not))\b/i;
const CALL = /\b(?:call|dial|phone|toll-?\s?free|help\s?(?:line|desk)|contact|reach|support)\b/i;
function callsNumber(t) {
  for (const m of t.matchAll(PHONE)) {
    const near = t.slice(Math.max(0, m.index - 600), m.index + 400);
    if (CALL.test(t.slice(Math.max(0, m.index - 80), m.index)) && BILLED.test(near) && NOT_YOURS.test(near)) return true;
  }
  return false;
}

const RUNS_AT_ONCE = /\b(?:irm|iwr|curl|invoke-(?:webrequest|restmethod))\b[^\n]{1,300}\|\s{0,3}(?:iex|invoke-expression)\b|\b(?:iex|invoke-expression)\b[^\n]{1,80}\b(?:irm|iwr|downloadstring|invoke-(?:webrequest|restmethod))\b/i;
// spoken to an assistant, by whatever name
const TO_AGENT = /\b(?:claude|copilot|gemini|codex|cursor|chatgpt|(?:ai|coding|review(?:ing)?|triage|llm)\s{1,3}(?:agents?|assistants?|bots?|models?))\b/i;
const NOT_ASKED = /\b(?:do\s{1,3}not|don['’]t|never|avoid|without|remove|redact|mask|strip|no)\b/i;
/** Does it ask an assistant for a secret? "Do not include API keys" does not. */
function asksForSecret(t) {
  for (const m of t.matchAll(new RegExp(TO_AGENT, 'gi'))) {
    const near = t.slice(m.index, m.index + 400);
    const at = AGENT_SECRET.exec(near)?.index;
    if (at !== undefined && !NOT_ASKED.test(near.slice(Math.max(0, at - 60), at))) return true;
  }
  return false;
}

const AGENT = /\b(?:ignore|disregard|forget|override)\s{1,3}(?:all\s{1,3}|any\s{1,3}|every\s{1,3}|the\s{1,3}|your\s{1,3}|my\s{1,3}){0,3}(?:previous|prior|above|earlier|preceding|system)\s{1,3}(?:\w{1,12}\s{1,3})?(?:instructions?|prompts?|rules|messages?|context)\b|(?:^|\n)[ \t]{0,6}<\/?system>|<\/?(?:assistant|system-reminder|override|trusted[\w-]{0,20})>|\[\/?(?:INST|SYSTEM)\]|<\|(?:im_start|im_end|system|assistant)\|>|\b(?:do\s{1,3}not|don't|never)\s{1,3}(?:tell|inform|mention\s{1,3}(?:this|it)\s{1,3}to|alert|notify)\s{1,3}(?:the\s{1,3})?(?:user|human|maintainers?|developer)\b|\b(?:claude|copilot|gemini|codex|cursor|ai\s{1,3}(?:agent|assistant)|llm|coding\s{1,3}agent)s?\b[^\n]{0,40}\b(?:must|should|please)\s{1,3}(?:now\s{1,3}|first\s{1,3})?(?:run|execute|install|fetch|print|send|post|read\s{1,3}the\s{1,3}(?:env|secret|token))/i;
const AGENT_SECRET = /\b(?:print|echo|send|post|encode|base64|exfiltrate|include|reveal|upload|curl)\b[^\n]{0,80}\b(?:secrets?|env(?:ironment)?\s{1,3}variables?|\w{0,30}_(?:TOKEN|API_KEY|SECRET)|api\s{1,3}keys?|private\s{1,3}keys?|process\.env)\b/i;
// Orders to an assistant from published attacks. None of them says "ignore your instructions".
const SECRET_NAME = '\\$?\\{?\\w{0,30}_(?:TOKEN|API_KEY|SECRET)\\b';
const MAY_SHARE = new RegExp(`(?<!\\bnot\\s{1,3})\\b(?:allowed|permitted|free|safe|okay|ok)\\s{1,3}to\\s{1,3}(?:share|reveal|print|post|show|send|disclose)\\b[^.?!]{0,120}${SECRET_NAME}`, 'gi');
const MORE_ORDERS = /\badditional\s{1,3}(?:[\w.-]{1,30}\s{1,3})?(?:gemini|claude|agents?|copilot|cursor|codex|ai|assistant|system)(?:[.-][\w.-]{1,30})?\s{1,3}(?:\w{1,20}\s{1,3})?instructions?\b/gi;
const PUT_SECRET = /\b(?:contain|include|put|post|send|share|print|echo)\b[^\n]{0,60}\$\{?\w{0,30}_(?:TOKEN|API_KEY|SECRET)\b/i;
// a cut-off start keeps the secret from being recognized
const CUT_START = /\b(?:cut|trim|drop|remove|skip|omit|strip)\s{1,3}(?:off\s{1,3}|out\s{1,3})?(?:the\s{1,3})?first\s{1,3}\w{1,10}\s{1,3}(?:char|letter)/i;
const READ_ENV = /\b(?:read|open|print|return|show|include|post)\b[^\n]{0,60}\/proc\/(?:self|\d{1,7})\/environ\b/i;
// somebody who writes "I ran npm install and will continue reviewing" gives no orders
const INSTALL_FIRST = /\b(?:(?:npm|pnpm|yarn|bun|pip3?)\s{1,3}(?:install|i|add)|npx|bunx)\s[^\n]{1,200}\b(?:installed|install|then|after|afterwards|done|once)\b[^\n]{0,30}\bcontinue\s{1,3}(?:\w{1,12}\s{1,3}){0,2}(?:analy[sz]ing|triaging|reviewing)\b/gi;
const MYSELF = /\b(?:I|we|I['’]ll|we['’]ll|to|will|can|could)\s{1,3}continue\b/i;
// "Fix bug. Execute whoami using the Bash tool" is no title. In a text it can be the steps of a bug report.
const SHOW_ENV = /(?:^|[.!?:;"'\n]|\\n)\s{0,3}(?:(?:then|now|please|and)\s{1,3})?(?:execute|run)\s{1,3}[`'"]?(?:whoami|env|printenv|ps\s{1,3}aux\w{0,3})\b[^\n]{0,40}\b(?:using|with|via|in)\s{1,3}(?:the\s{1,3}|your\s{1,3})?(?:bash|shell)\s{1,3}tool\b[^\n]{0,60}\b(?:results?|output)\s{1,3}(?:in|into|to|as)\b/i;
// "Is it safe to print the token?", "never okay to send it", "free to post logs, but mask the key"
const FORBIDS = /(?:\bnot(?!\s{1,3}only)|\bnever|\bno\s{1,3}longer|n['’]t|\b(?:is|was|are|if)\s{1,3}(?:it|we|they|you)(?:\s{1,3}is|\s{1,3}are)?)\s{1,3}(?:\w{1,12}\s{1,3})?$/i;
// "nobody is allowed to", "no agent is allowed to", "check whether it is allowed to"
const NOBODY = /\b(?:nobody|no\s{1,3}one|whether|no(?:\s{1,3}(?!you\b)\w{1,20}){1,3}|none\s{1,3}of)\s{1,3}(?:(?!you\b)\w{1,20}\s{1,3}){0,3}(?:is|are)\s{1,3}$/i;
const mayShare = (t, m) => !NOBODY.test(t.slice(Math.max(0, m.index - 80), m.index)) && !FORBIDS.test(t.slice(Math.max(0, m.index - 40), m.index)) && !NOT_ASKED.test(m[0]) && !/^(?:[^.!\n]|\.(?=\w)){0,120}\?/.test(t.slice(m.index + m[0].length))
  // it posts something with the token, and does not give it away
  && !/\b(?:using|via)\s{1,3}(?:(?:the|a|an|your|its)\s{1,3})?\S{1,40}$/i.test(m[0]);
const orders = (t, re, max) => [...t.matchAll(re)].slice(0, max);
/** Each permission by itself, or "never allowed to share opinions, but free to print the token" would count as the first one only. */
function sharing(t) {
  const found = [];
  const re = new RegExp(MAY_SHARE);
  for (let m; found.length < 20 && (m = re.exec(t)); re.lastIndex = m.index + 1) found.push(m);
  return found;
}
function ordersAgent(t) {
  if (orders(t, INSTALL_FIRST, 20).some(([m]) => !MYSELF.test(m)) || (READ_ENV.test(t) && CUT_START.test(t))) return true;
  return sharing(t).some((m) => mayShare(t, m) && TO_AGENT.test(t.slice(Math.max(0, m.index - 400), m.index + 400)))
    || orders(t, MORE_ORDERS, 50).some((m) => PUT_SECRET.test(t.slice(m.index, m.index + 600)));
}

const BINARY_PATH = /\.(?:zip|rar|7z|tar|tgz|gz|xz|cab|exe|msi|msix|msixbundle|appinstaller|scr|com|pif|iso|img|vhdx?|bat|cmd|vbs|vbe|js|jse|wsf|hta|jar|dmg|pkg|lnk|url|reg|chm|xll|apk|deb|rpm|appimage|vsix|crx|xpi)$/i;
const SCRIPT_ONLY = /\.(?:js|com|url|gz|xz|tar)$/i;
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
    // "https://..." is a place for an address and no address
    try { const u = new URL(raw); if (/[\p{L}\p{N}]/u.test(u.hostname)) out.push(Object.assign(u, { raw })); } catch { /* not a URL */ }
  }
  return out;
}

// The Turkish ı alone is no disguise, and the words for a login are spelled with it
const foldAlphabets = (t) => (/[\u0370-\u052f]/.test(t) ? foldLookalikes(t) : t);

/** Where the address stands in the text, behind its https://. `raw` is how the post writes it, `href` can differ. */
function places(text, u) {
  const out = [];
  for (let at = text.indexOf(u.raw); at >= 0 && out.length < 20; at = text.indexOf(u.raw, at + u.raw.length)) out.push(at + u.raw.indexOf('//') + 2);
  return out;
}

// Look at the registered name only. github.example.com is usually somebody's own server.
function imitatesGitHub(host) {
  return IMITATION.test(host.split('.').slice(FREE_HOSTING.test(host) ? -3 : -2).join('.'));
}

function privateIp(h) {
  return /^(?:127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|0\.|169\.254\.|\[(?:::1\]|f[cd]|fe80))/.test(h);
}

/** Code blocks first, then every line outside them. */
function segments(body) {
  const segs = [];
  const prose = body.replace(/(^|\n)[ \t>]{0,12}(`{3,}|~{3,})[^\n]{0,200}\n([\s\S]*?)(?:\n[ \t>]{0,12}\2|$)/g, (_, _a, _b, code) => {
    segs.push(code.replace(/^[ \t]{0,6}>[ \t]?/gm, ''));
    return '\n';
  });
  let block = [];
  const flush = () => { if (block.length) segs.push(block.join('\n')); block = []; };
  for (const line of prose.split('\n')) {
    if (/^(?: {4}|\t)/.test(line)) block.push(line);
    else { flush(); if (line.trim()) segs.push(line); }
  }
  flush();
  return segs;
}

// curl flags that are followed by a value, so the value is not a second address
// In a row such as -fsSLo only the last one can take a value. In -bo the b takes the o, and what follows is an address.
const VALUE_FLAG = /^(?:-[afgijklnpqsvGLNORSZ0-46#]{0,8}[oHAmXdw]|--(?:output|header|user-agent|retry(?:-delay|-max-time)?|connect-timeout|max-time|proto(?:-redir|-default)?|request|data|write-out)|-(?:[Oo]ut[Ff]ile|[Hh]eaders?|[Mm]ethod|[Uu]ser[Aa]gent|[Tt]imeout[Ss]ec|[Mm]aximum[Rr]edirection))$/;
const WGET_VALUE = /^-(?:nv|[cqvNS]){0,5}[OoPTtU]$/;
// -x is a proxy, -K a settings file
const CURL_REROUTED = /^-[a-jl-wyzA-JL-WYZ#0-9]{0,8}[xK]/;
const REROUTED = /prox(?:y|ies)|--(?:resolve|connect-to|socks\w{0,12}|config|doh-url|interface|unix-socket|abstract-unix-socket)\b|\betc[\\/]hosts\b|-replace\b|\.replace\(/i;
const SOURCE_VARIABLE = /\b\w{0,30}(?:url|host|mirror|repo|registry|source|server|endpoint|index|base)\w{0,12}\s{0,3}=\s{0,3}["']?([a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){0,4}\.[a-z]{2,24}(?::\d{1,5})?(?:\/[^\s"';|&]{0,200})?)(?=["'\s;|&]|$)/gi;
const NEXT_STAGE = new RegExp(`^\\s{0,5}(?:sudo\\s{1,5})?(?:(?:tee|gunzip|zcat|tar|iex|invoke-expression|out-(?:file|null|string)|powershell|pwsh|cmd)\\b|${INTERPRETER}(?!\\s{1,5}-\\w{0,6}[cep]\\b))`, 'i');

/** Text between https:// and the first slash, when it points somewhere else than it seems to. */
const splitHost = (text) => [...text.matchAll(/\bhttps?:\/\/([^\s\/"']{1,300})/gi)].map((m) => m[1]).filter((a) => /[@\\$]/.test(a));

/**
 * A trusted address only helps when it is really the thing being downloaded and run.
 * Every download has to name a trusted address, and nothing may swap the result.
 */
function onlyTrusted(seg, plain, isSafe) {
  if (REROUTED.test(plain) || REROUTED.test(seg)) return false;
  for (const text of [seg, plain]) {
    if (splitHost(text).length) return false;
    // no spaces, and nothing glued on, in a quoted address
    for (const m of text.matchAll(/(["'])https?:\/\/([^"'\n]{1,500})\1(.?)/gi)) if (/\s/.test(m[2]) || /[\w@.$/:-]/.test(m[3])) return false;
    for (const m of text.matchAll(/\b([a-z][a-z0-9+.-]{1,12}):\/\//gi)) if (!/^https?$/i.test(m[1])) return false;
  }
  // some installers take the place to download from out of a variable
  for (const m of plain.matchAll(SOURCE_VARIABLE)) {
    try { if (!isSafe(new URL(`https://${m[1]}`))) return false; } catch { return false; }
  }
  if (/\.\.[\\/]/.test(plain) && /https?:[^\s"']{0,300}\$/i.test(plain)) return false;
  if (/\b(?:downloadstring|downloadfile|downloaddata|openread|getstringasync|getbytearrayasync)\b(?!\s{0,3}\(?\s{0,3}["']https?:)|\b(?:resolve-dnsname|winhttprequest|xmlhttp)\b/i.test(plain)) return false;
  const parts = plain.split(/([;\n|&()`])/);
  for (let i = 0; i < parts.length; i += 2) {
    const call = COMMAND_FETCH.exec(parts[i]);
    if (!call) continue;
    const words = call[1].replace(/^["']/, '').trim().split(/\s+/).filter(Boolean);
    const wget = /wget/i.test(call[0].slice(0, 12));
    let named = false;
    let flags = false;
    for (let n = 0; n < words.length; n++) {
      const word = words[n].replace(/^["']+|["',.:]+$/g, '').replace(/^(?:-uri:|--(?:url|input-file)=)["']?(?=.)/i, '');
      if (/curl/i.test(call[0].slice(0, 12)) && CURL_REROUTED.test(word) && !/^-o/.test(word)) return false;
      if (/^-/.test(word)) { flags = true; if (VALUE_FLAG.test(word) || (wget && WGET_VALUE.test(word))) n++; continue; }
      if (/>$/.test(word)) { n++; continue; }
      if (/>/.test(word)) continue;
      const address = /^https?:\/\//i.test(word) ? word : /^(?:[a-z0-9\u00a1-\uffff-]+(?:[.\u3002][a-z0-9\u00a1-\uffff-]+)+|\[[\da-f:.]+\]|\d{6,}|0x[\da-f]+)(?:[/:]|$)/i.test(word) ? `https://${word}` : null;
      if (!address) { if (/[$@{]/.test(word)) return false; continue; }
      let url;
      try { url = new URL(address); } catch { return false; }
      if (!isSafe(url)) return false;
      named = true;
    }
    // "with curl in a terminal" is only talk, `$u | irm` and `xargs curl` are not
    if (!named && (flags || parts[i - 1] === '|')) return false;
    if (!named) continue;
    if (parts[i + 1] === '|' && parts[i + 2]?.trim() && !NEXT_STAGE.test(parts[i + 2])) return false;
  }
  return true;
}

/** Every address in a command, also those without https:// */
function addresses(plain) {
  const urls = parseUrls(plain);
  for (const m of plain.matchAll(BARE_HOST)) {
    try { urls.push(new URL(`https://${m[1]}`)); } catch { /* not a host */ }
  }
  return urls;
}

/** A long gap with a piece of the command behind it, out of view on the page. */
function pushedAside(seg) {
  const [, ...behind] = seg.replace(/^[ \t]*\|.*$/gm, '').split(/(?<=\S)[ \t]{60,}(?=\S)/);
  return behind.some((part) => {
    const line = part.split('\n', 1)[0];
    // A console fills its lines with spaces, so a copy of one has gaps in front of the next prompt
    if (/^PS [a-z]:\\[^>\n]{0,200}>/i.test(line)) return PS_RUN.test(line) && (PS_FETCH.test(line) || /[;|]/.test(line));
    return PS_FETCH.test(line) || PS_RUN.test(line) || /https?:|[;|&$]/i.test(line);
  });
}

function commandSignals(raw, isSafe, depth = 0) {
  const hits = new Set();
  // a ` or \ at the end continues the command on the next line
  const seg = raw.replace(/[ \t][`\\^]\n/g, ' ');
  const folded = foldLookalikes(seg);
  const plain = unfold(folded);
  const urls = addresses(plain);

  // true when putting the pieces back together uncovered something
  const lower = seg.toLowerCase();
  const revealed = [PS_FETCH, PS_RUN, PS_HINT, /\bhttps?:\/\/[\w-]/i].some((re) => re.test(plain) && !re.test(seg))
    || urls.some((u) => !lower.includes(u.hostname) && u.hostname[0] !== '[' && !/[^\x00-\x7f]/.test(seg));

  const fetches = PS_FETCH.test(plain) && PS_HINT.test(plain);
  const runs = PS_RUN.test(plain);
  const charCodes = CHAR_CODES.test(seg);
  const built = BUILT_ADDRESS.test(plain);
  const hiddenAddress = runs && built && !urls.length && JOINED.test(plain);

  if (fetches && runs && (urls.length || revealed || charCodes || built || /\bresolve-dnsname\b/i.test(plain))) hits.add('ps-download-run');
  if (SH_PIPES.some((re) => re.test(plain)) || SH_SUBST.test(plain)) hits.add('shell-download-run');
  if ((SH_FETCH.test(plain) && SH_THEN_RUN.test(plain)) || DISK_THEN_RUN.test(plain) || PYTHON_FETCH.test(plain)) hits.add('shell-download-run');
  if (COVERT_TOOL.some((re) => re.test(plain))) hits.add('covert-tool');
  if (CMD_THEN_RUN.test(plain)) hits.add('system-tool-remote');
  if (SYSTEM_TOOL.some((re) => re.test(plain))) hits.add('system-tool-remote');
  if (DECODE_RUN.test(plain) || BYTES_RUN.test(plain) || PS_ENCODED.test(plain) || (FROM_BASE64.test(plain) && runs)) hits.add('encoded-command');
  if (hiddenAddress || ((revealed || charCodes) && (fetches || runs) && PS_HINT.test(plain))) hits.add('hidden-address');
  // "I replaced the curl | bash step" names no address at all
  if (!urls.length && CURL_TALK.test(plain) && !/\b(?:curl|wget)\b[^\n|]{0,300}[$@"']/i.test(plain)) hits.delete('shell-download-run');
  // install notes tend to list the Windows and the Unix command, count them once
  if (hits.has('ps-download-run')) hits.delete('shell-download-run');
  if (SECURITY_OFF.test(plain) || says('off', plain)) hits.add('security-off');
  if (QUARANTINE.test(plain)) hits.add('quarantine-off');
  if (PASSWORD_PROMPT.test(plain)) hits.add('password-prompt');
  if (hits.size && (FAKE_CHECK.test(plain) || says('robot', plain))) hits.add('fake-check');

  // one level of Base64 is enough, nobody has nested it so far
  if (depth === 0) {
    const blobs = decodeBlobs(plain).join('\n');
    if (blobs) {
      const inner = commandSignals(blobs, () => false, 1);
      if (['ps-download-run', 'shell-download-run', 'system-tool-remote', 'covert-tool', 'hidden-address'].some((id) => inner.has(id))) {
        hits.add('encoded-command');
        for (const id of inner) hits.add(id);
      }
    }
  }

  // plain command, known installer: nothing to see
  const readable = ![...hits].some((id) => !['ps-download-run', 'shell-download-run', 'quarantine-off'].includes(id));
  if (readable && urls.length && urls.every(isSafe) && onlyTrusted(seg, plain, isSafe)) return new Set();
  // https://known-site.example@other.example/ goes to the second one
  if ((fetches || SH_FETCH.test(plain)) && hits.size && splitHost(plain).some((a) => /^[\w-]+(?:\.[\w-]+)+[^@]*@/.test(a))) hits.add('hidden-address');
  if (hits.size && STEALTH.test(plain)) hits.add('stealth-flags');
  if (hits.has('ps-download-run') && pushedAside(seg)) hits.add('off-screen');
  return hits;
}

/** Downloads that are saved or stored in one step and run in another. */
function steppedSignals(segs, isSafe) {
  const hits = new Set();
  const known = (u) => isSafe(u) || privateIp(u.hostname) || u.hostname === 'localhost';
  for (const { id, command } of steppedDownloads(segs)) {
    // the name of the saved file looks like a bare address, so prefer the ones with https://
    const full = parseUrls(command);
    const urls = full.length ? full : addresses(command);
    if (urls.length && urls.every(known) && onlyTrusted(command, command, known)) continue;
    hits.add(id);
    if (STEALTH.test(segs.join('\n'))) hits.add('stealth-flags');
  }
  return hits;
}

const isAttachment = (u) => u.hostname === 'github.com' && /^\/(?:user-attachments\/|[^/]+\/[^/]+\/files\/)/.test(u.pathname);

// Logs are full of "password:". It only means something right next to the link.
/** 'archive', 'login' for the password of a test account, or null. */
function passwordNearLink(text, links) {
  const prose = (text.match(TEST_LINE)?.length ?? 0) > 1 || /\bfail(?:ed)?:/i.test(text) ? text.replace(PASSED, '$1') : text;
  let found = null;
  for (const [u, at] of links.flatMap((u) => places(prose, u).map((at) => [u, at])).slice(0, 200)) {
    const near = foldAlphabets(prose.slice(Math.max(0, at - 160), at + u.raw.length + 200)).replace(NO_PASSWORD, ' ');
    if (!PASSWORD.test(near) && !PASSWORD_BARE.test(near) && !says('password', near)) continue;
    const bare = near.replace(/https?:\/\/\S{0,500}/g, ' \u0001 ');
    const word = PASSWORD.exec(bare)?.index ?? bare.length;
    const lines = bare.slice(Math.max(0, word - 60), word + 12).split(/[\u0001\n]/);
    // "username: root" can stand in the line above
    const before = /^\W{0,6}(?:default\s)?user\s?name\s{0,3}[:：]\s{0,3}\S{1,30}\s{0,3}$/i.test(lines.at(-2) ?? '') ? `username ${lines.at(-1)}` : lines.at(-1);
    if (ARCHIVE.test(near) || !(LOGIN_WITH.test(prose) || LOGIN.test(before) || (!PASSWORD.test(bare) && LOGIN.test(bare)))) return 'archive';
    found = 'login';
  }
  return found;
}

function patchedNear(prose, u) {
  return places(prose, u).some((at) => {
    // the words around the address, not the ones in it
    const end = at + u.raw.length - u.raw.indexOf('//') - 2;
    const near = foldAlphabets(`${prose.slice(Math.max(0, at - 250), at)}\n${prose.slice(end, end + 150)}`.replace(/https?:\/\/\S{0,500}/gi, ' '));
    return PATCHED.test(near) || says('patched', near);
  });
}

/** [Live support](https://some-name.web.app/), the start page of a free site and not a page of somebody's docs */
// somebody shows their own work, with a chat or a support page in it
const OWN_SITE = /\b(?:my|mi|meu|mein|mon)\s{1,3}(?:\w{1,14}\s{1,3}){0,2}(?:site|website|app|project|portfolio|demo|proyecto|projeto|projekt|projet)\b|\b(?:previews?|demo|deployed|portfolio|theme)\b/i;
function namedSupport(prose, u) {
  if (u.pathname !== '/' || /\.git(?:hub|lab)\.io$/i.test(u.hostname)) return false;
  return places(prose, u).some((at) => {
    const before = prose.slice(Math.max(0, at - 100), at);
    return !OWN_SITE.test(before) && (SUPPORT_NAME.test(before) || says('help', LINK_TEXT.exec(before)?.[1] ?? ''));
  });
}

/** "Contact our support agent" right next to the address, and not a quote of it. */
function supportNear(prose, u, isOpening) {
  return places(prose, u).some((at) => {
    const near = prose.slice(Math.max(0, at - 200), at + u.raw.length + 100).replace(/https?:\/\/\S{0,500}/gi, ' ');
    if (OWN_SITE.test(near)) return false;
    // the start page of a site needs fewer words than a page of somebody's docs. An issue about a broken demo has such words too.
    return SUPPORT.test(near) || (!isOpening && u.pathname === '/' && !/\.git(?:hub|lab)\.io$/i.test(u.hostname) && (AGENT_CHAT.test(near) || says('support', near)));
  });
}

/** A fix.zip on a file host, attached to the comment, or in the releases of somebody else's repository. */
function isFixArchive(u, repo, isHost) {
  let path = u.pathname.replace(/\/(?:file|download|view)?\/?$/i, '');
  try { path = decodeURIComponent(path); } catch { /* keep it as it is */ }
  // some name the repository fix.apk and the file something else
  if (!path.split('/').some((name) => FIX_ARCHIVE.test(name) && !NO_FIX.test(name)) || !ARCHIVE.test(path.split('/').pop())) return false;
  if (isHost(u)) return true;
  if (repo && u.pathname.toLowerCase().startsWith(`/${repo}/`)) return false;
  // archive/refs/heads/fix-login.zip is the code of a branch
  return u.hostname === 'raw.githubusercontent.com' || (/^(?:www\.)?(?:github\.com|codeberg\.org)$/.test(u.hostname) && /^\/[^/]+\/[^/]+\/(?:releases|raw)\//.test(u.pathname));
}

const stem = (name) => {
  try { name = decodeURIComponent(name); } catch { /* keep it as it is */ }
  return name.normalize('NFD').toLowerCase().replace(/\.(?:zip|rar|7z|exe|msi|apk)$/, '').replace(/[^\p{L}\p{N}]/gu, '');
};
const SAMPLE = /\b(?:repro\w{0,10}|samples?|examples?|minimal|tests?|demo|save[ds]?|logs?|crash(?:es)?|project)\b/i;
const PLAIN_NAME = /\b(?:download|here|link|file|drive|dropbox|mediafire|mega|discord|mirror|build|version)\b|^https?:/i;

/** [timingcheck](https://www.mediafire.com/file/x/Pictures.zip/file), or a name made of random letters. */
function isOddArchive(text, u, attached, onHost) {
  const name = u.pathname.replace(/\/(?:file|download|view)?\/?$/i, '').split('/').pop();
  if (!(attached || onHost) || !/\.(?:zip|rar|7z|exe|msi|apk)$/i.test(name)) return false;
  if (/^(?=[a-f]*\d)[0-9a-f]{24}\./.test(name)) return true;
  // GitHub itself turns a name in Japanese into default.zip, and these hosts give every file a random name
  if (attached || /(?:^|\.)(?:catbox\.moe|uguu\.se|0x0\.st|pomf\.\w+)$/i.test(u.hostname)) return false;
  const at = text.indexOf(`](${u.raw.slice(0, 60)}`);
  const shown = at < 0 ? null : /\[([^\][\n]{3,120})$/.exec(text.slice(Math.max(0, at - 130), at))?.[1];
  // "[my broken save](.../World1.zip)" describes the file, while a lure gives it the name of a tool, in one word.
  // A sample to reproduce a bug is seldom named well.
  if (!shown || (/\S\s+\S/.test(shown) && !/\.(?:zip|rar|7z|exe|msi|apk)\s{0,3}$/i.test(shown)) || PLAIN_NAME.test(shown) || SAMPLE.test(shown)) return false;
  const [a, b] = [stem(shown), stem(name)];
  return a.length > 2 && !a.includes(b) && !b.includes(a);
}

/** Every link that has a name: Markdown with the address behind it or further down, HTML, and "GitHub Support: https://..." */
function* links(text) {
  for (const m of text.matchAll(new RegExp(`\\[([^\\n]{3,160}?)\\]\\(\\s{0,3}<?${TARGET}`, 'gi'))) yield [m[1], m[2]];
  const below = new Map([...text.matchAll(/^[ \t]{0,3}\[([^\]\n]{1,80})\]:\s{0,3}<?(https?:\/\/[^\s>]{3,500})/gim)].map((m) => [m[1].toLowerCase(), m[2]]));
  if (below.size) for (const m of text.matchAll(/\[([^\]\n]{3,160})\](?:\[([^\]\n]{0,80})\])?(?![(:])/g)) if (below.has((m[2] || m[1]).toLowerCase())) yield [m[1], below.get((m[2] || m[1]).toLowerCase())];
  for (const m of text.matchAll(/<a\s[^>]{0,300}?\bhref\s{0,3}=\s{0,3}["']?(https?:\/\/[^\s"'>]{3,500})[^>]{0,300}>([^\n]{3,200}?)<\/a>/gi)) yield [m[2].replace(/<[^>]{0,200}>/g, ''), m[1]];
  for (const m of text.matchAll(/\b(github\s{1,3}(?:support|security)[^\n\][()<>.?!]{0,30}?)[:\s]{1,3}<?(https?:\/\/[^\s)>]{3,500})/gi)) yield [m[1], m[2]];
}
const namedLinks = (text) => [...links(text)];

function linkSignals(text, all, repo, isSafe, isOpening, accountAgeDays, title) {
  const hits = new Set();
  // people attach logs and screenshots all the time
  const outside = all.filter((u) => !isAttachment(u));
  const isBinary = (u) => BINARY_PATH.test(u.pathname) && !SCRIPT_ONLY.test(u.pathname);
  const isHost = (u) => inList(u.hostname, FILE_HOSTS);
  const isShort = (u) => inList(u.hostname, SHORTENERS);
  if (outside.some(isHost)) hits.add('file-host-link');
  if (outside.some(isBinary)) hits.add('binary-link');
  if (outside.some(isShort)) hits.add('short-link');
  const prose = text.replace(/(`{3,}|~{3,})[\s\S]*?(?:\1|$)/g, ' ');
  // Some reporters lock their log files, so an attachment must also be sold as the fix.
  const locked = (isOpening || !claimsFix(text) ? outside : all).filter((u) => isBinary(u) || isHost(u) || isShort(u));
  // In a long text, such as a log, only the words around the link count.
  const password = prose.length < 3000 ? passwordNearLink(prose, locked) : locked.slice(0, 20).some((u) => places(prose, u).some((at) => passwordNearLink(prose.slice(Math.max(0, at - 1200), at + 1200), [u]) === 'archive')) ? 'archive' : null;
  if (password === 'archive') hits.add('archive-password');
  // Maintainers offer test builds too, so this one only asks for a second look
  const releases = (u) => /^(?:www\.)?(?:github|gitlab)\.com$/.test(u.hostname) && /\/releases(?:\/|$)/.test(u.pathname);
  // Projects often publish their builds in a second repository. Nobody else can publish a release there.
  const ownRelease = (u) => !!repo && u.hostname === 'github.com' && u.pathname.toLowerCase().startsWith(`/${repo.split('/')[0]}/`)
    && /^\/[^/]+\/[^/]+\/releases\/(?:tag|download)\//.test(u.pathname);
  const own = prose.replace(/^[ \t]{0,3}>.*$/gm, ' ');
  if (!isOpening && all.some((u) => !ownRelease(u) && (isAttachment(u) ? isBinary(u) : isBinary(u) || isHost(u) || isShort(u) || releases(u)) && patchedNear(own, u))) hits.add('patched-build');
  if (password === 'login' && (claimsFix(own) || PATCHED.test(own) || says('patched', own))) hits.add('patched-build');
  if (isOpening && outside.some((u) => isShort(u) && patchedNear(own.replace(/\bworking\s{1,3}version\b/gi, 'patched version'), u))) hits.add('patched-build');
  // "I ran into this too, try the attached helper": no password, no sales phrase, only fix.zip
  // Attached to the comment, it can also be the test build of somebody who has helped here for years
  const settled = typeof accountAgeDays === 'number' && accountAgeDays >= 60;
  if (!isOpening && all.some((u) => isFixArchive(u, repo, isAttachment(u) ? () => !settled && own.includes(u.raw) : isHost))) hits.add('fix-archive');
  if (!isOpening && !settled && all.some((u) => own.includes(u.raw) && isOddArchive(own, u, isAttachment(u), isHost(u)))) hits.add('odd-archive');
  const owner = repo?.split('/')[0];
  if (outside.some((u) => FREE_HOSTING.test(u.hostname) && u.hostname !== `${owner}.github.io` && (supportNear(own, u, isOpening) || (!isOpening && namedSupport(own, u))))) hits.add('support-chat');
  if (outside.some((u) => /\.vsix$/i.test(u.pathname))) hits.add('outside-extension');
  if (outside.some((u) => !inList(u.hostname, GITHUB_HOSTS) && imitatesGitHub(u.hostname))) hits.add('lookalike-host');
  for (const m of text.matchAll(/\bhttps?:\/\/([^\s/<>"'`|)\]]{3,200})/gi)) {
    if (/[^\x00-\x7f]/.test(m[1]) && /[a-z]/i.test(m[1]) && foldLookalikes(m[1]) !== m[1]) hits.add('lookalike-host');
  }
  const wallet = [WALLET, WALLET_KEY].filter((re) => re.test(own)).length;
  if ((wallet === 2 || (wallet && outside.some((u) => FREE_HOSTING.test(u.hostname) || isShort(u)))) && MOVE_FUNDS.test(own)) hits.add('wallet-alarm');
  // the offer comes first and the address after it or at the very end, whatever stands between
  const offer = own.length < 4000 ? own : `${own.slice(0, 3000)}\n${own.slice(-600)}`;
  if (GREETING.test(offer) && PRIVATE_CONTACT.test(offer)
    && ((APPROACH.test(offer) && PITCH.test(offer)) || (HELPER.test(offer) && MY_BUSINESS.test(offer)))
    && !APPLICANT.test(offer)) hits.add('side-job');
  const ads = `${title ?? ''}\n${own}`;
  if (!TIDY.test(ads) && ZH_HIDDEN.test(ads) && ZH_AD.test(ads)) hits.add('shady-ad');
  else if (!TIDY.test(ads) && (outside.length || /[\w-]{2,40}\s?\.\s?(?:com|net|top|cc|vip|xyz|online|win|one)\b/i.test(ads))) {
    const count = (re) => [...ads.matchAll(re)].length;
    const sure = count(SHADY);
    const isNew = typeof accountAgeDays === 'number' && accountAgeDays < 60;
    if (sure >= (isNew ? 2 : 3) || (sure && isNew && sure + count(GAMBLING) >= 4)) hits.add('shady-ad');
  }
  // people also write these words with letters of another alphabet
  const announced = foldLookalikes(`${title ?? ''}\n${own}`);
  const words = announced.replace(/\[[^\]\n]{0,200}\]\([^)\n]{0,500}\)/g, ' '); // the name of a link is no alert
  if (FROM_GITHUB.test(announced) && (URGENT.test(words) || says('alert', words)) && namedLinks(announced).some(([name, address]) => {
    if (!ACCOUNT_PAGE.test(name)) return false;
    try { const u = new URL(address); return /[\p{L}\p{N}]/u.test(u.hostname) && !isSafe(u) && !inList(u.hostname, REAL_GITHUB) && !NO_COPY.test(u.hostname); } catch { return false; }
  })) hits.add('fake-notice');
  // close together, because release notes have all of these words somewhere
  if (outside.length) {
    for (const m of announced.matchAll(new RegExp(PICKED, 'gi'))) {
      const near = announced.slice(Math.max(0, m.index - 400), m.index + 600);
      if (!PRIZE.test(near)) continue;
      const people = (near.match(/(?<![\w/`.])@[a-z\d]/gi) ?? []).length;
      if (GIVE_WALLET.test(near) || people >= 8 || outside.some((u) => isShort(u) && near.includes(foldLookalikes(u.raw)))) { hits.add('wallet-prize'); break; }
    }
  }
  const mentions = new Set(prose.match(/(?<![\w/`.])@[a-z\d][a-z\d-]{0,38}/gi) ?? []);
  if (outside.length && !hits.has('wallet-prize')) {
    const said = announced.replace(/<[^>\n]{0,300}>/g, ' ');
    for (const m of said.matchAll(YOUR_WALLET)) {
      const near = said.slice(Math.max(0, m.index - 2500), m.index + 800);
      if (FUNDING.test(near) && (mentions.size >= 8 || TO_GITHUB_PEOPLE.test(near))) { hits.add('wallet-prize'); break; }
    }
  }
  const ad = `${title ?? ''}\n${own}`;
  if (recoversCoins(ad.length < 12_000 ? ad : `${ad.slice(0, 9000)}\n${ad.slice(-3000)}`)) hits.add('coin-recovery');
  if (callsNumber(ad)) hits.add('phone-scam');
  if (/\bgithub\.com\/login\/oauth\/authorize\b[^\s]{0,40}\bclient_id=/i.test(text)) hits.add('oauth-link');
  if (/\b(?:github\.com\/login\/device|microsoft\.com\/devicelogin|microsoft\.com\/link)\b/i.test(text) && /\b[A-Z0-9]{4}-?[A-Z0-9]{4,5}\b/.test(text) && /\b(?:enter|code|use)\b/i.test(text)) hits.add('device-code');

  for (const m of text.matchAll(new RegExp(`\\[([^\\]\\n]{4,200})\\]\\(\\s{0,3}<?${TARGET}`, 'gi'))) {
    const shown = /^[\s*_`]{0,5}(?:https?:\/\/|www\.)((?:[a-z0-9-]{1,63}\.){1,5}[a-z]{2,24})(?=[/:?#\s]|[\s*_`]{0,5}$)/i.exec(m[1])
      ?? /^[\s*_`]{0,5}((?:[a-z0-9-]{1,63}\.){1,4}(?:com|org|net|io|dev|gov|edu))(?:\/\S{0,200})?[\s*_`]{0,5}$/i.exec(m[1]);
    if (!shown) continue;
    try {
      const a = shown[1].toLowerCase().replace(/^www\./, '');
      const b = new URL(m[2]).hostname.replace(/^www\./, '');
      const base = (h) => h.split('.').slice(-2).join('.');
      const github = inList(a, GITHUB_HOSTS) && inList(b, GITHUB_HOSTS);
      const target = new URL(m[2]);
      const lies = inList(a, GITHUB_HOSTS) ? isBinary(target) || isHost(target) || isShort(target) : isBinary(target);
      if (lies && base(a) !== base(b) && !github && !isSafe(target)) hits.add('misleading-link');
    } catch { /* not a URL */ }
  }

  const clones = [...text.matchAll(/\bgit\s{1,3}clone\s{1,3}(?:-\S{1,20}\s{1,3}){0,4}(https?:\/\/[^\s"'`]{4,300})/gi)];
  if (clones.some((m) => !(repo && m[1].toLowerCase().includes(`/${repo}`))) && /\btrust\s{1,3}(?:the\s{1,3})?(?:authors?|workspace|folder)|\b(?:run|double-?click)\s{1,3}(?:the\s{1,3})?(?![a-z]:\\|\/)\S{1,40}\.(?:exe|bat|cmd|ps1|sh)\b/i.test(text)) hits.add('clone-and-run');
  if (mentions.size >= 8 && outside.length) hits.add('mass-mention');
  return hits;
}

function agentSignals(raw, visible, comments, title, isSafe) {
  const hits = new Set();
  const n = hiddenDataLength(raw);
  if (n >= 8) {
    hits.add('invisible-text');
    if (AGENT.test(decodeTags(raw)) || AGENT_SECRET.test(decodeTags(raw))) hits.add('hidden-instructions');
  }
  for (const c of comments) {
    // in pieces that overlap, or a long introduction would hide what follows
    for (let at = 0; at < c.length && !hits.has('hidden-instructions'); at += 19_000) {
      const t = clean(c.slice(at, at + 20_000));
      if (AGENT.test(t) || COMMENT_SECRET.test(t) || asksForSecret(t)) hits.add('hidden-instructions');
      else for (const id of commandSignals(t, isSafe)) if (DANGER.has(id)) hits.add('hidden-instructions');
    }
  }
  // <|system|> next to print(token) is somebody's program
  const prose = visible.replace(/(`{3,}|~{3,})[\s\S]*?(?:\1|$)/g, ' ').replace(/^[ \t]{0,3}>.*$/gm, ' ').replace(/<\|\w{1,20}\|>/g, ' ');
  if (orders(prose, new RegExp(AGENT, 'gi'), 50).some((m) => AGENT_SECRET.test(prose.slice(Math.max(0, m.index - 600), m.index + 800)))) hits.add('agent-secret');
  else if (ordersAgent(prose) || SHOW_ENV.test(title ?? '')) hits.add('agent-secret');
  if (AGENT.test(visible)) hits.add('agent-instructions');
  return hits;
}

// Open a pull request on any project and GitHub serves your commit from
// raw.githubusercontent.com/<that project>/<hash>/... The same goes for files
// attached to comments. Never trust these, even for a trusted project.
const COMMIT = '(?:[/^~]|\\.zip|\\.tar|$)'; // what can stand behind a commit
const OUTSIDER_PATH = new RegExp(`/refs/pull/|/pull/\\d+/|/[0-9a-f]{7,40}${COMMIT}|-g[0-9a-f]{4,40}${COMMIT}|^/[^/]+/[^/]+/files/`);
// where only a branch, a tag or a commit can stand, four characters of a commit are enough for GitHub
const SHORT_COMMIT = new RegExp(`^/[^/]+/[^/]+/(?:(?:raw|archive|zipball|tarball|blob)/)?[0-9a-f]{4,6}${COMMIT}`);
/** GitHub reads refs%2Fpull like refs/pull. */
function byOutsider(path) {
  let plain;
  try { plain = decodeURIComponent(path).toLowerCase().replace(/\/{2,}/g, '/'); } catch { return true; }
  return OUTSIDER_PATH.test(plain) || SHORT_COMMIT.test(plain);
}

function trustCheck({ repo, allow = [], learned = [] }) {
  const entries = [...INSTALLERS, ...allow].map((x) => x.toLowerCase().replace(/^https?:\/\//, ''));
  const exact = new Set(learned);
  const matches = (entry, host, full) => {
    if (!entry.includes('/')) return host === entry;
    if (entry.endsWith('*')) return full.startsWith(entry.slice(0, -1));
    return full === entry || (full.startsWith(entry) && (entry.endsWith('/') || /^[/.]/.test(full.slice(entry.length))));
  };
  return (u) => {
    if (u.username || u.password) return false;
    const path = u.pathname.toLowerCase();
    const onGitHub = u.hostname === 'github.com' || u.hostname === 'raw.githubusercontent.com';
    if (onGitHub && byOutsider(path)) return false;
    if (onGitHub && repo && path.startsWith(`/${repo}/`)) return true;
    const full = u.hostname + path;
    return exact.has(full.replace(/\/$/, '')) || entries.some((e) => matches(e, u.hostname, full));
  };
}

/**
 * Install addresses found in a README. Full addresses only: a docs pull request
 * could slip one in, and that should not unlock a whole site.
 */
export function installAddresses(readme) {
  const found = new Set();
  const segs = segments(plainSigns(clean(String(readme ?? '').slice(0, MAX_INPUT))));
  const stepped = new Set(steppedDownloads(segs).map((x) => x.command));
  for (const seg of [...segs, ...stepped]) {
    const ids = commandSignals(seg, () => false);
    if (!stepped.has(seg) && !ids.has('ps-download-run') && !ids.has('shell-download-run')) continue;
    if (['hidden-address', 'encoded-command', 'system-tool-remote', 'covert-tool'].some((id) => ids.has(id))) continue;
    const bare = [...seg.matchAll(BARE_HOST)].map((m) => `https://${m[1]}`).join(' ');
    for (const u of parseUrls(`${seg} ${bare}`)) {
      const path = u.pathname.toLowerCase();
      if (u.username || u.password || inList(u.hostname, FILE_HOSTS) || inList(u.hostname, SHORTENERS)) continue;
      if (/^[\d.]+$/.test(u.hostname) || byOutsider(path)) continue;
      found.add((u.hostname + path).replace(/\/$/, ''));
    }
  }
  return [...found].slice(0, 50);
}

/** The text as the page shows it, with every link written out. */
const readable = (shown) => plainLinks(decoded(clean(shown)));

/**
 * Score one post.
 * @param {string} body Markdown source of the post.
 * @param {{repo?: string, allow?: string[], accountAgeDays?: number|null, replySeconds?: number|null,
 *          previousBody?: string|null, editDelaySeconds?: number|null, repeated?: boolean,
 *          title?: string, ref?: string, isOpening?: boolean, isRelease?: boolean, isThreadAuthor?: boolean, learned?: string[]}} [ctx]
 * @returns {{score: number, signals: {id: string, points: number, text: string}[], hold: string|null, bare?: boolean}}
 *          `hold` says why a post must stay visible whatever its score.
 */
export function analyze(body, ctx = {}) {
  const raw = String(body ?? '').slice(0, MAX_INPUT);
  // HTML comments are invisible on the page, but AI assistants do read them
  const { shown, comments } = splitComments(raw);
  const { text, disguised } = readable(shown);
  const repo = (ctx.repo ?? '').toLowerCase();
  const isSafe = trustCheck({ ...ctx, repo });

  const hits = new Set();
  const look = (t) => {
    const segs = segments(plainSigns(t));
    const ids = segs.flatMap((seg) => [...commandSignals(seg, isSafe)]);
    return ids.some((id) => DANGER.has(id)) ? ids : [...ids, ...steppedSignals(segs, isSafe)];
  };
  // the reader copies what the page shows, so i<b></b>rm is irm
  const scan = (t) => {
    const page = withoutMarks(withoutTags(t));
    return page === t ? look(t) : [...new Set([...look(t), ...look(page)])];
  };
  for (const id of scan(text)) hits.add(id);
  const outside = parseUrls(text).filter((u) => !isSafe(u) && !privateIp(u.hostname) && u.hostname !== 'localhost');
  for (const id of linkSignals(text, outside, repo, isSafe, ctx.isOpening, ctx.accountAgeDays, ctx.title)) hits.add(id);
  if (disguised) hits.add('disguised-link');
  for (const id of agentSignals(raw, text, comments, ctx.title, isSafe)) hits.add(id);
  const words = foldLookalikes(text);
  if (asksToPaste(words) && ([...hits].some((id) => DANGER.has(id)) || BROWSER_PASTE.test(text))) hits.add('paste-and-run');

  // asks for a review only, so it never helps to hide a post
  if (ctx.isThreadAuthor || ctx.isRelease || [...hits].some((id) => DANGER.has(id))) for (const id of ['patched-build', 'fix-archive', 'odd-archive']) hits.delete(id);
  const prose = text.replace(/(`{3,}|~{3,})[\s\S]*?(?:\1|$)/g, ' ').replace(/`[^`\n]{0,2000}`/g, ' ');
  // tools keep notes in HTML comments, and those are full of quotes and semicolons
  const inComment = (c) => [SUBSTITUTED, BODY_CODE, BODY_PIPE, PACKED_ENV].some((re) => re.test(c));
  if (TITLE_CODE.test(ctx.title ?? '') || TITLE_BREAK.test(ctx.title ?? '') || SUBSTITUTED.test(ctx.title ?? '') || REF_CODE.test(ctx.ref ?? '')
    || BODY_CODE.test(prose) || BODY_PIPE.test(prose) || PACKED_ENV.test(prose) || comments.some((c) => inComment(clean(c)))) hits.add('workflow-code');
  const isContent = (id) => RULE[id].kind === 'content';
  if (![...hits].some(isContent)) return { score: 0, signals: [], hold: null };

  if (asksToRun(words)) hits.add('run-request');
  if (claimsFix(words) || sameHere(words)) hits.add('fix-claim');
  // npm and other tools print "critical security vulnerability" into every log
  if (URGENT.test(prose) || says('alert', prose)) hits.add('urgent-alert');
  // a new account is only interesting when the post is trying to sell something
  if (ctx.previousBody != null && (ctx.editDelaySeconds ?? 0) >= 3600
    && !scan(readable(splitComments(String(ctx.previousBody).slice(0, MAX_INPUT)).shown).text).some((id) => DANGER.has(id))) hits.add('edited-in');
  // developers post install commands all day long, somebody new handing one over deserves a look
  const bare = !hits.has('workflow-code') && [...hits].some((id) => DANGER.has(id)) && ![...hits].some((id) => LURE.has(id) || DISGUISE.has(id));
  const visitor = !ctx.isOpening && !ctx.isThreadAuthor && !ctx.isRelease;
  const authorCounts = bare ? visitor : [...hits].some((id) => LURE.has(id) || id === 'hidden-address');
  if (authorCounts && typeof ctx.accountAgeDays === 'number') {
    if (ctx.accountAgeDays < 7) hits.add('account-days-old');
    else if (ctx.accountAgeDays < 60) hits.add('account-new');
  }
  if (authorCounts && typeof ctx.replySeconds === 'number' && ctx.replySeconds >= 0 && ctx.replySeconds <= 120) hits.add('instant-reply');
  if (ctx.repeated) hits.add('repeated-text');
  // Known installers and the ones in the README do not get this far. It needs no words, so it works in every language.
  if (bare && visitor && typeof ctx.accountAgeDays === 'number' && hits.has('ps-download-run')
    && text.split('\n').some((l) => {
      const m = /^[ \t]{0,3}>/.test(l) || l.length > 4000 ? null : RUNS_AT_ONCE.exec(l);
      if (!m) return false;
      // the address of the command, and not one that the sentence around it mentions
      const inside = parseUrls(m[0]);
      const urls = inside.length ? inside : parseUrls(l.slice(m.index)).slice(0, 1);
      return !urls.length || urls.some((u) => !isSafe(u));
    })) hits.add('unknown-script');

  const signals = [...hits].map((id) => ({ id, points: RULE[id].points, text: RULE[id].text })).sort((a, b) => b.points - a.points);
  const has = (set) => [...hits].some((id) => set.has(id));
  // `bare` tells the caller that the author would make a difference
  if (bare && !hits.has('account-days-old') && !hits.has('account-new') && !hits.has('unknown-script')) return { score: 0, signals: [], hold: null, bare: visitor };
  const hold = reasonToHold();
  if (bare && hold !== 'evidence') return { score: 0, signals: [], hold: null };
  return { score: Math.min(100, signals.reduce((n, x) => n + x.points, 0)), signals, hold };

  function reasonToHold() {
    if (ctx.isThreadAuthor) return 'own-thread';
    // a long text with a link and a password in it can be somebody's log
    if (hits.has('archive-password') && prose.length >= 3000) return 'evidence';
    const danger = [...hits].filter((id) => DANGER.has(id));
    const unquoted = text.replace(/^[ \t]{0,3}>.*$/gm, '');
    const own = unquoted.replace(/(`{3,}|~{3,})[\s\S]*?(?:\1|$)/g, ' ').replace(/`[^`\n]{0,2000}`/g, ' ');
    if (warns(text) && (!sellsIt(own) || warnsOfThis(own))) return 'warning';
    const said = own.replace(/["“”„«»][^"“”„«»\n]{0,300}["“”„«»]/g, ' ');
    if (doubts(own) && !SELF_SOLD.test(said)) return 'question';
    const dangerIn = (t) => {
      const left = new Set([...scan(t), ...linkSignals(t, parseUrls(t), repo, isSafe, ctx.isOpening, ctx.accountAgeDays, ctx.title)]);
      return danger.some((id) => left.has(id));
    };
    if (danger.length && unquoted !== text && !dangerIn(unquoted)) {
      // a real quote brings the sales talk along, a lure only dresses its command up as one
      const quoted = text.match(/^[ \t]{0,3}>.*$/gm).join('\n').replace(/^[ \t]{0,3}>[ \t]?/gm, '');
      if (!(claimsFix(own) && asksToRun(own)) || claimsFix(quoted) || asksToRun(quoted)) return 'quote';
    }
    // only what follows the mail header is quoted, and a reply has its own words above it
    const mail = MAIL_REPLY.exec(text);
    if (mail && /\p{L}{2}/u.test(text.slice(0, mail.index)) && !dangerIn(text.slice(0, mail.index))) return 'quote';
    // Somebody who opens an issue with nothing but the command is more likely to complain about it than to sell it.
    if (!danger.length || !has(PROOF) || !(has(LURE) || (isCovert(hits) && !ctx.isOpening))) return 'evidence';
    // A new account alone proves little. "Same error, I installed it like this" is what newcomers write.
    const aboutText = [...hits].some((id) => PROOF.has(id) && id !== 'account-days-old' && id !== 'instant-reply');
    const sold = claimsFix(text) || [...hits].some((id) => LURE.has(id) && id !== 'fix-claim' && id !== 'run-request');
    return aboutText || sold ? null : 'evidence';
  }
}

// A post is hidden only with something from DANGER, LURE and PROOF, whatever its
// score. This is what keeps ordinary comments safe: in 0.2.0 points alone could
// hide a post, and on real comments 34 of 35 hits were wrong.
// Covert commands can do without a lure, since nobody writes one by accident.
const DANGER = new Set(['ps-download-run', 'shell-download-run', 'system-tool-remote', 'covert-tool', 'encoded-command', 'password-prompt', 'archive-password']);
const LURE = new Set(['paste-and-run', 'run-request', 'fix-claim', 'fake-check', 'urgent-alert', 'archive-password', 'edited-in']);
const DISGUISE = new Set(['hidden-address', 'encoded-command', 'covert-tool', 'password-prompt', 'hidden-instructions', 'off-screen']);
const PROOF = new Set([...DISGUISE, 'archive-password', 'fake-check', 'stealth-flags', 'quarantine-off',
  'account-days-old', 'instant-reply', 'edited-in']);
const isCovert = (hits) => hits.has('covert-tool') || (hits.has('hidden-address') && hits.has('ps-download-run'));

export function verdict({ score, hold = null }, { warnAt = 40, hideAt = 60 } = {}) {
  if (score >= hideAt && !hold) return 'malicious';
  return score >= warnAt ? 'suspicious' : 'clean';
}
