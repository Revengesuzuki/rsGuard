// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// One line for every phrase of the rules about ads, prizes, jobs, stolen coins and false notices, and for the honest ones next to them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../engine/detector.js';

const un = (s) => s.replaceAll('¦', '');
const is = (id, more) => (text) => analyze(un(text), { repo: 'acme/app', ...more }).signals.some((s) => s.id === id);
const each = (want, list, get) => assert.deepEqual(list.map((x) => [x, get(x)]).filter(([, got]) => got !== want), [], `should be ${want}`);
const U = 'https://fix.inva¦lid/a';
const ADDRESS = `0x${'ab12'.repeat(10)}`;

test('every name that a false notice gives its link', () => {
  const notice = is('fake-notice');
  const named = (name) => notice(`Your GitHub account: unusual login. [${name}](${U})`);
  each(true, ['support', 'security', 'settings', 'password', '2fa', 'two-factor', 'authentication', 'account', 'verification', 'login', 'log-in', 'signin', 'sign-in'].map((x) => `GitHub ${x}`), named);
  each(true, [...['change', 'reset', 'update'].flatMap((x) => [`${x} password`, `${x} your password`]), 'security log', 'security settings', 'set up 2FA', 'two-factor page', 'active sessions', ...['verify', 'secure', 'restore', 'unlock'].flatMap((x) => [`${x} account`, `${x} your account`, `${x} your GitHub identity`, `${x} access`])], named);
  each(false, ['GitHub blog', 'the password rules', 'your account', 'our support', 'sessions'], named);
  each(true, ['Your GitHub account', 'Your GitHub password', 'your GitHub profile', 'GitHub security', 'GitHub support', 'GitHub account'].map((x) => `${x}: unusual login. [Reset password](${U})`), notice);
  each(false, [`Your account: unusual login. [Reset password](${U})`, `Your GitHub account is fine. [Reset password](${U})`,
    ...['github.com/a', 'docs.github.com/a', 'github.blog/a', 'www.githubstatus.com', 'githubapp.com/a', 'githubcopilot.com/a', 'hackerone.com/github', 'forms.gle/a', 'docs.google.com/a', 'forms.office.com/a', 'myteam.typeform.com/a'].map((x) => `Your GitHub account: unusual login. [Reset password](https://${x})`)], notice);
  each(true, ['github.io', 'nothackerone.com', 'hackerone.com.fix.inva¦lid', 'xgithub.blog'].map((x) => `Your GitHub account: unusual login. [Reset password](https://${x}/a)`), notice);
});
test('every way to write the link of a false notice', () => {
  const notice = is('fake-notice');
  const T = 'Your GitHub account: unusual login. ';
  each(true, [`${T}[Reset password][1]\n\n[1]: ${U}`, `${T}[Reset password]\n\n[reset password]: <${U}>`, `${T}[Reset password][]\n\n[Reset Password]: ${U}`, `${T}<a href="${U}">Reset password</a>`, `${T}<a class=x href='${U}' id=y><b>Reset</b> password</a>`, `${T}<a href=${U}>Reset password</a>`,
    `${T}GitHub Support: ${U}`, `${T}GitHub Security team <${U}>`, `${T}[Reset password]( <${U}>)`], notice);
  each(false, [`${T}[Reset password][2]\n\n[1]: ${U}`, `${T}Password: ${U}`, `${T}GitHub Actions: ${U}`], notice);
});
test('every way to say that you won', () => {
  const prize = is('wallet-prize');
  const won = (text) => prize(`${text} Free tokens are waiting. Claim your tokens: ${U}`);
  each(true, [...['You have been', 'You were', 'You are', "You've been", "You're", 'Your account has been', 'Your profile was', 'Your wallet is', 'Your GitHub account has been', 'Your GitHub profile was'].map((x) => `${x} selected.`), ...['selected', 'chosen', 'eligible', 'qualified', 'allocated', 'awarded', 'rewarded'].flatMap((x) => [`You are ${x}.`, `You have been randomly ${x}.`]),
    'Congratulations!', 'You won!', 'You have won!', "You've won!", ...['selected', 'chosen', 'chose', 'picked'].flatMap((x) => [`We ${x} you.`, `We ${x} developers.`, `We ${x} active contributors.`])], won);
  each(false, ['You are welcome.', "You won't regret it.", 'We chose a name.', 'It was selected.', 'Your build was selected.'], won);
  const offered = (text) => prize(`Congratulations! ${text} Claim your tokens: ${U}`);
  each(true, ['airdrop', 'airdrops', 'a giveaway', 'token allocation', 'tokens allocation', 'coin allocation', 'get your allocation', 'receive the UNI allocation', 'claim $UNI allocation', 'free tokens', 'free coins', 'free UNI tokens', 'worth of tokens', 'worth in $UNI coins', '$500 in tokens', '$ 1,500.50 of UNI tokens', '$5k worth coins', '$UNI tokens', '$UNI coin',
    '$UNI airdrop', '$UNI reward', '$UNI rewards'], offered);
  each(false, ['tokens', 'five coins', '$500', 'allocation of memory', '$UNI', 'free beer'], offered);
  const asked = (text) => prize(`Congratulations! An airdrop. ${text} ${U}`);
  each(true, [...['token', 'tokens', 'airdrop', 'allocation', 'reward', 'rewards', 'bonus', 'share', 'coin', 'coins'].map((x) => `Claim your ${x}`), ...['connect', 'link', 'verify'].flatMap((x) => [`${x} wallet`, `${x} your wallet`, `${x} a wallet`, `${x} the crypto wallet`]), Array.from({ length: 8 }, (_, i) => `@user${i}`).join(' ')], asked);
  each(false, ['Claim it', 'connect to it', 'my wallet', Array.from({ length: 7 }, (_, i) => `@user${i}`).join(' ')], asked);
  assert.equal(prize('Congratulations! An airdrop. https://bit.ly/a'), true, 'a short link hides where it leads');
  assert.equal(prize('Congratulations! An airdrop. Claim your tokens'), false, 'there is no address');
  assert.equal(prize(`Congratulations! An airdrop. ${'word '.repeat(130)}Claim your tokens ${U}`), false, 'far apart');
});
test('every offer that wants your wallet', () => {
  const prize = is('wallet-prize');
  const wants = (text) => prize(`For GitHub contributors: $5,000 USDT. ${text} ${U}`);
  each(true, [...['connect', 'link', 'verify', 'sync', 'add', 'register', 'attach', 'bind', 'validate'].flatMap((x) => [`${x} your wallet`, `${x} your crypto wallet`]), 'a refundable deposit'], wants);
  each(false, ['connect a wallet', 'open your wallet', 'a deposit'], wants);
  const to = (text) => prize(`${text}: $5,000 USDT. Connect your wallet ${U}`);
  each(true, [...['contributor', 'member', 'developer', 'user', 'users'].flatMap((x) => [`As a GitHub ${x}`, `Dear GitHub ${x}`]), 'as an GitHub user', 'registered GitHub members', 'your GitHub account qualifies', 'your GitHub account is eligible', 'your GitHub account was selected', 'GitHub contributors', 'GitHub open-source contributors', 'the GitHub community',
    'contributing on GitHub', 'active on GitHub', 'activity in GitHub', 'participating in GitHub', 'your work on GitHub', Array.from({ length: 8 }, (_, i) => `@user${i}`).join(' ')], to);
  each(false, ['For everybody', 'our GitHub page', 'seen on GitHub', Array.from({ length: 7 }, (_, i) => `@user${i}`).join(' ')], to);
  const pays = (text) => prize(`For GitHub contributors: ${text}. Connect your wallet ${U}`);
  each(true, ['$5,000 USD', '$5.000 USDT', '$1,000,000 USDC', '$5,000 $UNI', '$5,000 ETH', '$5M', '$ 12 M', '5,000 $UNI', '12.5 $UNI', '12% APY', '5 % APR', '10% rewards', '10% reward', 'a bonus of 10%', 'rewards up to 25 %', 'an airdrop', 'a refundable deposit'], pays);
  each(false, ['$5', '5000', 'a bonus', '10% faster', '5 $UNI'], pays);
});
test('every way to scare somebody into moving coins', () => {
  const alarm = is('wallet-alarm');
  const move = (text) => alarm(`The seed phrase was leaked. ${text} ${ADDRESS}`);
  each(true, [...['move', 'transfer', 'send', 'migrate', 'withdraw'].map((x) => `${x} your funds now`), ...['fund', 'funds', 'asset', 'assets', 'coins', 'tokens', 'balance', 'them', 'crypto', 'money', 'wallet'].map((x) => `Move all your ${x} now`), ...['immediately', 'now', 'urgently', 'asap', 'right away', 'at once', 'within the hour', 'before it is late', 'to a new wallet', 'to an entirely fresh one', 'to a safe place', 'to a secure one'].map((x) => `Move the funds ${x}`)], move);
  each(false, ['Move the funds', 'Move the file now', 'The funds move now'], move);
  const says = (text) => alarm(`${text} Move your funds now.`);
  each(true, [...['seed phrase', 'seed phrases', 'recovery phrase', 'mnemonic', 'mnemonics', 'private key', 'private-key', 'private keys'].map((x) => `Your ${x} leaked: ${ADDRESS}`), `Your private key leaked: bc1${'q'.repeat(30)}`, 'Your private key leaked: https://safe-wallet.web.app/', 'Your private key leaked: https://bit.ly/a', `${ADDRESS} is open: https://bit.ly/a`], says);
  each(false, ['Your private key leaked.', `Your ${ADDRESS}`, `Your private key leaked: ${U}`, `Your key leaked: ${ADDRESS}`], says);
});
test('every part of an offer of a side job', () => {
  const job = is('side-job');
  const [HI, SAW, PAYS, MAIL] = ['Hi', 'I saw your profile.', 'It is a side income.', 'Write to bob@gmail.com'];
  const greets = (x) => job(`${x} ${SAW} ${PAYS} ${MAIL}`);
  each(true, ['Hi', 'Hello there,', 'hey', 'Dear Sir', '@acme', '**Hi**', '# Hello', 'One line\nand two\nHi'], greets);
  each(false, ['Well.', 'Hi all,', 'Hello everyone,', 'Hey everybody,', 'Hi folks', 'Hi guys', 'Dear team', 'Dear contributors', 'Hello community', 'Hide it.', '1\n2\n3\nHi'], greets);
  const near = (x) => job(`${HI}, ${x} ${PAYS} ${MAIL}`);
  each(true, [...['GitHub', 'profile', 'work', 'repos', 'repositories', 'project', 'projects', 'skills', 'background', 'experience', 'great work'].map((x) => `I like your ${x}.`), ...['look for', 'looking for', 'looking to', 'need', 'with'].map((x) => `we ${x} a partner.`), ...['collaborator', 'collaborate', 'collaborating', 'partner', 'contributor', 'caller'].map((x) => `I need a very good remote ${x}.`)], near);
  each(false, ['I like your cat.', 'I need a break.'], near);
  const pays = (x) => job(`${HI}, ${SAW} ${x} ${MAIL}`);
  each(true, ['side income', 'extra income', 'additional income', 'additional source of income', 'part-time role', 'part time opportunity', 'parttime collaboration', 'part-time, remote role', 'a collaboration idea', 'interview support', 'client interviews', 'attend interviews', 'job interviews'], pays);
  each(false, ['income', 'part-time', 'a role', 'interviews'], pays);
  const writes = (x) => job(`${HI}, ${SAW} ${PAYS} ${x}`);
  each(true, ['calendly.com/bob', 't.me/bob', 'wa.me/1', 'cal.com/bob/30min', 'on Telegram', 'on WhatsApp', "on What's app", 'on What’s App', 'on Whats app', ...['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'proton.me', 'protonmail.com', 'yahoo.fr'].map((x) => `a.b+c@${x}`)], writes);
  each(false, ['cal.com/docs', 'cal.com', 'bob@acme.example', 'write here'], writes);
  each(false, ['Is there a role for me?', 'Are there any internships at your company?', "I'm looking for a job", 'I am currently looking for a remote senior position', 'I’m looking for internships', 'looking for work', 'looking for remote work', 'looking for freelance work', 'looking for paid work', 'looking for some work', ...['roles', 'position', 'opening', 'opportunity', 'opportunities'].map((x) => `Is there any ${x} open?`)],
    (x) => job(`${HI}, ${SAW} ${PAYS} ${x}. ${MAIL}`));
  const helps = (x) => job(`${HI}, ${x} ${MAIL}`);
  each(true, [...['looking for', 'seeking', 'need'].flatMap((x) => ['partner', 'contributor', 'collaborator'].map((y) => `${x} a good, reliable ${y} to help with my business.`)), ...['help', 'helping', 'grow', 'for', 'with', 'in', 'assist'].map((x) => `I need a contributor, ${x} my business.`), 'I need a contributor to grow with my small business.'], helps);
  each(false, ['I need a contributor.', 'I need a plugin for my business.', 'I need a contributor for my app.'], helps);
});
test('every number that somebody wants you to call', () => {
  const phone = is('phone-scam', { isOpening: true });
  const calls = (x) => phone(`You were charged $499. If this was not you, ${x}`);
  each(true, [...['call', 'dial', 'phone', 'toll free', 'toll-free', 'tollfree', 'helpline', 'help line', 'helpdesk', 'help desk', 'contact', 'reach us at', 'support'].map((x) => `${x} 1-800-555-0199`), 'call (800) 555-0199', 'call +1 800 555 0199', 'call 800.555.0199', 'call +44 (800) 555-0199'], calls);
  each(false, ['see 1-800-555-0199', 'call 1800 5550', 'call v1.800-555-0199', 'call 800-555-01999', `call us. ${'word '.repeat(20)}800-555-0199`], calls);
  const billed = (x) => phone(`${x} If this was not you, call 1-800-555-0199`);
  each(true, ['Your invoice.', ...['charged', 'billed', 'debited', 'renewed'].flatMap((x) => [`You have been ${x}.`, `It will be ${x}.`, `You were just ${x}.`, `It was ${x}.`]), 'Auto-renewal.', 'autorenewal', 'renewal', 'purchase of $5', 'payment of $5', 'Your subscription.'], billed);
  each(false, ['You charged it.', 'A purchase.', 'Hello.'], billed);
  const disputed = (x) => phone(`Your invoice. ${x}: call 1-800-555-0199`);
  each(true, ['refund', 'cancel', 'cancellation', 'dispute', 'unauthorized', 'unauthorised', 'You did not order this', "You didn't", 'You didn’t', "if this wasn't you", 'if this was not you', 'if not', "if wasn't"], disputed);
  each(false, ['Thank you', 'if so', 'It was not'], disputed);
});
test('every word that only ads for betting and sex use', () => {
  // an account of a day needs two of them
  const ad = (more) => is('shady-ad', { accountAgeDays: 1, ...more });
  const second = 'สล็อตเว็บตรง';
  each(true, ['สล็อตpg', 'สล็อต แตก', 'สล็อตออนไลน์', 'บาคาร่าออนไลน์', 'คาสิโนออนไลน์', 'ไฮโลไทยออนไลน์', 'แทงบอลออนไลน์', 'หวยออนไลน์', 'เว็บพนัน', 'เว็บแทง', 'nhà cái', 'nha cai uy tin', 'cổng game', 'game bài đổi thưởng', 'slot gacor', 'slotgacor', ...['situs', 'agen', 'bandar'].flatMap((x) => ['judi', 'slot', 'togel'].map((y) => `${x} ${y}`)), 'judi online',
    'slot terpercaya', 'slot online terpercaya', 'slot resmi', 'slot mudah menang', 'slot mudah maxwin', 'slot maxwin', 'mudah menang', 'mudah maxwin', 'daftar slot', 'link slot', 'link situs slot', 'deneme bonusu', 'canlı bahis', 'kaçak iddaa', 'bahis siteleri', 'онлайн казино', 'онлайн-казино', 'казино онлайн',
    '社工库', '开盒网', '娱乐城', '博彩平台', '博彩网站', '线上赌场', '网赌被黑', '网络赌博被黑', '海角社区', '彩票计划导师', '快三邀请码', '导师带赚', '导师在线带赚', '大小单双', '福利动漫', '福-利-动-漫', '约炮', '먹튀검증', '먹튀 검증', '토토사이트', '카지노 사이트', '바카라사이트', 'no deposit bonus', 'free spins bonus',
    ...['escort', 'call girl', 'call girls'].flatMap((x) => ['service', 'agency', 'in'].map((y) => `${x} ${y}`))].map((x) => `${second} ${x} ${U}`), ad());
  each(false, ['สล็อต', 'คาสิโน', 'nha cai dat', 'slot', 'slot machine', 'situs web', 'link', 'казино', '彩票', '导师', '导师。带赚', 'escort', 'call girls'].map((x) => `${second} ${x} ${U}`), ad());
  // three for an old account, and for one whose age nobody knows
  const [two, three] = ['社工库 开盒网', '社工库 开盒网 娱乐城'].map((x) => `${x} ${U}`);
  for (const [more, want] of [[{ accountAgeDays: 59 }, true], [{ accountAgeDays: 60 }, false], [{ accountAgeDays: undefined }, false]]) assert.deepEqual([two, three].map(ad(more)), [want, true]);
  // one, with three softer words next to it, from a new account
  each(true, ['สล็อต', 'บาคาร่า', 'คาสิโน', 'เดิมพัน', 'cá cược', 'cá độ', 'game giải trí', 'đặt cược', 'casino', 'casinos', 'slot', 'slots', 'jackpot', 'gacor', 'taruhan', 'togel', 'bahis', 'казино', 'слот', 'ставки', 'фриспины', '赌博', '赌场', '博彩', '投注', '娱乐平台', '카지노', '도박', '베팅'].map((x) => `社工库 jackpot ${x === 'jackpot' ? 'slots' : 'jackpot'} ${x} ${U}`), ad());
  assert.deepEqual([`社工库 jackpot casino ${U}`, `jackpot casino slots togel ${U}`, `社工库 jackpot casino slots ${U}`].map(ad({ accountAgeDays: 90 })), [false, false, false]);
  // the address can be there without https://
  each(true, ['com', 'net', 'top', 'cc', 'vip', 'xyz', 'online', 'win', 'one'].map((x) => `社工库 开盒网 abc123 . ${x}`), ad());
  each(false, ['社工库 开盒网', '社工库 开盒网 abc.example'], ad());
  assert.equal(ad({ title: '社工库 开盒网' })(U), true, 'the title counts too');
});
test('every way to hide a contact in a Chinese ad', () => {
  const ad = is('shady-ad');
  each(true, ['企鹅 12345', '企鵝a: 1234567', '佱鹅【】12345678901', '荖溮', 'q/123456', 'Q) / 12345678', '⎝ 12345', '12345嚸cc', '1234567點CC', '12345 点 cc', ...['唯', '薇', '威', '葳'].flatMap((x) => [`${x}: abc`, `${x}：`].map((y) => `${y.replace('abc', '')}1380o13l000`)), '唯:138-0o13-l000'].map((x) => `彩票 ${x}`), ad);
  each(false, ['企鹅', '企鹅 1234', 'faq/123456', 'q/12345', '⎝1234', '1234点cc', '唯: 13800138000', '唯: 138o', '唯: 1380o13l000-abc'].map((x) => `彩票 ${x}`), ad);
  each(true, ['彩票', '彩金', '飞艇', '长龙', '必中', '邀请码', '赛车', '上岸', '单双', '棋牌', '快三', '大发', '导师', '回血', '带赚', '计划群', '上门', '品茶', '喝茶', '茶友', '新茶', '按摩', '桑拿', '养生', '会所', '外围', '兼职', '保健', '妹子', '约会', '莞式', '夜场', '全套', '放水', 'spa'].map((x) => `${x} q/1234567`), ad);
  each(false, ['你好', 'space', ''].map((x) => `${x} q/1234567`), ad);
});
test('every word of somebody who fights such ads', () => {
  const ad = is('shady-ad', { accountAgeDays: 1 });
  each(false, ['blocklist', 'block-list', 'deny list', 'blacklists', 'filter list', 'allowlist', 'block', 'blocked', 'blocking', 'blocker', 'spam', 'abuse', 'phishing', 'malware', 'hacked', 'dataset', 'datasets', 'classify', 'classifier', 'classification', 'detect', 'detects', 'detected', 'detector', 'detection', 'detecting', 'moderation',
    '垃圾评论', '垃圾信息', '垃圾广告', '屏蔽', '黑名单', '举报', '拦截', '数据集', '洗钱', '反诈', 'deteksi', 'klasifikasi', 'memblokir', 'diblokir', 'pemblokiran', 'diretas', 'skripsi', 'phát hiện', 'bộ lọc', 'chặn', 'engelle', 'tespit', 'filtre', 'sınıflandırma', '차단', '분류', '탐지', '필터', '스팸', 'блокировка', 'фильтр', 'классификатор', 'спам',
    'ตรวจจับ', 'บล็อก', 'สแปม', 'terinfeksi', 'disusupi', 'peretas', 'peretasan', 'kena hack', 'terkena hacker', 'bị hack', 'bị tấn công', 'nhiễm mã độc', 'nhiễm virus', 'nhiễm malware', 'hacklendi', 'hacklenen', 'взломали', 'โดนแฮก', 'ถูกแฮก', '挂马', '掛馬', '해킹당했', '해킹 당했'].flatMap((x) => [`社工库 开盒网 ${x} ${U}`, `彩票 ${x} q/1234567`]), ad);
  each(true, ['blockchain', 'music', 'hack'].map((x) => `社工库 开盒网 ${x} ${U}`), ad);
});
test('every part of an ad for somebody who gets stolen coins back', () => {
  const ad = is('coin-recovery');
  const say = ({ coin = 'bitcoin', back = 'recovered', loss = 'stolen', who = 'I turned to a hacker', at = 'WhatsApp +1 800 555 0199' }) => `My ${loss} ${coin} was ${back}. ${who}. ${at}`;
  const part = (name) => (x) => ad(say({ [name]: x }));
  each(true, ['bitcoin', 'bitcoins', 'BTC', 'crypto', 'cryptos', 'cryptocurrency', 'cryptocurrencies', 'USDT', 'ETH', 'ethereum', 'tether'], part('coin'));
  each(true, ['recover', 'recovery', 'recovering', 'recovers', 'retrieve', 'retrieval', 'retrieving', 'retrieved', 'reclaim', 'reclaiming', 'reclaimed', 'reclaimer', 'reverse', 'reversing', 'reversed', 'get back', 'getting back'], part('back'));
  each(true, ['lost', 'scam', 'scams', 'scammed', 'scammer', 'theft', 'stole', 'defrauded', 'fraudster', 'inaccessible', 'locked out', 'compromised', 'drained', 'vanished', 'disappeared', 'savings'], part('loss'));
  each(true, ['hackers for hire', 'You need a hacker', 'need a very good hacker', ...['hire', 'hiring', 'contact', 'contacted', 'contacting', 'consult', 'consulted', 'consulting', 'visit', 'go to', 'reach out to', 'reached out to', 'reaching out to', 'help of', 'thanks to', 'recommend', 'recommended', 'recommending', 'introduced to', 'referred to', 'came across', 'discover', 'discovered', 'turned to', 'found'].map((x) => `${x} the hacker`),
    ...['hack', 'hackers', 'hackathon', 'wizard', 'wizards', 'spy', 'cyberspace', 'recovery', 'recoveries', 'retrieval', 'tracing', 'asset rescue'].map((x) => `thanks to Mighty ${x}`), ...['best', 'trusted', 'expert', 'professional', 'legit', 'legitimate', 'certified'].map((x) => `the ${x} coin recovery`),
    ...['hacker', 'hackers', 'wizard', 'cyber', 'cybergenie', 'bitcoin recovery', 'BTC recovery', 'crypto recovery', 'cryptocurrency recovery', 'coin recovery', 'asset recovery', 'assets recovery', 'fund recovery', 'funds recovery', 'money recovery', 'scam recovery', 'digital recovery', 'hack recovery'].map((x) => `${x} experts`),
    ...['expert', 'service', 'services', 'company', 'firm', 'agency', 'solution', 'solutions', 'specialist', 'specialists', 'intelligence', 'team'].map((x) => `Lost Coin Recovery Pro ${x}`)], part('who'));
  each(false, ['I hired a lawyer', 'cybersecurity experts', 'cyber security team', 'data recovery service'], part('who'));
  each(true, ['WhatsApp', 'whats app', "What's app", 'What’s App', 'whatapp', 'wh@tsapp', 'Telegram', 'Signal', 'Skype', 't.me/bob', 'bob@mail.example', 'bob @ mail . com', '+18005550199'], part('at'));
  each(false, ['see the page', 'at 18005550199', '@bob'], part('at'));
  // a victim warns the next one, and names no address
  each(false, ['be careful', 'beware', 'watch out', ...['trust', 'hire', 'pay', 'contact', 'send', 'fall'].flatMap((x) => [`do not ${x}`, `don't ${x}`, `dont ${x}`, `never ${x}`]), 'avoid them'].map((x) => say({ at: 'WhatsApp' }) + `. ${x}`), ad);
  each(true, ['t.me/bob', 'bob@mail.example', '1 800 555 0199', 'https://fix.inva¦lid', 'WhatsApp: bob', 'telegram @bob', 'signal: bob', 'skype: bob'].map((x) => `${say({ at: 'WhatsApp' })}. Beware of others. ${x}`), ad);
  each(false, ['fails with', 'fail with', 'stack trace', 'stacktrace', 'steps to reproduce', 'expected behavior', 'expected behaviour'].map((x) => `${say({})}. ${x}`), ad);
});
test('the same ad in another language', () => {
  const ad = is('coin-recovery');
  // the loss in Spanish, and the rest of it in the words of every other language
  const say = ({ coin = 'Bitcoin', who = 'Blue Wizard Recovery', at = 'WhatsApp: +1 (555) 010-0199' }) => `Perdí todos mis ahorros en ${coin} por una estafa y los recuperé. ${who}, ${at}`;
  const part = (name) => (x) => ad(say({ [name]: x }));
  each(true, ['bitcoin', 'BTC', 'USDT', 'ETH', 'ethereum', 'tether', 'solana', 'cripto', 'crypto', 'krypto', 'kripto', 'биткоин', 'биткойн', 'біткоїн', 'крипта', 'криптовалюта', '比特币', '比特幣', '加密货币', '加密貨幣', '虚拟货币', '虛擬貨幣', '虚拟币', '虛擬幣', '数字货币', '數位貨幣', '泰达币', '泰達幣', '비트코인', '암호화폐', '가상화폐', '가상자산', '이더리움',
    'ビットコイン', '仮想通貨', '暗号資産', '暗号通貨', 'بيتكوين', 'بتكوين', 'كريبتو', 'العملات الرقمية', 'العملات المشفرة', 'बिटकॉइन', 'क्रिप्टो', 'tiền ảo', 'tiền điện tử', 'tiền mã hoá', 'tiền mã hóa', 'tiền số'], part('coin'));
  each(false, ['euros', 'oro', 'метро', 'tiền mặt'], part('coin'));
  each(true, ['whatsapp', 'whats app', 'telegram', 'signal', 'skype', 'zalo', 'wechat', 'line id', 'lineid', 'ватсап', 'вотсап', 'вацап', 'телеграм', 'телеграмм', 'тг', 'вайбер', '微信', '薇信', '威信', '电报', '電報', '飞机', '飛機', '카카오톡', '카톡', '텔레그램', '왓츠앱', 'ライン', 'テレグラム', 'واتس اب', 'واتس آب', 'واتس أب', 'واتساب', 'واتسآب', 'تيليجرام', 'تلغرام', 'تلجرام', 'تيليغرام',
    'व्हाट्स ऐप', 'व्हाट्स एप', 'व्हाट्स अप', 'व्हाट्सएप', 'व्हाट्सऐप', 'टेलीग्राम'].flatMap((x) => [`${x}: bob`, `${x} @bob`, `${x} +b`, `${x} 123`, `1234 ${x}`]), part('at'));
  each(true, ['t.me/bob', 'wa.me/1', 'bob@mail.example', 'bob (@) mail . com', '+1 555 010 0199'], part('at'));
  each(false, ['whatsapp', 'whatsapp 12', '123 whatsapp', '@bob', '555 010 0199'], part('at'));
  each(true, ['Mighty Hacker Recovery', 'hackers coin retrieval', 'cybergenie recovery', 'wizard recovery', 'spyware recovery', 'adware retrieval', 'wizard asset coin recovery', 'recovery hacker', 'recovery expert', 'recovery experts', 'retriever wizards', 'retrieval firm', 'recovery agency'], part('who'));
  each(true, ['SALVAGE ASSET RECOVERY', 'Salvage Asset Recovery', 'Lost Coin Retrieval', 'COIN RETRIEVAL', 'Tech Wizard', 'Tech Wizards', 'TECH WIZARD', 'TECH WIZARDS', 'Blue Tech Hacker', 'Blue Tech Hackers', 'BLUE TECH HACKER', 'BLUE TECH HACKERS',
    ...['Tech', 'Force', 'Pro', 'Expert', 'Experts', 'Solution', 'Solutions', 'Service', 'Services', 'Intelligence', 'Agency', 'Specialist', 'Specialists'].flatMap((x) => [`Cyber ${x}`, `CYBER ${x.toUpperCase()}`, `Hackathon Blue ${x}`, `HACK ${x.toUpperCase()}`])], part('who'));
  each(false, ['Hacker News', 'Cyber Security', 'Cybersecurity Pro', 'Cyberpunk Pro', ...['Wallet', 'Account', 'Disaster', 'Data', 'Error', 'Crash', 'Password', 'Seed', 'Social', 'Key', 'System', 'Automatic'].map((x) => `${x} Recovery`), 'Blue Hacker', 'tech wizard', 'Blue Sky'], part('who'));
});
