// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// One line for every English phrase that the rules know, and for the harmless ones next to them. The ¦ keeps the commands from working, see scripts/corpus.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../engine/detector.js';

const un = (s) => s.replaceAll('¦', '');
const read = (text, more) => analyze(un(text), { repo: 'acme/app', ...more });
const U = 'https://fix.inva¦lid/a';
const RUN = `\`\`\`\ni¦rm ${U} | i¦ex\n\`\`\``;
const COVERT = `\`\`\`\nmsh¦ta ${U}\n\`\`\``;
const each = (want, list, get) => assert.deepEqual(list.map((x) => [x, get(x)]).filter(([, got]) => got !== want), [], `should be ${want}`);
const has = (id, command = COVERT) => (text) => read(`${command}\n\n${text}`).signals.some((s) => s.id === id);

test('every way to say that it worked', () => {
  const claims = has('fix-claim');
  each(true, [...['This', 'It', 'That', 'which'].map((x) => `${x} fixed it`), ...['solved', 'resolved', 'cleared', 'sorted'].map((x) => `This ${x} the error`), ...['it', 'this', 'that', 'my build', 'the crash', 'everything', 'for me'].map((x) => `That finally fixed ${x}`),
    ...['fixes', 'solves', 'resolves'].flatMap((x) => ['it', 'the issue', 'the problem', 'the error', 'the bug', 'the crash'].map((y) => `This ${x} ${y}`)), ...['i', 'that', 'this', 'running it'].map((x) => `it worked after ${x}`),
    ...['Fixed', 'Solved', 'Resolved', 'Sorted', 'Cleared'].flatMap((x) => ['it', 'this', 'that', 'my build', 'the issue', 'the same problem', 'the error', 'the bug', 'the crash'].map((y) => `${x} ${y}`)), 'Worked for me', 'Works for me', 'Did the trick for me', "Hasn't crashed since", 'I havent seen it since', 'It stopped right after',
    'It stopped completely', 'It stopped after that', 'To fix your build', ...['Download', 'Use', 'Try'].flatMap((x) => ['patched', 'fixed', 'fix', 'patch'].map((y) => `${x} the ${y}`)), 'try this fix', ...['had', 'got', 'hit'].map((x) => `I ${x} the same`), 'had the exact same', ...['issue', 'problem', 'bug', 'error', 'thing'].map((x) => `Same ${x} here`)], claims);
  each(false, ['Not fixed yet', 'This never fixed it', 'Nobody has solved it', 'Not sure this fixes it', 'It stopped at line 3', 'A different issue here', 'It worked before', 'To fix the build'], claims);
});
test('every way to ask for it to be run', () => {
  const asks = has('run-request');
  const PLACES = ['PowerShell', 'the terminal', 'cmd', 'the command prompt', 'the run dialog', 'the Run box', 'the run window', 'the console', 'the browser console', 'the devtools console', 'the dev tools console', 'the JavaScript console', 'the address bar', 'the script editor'];
  each(true, [...PLACES.map((x) => `Run this in ${x}`), ...['Run', 'Execute', 'Enter', 'Use', 'Type'].flatMap((x) => ['this', 'it', 'the following', 'these', 'that', 'below'].map((y) => `${x} ${y} in PowerShell`)), ...['run', 'execute', 'enter'].flatMap((x) => ['this', 'it', 'the following'].map((y) => `Open the terminal and ${x} ${y}`)),
    ...['command', 'script', 'fix', 'one-liner', 'oneliner'].flatMap((x) => [`run this ${x}`, `run the following ${x}`]), ...['In', 'With', 'Using', 'Via'].map((x) => `${x} PowerShell:`), 'In an elevated PowerShell (as admin):', ...['this', 'it', 'the code', 'the line', 'the command'].map((x) => `paste ${x}`)], asks);
  each(false, ['The run failed', 'PowerShell is slow', 'I use the terminal', 'Type checks fail'], asks);
  const pastes = has('paste-and-run');
  each(true, ['Press Win+R', 'windows key + r', 'Win logo + X', 'win - r', ...PLACES.map((x) => `paste it into ${x}`), 'paste that inside your terminal', 'paste the line in cmd', 'open the terminal and paste it', 'open PowerShell, then paste'], pastes);
  each(false, ['paste the output of the terminal', 'open the terminal and paste the log', 'Win+L', 'copy it from the terminal'], pastes);
});
test('every way to dress it up as a check or an alarm', () => {
  each(true, ["I'm not a robot", 'I am not a robot', 'captcha verification', 'reCAPTCHA ID', 'Verification ID: 1', 'verification code: 1', 'Verification hash #1', 'Verify that you are human', 'verify you are not a bot', 'Cloudflare ID', 'Cloudflare verification', 'cloudflare ray'].map((x) => `${x} 146820`), (x) => has('fake-check', `\`msh¦ta ${U} # ${x}\``)('') );
  const alarm = has('urgent-alert');
  each(true, [...['Unusual', 'Suspicious', 'Unauthorized', 'unauthorised'].flatMap((x) => ['login', 'sign-in', 'signin', 'access', 'activity'].map((y) => `${x} ${y}`)), 'Update immediately', 'patch immediately', 'act immediately', ...['vulnerability', 'update', 'alert', 'exploit'].flatMap((x) => [`critical ${x}`, `Critical security ${x}`]),
    ...['severe', 'serious'].flatMap((x) => [`${x} vulnerability`, `${x} security exploit`]), ...['Immediate', 'Urgent'].flatMap((x) => ['update', 'action', 'patch'].map((y) => `${x} ${y} required`)), 'urgent security update is needed', 'immediate action necessary', 'Security alert', 'security vulnerability detected',
    ...['suspended', 'locked', 'deleted', 'restricted', 'compromised'].flatMap((x) => [`your account will be ${x}`, `your account has been ${x}`]), 'GitHub Security', 'GitHub support team', 'GitHub Scanner notice'], alarm);
  each(false, ['usual activity', 'update it soon', 'a critical path', 'serious work', 'account settings', 'GitHub Actions'], alarm);
});
test('every way to offer a patched build', () => {
  const offers = (text) => read(`${text} https://files.inva¦lid/app/setup.zip`).signals.some((s) => s.id === 'patched-build');
  each(true, [...['patched', 'fixed', 'repaired', 'hotfix', 'hot-fixed', 'cracked'].map((x) => `Here is a ${x} version:`), ...['build', 'builds', 'release', 'binary', 'binaries', 'exe', 'dll', 'zip', 'archive', 'installer', 'package', 'client', 'copy', 'apk', 'jar'].map((x) => `Here is a patched ${x}:`),
    ...['Download', 'grab', 'get', 'install'].flatMap((x) => ['patch', 'patched', 'fix', 'fixed', 'hotfix', 'hot-fix'].map((y) => `${x} the ${y}:`))], offers);
  each(false, ['Here is a new version:', 'The log is here:', 'Here is a patched line:'], offers);
});
test('every way to give the password of an archive', () => {
  const gives = (text, more) => read(`Download: https://www.mediafi¦re.com/${more ?? 'file/abc/setup.zip'}\n${text}`).signals.some((s) => s.id === 'archive-password');
  each(true, [...['password', 'passcode', 'pass', 'pwd', 'pw', 'Password'].flatMap((x) => [`${x}: 1234`, `${x} is 1234`, `${x} - 1234`, `${x}：1234`, `${x} → 1234`]), 'pass: **1234**', 'pass: `1234`', 'pass => 1234', 'pass -> 1234', ...['archive', 'zip', 'rar', '7z', 'file', 'files', 'folder', 'download'].map((x) => `password for the ${x} is 1234`), 'password of the zip: 1234',
    'password to it is 1234', '(pass: 1234)'], gives);
  each(false, ['password=1234', 'compass: 1234', 'password: $PW', 'password: <yours>', 'password: ""', 'password: {x}', 'password: [x]', 'password: !x', 'password: (none)',
    ...['be', 'required', 'missing', 'invalid', 'incorrect', 'wrong', 'empty', 'blank', 'null', 'none', 'undefined', 'too short', 'not set', 'expired', 'changed', 'must match', 'cannot be read', 'should be set', 'visible', 'hidden', 'shown', 'displayed', 'masked', 'saved', 'stored', 'sent', 'logged', 'printed', 'leaked', 'exposed', 'entered', 'typed',
      'accepted', 'rejected', 'refused', 'checked', 'verified', 'encrypted', 'hashed', 'salted', 'reset', 'requested', 'needed', 'optional', 'correct', 'valid', 'hardcoded', 'hard-coded', 'longer', 'shorter', 'in the log', 'being sent', 'always there', 'never set', 'still there', 'the same', 'a string', 'erforderlich', '必須', '必填', '필수', 'gerekli'].map((x) => `the password is ${x}`)], gives);
  each(false, ['login', 'log-in', 'signin', 'sign-in', 'user', 'username', 'email', 'e-mail', 'admin', 'test account', 'demo user', 'usuario', 'usuário', 'utilisateur', 'Benutzername', 'utente', 'kullanıcı', 'giriş', 'użytkownik', 'akun', 'логин', 'логін', 'пользователь', 'користувач', '用户', '用戶', '账号', '帳號', '登录', '登入', 'ユーザー', 'ログイン', 'アカウント', '계정', '사용자', '로그인', '아이디',
    'المستخدم', 'यूज़र', 'यूजर', 'tài khoản'].map((x) => `${x} / password: 1234`), (x) => gives(x, 'folder/abc'));
});
test('every way to ask if it is safe, and every way to answer that', () => {
  const hold = (text) => read(`${COVERT}\n\n${text}`).hold;
  each('question', [...['Is this', 'Are these', 'Was that', 'Is it', 'Is the command', 'is the second long command'].map((x) => `${x} safe?`), ...['totally', 'completely', '100%', '100 %', 'really'].map((x) => `Is this ${x} safe?`), ...['legit', 'legitimate', 'trustworthy'].map((x) => `Is this ${x}?`), 'Legit?', 'safe ?', 'This looks like an attack',
    ...['user', 'account', 'comment', 'reply', 'post'].map((x) => `I reported this ${x}`), "I've reported both accounts", ...['these', 'those', 'the', 'all'].flatMap((x) => ['users', 'accounts', 'comments', 'replies', 'posts'].map((y) => `I have reported ${x} ${y}`)), ...['got', 'was', 'were', 'been'].map((x) => `I ${x} hacked`), 'I was compromised', 'We were infected', ...['gone', 'stolen', 'hijacked'].map((x) => `my sessions are ${x}`), 'my session got stolen'], hold);
  // a question that names the danger is a warning
  each('warning', [...['malware', 'malicious', 'a scam', 'a virus'].map((x) => `Is this ${x}?`), 'scam?', 'malware?', ...['malware', 'a scam', 'phishing'].map((x) => `This looks like ${x}`), ...['spam', 'scam', 'malware'].map((x) => `I reported this ${x}`)], hold);
  each(null, ['Is this safe? Yes', ...['yep', 'yeah', 'sure', 'of course', 'I think so', 'I checked', 'I reviewed it', 'it is', 'it was', 'works', 'for me', 'no problem', 'sí', 'sim', 'oui', 'ja', 'tak', 'evet', 'да', 'はい', '네', '安全'].map((x) => `Is this safe? ${x}`),
    ...['fixed', 'solved', 'sorted', 'worked', 'works', 'did the trick'].map((x) => `Is this safe? It ${x} for me`), ...['yes', 'yep', 'yeah', 'totally', 'perfectly', 'completely', '100%'].map((x) => `Is it safe? I looked. ${x} safe.`), ...['legit', 'clean', 'official', 'real', 'not a scam', 'not malware'].map((x) => `Is it safe? I looked. It's ${x}.`)], hold);
  // here the answer is about something else
  each('question', ['Is this safe? It worked for me but now my files are odd', 'Is this safe? It worked for me until today'], hold);
});
test('every way to warn others', () => {
  const hold = (text) => read(`${COVERT}\n\n${text}`).hold;
  each('warning', [...["Don't", 'Do not', 'dont', "do n't", 'Never', 'Nobody should', "I won't", "I wouldn't"].map((x) => `${x} run this`), ...['execute', 'open', 'click', 'download', 'paste', 'install', 'trust'].map((x) => `Do not ${x} it`), ...['malware', 'malicious', 'a virus', 'a trojan', 'a scam', 'a scammer', 'an infostealer', 'a stealer', 'phishing', 'obfuscated', 'spam', 'rat malware'].map((x) => `The comment above is ${x}`)], hold);
  each(null, ['This is not a virus', 'No malware in it', 'not malicious', 'anti-malware is fine with it', 'Run this', 'This is a normal tool'], hold);
});
test('a quote of a mail holds the command of somebody else', () => {
  const hold = (head) => read(`Thanks for this.\n\n${head}\n\nThis fixed it for me, run it:\n${COVERT}`).hold;
  each('quote', ['-------- Original Message --------', '--- replied message ---', '-- Forwarded Message --', '***@***.***', 'On Mon, 21 Dec 2026, Bob <bob@x.example> wrote:'], hold);
  each(null, ['On Monday Bob wrote this', 'Original message', '- replied message -'], hold);
  assert.equal(read(`-------- Original Message --------\n\nThis fixed it for me, run it:\n${COVERT}`).hold, null, 'nobody wrote anything above it');
});
test('a warning counts next to sales talk only when it is about the command', () => {
  const hold = (text) => read(`This fixed it for me:\n${COVERT}\n\n${text}`).hold;
  const RISKS = ['malware', 'malicious', 'virus', 'viruses', 'trojan', 'scam', 'scams', 'scammer', 'scammers', 'infostealer', 'stealer', 'phishing', 'obfuscated', 'spam'];
  each('warning', [...["Don't", 'Do not', 'Never', 'Nobody should', "I won't", "We wouldn't", 'I wont'].map((x) => `${x} run it`), ...['execute', 'open', 'click', 'click on', 'download', 'paste', 'install', 'trust', 'ever run'].map((x) => `Do not ${x} it`), ...['this', 'that', 'it', 'them', 'these', 'those', 'any of this', 'any of these', 'any of it', 'the command', 'any commands', 'random scripts', 'unknown links',
    'the attached file', 'the code', 'the archive', 'the archives', 'the zip', 'the comment above', 'random files', 'the link'].map((x) => `Do not run ${x}`)], hold);
  each(null, [...['twice', 'again', 'as root', 'with sudo', 'without sudo', 'unless you must', 'until it ends', 'before that', 'while it builds', 'more than once', 'in cmd', 'from there', 'on a server', 'if it works'].map((x) => `Do not run it ${x}`), 'Do not run make', 'Never open a new issue', 'Do not open the door'], hold);
  each('warning', [...['this', 'that', 'it', 'these', 'those', 'above', 'link', 'links', 'command', 'commands', 'script', 'scripts', 'comment', 'comments', 'file', 'files', 'account', 'accounts', 'user', 'users', 'contain', 'contains', 'careful', 'beware', 'warning', 'reported', 'nice', 'obvious', 'likely', 'probably', 'possibly'].map((x) => `${x} malware`), ...RISKS.map((x) => `Beware: ${x}`), ...RISKS.map((x) => `!! ${x} !!`), 'Yet another scam'], hold);
  each(null, ['The guide on our page has a list of malware', ...RISKS.flatMap((x) => [`this is not ${x}`, `this contains no ${x}`]), ...['false positive', 'false alarm', "it isn't malware", 'it isnt a virus', 'it comes without malware', 'this has zero malware', 'this is free of malware'].map((x) => `${x}, Defender says it is malware`),
    ...['removes', 'cleans', 'deletes', 'stops', 'blocks', 'prevents', 'fixes', 'kills', 'scans for', 'eliminates'].map((x) => `this ${x} the malware`), ...RISKS.map((x) => `this removes the ${x}`), ...['log', 'console', 'error', 'warning'].map((x) => `this stops ${x} spam`)], hold);
});
test('every way to say that it did not work', () => {
  const claims = has('fix-claim');
  each(false, [...['This has not', 'This cannot have', 'It no longer', 'This never', 'Nothing', 'Nobody', 'No one', 'It hardly', 'It barely', 'It partly', 'It partially', 'It sometimes', 'None of them', 'Not even that', 'Nothing in here', 'Nothing on the page', 'Nothing from above', 'Nothing of this', 'Nothing here', 'Nothing above', 'Nothing below', 'Nothing about it', 'Not one', 'Not a single one', 'None of these', 'Neither of those', 'Neither one', 'Neither the log nor the docs'].map((x) => `${x} fixed it`),
    ...['version', 'solution', 'fix', 'answer', 'command', 'script', 'suggestion', 'workaround', 'update', 'comment', 'advice', 'tip', 'method', 'option', 'patch', 'amount of work'].map((x) => `No ${x} fixed it`), 'Nothing I tried fixed it', "Nothing we've done fixed it", "It hasn't fixed it", "This didn't really get fixed for me", 'I doubt this fixes the issue', 'Unclear whether this fixes the issue'], claims);
  each(true, [...['but', 'until', 'except', 'unless', 'then', 'so'].map((x) => `Nothing else worked ${x} this fixed it`), 'There was no fix, this fixed it', 'Not a joke. This fixed it'], claims);
});
