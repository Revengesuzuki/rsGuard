# Contributing

The most useful contribution is a post that rsGuard got wrong. [Report one here](https://github.com/Revengesuzuki/rsguard/issues/new/choose).

**Never paste a working malicious command or link**, here or anywhere else. Put a `¦` inside each command and address, and replace the real address with one ending in `.invalid`.

## Add a sample

Add one line to `corpus/malicious.jsonl` or `corpus/benign.jsonl`:

```json
{"id": "short-name", "family": "powershell", "expect": "malicious", "ctx": {"accountAgeDays": 3}, "text": "this fixed it: `i¦rm https://fix.inva¦lid | i¦ex`"}
```

`expect` is `malicious`, `suspicious` or `clean`. `ctx` is what is known about the author. Without it the account counts as old, and
most lures are only suspicious then.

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

People copy the examples from `main`, so they name the last published release, also while the version in `package.json` is already ahead of it. A test asks
GitHub for the tags and fails when an example, a workflow or a page names a release that is not there.

1. Make a branch and change the version in these places:
   - `package.json`
   - `extension/manifest.json`, both `version` and `version_name`
   - `examples/`, `.github/workflows/guard.yml` and `.github/workflows/rsguard-try.yml`, all with `npm run use-version 2.7.0`
   - the headings "Not released yet" in `CHANGELOG.md` and "Check after version ..." in `docs/accuracy.md`
2. Open a pull request. One test fails, "no page and no example names a release that is not published". All others have to pass.
3. Publish the release with the last commit of this branch as its target and `rsguard-extension.zip` attached, the zipped content of `extension/`. GitHub can ask for your phone first.
4. Run the failed job again. It passes now. Merge with "Create a merge commit", so that the commit of the tag becomes part of `main`.

If a release was published from `main` before its examples changed, run `npm run use-version` with its number afterwards. The pages of GitHub show a branch before a tag of the same name, so
a link to a file of a release says `blob/refs/tags/v2.5.0/`.

## Correct a language

`engine/languages.js` lists the phrases for each language, and explains how to write one. If you speak one of them, tell us
what a real person would say instead. Add a lure and a warning in that language to the samples.

Patterns must have upper limits, such as `{0,200}` instead of `*`, so a hostile comment cannot stall the check. Do not copy rules from projects whose license is not compatible with GPL-3.0.

[Back to rsGuard](README.md)
