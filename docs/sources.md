# Sources

Public reports behind the rules, checked on 26 December 2026.

| Trick | Report |
|---|---|
| PowerShell "fix" in comments, address built from pieces | [Unit 42, Dec 2026](https://github.com/PaloAltoNetworks/Unit42-timely-threat-intel/blob/main/2026-12-22-%28Tuesday%29-Remus-Stealer-Activity.txt), [BleepingComputer, Dec 2026](https://www.bleepingcomputer.com/news/security/github-fixes-in-openai-codex-claude-code-bug-reports-push-malware/) |
| Shell code in branch names and titles that attacks workflows | [Datadog](https://datadoghq.com/blog/engineering/stopping-hackerbot-claw-with-bewaire) |
| Shell code in issue titles that prints the secrets of a workflow | [OpenSourceMalware, Dec 2026](https://opensourcemalware.com/blog/80-second-kraken) |
| "Your key was leaked, move your funds" | [OpenSourceMalware, Nov 2026](https://opensourcemalware.com/blog/walletguard-phishing-campaign) |
| Pull requests that read tokens during a build or an install | [StepSecurity, Dec 2026](https://www.stepsecurity.io/blog/massimotest2028-pull-request-ci-attack), [SafeDep, 2026](https://safedep.io/prt-scan-github-actions-exfiltration-campaign/) |
| Archive link with a password | [Gen, 2024](https://www.gendigital.com/blog/news/innovation/lumma-stealer-github) |
| Fake security issue, then "press Win+R and paste" | [BleepingComputer, Sep 2024](https://www.bleepingcomputer.com/news/security/clever-github-scanner-campaign-abusing-repos-to-push-malware/) |
| Fake VS Code alerts in Discussions | [BleepingComputer, Mar 2026](https://www.bleepingcomputer.com/news/security/fake-vs-code-alerts-on-github-spread-malware-to-developers/amp/), [Socket, Mar 2026](https://socket.dev/blog/widespread-github-campaign-uses-fake-vs-code-security-alerts-to-deliver-malware) |
| Malware attached to a comment under a trusted repository's address | [BleepingComputer, Apr 2024](https://www.bleepingcomputer.com/news/security/github-comments-abused-to-push-malware-via-microsoft-repo-urls/) |
| Fake login alerts that lead to a malicious OAuth app | [Abnormal, 2025](https://abnormal.ai/threat-intelligence/digest/fake-github-alerts-oauth-phishing-developer-accounts) |
| "Unusual sign-in activity", with links to a copy of GitHub's pages | Found in [GH Archive](https://www.gharchive.org/), 15 Mar 2025 |
| "You have won tokens", then a page that asks for your wallet | [OX Security, Mar 2026](https://www.ox.security/blog/openclaw-github-phishing-crypto-wallet-attack/) |
| Funding by "Gitcoin" or "Y Combinator", for a wallet and a deposit | [GitHub Community, Sep 2025](https://github.com/orgs/community/discussions/174283), [Jimmy Song, Sep 2025](https://jimmysong.io/blog/github-gitcoin-fund-phishing-2025/) |
| "You were charged for a subscription, call this number" | Found in [GH Archive](https://www.gharchive.org/), 2025 and Mar 2026 |
| Editor tasks that run when a folder is opened | [Trend Micro, Apr 2026](https://www.trendmicro.com/en/research/26/d/void-dokkaebi-uses-fake-job-interview-lure-to-spread-malware-via-code-repositories.html) |
| Loader pushed out of view in a pull request, or hidden in a font file | [StepSecurity, 2026](https://www.stepsecurity.io/blog/polinrider-malware-open-source-pull-requests) |
| Pull requests that weaken workflows | [Corgea, Dec 2026](https://corgea.com/research/github-actions-workflow-weakening-pull-requests-leoone18-december-2026) |
| `fix.zip` attached to a comment, `fix.apk` in a new repository, addresses such as `//files%2Eexample%2Ecom` | Found in [GH Archive](https://www.gharchive.org/), 4 to 9 Jul 2026 |
| "This hacker got my stolen coins back" | Found in [GH Archive](https://www.gharchive.org/), Sep 2024 to Sep 2026. What is behind such offers: [FBI, Aug 2023](https://www.ic3.gov/PSA/2023/PSA230811) |
| "Contact our support agent" on a free web host | Found in [GH Archive](https://www.gharchive.org/), Nov and Dec 2025 |
| Side income for a "collaboration", or for sitting in somebody else's interviews | Found in [GH Archive](https://www.gharchive.org/), Jan to Nov 2026. |
| Orders to AI assistants in issues | [Datadog](https://datadoghq.com/blog/engineering/stopping-hackerbot-claw-with-bewaire), [Microsoft, Jun 2026](https://microsoft.com/en-us/security/blog/2026/06/05/securing-ci-cd-in-agentic-world-claude-code-github-action-case), [Aikido, Dec 2025](https://www.aikido.dev/blog/promptpwnd-github-actions-ai-agents), [Adnan Khan, Feb 2026](https://adnanthekhan.com/posts/clinejection/), [Repello, May 2026](https://repello.ai/blog/comment-and-control-claude-code-gemini-copilot-prompt-injection) |
| Windows system tools: mshta, finger, nslookup | [Kaspersky](https://www.kaspersky.com/blog/clickfix-attack-variations/55340/) |
| Remote share mapped and run | [The Hacker News, Mar 2026](https://thehackernews.com/2026/03/investigating-new-click-fix-variant.html?m=0) |
| Finger, with carets or found by a file mask, and `pcalua` | [Huntress, Jun 2026](https://www.huntress.com/blog/potemkin-loader-rmmproject-clickfix-attack), [Huntress](https://www.huntress.com/blog/clickfix-castleloader-backgroundfix) |
| `rundll32` with a library from a WebDAV share | [CyberProof](https://www.cyberproof.com/blog/clickfix-keeps-evolving-rundll32-ordinal-execution-over-webdav/) |
| Commands put together from variables, script taken from the browser cache or the clipboard | [Threat-Hunting-KQL-Queries](https://github.com/Sergio-Albea-Git/Threat-Hunting-KQL-Queries), [Push Security](https://pushsecurity.com/blog/the-state-of-clickfix-by-detection-data), [ohey.ca](https://ohey.ca/research/clickfix-blockchain-contract-to-pasted-command/) |
| macOS: a link that opens Script Editor with the command in it | [Jamf](https://www.jamf.com/blog/clickfix-macos-script-editor-atomic-stealer/) |
| Visual Studio projects that load malware when they are built, in repositories and not in pull requests | [Sophos](https://www.sophos.com/en-gb/blog/the-strange-tale-of-ischhfd83-when-cybercriminals-eat-their-own), [BleepingComputer](https://www.bleepingcomputer.com/news/security/malicious-visual-studio-projects-on-github-push-keyzetsu-malware/amp/) |
| Repositories for "job interviews" with a task that starts with the folder, a program in a font file, or a server that sends the code | [Microsoft, Feb 2026](https://microsoft.com/en-us/security/blog/2026/02/24/c2-developer-targeting-campaign), [The Register](https://www.theregister.com/2026/02/25/jobseeking_nextjs_devs_attack/), [GitLab, May 2026](https://about.gitlab.com/de-de/blog/how-to-detect-and-prevent-contagious-interview-ide-attacks/) |
| Settings of Git and of AI assistants that start a program when a folder is opened | [Sonar](https://www.sonarsource.com/blog/securing-developer-tools-git-integrations), [Check Point](https://blog.checkpoint.com/research/check-point-researchers-expose-critical-claude-code-flaws/), [Datadog, Aug 2026](https://securitylabs.datadoghq.com/articles/coding-agent-project-trust-code-execution-before-first-prompt/) |
| Workflows that send secrets to a server | [StepSecurity](https://www.stepsecurity.io/blog/ghostaction-returns), [GitGuardian](https://blog.gitguardian.com/ghostaction-github-actions-supply-chain-attack-returns/) |
| Link to the secrets file of a codespace, in a pull request | [Orca Security](https://orca.security/resources/blog/roguepilot-github-copilot-vulnerability/) |
| macOS: decode to shell, curl to shell, quarantine removal | [Microsoft, May 2026](https://microsoft.com/en-us/security/blog/2026/05/06/clickfix-campaign-uses-fake-macos-utilities-lures-deliver-infostealers) |

[Back to rsGuard](../README.md)
