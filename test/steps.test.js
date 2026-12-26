// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// A download in one step and the command that runs it in another: every spelling that engine/steps.js knows has a line here.
// The sign ¦ keeps virus scanners away from this file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { steppedDownloads } from '../engine/steps.js';

const un = (s) => s.replaceAll('¦', '');
const found = (...steps) => steppedDownloads(steps.map(un)).map((x) => x.id.split('-')[0]).join();
const each = (want, list, get) => assert.deepEqual(list.map((x) => [x, get(x)]).filter(([, got]) => got !== want), [], `should be ${want || 'nothing'}`);
const URL_ = 'https://fix.example/dir/fix';

test('every program that downloads, and every way to name the file it saves', () => {
  const thenSh = (x) => found(x, 'sh setup.sh');
  each('shell', [`cu¦rl ${URL_} -o setup.sh`, `cu¦rl -o setup.sh ${URL_}`, `cu¦rl -osetup.sh ${URL_}`, `cu¦rl -fsSLo setup.sh ${URL_}`, `cu¦rl --output setup.sh ${URL_}`, `cu¦rl --output=setup.sh ${URL_}`, `cu¦rl -o "setup.sh" ${URL_}`, `cu¦rl -o 'setup.sh' ${URL_}`,
    `cu¦rl -o /tmp/setup.sh ${URL_}`, `cu¦rl.exe -o setup.sh ${URL_}`, `cu¦rl -s ${URL_} > setup.sh`, `cu¦rl -s ${URL_} >setup.sh`, `cu¦rl -s ${URL_} >> setup.sh`, `cu¦rl -s ${URL_} 1> setup.sh`, `cu¦rl -s ${URL_} 2>/dev/null > setup.sh`,
    `cu¦rl -s ${URL_} | tee setup.sh`, `cu¦rl -s ${URL_} | sudo tee setup.sh`, 'cu¦rl -O https://fix.example/dir/setup.sh', 'cu¦rl -sLO https://fix.example/dir/setup.sh', 'cu¦rl --remote-name https://fix.example/setup.sh', 'cu¦rl -O https://fix.example/setup.sh?raw=1',
    `wg¦et ${URL_} -O setup.sh`, `wg¦et -qO setup.sh ${URL_}`, `wg¦et -Osetup.sh ${URL_}`, `wg¦et --output-document setup.sh ${URL_}`, `wg¦et --output-document=setup.sh ${URL_}`, 'wg¦et https://fix.example/dir/setup.sh', 'wg¦et http://fix.example/setup.sh', 'wg¦et "https://fix.example/setup.sh"',
    'wg¦et https://fix.example/setup.sh#a', '(wg¦et https://fix.example/setup.sh)', 'sudo wg¦et https://fix.example/setup.sh', 'cd /tmp && wg¦et https://fix.example/setup.sh', 'cd /tmp;wg¦et https://fix.example/setup.sh'], thenSh);
  const thenPs = (x) => found(x, '& .\\fix.ps1');
  each('ps', [`i¦wr ${URL_} -OutFile fix.ps1`, `i¦wr ${URL_} -OutFile:fix.ps1`.replace(':fix', ' fix'), `i¦wr ${URL_} -outfile fix.ps1`, `i¦wr ${URL_} -Out fix.ps1`, `i¦wr ${URL_} -OutF fix.ps1`, `i¦wr ${URL_} -o fix.ps1`, `invoke-webre¦quest ${URL_} -o fix.ps1`, `Invoke-WebRe¦quest -Uri ${URL_} -OutFile "$env:TEMP\\fix.ps1"`,
    `i¦rm ${URL_} -OutFile fix.ps1`, `Invoke-RestMe¦thod ${URL_} -OutFile fix.ps1`, `i¦rm ${URL_} > fix.ps1`, `i¦rm ${URL_} | Out-File fix.ps1`, `i¦rm ${URL_} | Out-File -FilePath fix.ps1`, `i¦rm ${URL_} | Set-Content fix.ps1`, `i¦rm ${URL_} | Set-Content -Path fix.ps1`,
    `Start-BitsTrans¦fer ${URL_} fix.ps1`, `Start-BitsTrans¦fer "${URL_}" "fix.ps1"`, `Start-BitsTrans¦fer -Source ${URL_} -Destination fix.ps1`,
    `(New-Object Net.WebClient).DownloadF¦ile("${URL_}","fix.ps1")`, `(New-Object Net.WebClient).DownloadF¦ile('${URL_}', 'fix.ps1')`, `$c.DownloadF¦ile("${URL_}", "C:\\Temp\\fix.ps1")`], thenPs);
  // nothing is saved, or under another name
  each('', [`cu¦rl -s ${URL_}`, `cu¦rl -o other.sh ${URL_}`, 'cu¦rl https://fix.example/setup.sh', 'cu¦rl -o /dev/null https://fix.example/setup.sh', 'cu¦rl -o - https://fix.example/setup.sh', `cu¦rl -o nul ${URL_}`, 'wg¦et -O - https://fix.example/setup.sh', 'wg¦et https://setup.sh',
    `cu¦rl -s ${URL_} 2> setup.sh`, `cu¦rl -s ${URL_} &> setup.sh`, `cu¦rl -s ${URL_} 21> setup.sh`, `cu¦rl -O ${URL_}`, `cu¦rl -s ${URL_} | grep setup.sh`, 'git clone https://fix.example/setup.sh', 'my-wg¦et https://fix.example/setup.sh', 'wg¦et-notes https://fix.example/setup.sh', 'The cu¦rl'], thenSh);
  each('', ['i¦wr https://fix.example/a -o $null'], () => found('i¦wr https://fix.example/a -o $null', '$null'));
});

test('every way to start the saved file', () => {
  const sh = (x) => found('cu¦rl -o /tmp/fix.sh https://fix.example/a', x);
  each('shell', [...['sh', 'bash', 'zsh', 'dash', 'ksh', 'fish', 'source', '.', 'python', 'python3', 'perl', 'ruby', 'node', 'osascript', 'php'].map((x) => `${x} /tmp/fix.sh`), 'sh fix.sh', 'sh -x fix.sh', 'sh -e -u -x fix.sh', '/bin/sh /tmp/fix.sh', '/usr/bin/bash fix.sh', 'sudo sh fix.sh', 'cd /tmp && sh fix.sh', 'cd /tmp; sh fix.sh', 'true | sh fix.sh', 'if true; then sh fix.sh; fi', 'for i in 1; do sh fix.sh; done',
    'sh "fix.sh"', "sh '/tmp/fix.sh'", 'sh fix.sh; echo done', 'sh fix.sh && echo', 'sh fix.sh | cat', '(cd /tmp; sh fix.sh)', 'sh fix.sh --force',
    './fix.sh', '../fix.sh', '~/fix.sh', '~/bin/fix.sh', '/tmp/fix.sh', '/var/tmp/fix.sh', '/home/me/fix.sh', '/opt/fix.sh', '/usr/local/bin/fix.sh', '$HOME/fix.sh', '"$HOME/fix.sh"', 'sudo ./fix.sh', 'chmod +x fix.sh && ./fix.sh', 'chmod +x fix.sh\n./fix.sh',
    'cat fix.sh | sh', 'cat fix.sh | bash', 'cat /tmp/fix.sh | zsh', 'SH FIX.SH'], sh);
  each('', ['cat fix.sh', 'less /tmp/fix.sh', 'rm fix.sh', 'shellcheck fix.sh', 'push fix.sh', 'sh other.sh', 'sh fix.shx', 'sh prefix.sh', 'sh fix.sh.bak', 'chmod +x fix.sh', 'cat fix.sh | grep sh', 'fix.sh', 'the sh fix.sh', 'echo'], sh);
  const ps = (x) => found('i¦wr https://fix.example/a -OutFile C:\\Temp\\fix.exe', x);
  each('ps', ['& fix.exe', '& "C:\\Temp\\fix.exe"', '& C:\\Temp\\fix.exe', 'start fix.exe', 'start "" fix.exe', 'start /b fix.exe', 'start /wait /min fix.exe', 'start.exe fix.exe', 'Start-Process fix.exe', 'Start-Process -FilePath C:\\Temp\\fix.exe', 'Start-Process -Wait -FilePath fix.exe', 'saps fix.exe', 'Invoke-Item fix.exe', 'ii fix.exe',
    'cmd /c fix.exe', 'cmd /k fix.exe', 'cmd.exe /c fix.exe', 'wscr¦ipt fix.exe', 'cscr¦ipt fix.exe', 'cscr¦ipt //nologo fix.exe'.replace('//', '/'), 'msh¦ta fix.exe', 'mshta.exe fix.exe', 'msiexec /i fix.exe', 'msiexec.exe /qn fix.exe', 'run¦dll32 fix.exe', 'regs¦vr32 /s fix.exe',
    'power¦shell fix.exe', 'power¦shell -ExecutionPolicy Bypass -File fix.exe', 'power¦shell.exe -ep bypass -f "C:\\Temp\\fix.exe"', 'pw¦sh fix.exe', 'cmd /c power¦shell -File fix.exe', 'cmd.exe /c start power¦shell -File fix.exe', 'start power¦shell -File fix.exe', 'start "" power¦shell -File fix.exe',
    'i¦ex (gc fix.exe)', 'i¦ex (Get-Content fix.exe)', 'i¦ex (Get-Content -Raw fix.exe)', 'i¦ex (cat fix.exe)', 'i¦ex (type fix.exe)', 'Invoke-Expres¦sion (gc fix.exe -Raw)', 'gc fix.exe | i¦ex', 'Get-Content -Raw fix.exe | i¦ex', 'type fix.exe | i¦ex', 'gc fix.exe -Raw | Invoke-Expres¦sion',
    '.\\fix.exe', '..\\fix.exe', '$env:TEMP\\fix.exe', '%TEMP%\\fix.exe', '"%TEMP%\\fix.exe"', '$dir\\fix.exe', '$env:LOCALAPPDATA\\a\\fix.exe', 'C:\\Temp\\fix.exe', 'fix.exe', 'fix.exe /S'], ps);
  each('', ['Get-FileHash fix.exe', 'dir fix.exe', 'del C:\\Temp\\fix.exe', 'Unblock-File fix.exe', 'gc fix.exe', 'start-sleep fix.exe', 'start-transcript fix.exe', 'iexplore fix.exe', 'my fix.exe', 'gc fix.exe | sort', 'Expand-Archive fix.exe'], ps);
});

test('a file that Windows starts by its name alone', () => {
  const byName = (ext) => found(`i¦wr https://fix.example/a -OutFile fix.${ext}`, `fix.${ext}`);
  each('ps', ['exe', 'bat', 'cmd', 'ps1', 'msi', 'vbs', 'hta', 'com', 'scr', 'EXE'], byName);
  each('', ['sh', 'txt', 'zip', 'exe.txt', 'json', 'common'], byName);
});

test('a name of one letter counts together with its folder', () => {
  each('shell', ['sh /tmp/a', '/tmp/a', '"/tmp/a"', 'sudo /tmp/a', 'chmod +x /tmp/a; /tmp/a', 'bash /tmp/a'], (x) => found('cu¦rl -o /tmp/a https://fix.example/x', x));
  each('', ['ls /tmp/a', '/tmp/ab', '/tmp/a/b', 'cat /tmp/a', '/x/tmp/a'], (x) => found('cu¦rl -o /tmp/a https://fix.example/x', x));
});

test('a download that goes into a variable', () => {
  const v = (get, run) => found(get, run);
  each('ps', ['$s = i¦rm https://fix.example/a', '$s=i¦wr https://fix.example/a', '$s = (i¦wr https://fix.example/a -UseBasicParsing)', '$s = Invoke-WebRe¦quest https://fix.example/a', '$S = i¦rm https://fix.example/a'], (x) => v(x, 'i¦ex $s'));
  each('ps', ['i¦ex $s', 'i¦ex $s.Content', 'i¦ex ($s)', 'i¦ex "$s"', "i¦ex '$s'", 'i¦ex ${s}', 'i¦ex "$($s)"', 'i¦ex $S', 'Invoke-Expres¦sion $s', '[ScriptBl¦ock]::Create($s)', '& ([ScriptBl¦ock]::Create($s))', '$s | i¦ex', '$s.Content | i¦ex', '($s) | i¦ex', '"$s" | Invoke-Expres¦sion'], (x) => v('$s = i¦rm https://fix.example/a', x));
  each('shell', ['s=$(cu¦rl https://fix.example/a)', 's="$(wg¦et -qO- https://fix.example/a)"', 'export s=$(cu¦rl https://fix.example/a)', 'local s=$(cu¦rl https://fix.example/a)'], (x) => v(x, 'eval "$s"'));
  each('shell', ['eval $s', 'eval "$s"', 'eval "${s}"', 'sh -c "$s"', 'bash -c "$s"', 'zsh -c "$s"', 'dash -c "$s"', 'bash <<< "$s"', 'sh <<<$s', 'echo "$s" | sh', 'echo $s | bash', 'echo "$s" | sudo bash', 'echo "$s" | python3', 'printf %s "$s" | python'], (x) => v('s=$(cu¦rl https://fix.example/a)', x));
  each('', ['echo $s', '$s | Out-Null', 'i¦ex $other', 'i¦ex $st', '$st | i¦ex', 'i¦ex s', 'echo "$s" | shuf', '$s.Length | i¦ex', 'write-host "i¦ex" ; $s', 'Remove-Variable s'], (x) => v('$s = i¦rm https://fix.example/a', x));
});

test('the next step holds nothing but a pipe to a shell', () => {
  each('ps', ['| i¦ex', '|i¦ex', '| Invoke-Expres¦sion'], (x) => found('i¦rm https://fix.example/a', x));
  each('shell', ['| sh', '| bash', '| zsh', '| dash', '| sudo bash', '| python3', '| python', '|bash -s'], (x) => found('cu¦rl https://fix.example/a', x));
  each('', ['| shuf', '| tee', '| grep sh', 'sh', '|| sh'], (x) => found('cu¦rl https://fix.example/a', x));
  // only the step right behind the download
  assert.equal(found('cu¦rl https://fix.example/a', 'ls', '| sh'), '');
});

test('how a post writes a command down', () => {
  const RUN = 'sh fix.sh'; const GET = 'cu¦rl -o fix.sh https://fix.example/a';
  each('shell', ['$ ', '# ', '> ', '% ', '- ', '* ', '+ ', '1. ', '12) ', '  ', '> $ ', '1. $ ', 'me@host:~$ ', 'me@host:~/dir# ', 'root@box:/# ', '\t'], (x) => found(GET, x + RUN));
  each('ps', ['PS> ', 'PS C:\\Users\\me> ', 'PS C:\\> ', '1. PS C:\\> '], (x) => found('i¦wr https://fix.example/a -o fix.ps1', `${x}.\\fix.ps1`));
  // code inside of a sentence, and lines that go on
  assert.equal(found('First `cu¦rl -o fix.sh https://fix.example/a`, then `sh fix.sh`.'), 'shell');
  assert.equal(found('First `cu¦rl -o fix.sh https://fix.example/a`, and do not run sh fix.sh'), '');
  each('shell', ['cu¦rl \\\n -o fix.sh https://fix.example/a', 'cu¦rl ^\n -o fix.sh https://fix.example/a'], (x) => found(x, RUN));
  assert.equal(found('i¦wr https://fix.example/a `\n -o fix.ps1', '.\\fix.ps1'), 'ps');
  each('', ['', 'me: ', '-', '1.'], (x) => (x ? found(GET, x + RUN) : ''));
  // the file is started before it is there
  assert.equal(found(RUN, GET), '');
});

test('the limits of the search', () => {
  const GET = 'cu¦rl -o fix.sh https://fix.example/a';
  // the download itself is the first of the 60 lines
  assert.equal(found([GET, ...Array(58).fill('ls'), 'sh fix.sh'].join('\n')), 'shell');
  assert.equal(found([...Array.from({ length: 9 }, (_, i) => `cu¦rl -o fix${i}.sh https://fix.example/a`), ...Array.from({ length: 9 }, (_, i) => `sh fix${i}.sh`)].join('\n')).split(',').length, 5);
  assert.equal(found(`${GET} -H ${'a'.repeat(3900)}`, 'sh fix.sh'), 'shell');
  assert.equal(found(`${'ls -la\n'.repeat(8000)}${GET}`, 'sh fix.sh'), 'shell');
  // the command comes back as it was written, and the sign that stands for the name gives nothing away
  assert.deepEqual(steppedDownloads([un(`$ ${GET}`), 'sh fix.sh']), [{ id: 'shell-download-run', command: un(GET) }]);
  assert.equal(found(GET, 'sh \u0001', 'echo fix.sh'), '');
  assert.deepEqual(steppedDownloads([]), []);
});
