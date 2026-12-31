// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// Looks at the setup of rsGuard in a repository and changes nothing. What it cannot see it calls
// "cannot tell", because a wrong "all fine" is worse than no check.
const USES = /^revengesuzuki\/rsguard(\/\.github\/workflows\/[\w.-]+)?@(\S+)$/i;
const SHA = /^[0-9a-f]{40}$/i;
// the type of each event that stands for a new post
const LIVE = { issues: 'opened', issue_comment: 'created' };
const EVENTS = ['issues', 'issue_comment', 'discussion', 'discussion_comment', 'release', 'pull_request', 'pull_request_target', 'pull_request_review', 'pull_request_review_comment', 'schedule', 'push', 'workflow_dispatch', 'workflow_call'];
// those that come with a post, or look for posts. Nearly every project builds its pull requests, so that is no hint of rsGuard in a file that we cannot see.
const POSTS = EVENTS.filter((e) => !['pull_request', 'pull_request_review', 'pull_request_review_comment', 'push', 'workflow_dispatch', 'workflow_call'].includes(e));
const SWEEP = ['schedule', 'push', 'workflow_dispatch'];
// what a file has to be allowed to change for the posts that its events bring
const NEEDS = {
  issues: ['issues', 'issue_comment', 'pull_request_target', ...SWEEP],
  'pull-requests': ['issue_comment', 'pull_request_target', ...SWEEP],
  discussions: ['discussion', 'discussion_comment', ...SWEEP],
};
const DAY = 86_400_000;

const bare = (s) => s.trim().replace(/^(["'])(.*)\1$/s, '$2');

/** `[a, {b: c}]` */
function flow(text) {
  const tokens = text.match(/\s+|"[^"]*"|'[^']*'|[[\]{},]|:(?=[\s,[\]{}]|$)|(?:\$\{\{.*?\}\}|[^[\]{},:]|:(?![\s,[\]{}]|$))+/g).map((t) => t.trim()).filter(Boolean);
  const value = () => {
    const open = tokens.shift();
    if (open !== '[' && open !== '{') return bare(open ?? '');
    const list = [];
    const map = {};
    while (tokens.length && !/^[\]}]$/.test(tokens[0])) {
      if (tokens[0] === ',') { tokens.shift(); continue; }
      const v = value();
      if (tokens[0] !== ':') { list.push(v); continue; }
      tokens.shift();
      const x = /^[,\]}]$/.test(tokens[0] ?? ',') ? null : value();
      if (open === '[') list.push({ [v]: x }); else map[v] = x; // [cron: '0 1 * * *']
    }
    tokens.shift();
    return open === '[' ? list : map;
  };
  return value();
}

/** As much YAML as a workflow file needs. It knows no aliases, so what they stand for stays unknown. */
export function readYaml(text) {
  const lines = [];
  let block = Infinity; // column of the key whose text block we are in
  let depth = 0; // open brackets
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const s = raw.replace(/(?:^|\s)#.*$/, '').trimEnd();
    if (raw.trim() && raw.search(/\S/) <= block) block = Infinity;
    if (!s || block !== Infinity || /^(?:---|%)/.test(s)) continue;
    let col = s.search(/\S/);
    let rest = s.slice(col);
    const wasOpen = depth > 0;
    if (wasOpen || /^(?:-\s+){0,20}(?:[^\s"'{[][^:]*:\s+|["'][^"']*["']:\s+)?(?:&\S+\s+)?[[{]/.test(rest)) for (const c of rest.replace(/"[^"]*"|'[^']*'/g, '')) depth += '[{'.includes(c) ? 1 : ']}'.includes(c) ? -1 : 0;
    if (wasOpen) { lines.at(-1).text += ` ${rest}`; continue; }
    for (let m, n = 0; n < 20 && (m = /^-(?:\s+|$)/.exec(rest)); n++, col += m[0].length, rest = rest.slice(m[0].length)) lines.push({ col, dash: true });
    if (rest = rest.replace(/^&\S+\s*/, '')) lines.push({ col, text: rest });
    // the text below "- |" may start right under the |
    if (/(?:^|\s)[|>][-+\d]*$/.test(rest)) block = /^[|>]/.test(rest) && lines.at(-2)?.dash ? lines.at(-2).col : col;
  }
  let i = 0;
  const node = (min) => {
    const { col, dash, text: first } = lines[i] ?? { col: -1 };
    if (col < min) return null;
    if (dash) {
      const list = [];
      while (lines[i]?.dash && lines[i].col === col) { i++; list.push(node(col + 1)); }
      return list;
    }
    const map = {};
    for (; lines[i]?.col >= col && !(lines[i].dash && lines[i].col === col);) {
      const { col: at, text: line } = lines[i++];
      const m = at === col && /^("[^"]*"|'[^']*'|[^\s"'[{][^:]*):(?:\s+(.*))?$/.exec(line);
      if (!m) { if (line === first) return /^[[{]/.test(line) ? flow(line) : bare(line); continue; }
      const value = (m[2] ?? '').replace(/^&\S+\s*/, '');
      map[bare(m[1])] = !value ? node(lines[i]?.dash ? col : col + 1) : /^[[{]/.test(value) ? flow(value) : bare(value);
    }
    return map;
  };
  return node(0);
}

const isMap = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const isKnown = (x) => typeof x !== 'string' || !/^\*|\$\{\{/.test(x);

/** True, false, or null when the file does not tell. */
function mayWrite(permissions, name) {
  if (isMap(permissions)) return permissions[name] === 'write';
  return permissions === 'write-all' ? true : permissions === 'read-all' ? false : null;
}

const jobsOf = (doc) => Object.values(isMap(doc?.jobs) ? doc.jobs : {}).filter(isMap);
const stepsOf = (job) => (Array.isArray(job.steps) ? job.steps.filter(isMap) : []);
const eventsOf = (doc) => (isMap(doc?.on) ? doc.on : Object.fromEntries([doc?.on ?? []].flat().map((e) => [e, null])));

/** Workflows of other repositories and actions in folders of this one. rsGuard can be in there, out of our sight. */
function elsewhere(text) {
  const doc = readYaml(text);
  if (!Object.keys(eventsOf(doc)).some((e) => POSTS.includes(e))) return [];
  return jobsOf(doc).flatMap((job) => [
    ...[job.uses].filter((u) => typeof u === 'string' && !u.startsWith('./')),
    ...stepsOf(job).map((s) => s.uses).filter((u) => typeof u === 'string' && u.startsWith('./')),
  ]);
}

/** What a workflow file says about rsGuard, or null when it does not use it. */
export function readWorkflow(text) {
  const doc = readYaml(text);
  const uses = [];
  for (const job of jobsOf(doc)) {
    for (const step of [job, ...stepsOf(job)]) {
      const m = USES.exec(step.uses ?? '');
      if (!m) continue;
      // to GitHub, Mode and mode are the same setting
      const set = Object.fromEntries(Object.entries(isMap(step.with) ? step.with : {}).map(([name, x]) => [name.toLowerCase(), x]));
      const mode = String(set.mode ?? 'report').toLowerCase();
      const permissions = 'permissions' in job ? job.permissions : doc.permissions;
      uses.push({
        shared: !!m[1], version: m[2],
        // the version that a comment names next to a commit
        named: SHA.test(m[2]) ? new RegExp(`@${m[2]}["']?\\s+#\\s*(v?\\d[\\w.-]*)`).exec(text)?.[1] : undefined,
        mode: isKnown(mode) ? mode : null,
        may: Object.fromEntries(['issues', 'pull-requests', 'discussions'].map((p) => [p, mayWrite(permissions, p)])),
        state: !!set['state-file'],
      });
    }
  }
  if (!uses.length) return null;
  const on = eventsOf(doc);
  return {
    uses, events: new Set(EVENTS.filter((e) => e in on)),
    live: Object.keys(LIVE).filter((e) => e in on && (!on[e]?.types || [on[e].types].flat().includes(LIVE[e]))),
    stored: /^[^#\n]*\bactions\/cache(?:\/save)?@/m.test(text),
  };
}

/** Why no finished run was found. A comment of a maintainer starts one too, and that one skips the job. */
function idle({ name }, runs) {
  const skipped = runs.filter((x) => x.conclusion === 'skipped').length;
  return skipped ? `Whether \`${name}\` works. The last ${runs.length} runs of \`${name}\` were skipped or did not finish, as for posts of maintainers.` : `\`${name}\` has not run yet.`;
}

const ago = (ms) => (ms < 2 * 3_600_000 ? `${Math.round(ms / 60_000)} minutes` : ms < 2 * DAY ? `${Math.round(ms / 3_600_000)} hours` : `${Math.round(ms / DAY)} days`);

/** @returns {Promise<{state: 'ok'|'problem'|'unknown'|'note', text: string}[]>} */
export async function check(gh, repo, { label, reviewLabel }, now = Date.now()) {
  const out = [];
  const say = (state, text) => out.push({ state, text });
  const get = async (path) => {
    try { return { value: await gh.request('GET', `/repos/${repo}${path}`) }; } catch (e) { return { error: e, missing: e.status === 404 }; }
  };

  const { value: info, missing } = await get('');
  if (missing) {
    say('unknown', `GitHub says that there is no ${repo}. It says so too when the token may not read a private repository. This check needs \`contents: read\`.`);
    return out;
  }
  const list = await get('/contents/.github/workflows');
  if (list.error && !list.missing) {
    say('unknown', `The workflow files could not be read (${list.error.message}). This check needs \`contents: read\`.`);
    return out;
  }
  const files = [];
  const others = new Set();
  let blind = false; // a file that we cannot follow may do what the others do not
  for (const f of (list.value ?? []).filter((x) => /\.ya?ml$/i.test(x.name))) {
    try {
      const text = await gh.raw(`/repos/${repo}/contents/${f.path.split('/').map(encodeURIComponent).join('/')}`, 1_000_000);
      if (!text) continue;
      const source = new TextDecoder().decode(text);
      const w = readWorkflow(source);
      if (w) files.push({ ...w, path: f.path, name: f.name });
      else for (const u of elsewhere(source)) others.add(u);
    } catch (e) { blind = true; say('unknown', `\`${f.name}\` could not be read (${e.message}).`); }
  }
  for (const f of files) {
    f.uses = f.uses.filter((u) => u.mode !== 'check');
    if (!f.events.has('workflow_call') || !f.uses.length) continue;
    blind = true;
    say('unknown', `\`${f.name}\` runs when another workflow calls it. This check does not look at when that happens.`);
  }
  const gap = (text) => say(blind ? 'unknown' : 'problem', blind ? `${text} It could be in a file that this check cannot follow.` : text);
  // a trial and this check do not protect anything
  const real = files.filter((f) => f.uses.length && [...f.events].some((e) => !['workflow_dispatch', 'workflow_call'].includes(e)));
  if (!real.length) {
    const none = 'No workflow on the default branch runs rsGuard by itself.';
    if (others.size) say('unknown', `${none} It could be in ${[...others].slice(0, 5).map((u) => `\`${u}\``).join(' or ')}, where this check does not look.`);
    else gap(none);
    return out;
  }

  const late = Object.keys(LIVE).filter((e) => !real.some((f) => f.live.includes(e)));
  if (late.length) gap(`No workflow starts for new posts with ${late.map((e) => `\`${e}\``).join(' and ')}, so they wait for the sweep.`);
  else say('ok', `${real.filter((f) => f.live.length).map((f) => `\`${f.name}\``).join(' and ')} covers new issues and comments.`);
  if (!real.some((f) => f.events.has('schedule'))) {
    const has = (e) => real.some((f) => f.events.has(e));
    const unread = [...(has('pull_request_target') ? [] : ['pull requests from forks']), ...(has('release') ? [] : ['releases']), 'reviews'];
    gap(`No workflow has a \`schedule\`, so ${unread.join(', ')} and commit comments are not checked.`);
  }

  for (const f of real) {
    const list = (names) => names.map((p) => `\`${p}: write\``).join(' and ');
    const acts = f.uses.filter((u) => u.mode === 'protect');
    // with a state file, a run for a new post also looks at the newest pull requests when no sweep has come for an hour
    const needed = Object.keys(NEEDS).filter((p) => (p !== 'discussions' || info?.has_discussions)
      && (NEEDS[p].some((e) => f.events.has(e)) || (p === 'pull-requests' && f.live.length > 0 && acts.some((u) => u.state))));
    const lacks = needed.filter((p) => acts.some((u) => u.may[p] === false));
    const unclear = needed.filter((p) => !lacks.includes(p) && acts.some((u) => u.may[p] === null));
    if (lacks.length) say('problem', `\`${f.name}\` is in protect mode, but lacks ${list(lacks)}.`);
    if (unclear.length) say('unknown', `Whether \`${f.name}\` may change anything. Its \`permissions\` do not say, so add ${list(unclear)} to the job.`);
    if (f.uses.some((u) => u.mode === null)) say('unknown', `The mode of \`${f.name}\`. It is not written in the file itself.`);
    else if (!acts.length) say('note', `\`${f.name}\` only reports. It hides and labels nothing.`);
    if (f.uses.some((u) => u.state) && f.events.has('schedule') && !f.stored) say('problem', `\`${f.name}\` has a \`state-file\` that no step stores, so every sweep starts from nothing.`);
  }
  const used = real.flatMap((f) => f.uses);
  const versions = [...new Set(used.map((u) => used.find((x) => x.version === u.version && x.named)?.named ?? u.version))];
  const commits = versions.filter((v) => SHA.test(v)).length;
  // one commit next to one tag can be the same release
  if (versions.length > 1) say(commits === 1 && versions.length === 2 ? 'unknown' : 'problem', `${commits === 1 && versions.length === 2 ? 'Whether the files use the same version' : 'The files use different versions'}: ${versions.map((x) => `\`${x}\``).join(', ')}.`);

  const all = { value: { workflows: [] } };
  for (let page = 1; page <= 10; page++) {
    const { value, error } = await get(`/actions/workflows?per_page=100&page=${page}`);
    all.error ??= error;
    all.value.workflows.push(...(value?.workflows ?? []));
    if (!(value?.workflows?.length >= 100)) break;
  }
  for (const f of real) {
    const w = all.value.workflows.find((x) => x.path === f.path);
    if (!w) {
      say('unknown', all.error ? `Whether \`${f.name}\` is switched on. A private repository needs \`actions: read\` for that.` : `\`${f.name}\` is not in the list of workflows yet.`);
      continue;
    }
    if (w.state !== 'active') { say('problem', `\`${f.name}\` is switched off (${w.state}). Open the Actions tab and enable it.`); continue; }
    const runs = await get(`/actions/workflows/${w.id}/runs?per_page=50`);
    if (runs.error) { say('unknown', `The last runs of \`${f.name}\` could not be read (${runs.error.message}).`); continue; }
    const done = runs.value.workflow_runs.filter((x) => x.status === 'completed' && !['skipped', 'cancelled'].includes(x.conclusion));
    if (f.events.has('pull_request_target')) {
      const last = done.find((x) => x.event === 'pull_request_target');
      if (!last) say('unknown', `Whether GitHub lets \`${f.name}\` start for pull requests. It has not tried yet.`);
      else if (last.conclusion === 'startup_failure') say('problem', `GitHub blocks \`${f.name}\` for pull requests. Allow this file under Settings > Actions > Policies, or delete it.`);
      else if (last.conclusion !== 'success') say('problem', `The last run of \`${f.name}\` for a pull request ended with ${last.conclusion}: ${last.html_url}`);
      else say('ok', `GitHub starts \`${f.name}\` for pull requests.`);
    }
    const last = done.find((x) => x.event !== 'pull_request_target');
    if (!last) { if (!f.events.has('pull_request_target') || f.events.size > 1) say('unknown', idle(f, runs.value.workflow_runs)); } else if (last.conclusion !== 'success') say('problem', `The last run of \`${f.name}\` ended with ${last.conclusion}: ${last.html_url}`);
    else say('ok', `\`${f.name}\` last ran ${ago(now - Date.parse(last.created_at))} ago.`);
    if (f.events.has('schedule')) {
      const swept = done.find((x) => ['schedule', 'push', 'workflow_dispatch'].includes(x.event) && x.conclusion === 'success');
      const planned = done.some((x) => x.event === 'schedule');
      if (swept && now - Date.parse(swept.created_at) > 2 * DAY) say('problem', `The last sweep was ${ago(now - Date.parse(swept.created_at))} ago.`);
      if (!planned) say('unknown', `Whether the schedule of \`${f.name}\` works. Among its last ${runs.value.workflow_runs.length} runs GitHub started none by schedule, and the first one can take many hours.`);
    }
  }

  for (const name of [label, reviewLabel].filter(Boolean)) {
    const l = await get(`/labels/${encodeURIComponent(name)}`);
    if (l.missing) say('note', `The label \`${name}\` does not exist yet. rsGuard creates it when it needs it.`);
    else if (l.error) say('unknown', `Whether the label \`${name}\` exists (${l.error.message}).`);
  }
  say('unknown', 'Whether rules of your organization or Settings > Actions limit these workflows. A workflow cannot read that.');
  return out;
}

const HEAD = { problem: 'Problem', unknown: 'Cannot tell', note: 'Good to know', ok: 'Works' };

export function report(found) {
  const n = (state) => found.filter((x) => x.state === state).length;
  const lines = ['## rsGuard setup check', '', `${n('problem')} problem(s), ${n('unknown')} thing(s) that this check cannot see.`];
  for (const state of Object.keys(HEAD)) if (n(state)) lines.push('', `**${HEAD[state]}**`, '', ...found.filter((x) => x.state === state).map((x) => `- ${x.text}`));
  return lines.join('\n');
}
