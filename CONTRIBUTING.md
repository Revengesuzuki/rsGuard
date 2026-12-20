# Contributing

The most useful contribution is a post that rsGuard got wrong.

**Never paste a working malicious command or link**, here or anywhere else. Put a `¦` inside each command and address, and replace the real address with one ending in `.invalid`.

## Add a sample

Add one line to `corpus/malicious.jsonl` or `corpus/benign.jsonl`:

```json
{"id": "short-name", "family": "powershell", "expect": "malicious", "text": "this fixed it: `i¦rm https://fix.inva¦lid | i¦ex`"}
```

## Change a rule

1. Change `engine/`.
2. Run `npm run build:extension`, so the browser extension gets the same rules.
3. Run `npm test` and `npm run benchmark`.

Patterns must have upper limits, such as `{0,200}` instead of `*`, so a hostile comment cannot stall the check. Do not copy rules from projects with a stricter license than MIT.

[Back to rsGuard](README.md)
