// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// Drives Firefox for the tests, and Chromium for the live check. It speaks the WebDriver protocol to geckodriver and chromedriver,
// so there is nothing to install with npm.
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { join } from 'node:path';

const found = [process.env.GECKODRIVER, process.env.GECKOWEBDRIVER && join(process.env.GECKOWEBDRIVER, 'geckodriver'), 'geckodriver'].filter(Boolean);
/** The path of geckodriver, or undefined. */
export const geckodriver = found.find((c) => spawnSync(c, ['--version']).status === 0);

export const KEY = { ctrl: '\uE009', shift: '\uE008', tab: '\uE004', enter: '\uE007', escape: '\uE00C', f10: '\uE03A', space: ' ', copy: process.platform === 'darwin' ? '\uE03D' : '\uE009' };

const freePort = () => new Promise((done) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });

async function drive(command, args, alwaysMatch, env = {}) {
  const port = await freePort();
  const child = spawn(command, args(port), { stdio: 'ignore', env: { ...process.env, ...env } });
  const call = async (method, path, body) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, { method, body: body && JSON.stringify(body), headers: { 'content-type': 'application/json' } });
    const { value } = await res.json();
    if (value?.error) throw new Error(`${path}: ${value.error}: ${value.message}`);
    return value;
  };
  for (let n = 0; ; n++) {
    try { await call('GET', '/status'); break; } catch (e) { if (n > 50) { child.kill(); throw e; } await new Promise((r) => { setTimeout(r, 200); }); }
  }
  const { sessionId, capabilities } = await call('POST', '/session', { capabilities: { alwaysMatch } }).catch((e) => { child.kill(); throw e; });
  const at = `/session/${sessionId}`;
  const run = (script, ...args) => call('POST', `${at}/execute/sync`, { script, args });
  const actions = (...list) => call('POST', `${at}/actions`, { actions: list });
  const key = (type, value) => ({ type, value });
  return {
    version: `${capabilities.browserName} ${capabilities.browserVersion}`,
    socket: capabilities.webSocketUrl,
    run,
    go: (url) => call('POST', `${at}/url`, { url }),
    post: (path, sent) => call('POST', `${at}${path}`, sent),
    /** Presses the last key while the others are held down. */
    press: (...keys) => actions({ type: 'key', id: 'keys', actions: [...keys.map((k) => key('keyDown', k)), ...keys.toReversed().map((k) => key('keyUp', k))] }),
    async click(selector, { button = 0, hold = [], times = 1, ms = 0 } = {}) {
      const element = await call('POST', `${at}/element`, { using: 'css selector', value: selector });
      await run('arguments[0].scrollIntoView({ block: "center", behavior: "instant" })', element);
      const pause = { type: 'pause', duration: 0 };
      const clicks = Array.from({ length: times }, () => [{ type: 'pointerDown', button }, { type: 'pause', duration: ms }, { type: 'pointerUp', button }]).flat();
      await actions(
        { type: 'key', id: 'keys', actions: [pause, ...hold.map((k) => key('keyDown', k)), ...clicks.map(() => pause), ...hold.map((k) => key('keyUp', k))] },
        { type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', duration: 0, origin: element, x: 0, y: 0 }, ...hold.map(() => pause), ...clicks] },
      );
    },
    async close() { await call('DELETE', at).catch(() => {}); child.kill(); },
  };
}

export async function openFirefox({ prefs = {} } = {}) {
  // the tests ask Firefox itself what its menu shows, and that needs system access. Older versions want the option, newer ones the variable.
  const binary = process.env.FIREFOX ? { binary: process.env.FIREFOX } : {};
  const f = await drive(geckodriver, (port) => ['--port', String(port), '--allow-system-access'],
    { browserName: 'firefox', 'moz:firefoxOptions': { args: process.env.HEADED ? [] : ['-headless'], prefs, ...binary } }, { MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1' });
  return {
    ...f,
    install: (path) => f.post('/moz/addon/install', { path, temporary: true }),
    /** Runs a script in Firefox itself and not in the page. */
    async inside(script, ...args) {
      await f.post('/moz/context', { context: 'chrome' });
      try { return await f.run(script, ...args); } finally { await f.post('/moz/context', { context: 'content' }); }
    },
    theme(name) { return this.inside('Services.prefs.setIntPref("layout.css.prefers-color-scheme.content-override", arguments[0])', name === 'dark' ? 0 : 1); },
  };
}

/** Chromium, and also Google Chrome and Edge, which take no extension from the command line. So WebDriver installs it. */
export async function openChromium({ extension, binary, args = [] }) {
  const edge = /msedge|microsoft-edge/i.test(binary);
  const sandbox = process.env.CI || process.getuid?.() === 0 ? ['--no-sandbox'] : [];
  // the driver starts the browser with a new, empty profile and deletes it at the end
  const [folder, name] = edge ? [process.env.EDGEWEBDRIVER, 'msedgedriver'] : [process.env.CHROMEWEBDRIVER, 'chromedriver']; // the machines of GitHub name the folder
  const f = await drive(process.env.CHROMEDRIVER ?? (folder ? join(folder, name) : name), (port) => [`--port=${port}`], {
    browserName: edge ? 'MicrosoftEdge' : 'chrome', webSocketUrl: true,
    [edge ? 'ms:edgeOptions' : 'goog:chromeOptions']: { binary, args: ['--headless=new', '--window-size=1280,900', '--enable-unsafe-extension-debugging', '--remote-debugging-pipe', ...sandbox, ...args] },
  });
  if (extension) {
    const socket = new WebSocket(f.socket);
    const answer = await new Promise((done) => {
      socket.onmessage = (m) => done(JSON.parse(m.data));
      socket.onerror = () => done({ message: 'no connection' });
      socket.onopen = () => socket.send(JSON.stringify({ id: 1, method: 'webExtension.install', params: { extensionData: { type: 'path', path: extension } } }));
    });
    socket.close();
    if (!answer.result) { await f.close(); throw new Error(`The extension could not be installed: ${answer.message}`); }
  }
  return { ...f, theme: (name) => f.post(`/${edge ? 'ms' : 'goog'}/cdp/execute`, { cmd: 'Emulation.setEmulatedMedia', params: { features: [{ name: 'prefers-color-scheme', value: name }] } }) };
}
