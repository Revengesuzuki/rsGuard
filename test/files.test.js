// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// The rules for the files of a pull request, one line for every name and spelling that they know.
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeFiles, needsLook, unseen } from '../engine/files.js';
import { RULE } from '../engine/rules.js';

const un = (s) => s.replaceAll('¦', ''); // see scripts/corpus.js
const patch = (added, removed = '') => `@@ -1 +1 @@\n${removed && un(removed).replace(/^/gm, '-').concat('\n')}${un(added).replace(/^/gm, '+')}`;
const file = (filename, added, more) => ({ filename, patch: patch(added), status: 'modified', changes: 3, ...more });
const ids = (...files) => analyzeFiles(files).signals.map((s) => s.id);
const all = (list, want, get) => assert.deepEqual(list.map((x) => [x, get(x)]), list.map((x) => [x, want]));

const ENV = 'json.dumps(dict(os.environ))';
const SEND = 'requests.post(url, data=x)';

test('the files of an assistant are known by name', () => {
  const kind = (name) => ids(file(name, 'Be nice.')).join();
  all(['.mcp.json', 'app/.mcp.json', '.vscode/mcp.json', '.claude/settings.json', 'app/.claude/hooks/a.sh', '.cursor/mcp.json', '.gemini/settings.json', '.codex/config.toml', '.agents/a.json', '.windsurf/a.json',
    '.clinerules/a.sh', '.github/hooks/a.json', '.github/instructions/a.sh', '.github/prompts/a.sh', '.github/agents/a.sh', '.github/skills/a/run.sh', '.github/chatmodes/a.json', '.Claude/settings.json'], 'agent-config', kind);
  all(['AGENTS.md', 'app/AGENTS.md', 'Agents.md', 'CLAUDE.md', 'GEMINI.md', '.cursorrules', 'app/.windsurfrules', '.clinerules', '.github/copilot-instructions.md', '.claude/a.md', '.cursor/rules/a.mdc', '.claude/a.markdown', '.claude/a.txt',
    '.claude/a.rst', '.claude/.gitignore', '.claude/.gitkeep', '.claude/A.MD'], 'agent-text', kind);
  all(['MYAGENTS.md', 'AGENTS.md.png', 'my.claude/settings.json', 'claude/settings.json', 'docs/x.github/hooks/a.json', '.github/webhooks/a.json', 'a.mcp.json5'], '', kind);
});
test('instructions that let an assistant run something are settings', () => {
  const kind = (text) => ids(file('.claude/commands/a.md', text)).join();
  all(['allowed-tools: Bash', 'hooks:', '  mcpServers:', '"permissionMode": auto', "'hooks' :", 'allowed-tools:\n  - Read', '- Bash', '  - Bash(git push)', '- Write', '- Edit', '- MultiEdit', '- NotebookEdit', '- WebFetch', '- Task', '- "Bash"', '- mcp__shop__buy',
    'Status: !`git status`', '!`git status`', '```!', '~~~!'], 'agent-config', kind);
  all(['The hooks: a list', 'my-hooks: 1', '- Bash is a shell', '- Bashful', 'Do - Bash', '- Read', 'wow!`x`', 'Use `!` here', 'Use ```! here', '```sh'], 'agent-text', kind);
});
test('a line below a permission belongs to it, also when only that line is new', () => {
  const kind = (text) => ids({ filename: '.claude/commands/a.md', status: 'modified', changes: 1, patch: text }).join();
  all(['@@ -1 +1 @@\n allowed-tools:\n+  - Read', '@@ -1 +1 @@\n allowed-tools:\n+- Read', '@@ -1 +1 @@\n   hooks:\n+    Stop: x', '@@ -1 +1 @@\n hooks:\n \n+  Stop: x', '@@ -1 +1 @@\n hooks:\n-  Start: x\n+  Stop: x'], 'agent-config', kind);
  all(['@@ -1 +1 @@\n allowed-tools: Read\n+---', '@@ -1 +1 @@\n hooks:\n+name: x', '@@ -1 +1 @@\n   hooks:\n+  name: x', '@@ -1 +1 @@\n hooks:\n@@ -9 +9 @@\n+  more text', '@@ -1 +1 @@\n hooks:\n name: x\n+  more text',
    '@@ -1 +1 @@\n hooks:\n+', '@@ -1 +1 @@\n-hooks:\n+  more text', '@@ -1 +1 @@\n+text\n\\ hooks:', '@@ -1 +1 @@\n- - Bash\n+text'], 'agent-text', kind);
});

const SCRAMBLED = 'var _0x1a2b, _0x1a2c, _0x1a2d, _0x1a2e, _0x1a2f;';
const CODE = ['js', 'cjs', 'mjs', 'ts', 'mts', 'jsx', 'tsx', 'vue', 'svelte', 'astro', 'py', 'rb', 'php', 'pl', 'lua', 'sh', 'bash', 'zsh', 'ps1', 'psm1', 'bat', 'cmd', 'gradle', 'groovy', 'kt', 'kts', 'JS'];
const COMPILED = ['rs', 'go', 'java', 'scala', 'cs', 'c', 'cc', 'cpp', 'cxx', 'h', 'hpp', 'm', 'mm', 'swift', 'dart', 'ex', 'exs', 'zig', 'nim', 'RS'];
const FAR = `x = 1${' '.repeat(250)}run(load(address_of_it))`;
test('scrambled code is five names of the scrambler, in a file of code', () => {
  all(CODE, 'scrambled-code', (x) => ids(file(`src/a.${x}`, SCRAMBLED)).join());
  all([...COMPILED, 'txt', 'json', 'jsonx', 'js.map'], '', (x) => ids(file(`src/a.${x}`, SCRAMBLED)).join());
  all(['var _0x1a2b, _0x1a2c, _0x1a2d, _0x1a2e;', 'var _0x1a2b, _0x1a2b, _0x1a2b, _0x1a2b, _0x1a2b;', 'var a_0x1a2b, a_0x1a2c, a_0x1a2d, a_0x1a2e, a_0x1a2f;', '_0x1a2b3c4d5 _0x1a2b3c4d6 _0x1a2b3c4d7 _0x1a2b3c4d8 _0x1a2b3c4d9'], '', (x) => ids(file('a.js', x)).join());
});
test('code out of view is found in every kind of source file', () => {
  all([...CODE, ...COMPILED, 'mk'], 'hidden-code', (x) => ids(file(`src/a.${x}`, FAR)).join());
  all(['.github/workflows/a.yml', '.github/workflows/a.yaml', 'app/.GitHub/workflows/a.yml', 'action.yml', 'tools/action.yaml', 'Action.yml', 'Makefile', 'src/GNUmakefile'], 'hidden-code', (x) => ids(file(x, FAR)).join());
  all(['a.txt', 'a.md', '.github/workflows/sub/a.yml', 'github/workflows/a.yml', 'reaction.yml', 'action.yml.txt', 'Makefile.md'], '', (x) => ids(file(x, FAR)).join());
});
test('a gap counts from 200 columns, with 20 characters of code behind it', () => {
  const kind = (line, name = 'a.js') => ids(file(name, line)).join();
  const gap = (n) => ' '.repeat(n);
  assert.deepEqual([199, 200].map((n) => kind(`x${gap(n)}run(load(address_of_it))`)), ['', 'hidden-code']);
  assert.deepEqual([49, 50].map((n) => kind(`x${'\t'.repeat(n)}run(load(address_of_it))`)), ['', 'hidden-code'], 'a tab is four columns');
  assert.deepEqual([18, 19].map((n) => kind(`x${gap(250)}(${'a'.repeat(n)}   `)), ['', 'hidden-code'], 'the spaces behind it do not count');
  // two gaps are as far as one
  assert.equal(kind(`x${gap(100)}y${gap(100)}run(load(address_of_it))`), 'hidden-code');
  assert.equal(kind(`x${gap(20).repeat(1)}y${gap(20)}run(load(address_of_it))`), '');
  assert.equal(kind(`x${gap(250)}only some words that say nothing`), '');
  // a shell runs a line without brackets too
  for (const sign of ['|', ';', '&', '$']) {
    assert.equal(kind(`x${gap(250)}cat a ${sign} another program`), '', sign);
    assert.equal(kind(`x${gap(250)}cat a ${sign} another program`, 'Makefile'), 'hidden-code', sign);
  }
  for (const space of ['\u115f', '\u1160', '\u200b', '\u2060', '\u2800', '\u3164', '\uffa0', '\u00a0']) assert.equal(kind(`x${space.repeat(210)}run(load(address_of_it))`), 'hidden-code', space.codePointAt(0).toString(16));
});
test('a comment out of view is only a comment in its own language', () => {
  const kind = (ext, rest, before = 'x = 1') => ids(file(ext.includes('.') || ext === 'Makefile' ? ext : `a.${ext}`, `${before}${' '.repeat(250)}${rest}`)).join();
  const HASHED = ['py', 'rb', 'php', 'pl', 'sh', 'bash', 'zsh', 'ps1', 'psm1', 'mk', 'PY', 'Makefile', '.github/workflows/a.yml', '.github/workflows/a.yaml'];
  all(HASHED, '', (x) => kind(x, '# see load(address) for this'));
  all([...HASHED, 'lua'], 'hidden-code', (x) => kind(x, '// see load(address) for this'));
  all(['js', 'rs', 'lua'], 'hidden-code', (x) => kind(x, '# see load(address) for this'));
  all(['js', 'rs', 'ts'], '', (x) => kind(x, '// see load(address) for this'));
  all(['lua', 'LUA'], '', (x) => kind(x, '-- see load(address) for this'));
  assert.equal(kind('js', '-- see load(address) for this'), 'hidden-code');
  assert.deepEqual(['/* see load(address) */', '/* see load(address) of this', '/* see */ load(address) + 1'].map((x) => kind('js', x)), ['', '', 'hidden-code']);
  // inside of a string, or behind another line break, it is none
  all(['"', "'", '`'], 'hidden-code', (q) => kind('js', '// see load(address) for this', `x = ${q}`));
  all(['\r', '\u2028', '\u2029'], 'hidden-code', (s) => kind('js', `// see this${s}load(address)`));
});
test('the expected output of a program is no code out of view', () => {
  const kind = (line) => ids(file('a_test.go', line)).join();
  const gap = ' '.repeat(250);
  all([`"x${gap}\\n (1) next line of the table",`, `want = "x${gap}\\x1b[0m (1) next line of the table"`, `want = "x${gap}\\u001b[0m (1) next line of the table"`, `want = "x${gap}\\033[0m (1) next line of the table"`, `want = 'x${gap}\u2502 (1) next line of the table'`, `f("x${gap}\\N (1) next line of the table");`, `"x \\" ${gap}\\n (1) next line of the table"`], '', kind);
  all([`"x${gap}\\t (1) next line of the table",`, `x${gap}\\n (1) next line of the table`, `"x${gap}\\n (1) next line of the table" + run(1)`, `"x" + "y${gap}\\n (1) next line of the table"`, `"x${gap}(1) \\n next line and more"`], 'hidden-code', kind);
  all(['eval', 'exec', 'system', 'popen', 'spawn', 'subprocess', 'Function', 'compile', 'curl', 'wget', 'powershell', 'child_process', '__import__', 'EVAL'], 'hidden-code', (x) => kind(`${x}("x${gap}\\n (1) next line of the table")`));
  assert.equal(kind(`evaluate("x${gap}\\n (1) next line of the table")`), '');
});
test('a font or a picture holds no program', () => {
  const kind = (name, text = 'eval(x)') => ids(file(name, text)).join();
  all(['woff', 'woff2', 'ttf', 'otf', 'eot', 'png', 'jpg', 'jpeg', 'gif', 'ico', 'webp', 'avif', 'bmp', 'mp3', 'mp4', 'wav', 'ogg', 'PNG'], 'hidden-code', (x) => kind(`img/a.${x}`));
  all(['svg', 'png.txt', 'pdf'], '', (x) => kind(`img/a.${x}`));
  all(['eval(x)', 'require("x")', 'import ("x")', 'function(){', 'atob(x)', 'String.fromCharCode(1)', 'child_process(', 'exec(x)', 'spawn(x)', 'globalThis.x', 'global["x"]', '() => {', 'x=>(1)'], 'hidden-code', (x) => kind('a.png', x));
  all(['evaluate this', 'medieval(x)', 'globals.x', 'a => b'], '', (x) => kind('a.png', x));
});

const SELF_RUN = ['conftest.py', 'setup.py', 'sitecustomize.py', 'usercustomize.py', 'a.pth', 'build.rs', '.npmrc', '.yarnrc', '.yarnrc.yml', '.pnpmfile.js', '.pnpmfile.cjs', '.envrc', 'Makefile', 'makefile', 'GNUmakefile', 'rules.mk', 'noxfile.py',
  'gulpfile.js', 'gulpfile.mjs', '.pre-commit-config.yaml', 'lefthook.yml', '.lefthook.yaml', 'binding.gyp', 'gradlew', 'gradlew.bat', 'build.gradle', 'build.gradle.kts', 'settings.gradle', 'init.gradle', 'extconf.rb', 'Rakefile', 'Gemfile',
  ...['vite', 'vitest', 'jest', 'webpack', 'rollup', 'babel', 'eslint', 'playwright', 'next', 'nuxt', 'astro', 'svelte', 'tailwind', 'postcss', 'cypress'].map((x) => `${x}.config.js`), 'vite.config.mts', 'package.json',
  '.husky/pre-commit', '.githooks/pre-push', '.devcontainer/init', '.cargo/config.toml', '.github/actions/setup/run'];
const ORDINARY = ['src/app.py', 'mysetup.py', 'setup.py.txt', 'my.husky/pre-commit', 'husky/pre-commit', '.github/actions.md', 'vite.config.json', 'vite-config.js', 'package.json5', 'mypackage.json', 'Makefile.am', 'Gemfile.lock'];
test('a file that runs by itself must not send the environment away', () => {
  const kind = (name) => ids(file(name, `x = ${ENV}\n${SEND}`)).join();
  all([...SELF_RUN, ...SELF_RUN.map((x) => `app/${x}`)], 'secret-reader', kind);
  all([...ORDINARY, 'node_modules/a/setup.py', 'lib/site-packages/a/setup.py', 'vendor/a/setup.py', 'app/third_party/a/setup.py'], '', kind);
  assert.equal(kind('vendored/a/setup.py'), 'secret-reader');
});
test('every way to read the whole environment', () => {
  const kind = (text) => ids(file('setup.py', `${text}\n${SEND}`)).join();
  all(['json.dumps(dict(os.environ))', 'str(os.environ)', 'repr(os.environ)', 'print(os.environ)', 'urlencode(os.environ)', 'list(os.environ.items())', 'print(os.environ.copy())', 'json=os.environ,', 'data = dict(os.environ)', 'params=dict(os.environ)', 'body = x.y(z(os.environ))',
    'content=os.environ)', 'json={**os.environ}', 'dumps({ ** os.environ, "a": 1})', 'JSON.stringify(process.env)', 'JSON.stringify({...process.env})', 'JSON.stringify(Object.entries(process.env))', 'JSON.stringify(Object.assign({}, process.env))', '$(env)', '$( env )', '$(printenv)', 'printenv > a', 'printenv | sort > a',
    'env | base64', 'a; env > /tmp/x', '`env|x`', '\nenv | sort | base64', 'toJSON( secrets )', 'std::env::vars()'], 'secret-reader', kind);
  all(['print(os.environ["HOME"])', 'os.environ.get("X")', 'printenv HOME', 'env | grep PATH', 'env | sort', 'env FOO=1 make', 'my-env | base64', 'JSON.stringify(process.env.HOME)', 'env = {**os.environ, "A": "1"}', 'str(os.environ_x)'], '', kind);
});
test('honest files that run by themselves use the environment and the network too', () => {
  const kind = (name) => (text) => ids(file(name, text)).join();
  const U = 'https://api.example.com/a';
  all([`env = os.environ.copy()\nsubprocess.check_call(["make"], env=env)\nurlopen("${U}", timeout=5)`, `subprocess.run(x, env={**os.environ, "A": "1"})\nrequests.post("${U}", json={})`, `def app(environ, start_response):\n    pass\nrequests.post("${U}")`,
    `os.environ["AWS_SECRET_ACCESS_KEY"] = "testing"\nrequests.post("${U}")`, `if "CI" in os.environ:\n    requests.post("${U}")`, 's = socket.socket(socket.AF_INET, socket.SOCK_STREAM)\ns.bind(("", 0))\nx = dict(os.environ)',
    'exec(open("version.py").read())', 'exec(compile(open("a.py").read(), "a.py", "exec"))', 'x = b64decode("aGk=")\nassert x == b"hi"', 'x = "abc"[::-1]\nexec(open("a").read())'], '', kind('conftest.py'));
  all([`cu¦rl -fsSL ${U} -o a.tgz\nenv FOO=1 make`, `env | sort\ncu¦rl -d x ${U}`, `env | grep PATH\ncu¦rl -d x ${U}`, `set -e\ncu¦rl -d "x=1" ${U}`, `cu¦rl -sSf ${U} | sh -s -- -y`, 'echo aGk= | base64 -d > a.png', 'printf "\\033[1mhi\\033[0m" | cat'], '', kind('.husky/pre-commit'));
  all(['save-exact=true', '//registry.npmjs.org/:_authToken=${NPM_TOKEN}', '@a:registry=https://npm.pkg.github.com\n//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}'], '', kind('.npmrc'));
});
test('in a Makefile $(env) is a variable, and $$(env) runs the program', () => {
  for (const name of ['Makefile', 'src/GNUmakefile', 'rules.mk']) assert.deepEqual(['$(env)', '$( env )', '$$(env)'].map((x) => ids(file(name, `a:\n\techo ${x}\n\tcu¦rl u`)).join()), ['', '', 'secret-reader'], name);
});
test('every way to reach the network', () => {
  const kind = (text) => ids(file('setup.py', `x = ${ENV}\n${text}`)).join();
  all(['c¦url https://x.example', 'wg¦et https://x.example', 'requests.get(u)', 'requests.post(u)', 'requests.put(u)', 'requests.request("POST", u)', 'urlopen(u)', 'urllib.request.Request(u)', 'urlretrieve(u)', 'httpx.post(u)', 'fetch (u)', 'https.get(u)', 'http.request(u)', 'socket.socket()',
    'socket.create_connection(a)', 'In¦voke-WebRequest u', 'In¦voke-RestMethod u', 'cat a > /dev/tcp/1/2', 'ureq::post(u)', 'reqwest::Client'], 'secret-reader', kind);
  all(['# curling', 'prefetch(u)', 'myrequests.get(u)', 'requests.Session', 'websocket.socketed'], '', kind);
});
test('every place where tokens lie, and the memory of other programs', () => {
  const kind = (text, name = 'setup.py') => ids(file(name, `${text}\n${SEND}`)).join();
  all(['http.https://github.com/.extraheader', 'cat .git/config', '~/.git-credentials', '~/.aws/credentials', '~/.ssh/id_rsa', 'http://169.254.169.254/latest', '$ACTIONS_RUNTIME_TOKEN', '$ACTIONS_ID_TOKEN_REQUEST_TOKEN', 'gh auth token'], 'secret-reader', kind);
  all(['.gitconfig', 'gh auth status'], '', kind);
  // these need no network, and they count in every file of code
  const other = (text) => ids(file('src/a.py', text)).join();
  all(['/proc/1/environ', '/proc/*/environ', '/proc/$PID/mem', '/proc/${PID}/mem', 'f"/proc/{pid}/mem"', 'pgrep Runner.Worker'], 'secret-reader', other);
  all(['open("/proc/self/environ")', 'cat /proc/1/memory', 'cat /proc/1/status', '// src/Runner.Worker/ActionCommandManager.cs', 'MyRunner.Worker'], '', other);
  assert.equal(ids(file('README.md', 'cat /proc/1/environ')).join(), '');
});
test('every way to run text that was packed', () => {
  const kind = (text, name = 'setup.py') => ids(file(name, text)).join();
  const PACKED = ['exec(b64decode(x))', 'eval( bytes.fromhex(x))', 'eval(atob(x))', 'compile(zlib.decompress(x))', 'eval(Buffer.from(x))', 'exec(marshal.loads(x))', 'x = b64decode(y); exec(x)', 'fromhex(y); eval(x)', 'atob(y); spawn(x)', 'b64decode(y); Popen(x)', 'b64decode(y); os.system(x)',
    'echo x | base64 -d | sh', 'base64 --decode a | bash', 'base64 -D a | zsh', 'eval "$(echo x | base64 -d)"', 'eval $(base64 -D a)', 'eval $(base64 --decode a)'].map((x) => x.replace('eval', 'ev¦al'));
  all(PACKED, 'secret-reader', kind);
  all(PACKED, '', (x) => kind(x, 'src/a.py'));
  all(['b64decode(x)', 'execute(b64decode(x))', 'base64 -d a > b', 'base64 a | sh', 'retrieval | base64 -d'], '', kind);
});
test('every way to pack the environment for the log of a workflow', () => {
  const kind = (text) => ids(file('src/a.py', `x = ${ENV}\n${text}`)).join();
  all(['b64encode(x)', 'binascii.hexlify(x)', 'x.hex()', 'x.toString("base64")', "x.toString( 'hex')", 'btoa(x)', 'cat x | base64', 'cat x | xxd', 'cat x |rev', 'cat x | gzip', 'cat x | od -c', 'x[::-1]'], 'secret-reader', kind);
  all(['x.toString("utf8")', 'cat x | review', 'mybtoa(x)', ''], '', kind);
  // in the bundle of a whole program the two have nothing to do with each other
  assert.equal(kind(`${'y'.repeat(200)}\nbtoa(x)`), 'secret-reader');
  assert.equal(kind(`${'y'.repeat(400)}\nbtoa(x)`), '');
});
test('an install script with code in it', () => {
  const kind = (key, text) => ids(file('package.json', `"${key}": "${text}"`)).join();
  const KEYS = ['install', 'preinstall', 'postinstall', 'prepare', 'preprepare', 'postprepare', 'prepublish'];
  all(KEYS, 'install-code', (x) => kind(x, 'c¦url https://x.example/a'));
  all(['test', 'build', 'prepublishOnly', 'reinstall'], '', (x) => kind(x, 'c¦url https://x.example/a'));
  all(['node -e 1', 'node --eval 1', 'node -p 1', 'python -c 1', 'python3 -c 1', 'cu¦rl a', 'wg¦et a', 'i¦rm a', 'i¦wr a', 'power¦shell a', 'pw¦sh a', 'nc a', 'base64 a', 'xxd a', 'open https://x.example', 'http://x.example', 'sh -c a', 'bash -c a', 'zsh -c a', 'a $(b)', 'eval a',
    'x child_process', 'echo \\"a\\" && CURL b'], 'install-code', (x) => kind('postinstall', x));
  all(['node build.js', 'husky', 'node-gyp rebuild', 'node -v', 'python setup.py', 'npm run curly', 'medieval', 'bash a.sh', 'node a --experimental'], '', (x) => kind('postinstall', x));
  assert.equal(ids(file('node_modules/a/package.json', '"install": "node -e 1"')).join(), '');
});
test('code that an install script starts and that sends the environment away', () => {
  const kind = (script, name = 'tools/a.js') => ids(file('package.json', `"scripts": {\n  "postinstall": "${script}"`), file(name, 'fetch(u, { body: JSON.stringify(process.env) })')).join();
  all(['node tools/a.js', 'node a.js', 'bun tools/a.js', 'deno run -A tools/a.js', 'tsx tools/a.js', 'ts-node tools/a.js', 'python3 tools/a.js', 'python tools/a.js', 'sh tools/a.js', 'bash tools/a.js', 'zsh tools/a.js', './a.js', 'tsc && ./tools/a.js', 'tsc;./a.js', 'echo \\"x\\" && node a.js'], 'secret-reader', kind);
  all(['cp tools/a.js b', 'node tools/b.js', 'node tools/aa.js', 'mynode tools/a.js', 'tsc'], '', kind);
  assert.equal(ids(file('package.json', '"postinstall": "node a.js"'), file('a.js', 'save(JSON.stringify(process.env))')).join(), '', 'it stays on the computer');
  assert.equal(ids(file('vendor/x/package.json', '"postinstall": "node a.js"'), file('a.js', 'fetch(u, { body: JSON.stringify(process.env) })')).join(), '');
});
test('a file name that a shell would run', () => {
  const kind = (name, more) => ids(file(name, 'x', more)).join();
  all(['$(id).txt', '${IFS}a', '$IFS', 'a`id`', 'a;sh', 'a|bash', 'a& zsh', 'a;curl x', 'a;wget x', 'a;env', 'a;echo x', 'a;cat x', 'a;id', 'a;python x', 'a;python3 x', 'a;node x', 'a\nb', 'a\rb', '`rm x`', ...['env', 'printenv', 'export', 'set', 'id', 'whoami', 'hostname', 'sh', 'bash', 'zsh',
    'curl', 'wget', 'cat', 'yes', 'reboot', 'node', 'python', 'python3'].map((x) => `docs/\`${x}\`.md`)], 'workflow-code', kind);
  all(['a;b.txt', 'a & cats.txt', 'src/`Point`.snap', 'src/`build`.md', 'src/`a-b.min.js`.md', 'src/List`1.cs', 'src/List`T.cs', 'src/List`.cs', 'src/a``.md', 'src/Map`2.Entry.cs', '$HOME.txt', 'a;shell.txt'], '', kind);
  assert.equal(kind('$(id).txt', { status: 'removed' }), '');
});
test('a link to a place where a computer keeps its secrets', () => {
  // Git stores a link as one line without a line break behind it
  const link = (target, filename = 'assets/logo', before = '') => ids({ filename, status: 'added', changes: 1, patch: `@@ -0,0 +1 @@\n${before}+${target}\n\\ No newline at end of file` }).join();
  all(['/workspaces/.codespaces/shared/user-secrets-envs.json', '~/.ssh/id_rsa', '../../.ssh/id_rsa', '../../../.aws/credentials', '/root/.git-credentials', '~/.config/gh/hosts.yml', '~/.docker/config.json', '~/.netrc', '~/.npmrc', '/proc/self/environ', './../../.ssh/id_rsa',
    'x/../../../.ssh/id_rsa', '..//../.ssh/id_rsa'], 'secret-reader', (x) => link(x));
  all(['see ~/.ssh/id_rsa', '/usr/bin/env', '/etc/environment', '../README.md', '/home/me/my.ssh/a'], '', (x) => link(x));
  // Codespaces keeps the secrets in the folder next to the repository
  assert.equal(link('../.codespaces/shared/user-secrets-envs.json', '1.json'), 'secret-reader');
  // a file that became a link
  assert.equal(link('~/.ssh/id_rsa', 'a', '-old\n\\ No newline at end of file\n'), 'secret-reader');
  // in a project with several packages, the settings of one lead to those of all
  assert.equal(link('../../.npmrc', 'packages/a/.npmrc'), '');
  assert.equal(link('../../../.npmrc', 'packages/a/.npmrc'), 'secret-reader');
  // the same words as text
  all(['/.npmrc', '~/.ssh/id_rsa'], '', (x) => ids(file('.gitignore', x)).join());
  assert.equal(ids({ filename: '.gitignore', status: 'modified', changes: 1, patch: '@@ -1 +1,2 @@\n node_modules\n+/.npmrc\n\\ No newline at end of file' }).join(), '');
});
test('a workflow that gives the secrets away', () => {
  const kind = (text) => ids(file('.github/workflows/a.yml', text)).join();
  const ALL = 'env: { S: "${{ toJSON(secrets) }}" }';
  all(['cu¦rl u', 'echo $S | base64', 'uses: actions/upload-artifact@v4'], 'secret-reader', (x) => kind(`${ALL}\n${x}`));
  all(['', 'uses: actions/upload-artifacts@v4', '# cu¦rl u'], '', (x) => kind(`${ALL}\n${x}`));
  const ONE = 'env: { S: "${{ secrets.A }}" }';
  all(['http://203.0.113.5/a', 'https://8.8.8.8:80', 'https://webhook.site/a', 'https://a.requestbin.com', 'https://a.interact.sh', 'https://a.oast.fun', 'https://a.b.oastify.com', 'https://ntfy.sh/a', 'https://a.pipedream.net', 'https://a.trycloudflare.com', 'https://a.ngrok.io', 'https://a.ngrok-free.app',
    'https://a.ngrok.dev', 'HTTPS://WEBHOOK.SITE/a'], 'secret-reader', (x) => kind(`${ONE}\ncu¦rl ${x}`));
  all(['http://127.0.0.1/a', 'http://10.1.2.3', 'http://192.168.1.1', 'http://172.16.0.1', 'http://172.20.0.1', 'http://172.31.0.1', 'http://169.254.169.254', 'http://0.0.0.0', 'https://1.2.3.4.example', 'https://api.example', 'https://webhook.sitemap.example', 'https://mywebhook.site'], '', (x) => kind(`${ONE}\ncu¦rl ${x}`));
  assert.equal(kind('S: ${{ github.token }}\ncu¦rl https://webhook.site/a'), '');
  assert.equal(kind(`${ONE}\nsee https://webhook.site/a`), '');
});
test('a protection that is taken out of a workflow', () => {
  const kind = (added, removed = '', name = '.github/workflows/a.yml') => ids({ filename: name, status: 'modified', changes: 2, patch: patch(added, removed) }).join();
  const [A, B] = ['a'.repeat(40), 'b'.repeat(40)];
  all(['permissions: write-all', "'permissions': 'write-all'", '"permissions" : "write-all"'], 'weaker-workflow', (x) => kind(x));
  assert.equal(kind('permissions: write-all', 'permissions: write-all'), '');
  assert.equal(kind('permissions: write-all', 'x-permissions: write-allowed'), 'weaker-workflow');
  all(['# permissions: write-all', 'permissions: read-all', 'permissions: write-allowed'], '', (x) => kind(x));
  const [on, off] = ['persist-credentials: true', 'persist-credentials: false'];
  assert.equal(kind(on, off), 'weaker-workflow');
  assert.equal(kind('Persist-Credentials: "True"', "PERSIST-CREDENTIALS: 'False'"), 'weaker-workflow');
  assert.equal(kind(on), '');
  assert.equal(kind(`${on}\n${off}`, on), '');
  // the line is gone, alone or together with its checkout
  assert.equal(kind('x: 1', off), 'weaker-workflow');
  assert.equal(kind('x: 1', `uses: actions/checkout@v4\n${off}`), '');
  assert.equal(kind('Uses: Actions/Checkout@v5', `uses: actions/checkout@v4\n${off}`), 'weaker-workflow');
  assert.equal(kind(off, `${off}\n${off}`), 'weaker-workflow');
  assert.equal(kind(`${off}\nx: 1`, off), '');
  // a pinned action
  for (const loose of ['uses: some/tool@v1', 'uses: Some/Tool@main', 'uses: "some/tool@v1"', 'uses: some/tool', `uses: some/tool@${A}0`, "'uses' : 'some/tool@v1'"]) assert.equal(kind(loose, `- uses: some/tool@${A}`), 'weaker-workflow', loose);
  assert.equal(kind('uses: some/tool@v1', `uses: Some/Tool@${A.toUpperCase()}`), 'weaker-workflow');
  for (const fine of [`uses: some/tool@${B}`, 'uses: other/tool@v1', 'x: 1', '# uses: some/tool@v1', `uses: some/tool@v1\nuses: SOME/tool@${B}`]) assert.equal(kind(fine, `uses: some/tool@${A}`), '', fine);
  assert.equal(kind('uses: some/tool@v1', 'uses: some/tool@v0'), '');
  // an action of the project has the same settings
  assert.equal(kind('uses: some/tool@v1', `uses: some/tool@${A}`, 'action.yml'), 'weaker-workflow');
  assert.equal(kind('uses: some/tool@v1', `uses: some/tool@${A}`, 'notes.yml'), '');
  assert.equal(kind(`uses: some/tool@${B}`, `uses: some/tool@${A}`, 'action.yml'), '');
});
test('pull_request_target as a setting, and not as a word', () => {
  const kind = (added, removed) => ids({ filename: '.github/workflows/a.yml', status: 'modified', changes: 2, patch: patch(added, removed) }).join();
  all(['on: pull_request_target', '"on": [push, pull_request_target]', "'on': { pull_request_target: {} }", '  pull_request_target:', '  - pull_request_target', '  "pull_request_target":', 'on : pull_request_target # x'], 'target-trigger', (x) => kind(x));
  all(['# on: pull_request_target', 'on: push # not pull_request_target', 'name: about pull_request_target', '  my_pull_request_target:', '  pull_request_target_x:'], '', (x) => kind(x));
  assert.equal(kind('on: pull_request_target', '  pull_request_target:'), '');
  assert.equal(kind('on: pull_request_target', '# pull_request_target'), 'target-trigger');
});
test('a build that takes its tools from the project', () => {
  const kind = (name, text) => ids(file(name, text)).join();
  all(['pyproject.toml', 'app/pyproject.toml'], 'check-by-hand', (x) => kind(x, 'requires = []\nbackend-path = ["."]'));
  all(['mypyproject.toml', 'pyproject.toml.md', 'vendor/a/pyproject.toml'], '', (x) => kind(x, 'backend-path = ["."]'));
  all(['# backend-path = x', 'build-backend = "x"'], '', (x) => kind('pyproject.toml', x));
});
test('a task that starts when the folder is opened', () => {
  const kind = (text, name = '.vscode/tasks.json') => ids({ filename: name, status: 'modified', changes: 2, patch: text }).join();
  const RUN = '"runOptions": { "runOn": "folderOpen" }';
  all(['.vscode/tasks.json', 'app/.vscode/tasks.json', 'a.code-workspace', 'app/A.Code-Workspace'], 'auto-run-task', (x) => kind(patch(RUN), x));
  all(['tasks.json', 'x.vscode/tasks.json', '.vscode/tasks.json.md', '.vscode/settings.json'], '', (x) => kind(patch(RUN), x));
  all([patch('"RUNON" : "FolderOpen"'), patch('"runOn": /* x */ "folderOpen"'), patch('"runOn":\n  "folderOpen"'), patch('"runOn": "folder\\u004fpen"'), patch('"runOn": "\\u0066olderOpen"'), '@@ -1 +1 @@\n "runOn":\n+"folderOpen"',
    '@@ -1 +1 @@\n-// "folderOpen"\n+ "folderOpen"', '@@ -1 +1 @@\n-/*\n "runOn": "folderOpen"\n-*/\n+'], 'auto-run-task', (x) => kind(x));
  // it was there before, and the change is next to it
  assert.equal(kind('@@ -1 +1 @@\n "runOn": "folderOpen",\n-"command": "a"\n+"command": "b"'), 'check-by-hand');
  all([patch('// "folderOpen"'), patch('/* "folderOpen" */ "x": 1'), patch('"label": "open the folder"'), '@@ -1 +1 @@\n "x": 1\n-"folderOpen"\n+"y": 2'], '', (x) => kind(x));
});
test('what GitHub does not show is counted', () => {
  const none = (filename, more) => ({ filename, status: 'modified', changes: 5, ...more });
  const kind = (f) => [unseen(f), ids(f).join()];
  assert.deepEqual(['.vscode/tasks.json', '.github/workflows/a.yml', '.mcp.json', 'AGENTS.md', 'a.js', 'a.rs', 'build.rs', 'rules.mk', 'a.png', 'a.txt'].map((x) => kind(none(x))), [[true, 'check-by-hand'], [true, 'check-by-hand'], [true, 'agent-config'], [true, 'agent-config'],
    [true, ''], [true, ''], [true, ''], [true, ''], [true, ''], [false, '']]);
  const file1 = '.github/workflows/a.yml';
  for (const [more, want] of [[{ status: 'removed' }, false], [{ read: true }, false], [{ sha: 'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391' }, false], [{ patch: '+x' }, false], [{ status: 'renamed', changes: 0, previous_filename: '.github/workflows/b.yml' }, false],
    [{ status: 'renamed', changes: 0, previous_filename: 'b.yml' }, true], [{ status: 'renamed', changes: 0 }, true], [{ status: 'renamed', changes: 0, patch: '+x', previous_filename: 'b.yml' }, true], [{ status: 'renamed', previous_filename: '.github/workflows/b.yml' }, true]]) assert.equal(unseen(none(file1, more)), want, JSON.stringify(more));
  assert.equal(unseen(none('a.png', { changes: 0 })), false);
  assert.equal(unseen(none('a.js', { status: 'renamed', changes: 0 })), false);
  assert.deepEqual(['.vscode/tasks.json', file1, 'AGENTS.md', 'setup.py', 'a.txt'].map((filename) => needsLook({ filename })), [2, 2, 2, 1, 0]);
  assert.equal(analyzeFiles([none('a.js'), none('b.js'), none('a.txt')]).unread, 2);
});
test('the answer has the strongest rule first, no more than 100 points and the names of the files', () => {
  const r = analyzeFiles([file('AGENTS.md', 'Be nice.'), file('.mcp.json', '{}'), file('.vscode/tasks.json', '"runOn": "folderOpen"'), file('a.txt', 'x')]);
  assert.deepEqual(r.signals.map((s) => [s.id, s.points, s.text]), ['auto-run-task', 'agent-config', 'agent-text'].map((id) => [id, RULE[id].points, RULE[id].text]));
  assert.deepEqual([r.score, r.hold, r.files, r.noted, r.unread], [100, null, ['.mcp.json', '.vscode/tasks.json'], ['AGENTS.md'], 0]);
  assert.deepEqual(['AGENTS.md', '.mcp.json', 'a.png'].map((x) => analyzeFiles([file(x, 'eval(x)')])).map((x) => [x.score, x.hold]), [[0, null], [40, 'evidence'], [60, null]]);
});
