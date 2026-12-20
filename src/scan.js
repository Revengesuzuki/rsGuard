import { analyze, verdict } from '../engine/detector.js';
import { analyzeFiles } from '../engine/files.js';
import { repeatedPosts } from '../engine/similar.js';

export const MARKER = '<!-- rsguard -->';
const TRUSTED = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);
/** GitHub can hide these. It cannot hide the text of an issue, PR, discussion or release. */
export const HIDEABLE = new Set(['issue-comment', 'review-comment', 'review', 'discussion-comment', 'commit-comment']);

const titled = (o) => `${o.title ?? o.name ?? ''}\n\n${o.body ?? ''}`;

/** Turn a webhook payload into the one post it is about, or null. */
export function itemFromEvent(name, p) {
  if (!['opened', 'created', 'edited', 'submitted', 'published', 'released'].includes(p.action)) return null;
  const thread = p.issue ?? p.pull_request ?? p.discussion;
  const from = (o, kind, body = o.body) => ({
    kind, body: body ?? '', nodeId: o.node_id, url: o.html_url, createdAt: o.created_at ?? o.submitted_at, updatedAt: o.updated_at ?? o.submitted_at,
    login: (o.user ?? o.author)?.login, userType: (o.user ?? o.author)?.type, association: o.author_association,
    number: thread?.number, threadId: thread?.node_id, threadCreatedAt: thread?.created_at,
    threadAuthor: thread?.user?.login,
    previousBody: p.action === 'edited' ? p.changes?.body?.from : undefined,
  });
  switch (name) {
    case 'issue_comment': return from(p.comment, 'issue-comment');
    case 'pull_request_review_comment': return from(p.comment, 'review-comment');
    case 'pull_request_review': return from(p.review, 'review');
    case 'discussion_comment': return from(p.comment, 'discussion-comment');
    case 'issues': return from(p.issue, 'issue', titled(p.issue));
    case 'pull_request': return from(p.pull_request, 'pull-request', titled(p.pull_request));
    case 'discussion': return from(p.discussion, 'discussion', titled(p.discussion));
    case 'release': return from(p.release, 'release', titled(p.release));
    default: return null;
  }
}

export async function inspect(item, { gh, repo, allow, warnAt, hideAt }) {
  const none = { item, score: 0, signals: [], verdict: 'clean' };
  // Release notes need write access, so a lure there means a taken-over account.
  if (item.kind !== 'release' && (item.userType === 'Bot' || TRUSTED.has(item.association))) return { ...none, skipped: true };
  if (item.files) {
    const result = analyzeFiles(item.files);
    return { item, ...result, verdict: verdict(result, { warnAt, hideAt }) };
  }
  const ctx = { repo, allow };
  let result = analyze(item.body, ctx);
  // Only look the author up when the text itself raised something.
  if (result.score > 0 && item.kind !== 'release') {
    // Reporters often paste the command that failed for them.
    const ownThread = item.threadAuthor && item.threadAuthor === item.login;
    const gap = (Date.parse(item.createdAt) - Date.parse(item.threadCreatedAt)) / 1000;
    result = analyze(item.body, {
      ...ctx,
      accountAgeDays: gh ? await gh.accountAgeDays(item.login) : null,
      replySeconds: HIDEABLE.has(item.kind) && !ownThread && Number.isFinite(gap) ? gap : null,
      previousBody: item.previousBody,
      editDelaySeconds: (Date.parse(item.updatedAt) - Date.parse(item.createdAt)) / 1000,
      repeated: item.repeated,
    });
  }
  return { item, ...result, verdict: verdict(result, { warnAt, hideAt }) };
}

const restItem = (c, kind, parent = '') => ({
  kind, body: c.body ?? '', nodeId: c.node_id, url: c.html_url, createdAt: c.created_at, updatedAt: c.updated_at,
  login: c.user?.login, userType: c.user?.type, association: c.author_association,
  number: Number(parent.split('/').pop()) || undefined,
});
const gqlItem = (n, kind, thread, body = n.body) => ({
  kind, body: body ?? '', nodeId: n.id, url: n.url, createdAt: n.createdAt, updatedAt: n.updatedAt,
  login: n.author?.login, userType: n.author?.__typename, association: n.authorAssociation,
  threadId: thread?.id, threadCreatedAt: thread?.createdAt, threadAuthor: thread?.author?.login,
});

const POST = 'id body url createdAt updatedAt authorAssociation author{login __typename}';
const PAGE = 'pageInfo{hasPreviousPage}';
const DISCUSSIONS = `query($o:String!,$r:String!,$after:String){repository(owner:$o,name:$r){hasDiscussionsEnabled
  discussions(first:15,after:$after,orderBy:{field:UPDATED_AT,direction:DESC}){pageInfo{hasNextPage endCursor}
    nodes{${POST} title comments(last:40){${PAGE} nodes{${POST} isMinimized replies(last:20){${PAGE} nodes{${POST} isMinimized}}}}}}}}`;
const REVIEWS = `query($o:String!,$r:String!,$after:String){repository(owner:$o,name:$r){
  pullRequests(first:25,after:$after,orderBy:{field:UPDATED_AT,direction:DESC}){pageInfo{hasNextPage endCursor}
    nodes{id createdAt updatedAt author{login} reviews(last:40){${PAGE} nodes{${POST} isMinimized}}}}}}`;
const COMMITS = `query($o:String!,$r:String!){repository(owner:$o,name:$r){commitComments(last:100){${PAGE} nodes{${POST} isMinimized}}}}`;

/**
 * Collect every recent post in a repository.
 * `missed` lists what could not be read in full, so a partial sweep never looks clean.
 */
export async function recentItems(gh, repo, hours) {
  const start = Date.now() - hours * 3_600_000;
  const since = encodeURIComponent(new Date(start).toISOString());
  const recent = (n) => Date.parse(n.updatedAt) >= start;
  const items = [];
  const missed = [];
  const part = async (name, fn) => {
    try { if (await fn() === false) missed.push(`${name} (too many to read them all)`); } catch (e) { missed.push(`${name} (${e.message})`); }
  };

  await part('issues and pull requests', async () => {
    const r = await gh.list(`/repos/${repo}/issues?state=all&sort=updated&direction=desc&since=${since}`);
    for (const i of r.items) items.push({ ...restItem(i, i.pull_request ? 'pull-request' : 'issue'), body: titled(i), number: i.number, threadId: i.node_id });
    // Pull request events from forks get a read-only token, so files are checked here.
    const pulls = r.items.filter((i) => i.pull_request && i.user?.type !== 'Bot' && !TRUSTED.has(i.author_association));
    for (const i of pulls.slice(0, 50)) {
      const f = await gh.list(`/repos/${repo}/pulls/${i.number}/files`, 3);
      items.push({ ...restItem(i, 'pull-request-files'), files: f.items, number: i.number, threadId: i.node_id });
      if (!f.complete) missed.push(`files of pull request #${i.number} (too many to read them all)`);
    }
    return r.complete && pulls.length <= 50;
  });
  for (const [name, path, kind] of [['comments', 'issues/comments', 'issue-comment'], ['review comments', 'pulls/comments', 'review-comment']]) {
    await part(name, async () => {
      const r = await gh.list(`/repos/${repo}/${path}?sort=updated&direction=desc&since=${since}`);
      for (const c of r.items) if (!c.minimized) items.push(restItem(c, kind, c.issue_url ?? c.pull_request_url));
      return r.complete;
    });
  }

  if (!gh.token) {
    missed.push('discussions, review summaries and commit comments (these need a token)');
    return { items, missed };
  }
  const [o, r] = repo.split('/');
  const pages = async (query, pick, visit) => {
    let after = null;
    let complete = true;
    for (let page = 0; page < 10; page++) {
      const c = pick((await gh.graphql(query, { o, r, after })).repository);
      if (!c) return true;
      for (const n of c.nodes) if (recent(n)) complete = visit(n) && complete;
      if (!c.pageInfo.hasNextPage || !c.nodes.every(recent)) return complete;
      after = c.pageInfo.endCursor;
    }
    return false;
  };
  // A truncated list matters only if its oldest entry is still inside the window.
  const whole = (c) => !c.pageInfo.hasPreviousPage || !c.nodes.length || Date.parse(c.nodes[0].createdAt) < start;
  const add = (n, kind, thread) => { if (!n.isMinimized && recent(n)) items.push(gqlItem(n, kind, thread)); };

  await part('discussions', () => pages(DISCUSSIONS, (x) => (x.hasDiscussionsEnabled ? x.discussions : null), (d) => {
    items.push(gqlItem(d, 'discussion', d, titled(d)));
    let ok = whole(d.comments);
    for (const c of d.comments.nodes) {
      add(c, 'discussion-comment', d);
      ok = whole(c.replies) && ok;
      for (const x of c.replies.nodes) add(x, 'discussion-comment', d);
    }
    return ok;
  }));
  await part('review summaries', () => pages(REVIEWS, (x) => x.pullRequests, (p) => {
    for (const n of p.reviews.nodes) if (n.body) add(n, 'review', p);
    return whole(p.reviews);
  }));
  await part('commit comments', async () => {
    const c = (await gh.graphql(COMMITS, { o, r })).repository.commitComments;
    for (const n of c.nodes) add(n, 'commit-comment');
    return whole(c);
  });
  return { items, missed };
}

/** Inspect many posts and compare the suspicious ones with each other. */
export async function inspectAll(items, opts) {
  const scored = items.filter((i) => !TRUSTED.has(i.association) && i.userType !== 'Bot' && analyze(i.body, opts).score > 0);
  const posts = scored.map((i) => ({ text: i.body, thread: i.threadId ?? `${i.number ?? i.url}` }));
  for (const n of repeatedPosts(posts)) scored[n].repeated = true;
  const out = [];
  for (const item of items) out.push(await inspect(item, opts));
  return out;
}

export function warningText(hidden) {
  return [
    '> [!CAUTION]',
    `> A post in this thread looks like malware disguised as a fix${hidden ? ' and was hidden' : ''}.`,
    '> **Do not run commands or open downloads from it.** A maintainer should review it.',
    '>',
    '> If you already ran it, disconnect that computer from the internet, scan it, and change your passwords from a different device.',
    '>',
    '> <sub>Posted by rsGuard. It can be wrong: maintainers can unhide the comment.</sub>',
  ].join('\n');
}
