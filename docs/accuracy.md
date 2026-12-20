# Accuracy

Measured on 20 December 2026 with version 0.2.0. Run `npm run benchmark` to repeat the first table.

| Our own samples | Count | Flagged | Would be hidden |
|---|---|---|---|
| Malicious | 74 | 74 | 66 |
| Harmless, scored as a 30-second reply from a 2-day-old account | 63 | 3 | 1 |

We wrote these samples and tuned the rules on them, so this shows that the rules work as intended. **It does not predict how many real attacks rsGuard catches.**

Checks on text we did not write:

| Outside material | Result |
|---|---|
| 20 attack commands from [ClickFix Warden's tests](https://github.com/xVoidByte/ClickFixWarden/blob/main/tests/unit/samples.ts) | 20 flagged |
| 26 harmless commands from the same tests | 0 flagged |
| 87,102 sections of Markdown documentation from nine public repositories, as a 400-day-old account | 0 flagged |
| The same sections, as a 30-second reply from a 2-day-old account | 13 suspicious, 0 malicious |

The documentation was also used to tune noisy rules. Documentation is not conversation: we have not yet measured real issue comments.

## Known false positive

An installer that is not on the trusted list, posted within seconds by a brand-new account, looks exactly like the attack and is hidden. Add the installer's address with `allow`.

## How samples are stored

Files in `corpus/` carry a `¦` inside commands and addresses, and use names that cannot resolve. Nothing in this repository works when copied.

[Back to rsGuard](../README.md)
