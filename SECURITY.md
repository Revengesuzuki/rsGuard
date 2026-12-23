# Security

Please report a vulnerability with **Report a vulnerability** on this repository's Security tab, not in a public issue.

Ways around the rules are welcome as normal issues. Follow [CONTRIBUTING.md](CONTRIBUTING.md) so that nothing you post works when copied.

rsGuard has one maintainer, so an answer can take a few days.

Releases cannot be changed after they are published. To check one yourself, use the GitHub command line tool:

```bash
gh release verify v2.0.0 --repo Revengesuzuki/rsguard
gh release verify-asset v2.0.0 rsguard-extension.zip --repo Revengesuzuki/rsguard
```

How rsGuard treats posts:

- It reads them as text. It never runs, downloads or opens anything from them.
- It never puts them in logs, job summaries or warnings.
- The Action does not check out code from pull requests.
- The browser extension stores nothing and makes no network requests.

[Back to rsGuard](README.md)
