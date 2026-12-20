const API = process.env.GITHUB_API_URL || 'https://api.github.com';
const GRAPHQL = process.env.GITHUB_GRAPHQL_URL || `${API}/graphql`;
const LOGIN = /^[a-z\d](?:[a-z\d-]{0,38})(?:_[a-z\d]{1,8})?$/i;

export class GitHub {
  constructor(token) {
    this.token = token;
    this.users = new Map();
    this.labels = new Map();
    this.issues = new Map();
  }

  async request(method, url, body) {
    const res = await fetch(url.startsWith('http') ? url : API + url, {
      method,
      headers: {
        accept: 'application/vnd.github+json',
        'user-agent': 'rsguard',
        'x-github-api-version': '2022-11-28',
        ...(this.token ? { authorization: `Bearer ${this.token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      const e = new Error(`GitHub API ${method} ${new URL(res.url || url, API).pathname} returned ${res.status}`);
      e.status = res.status;
      throw e;
    }
    return res.status === 204 ? null : res.json();
  }

  async graphql(query, variables) {
    const r = await this.request('POST', GRAPHQL, { query, variables });
    // GraphQL errors come back with status 200
    if (r.errors?.length) throw new Error(`GitHub GraphQL failed: ${r.errors[0].type ?? 'ERROR'} ${String(r.errors[0].message ?? '').slice(0, 200)}`);
    return r.data;
  }

  async accountAgeDays(login) {
    if (!LOGIN.test(login ?? '')) return null;
    if (!this.users.has(login)) {
      let age = null;
      try {
        const u = await this.request('GET', `/users/${login}`);
        age = (Date.now() - Date.parse(u.created_at)) / 86_400_000;
      } catch { /* deleted account or rate limit: score without the age */ }
      this.users.set(login, Number.isFinite(age) ? age : null);
    }
    return this.users.get(login);
  }

  async list(path, maxPages = 10) {
    const items = [];
    for (let page = 1; page <= maxPages; page++) {
      const batch = await this.request('GET', `${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
      items.push(...batch);
      if (batch.length < 100) return { items, complete: true };
    }
    return { items, complete: false };
  }

  async minimize(nodeId) {
    const d = await this.graphql('mutation($id:ID!){minimizeComment(input:{subjectId:$id,classifier:SPAM}){minimizedComment{isMinimized}}}', { id: nodeId });
    if (!d?.minimizeComment?.minimizedComment?.isMinimized) throw new Error('GitHub did not confirm that the comment was hidden');
  }

  async issue(repo, number) {
    if (!this.issues.has(number)) {
      let issue = null;
      try { issue = await this.request('GET', `/repos/${repo}/issues/${number}`); } catch { /* deleted or moved */ }
      this.issues.set(number, issue);
    }
    return this.issues.get(number);
  }

  /** The issue, pull request or discussion that a post belongs to. */
  async thread(repo, item) {
    if (item.threadId) {
      // our own comment can be near the top or the bottom of a long thread
      const part = 'id labels(first:50){nodes{name}} first:comments(first:50){nodes{id body author{login}}} last:comments(last:100){nodes{id body author{login}}}';
      const d = await this.graphql(`query($id:ID!){node(id:$id){... on Discussion{${part}} ... on Issue{${part}} ... on PullRequest{${part}}}}`, { id: item.threadId });
      const n = d?.node;
      if (!n) throw new Error('Could not read the thread');
      return { id: n.id, labels: n.labels.nodes.map((l) => l.name), comments: [...n.first.nodes, ...n.last.nodes] };
    }
    if (!item.number) return null;
    const issue = await this.issue(repo, item.number);
    return issue && this.thread(repo, { threadId: issue.node_id });
  }

  async labelId(repo, name, description) {
    if (!this.labels.has(name)) {
      let label;
      try {
        label = await this.request('GET', `/repos/${repo}/labels/${encodeURIComponent(name)}`);
      } catch (e) {
        if (e.status !== 404) throw e;
        label = await this.request('POST', `/repos/${repo}/labels`, { name, color: 'b60205', description });
      }
      this.labels.set(name, label.node_id);
    }
    return this.labels.get(name);
  }

  async addLabel(repo, threadId, name, description) {
    await this.graphql('mutation($id:ID!,$labels:[ID!]!){addLabelsToLabelable(input:{labelableId:$id,labelIds:$labels}){clientMutationId}}', { id: threadId, labels: [await this.labelId(repo, name, description)] });
  }

  async reply(item, threadId, body) {
    const q = item.kind.startsWith('discussion')
      ? 'mutation($id:ID!,$body:String!){addDiscussionComment(input:{discussionId:$id,body:$body}){clientMutationId}}'
      : 'mutation($id:ID!,$body:String!){addComment(input:{subjectId:$id,body:$body}){clientMutationId}}';
    await this.graphql(q, { id: threadId, body });
  }

  async updateReply(item, commentId, body) {
    const q = item.kind.startsWith('discussion')
      ? 'mutation($id:ID!,$body:String!){updateDiscussionComment(input:{commentId:$id,body:$body}){clientMutationId}}'
      : 'mutation($id:ID!,$body:String!){updateIssueComment(input:{id:$id,body:$body}){clientMutationId}}';
    await this.graphql(q, { id: commentId, body });
  }

  async readme(repo) {
    try {
      const r = await this.request('GET', `/repos/${repo}/readme`);
      return Buffer.from(r.content ?? '', 'base64').toString('utf8');
    } catch {
      return ''; // no README, or no permission to read it
    }
  }
}
