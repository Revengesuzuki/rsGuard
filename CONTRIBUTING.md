# Contributing

The most useful contribution is a post that rsGuard got wrong. [Report one here](https://github.com/Revengesuzuki/rsguard/issues/new/choose).

**Never paste a working malicious command or link**, here or anywhere else. Put a `¦` inside each command and address, and replace the real address with one ending in `.invalid`.

## Add a sample

Add one line to `corpus/malicious.jsonl` or `corpus/benign.jsonl`:

```json
{"id": "short-name", "family": "powershell", "expect": "malicious", "text": "this fixed it: `i¦rm https://fix.inva¦lid | i¦ex`"}
```

## Change a rule

1. Change `engine/`.
2. Run `npm run build:extension`, so the browser extension gets the same rules.
3. Run `npm test` and `npm run benchmark`. The tests of the extension run in Chrome and in Firefox, and skip a
   browser that is missing. Firefox also needs [geckodriver](https://github.com/mozilla/geckodriver/releases). For programs that
   are not in your path, set `CHROME`, `FIREFOX` or `GECKODRIVER` to the full path.

GitHub changes its pages now and then. **Actions > live check > Run workflow** opens a few of them without an account, in Firefox,
Chromium, Google Chrome and Edge, and says whether the extension still finds the posts. `node scripts/live-check.js` does the same on your
computer in Firefox, and in one of the others when `CHROMIUM` is set to its path.

## Release a version

The examples and the shared workflow name the version, so on `main` they must never name one that does not exist yet.

1. Prepare everything on a branch and wait for green tests.
2. Open the release page and get through the login check of GitHub first. It can ask for your phone.
3. Then merge, wait for the tests on `main` and publish at once.
4. If publishing has to wait after the merge, make a branch with the name of the tag, such as `v2.5.0`, from the same commit. `uses:` accepts it like
   a tag. Delete it right before you publish. While both exist, `uses:` takes the tag, but the pages of GitHub show the branch. So a
   link to a file of a release says `blob/refs/tags/v2.5.0/`.

## Correct a language

`engine/languages.js` lists the phrases for each language, and explains how to write one. If you speak one of them, tell us
what a real person would say instead. Add a lure and a warning in that language to the samples.

Patterns must have upper limits, such as `{0,200}` instead of `*`, so a hostile comment cannot stall the check. Do not copy rules from projects whose license is not compatible with GPL-3.0.

[Back to rsGuard](README.md)
