<h1 align="center">
  <img src=".github/readme/icona.svg" alt="" width="96" height="96"><br>
  AI Lab
</h1>

<p align="center">
  <a href="https://github.com/RobyFerro/AI-Lab/actions/workflows/release.yml"><img src="https://github.com/RobyFerro/AI-Lab/actions/workflows/release.yml/badge.svg" alt="Release"></a>
  <a href="https://github.com/RobyFerro/AI-Lab/releases/latest"><img src="https://img.shields.io/github/v/release/RobyFerro/AI-Lab" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0--or--later-blue" alt="License: GPL-3.0-or-later"></a>
  <img src="https://img.shields.io/badge/Windows-x64-0078D4" alt="Windows x64">
  <img src="https://img.shields.io/badge/lang-English%20%7C%20Italiano-555555" alt="English and Italian">
</p>

<p align="center"><b>Claude Code and Codex, side by side, in one window. Free and open source, for Windows.</b></p>

<p align="center">
  <a href="https://robyferro.github.io/AI-Lab/#agents"><img src=".github/readme/demo.gif" alt="AI Lab at work: a task typed into Codex, another into the Claude Code CLI next to it, a Claude Code chat that stops on a permission request, and the Commit panel with only the files that session changed." width="880"></a>
</p>
<p align="center"><sub><a href="https://robyferro.github.io/AI-Lab/#agents">Full video, 54 seconds</a>. The projects are samples and the agents' answers are scripted.</sub></p>

AI Lab is a Windows desktop app that keeps your Claude Code, Codex and PowerShell sessions in one window. Each session belongs to a project, which is a Git repository with its worktrees.

- **Two agents, one view.** Claude Code and Codex work next to each other, up to four sessions at a time, on the same project or on different ones.
- **The chat, or the real CLI.** A Claude Code session opens as a chat, or as the CLI itself in a real terminal. AI Lab starts the `claude` and `codex` you already have, with your logins and settings. See [Chat](#chat).
- **Commit only what this session changed.** AI Lab knows which files each Claude Code session edited: the commit starts with those, and your own changes stay out until you add them. See [Files and Git](#files-and-git).
- **What each session used.** Tokens, cache and context window for each Claude Code session and, in the chat, the equivalent cost at API rates, model by model. See [Report](#report).
- **What an agent loads before it starts.** Instructions, skills, agents, hooks and MCP servers of a project, for Claude Code and for Codex, with the tokens they add to every session. See [Project home](#project-home).

No server, no account, no telemetry: see [what AI Lab touches on your PC](#what-ai-lab-touches-on-your-pc).

## Install

Version 0.6.1 (24 Dec 2026) ships for 64-bit Windows as an NSIS installer.

<p>
  <a href="https://github.com/RobyFerro/AI-Lab/releases/latest"><img src="https://img.shields.io/badge/Download-AI%20Lab%20for%20Windows-0078D4?style=for-the-badge" alt="Download AI Lab for Windows"></a>
</p>

1. Download `AI-Lab-Setup-<version>.exe` from the [releases page](https://github.com/RobyFerro/AI-Lab/releases/latest).
2. Run it and choose where to install. The installer is not signed yet, so Windows SmartScreen may block it: click **More info**, then **Run anyway**.
3. Open AI Lab, add a project folder (`Ctrl+Shift+O`) and create a session.

**Requirements.**

- **Claude Code** on the `PATH`. If it lives elsewhere, set its path under Settings › Agents › Programs.
- **Node.js** on the `PATH`. Claude Code reports its state to AI Lab through hooks that run a script with `node`; without it a Claude Code session does not start.
- **Git** on the `PATH`, for worktrees, diffs and commits.
- **Codex** is optional.

From source:

```sh
git clone https://github.com/RobyFerro/AI-Lab.git && cd AI-Lab
npm install
node node_modules/electron/install.js   # Electron 45 downloads its binaries on demand
npm run dev
```

## Features

- **State next to every session.** For Claude Code: working, waiting for you, turn finished, with a Windows notification when a session needs you. See [Sessions](#sessions).
- **One worktree per task.** A working copy on its own branch with a session in it, so two agents on the same project do not step on each other. See [Worktrees](#worktrees).
- **A browser the agent can drive.** A browser pane next to the session, to try a page while Claude Code writes it. It asks before it sends, deletes or pays. See [Browser](#browser).
- **Git without leaving the window.** Line-by-line diffs, a built-in editor, commit, push, pull, branches and history. See [Files and Git](#files-and-git).
- **Pick up where you left off.** Tabs and running sessions come back when AI Lab reopens, and conversations started in another terminal resume here. See [Sessions](#sessions).
- **Notes.** Per project, as Markdown files in the repository, and per session, kept out of it. See [Notes](#notes).
- **Claude Code options at three levels.** Environment variables set for all of AI Lab, for a project or for one session; the most specific wins.
- **Extensions.** Folders with a `package.json` and some JavaScript, in the style of VS Code. See [Extensions](#extensions).
- **English and Italian.** Follows the Windows display language, or the one you pick. See [Language](#language).

## Sessions

<p align="center">
  <img src=".github/readme/hero.jpg" alt="The AI Lab window: on the left the projects with their worktrees and sessions, each with its state; in the centre a Claude Code chat with a diff, a new test and a request for permission to run npm test." width="720">
</p>

A session runs `claude`, `codex` or `powershell.exe` in the project folder or in one of its worktrees. The tree groups sessions by project and worktree. For Claude Code it shows the state of each one:

| | State | Meaning |
|---|---|---|
| ◌ | **Working** | The agent is taking its turn. |
| ● | **Waiting for you** | It needs an answer or a permission. |
| ✓ | **Turn finished** | It is done and waits for the next request. |

When a session stops on a permission prompt or a question and AI Lab is not in the foreground, Windows shows a notification; clicking it opens that session. `Ctrl+Shift+A` goes to the session that has been waiting longest.

- **Resuming.** Closing AI Lab ends the processes. Reopening it brings back the tabs and restarts the sessions that were running, and Claude Code resumes each conversation with `--resume`.
- **Conversations started elsewhere.** The tree also lists the Claude Code conversations started from another terminal in the project's folders: open one and it resumes there.
- **Side by side.** Up to four sessions in the same view (`Ctrl+\`). **Open in a new window** in the menu of a tab moves a session to a window of its own; closing that window brings it back. The browser pane stays in the main window.
- **Names.** A Claude Code chat session can start without a name, unless it opens in a new worktree: it takes one from the first message you send, its first line cut to 48 characters; slash commands do not count. Renaming it keeps your name.

## Chat

<p align="center"><img src=".github/readme/chat.jpg" alt="A Claude Code chat: the diff of an edit, a new test, the output of npm test and the final answer. On the right, the Side questions panel with a question and its answer." width="720"></p>

A Claude Code session opens as a chat unless you pick **Terminal** under Settings › Agents › Claude Code interface. The choice applies the next time a session starts: stop a session and resume it to move it from one to the other.

- **Conversation.** Text as it arrives, each tool call with its input and output, questions with their options. `Esc` stops the turn. When a session is reopened, the history is read from the end of its `.jsonl` log.
- **Permission requests** appear above the message box with the choices Claude Code proposes (keys `1`, `2`, `3`); you can refuse and say why.
- **File changes.** `Edit` and `Write` are shown as in the CLI: line numbers, removed lines in red and added lines in green, changed words marked, syntax highlighted by Shiki with the VS Code grammars. Changes longer than 400 lines are cut.
- **Subagents and workflows.** A line shows what each one is doing, with tool uses, tokens and duration; click it to read its steps. A workflow lists its agents by phase; **Details** opens its phases, agents, log and result.
- **Side chats.** `/btw` and a question opens a side chat about the conversation without interrupting it: Claude answers even while it works, without tools, and nothing enters the conversation. Keep as many as you like in the **Side chats** panel, each with its own thread: rename them, continue them later, delete them. Claude answers one question at a time, the others wait in a queue. Side chats stay with the session, also after you close AI Lab.
- **Attachments.** Drop images on the chat, paste them, or pick them with the paperclip: up to 10 per message, sent to Claude as images. PNG and JPEG files up to 3.5 MB and 2000 px go as they are; other formats and larger images are converted first. Any other file or folder is not uploaded: it is added to the message as an `@path` mention, and Claude Code reads it from disk.
- **Slash commands.** Typing `/` lists the commands Claude Code reports for the session, skills and plugins included: arrows to move, `Tab` to complete, `Enter` to run. What a command answers is shown in the conversation; an answer that is not Markdown, such as the one of `/config`, keeps its lines as printed. After `/clear` the session continues in the new conversation, and the previous one is listed in the tree like any conversation without a session.
- **Background commands.** A shell command Claude leaves running in the background is listed next to the message box: you can read its output while it runs and stop it without stopping anything else. It does not keep the session in the working state. **Background work** in the right bar lists background commands and subagents of every open session, with a dot while there are any.
- **MCP servers.** The status bar shows how many MCP servers are connected. Click it, or send `/mcp`, to see each server with its state, origin, tools, version and error, and to reconnect, enable or disable it; Claude Code keeps the choice for that folder.
- **Mode, model and effort.** The permission mode is changed from the message box, model and effort from the status bar, also while Claude is working. The model is kept the next times the session starts; mode and effort last until the session stops.
- **Status bar.** Model, effort, context in use, project and branch, session duration, account, and the usage limits Claude Code reports with their reset time.
- **Two views.** The essential view folds the steps of a turn into one line you can open, and ends the turn with its duration and the files Claude changed with its own tools, each with its diff; files changed by a shell command are not listed. The detailed view shows every step. Ctrl+O switches between them.
- **Appearance.** Settings › Chat appearance sets the text and code fonts, the size (80–150%) and the width of the conversation column (600–1600 px).

Limits: a message starting with `!` is not run as a shell command, it goes to Claude as text; commands that Claude Code reserves for its terminal interface, `/help` among them, answer that they are not available; a model set by typing `/model` is not kept at the next start; the mode without permission requests cannot be picked from the chat; `MultiEdit` changes have no line numbers and `NotebookEdit` is shown as raw data. For anything the chat lacks, switch the session to the terminal.

Claude Code does not show its workspace trust dialog in a chat, because it runs non-interactively (`-p`): the settings, hooks and MCP servers of the project folder load without that question. Open in chat only folders you trust, or start the session in the terminal the first time.

## Files and Git

<p align="center"><img src=".github/readme/file-git.jpg" alt="A file open in diff view, the Commit panel on the right and the Git history at the bottom." width="720"></p>

The Commit panel separates **This session** from the **Whole folder**. A session's changes are the files Claude Code touched with `Write`, `Edit`, `MultiEdit` or `NotebookEdit`. You can view each file as a diff, edit it, commit (also with push, or amending the last commit), fetch, pull (fast-forward only) and restore files. The branch menu, in the title bar and in the Commit panel, searches local and remote branches, checks one out, starts a session from it, fetches and pulls; uncommitted changes come along, and Git refuses the switch if it would overwrite them. A session that gets its own worktree can start from any local or remote branch. The history shows the branch graph and can be filtered to the commits made by the session. The lists of changed files, commits, worktrees and notes work with the arrow keys and have a context menu (right-click or `Shift+F10`); `Space` includes a file in the commit or leaves it out. `Ctrl+Shift+P` finds sessions, panels, project sections and Git commands.

## Report

<p align="center"><img src=".github/readme/report.jpg" alt="The Report panel next to a chat: tokens, equivalent cost by model, context window, tokens per turn and latest actions." width="720"></p>

For each Claude Code session AI Lab reads the `.jsonl` files in `~/.claude/projects` (or `CLAUDE_CONFIG_DIR`) incrementally and shows input and output tokens, cache reads and writes, the share of the context window in use, tokens per turn, the last five actions and subagent usage. For a session running in the chat, from the end of its first turn, the totals are the ones Claude Code reports, the same as `/usage`, with the equivalent cost at API rates, in total and by model. With a subscription that cost is not a charge. Subscription limits appear only in the status bar of the chat, where Claude Code itself reports them.

## Project home

<p align="center"><img src=".github/readme/progetto.jpg" alt="The Harness section of a project: its skills and the content of one of them." width="720"></p>

Each project has seven sections: Summary, Notes, Harness, Git, Worktrees, Activity and Settings. **Summary** lists its sessions with the state, the last line and the context in use. **Activity** shows turns, time and tokens of each session today and the tokens of the last seven days. **Harness** lists, read-only, what an agent loads in that folder and estimates the tokens it adds to the context at every start: for Claude Code instructions, skills, agents, commands, hooks, MCP servers, permissions and plugins; for Codex `AGENTS.md`, skills, prompts and MCP servers. Files in `.claude/rules` and files imported with `@` in `CLAUDE.md` are not read yet.

## Browser

<p align="center"><img src=".github/readme/browser.jpg" alt="A session with the browser pane open on a checkout page. Above the page, the agent asks to click Place order, with the buttons Allow and Block." width="720"></p>

The browser pane (`Ctrl+Shift+B`) has its own profile, separate from your system browser. AI Lab passes it to Claude Code as the MCP server `ailab-browser` with `--mcp-config`, in addition to the servers you already have: the agent can open tabs, read the page, click, fill in forms, take screenshots, run JavaScript and read console and network. You see everything it does and can take over. Only `http` and `https` addresses open.

Before a click, a key or typed text that would submit a form, delete something, pay, or touch credentials or an account, AI Lab asks you in the pane; no answer within 45 seconds counts as a refusal. Pages served by your own machine (`localhost`, `127.0.0.1`) are exempt. A click or a key of yours in the page pauses the agent, and so do the **Stop** button and `Esc` pressed twice: its actions are refused until you hand the browser back. **Actions** lists what the agent did, with the duration of each call and the time the model took between calls. A pointer in the page shows where the agent is acting; it is left out of the screenshots the agent receives.

With Claude Code 2.1.352 or later the session also gets the tool `browser_task`, which hands a goal of several steps to a second Claude Code process. AI Lab runs it on the Haiku model, with your Claude login and with the browser tools only. It starts the first time the session uses the browser and ends with the session or after ten idle minutes; stopping the agent ends the task in progress.

## Worktrees

<p align="center"><img src=".github/readme/worktree.jpg" alt="The Worktrees section: three working copies with branch, changes and sessions, and the details of the selected one." width="720"></p>

A new worktree is created in `<repository>.worktrees\<name>`, on the branch `ade/<name>` unless you name another one, from the project's base branch. A project can set a command to run in PowerShell in every new worktree, such as `npm ci`. Worktrees created outside AI Lab are listed too, each with its branch, changes and sessions.

## Notes

- **Project notes**, in the Notes section of a project, are Markdown files in `.ailab/note` in its main folder: they go into commits like any other file.
- **Session notes**, in the right bar, belong to the selected session. They are saved while you type, in `%APPDATA%\ade\note`, outside the project and Git, and deleted with the session.

## Extensions

An extension is a folder with a `package.json` manifest and a JavaScript file, in the style of a VS Code extension. It can add commands to the palette (`Ctrl+Shift+P`), put items in the status bar, show a message with buttons, let you pick from a filterable list and keep data of its own across restarts. The API is experimental and may change between minor versions until 1.0.

Extensions run in a separate process, so one that crashes or loops does not freeze AI Lab or the sessions. If that process stops, AI Lab restarts it, up to three times in three minutes; if it does not answer for 20 seconds, AI Lab restarts it too. It ends with AI Lab, also when AI Lab is ended by force. Like VS Code extensions, extensions run with your permissions: they can read and change your files, start programs and use the network. AI Lab asks you to confirm before an extension runs for the first time. Starting AI Lab with `ADE_SENZA_ESTENSIONI=1` runs no extension.

Settings › Extensions lists them with their state and log, turns them on and off, and loads one from a folder; **Reload extensions** restarts them after you change their code. Installed extensions are the subfolders of `%APPDATA%\ade\estensioni`; their data is kept in `%APPDATA%\ade\estensioni-dati`.

To write one, start from [`estensioni/modello`](estensioni/modello): `ailab.d.ts` has the types of the API. The manifest needs `name`, `publisher`, `version`, `engines.ailab` (the AI Lab versions it works with, such as `^0.6.0`) and `main`. `activationEvents` can be `onStartupFinished`, `*` or `onCommand:<command>`; the commands in `contributes.commands` appear in the palette and start the extension on their own, and their identifiers begin with the extension `name` and a dot. The code is CommonJS: `require('ailab')` returns the API, `exports.activate(context)` runs when the extension starts and `exports.deactivate()` when it stops. `console.log` and `context.log` write to the extension log.

Limits: extensions cannot yet add panels or editors, give tools to the agents or follow what sessions do; they are installed by copying a folder or loaded from one, with no catalog and no updates; `require('ailab')` does not work from an ES module.

## Language

The interface is available in English and Italian. By default it follows the Windows display language and falls back to English; Settings › Language overrides it, and the change applies without a restart. Texts live in `src/presentation/contracts/lingue/<language>/<area>.json` (i18next JSON v4). A new language is a new folder with the same files, and `tests/lingue` checks that it has the same keys and parameters as Italian.

## How it works

```mermaid
flowchart LR
    U[You] --> T[Terminal tab<br/>claude, codex, powershell]
    U --> C[Chat tab<br/>claude -p, stream-json]
    C -->|messages, tool calls,<br/>permission requests| H
    T -->|hooks: SessionStart, UserPromptSubmit,<br/>PreToolUse, PostToolUse, Notification, Stop| H[AI Lab<br/>session state]
    H --> N[Tree, tabs,<br/>Windows notification]
    L[Claude Code logs<br/>~/.claude/projects/*.jsonl] --> R[Report<br/>tokens, context, actions]
    G[Git CLI] --> F[Files, diffs,<br/>commit, history, worktrees]
    B[Browser pane] <-->|MCP server ailab-browser| T
```

In a terminal tab AI Lab starts the agent inside a pseudo-terminal (node-pty and ConPTY), so what you see is the agent's own interface with its own commands and shortcuts. For Claude Code it adds a settings file with `--settings` that registers six hooks; each hook sends one event to AI Lab over a named pipe, and the session moves between states. In a chat tab there is no terminal: AI Lab runs `claude -p --input-format stream-json --output-format stream-json --permission-prompt-tool stdio`, draws the conversation from the events Claude Code prints, and sends back your messages and your answers to its permission requests. Your `~/.claude/settings.json` is not touched. Usage numbers are read from the `.jsonl` logs Claude Code already writes, and Git operations run the `git` command you have installed.

## What AI Lab touches on your PC

- **Its own data** in `%APPDATA%\ade`: projects, sessions, preferences (SQLite), session notes as `.md` files, and the extensions you install with their data.
- **Per-session files** in `%TEMP%\ade`: the hook settings and MCP configuration passed to Claude Code.
- **Claude Code's logs**, read only, for the report and the chat history.
- **Your repositories**, through Git when you create a worktree, commit, switch branch, fetch, pull, push or restore a file, and directly when you save a file in the editor or write a project note (`.ailab/note`). In a chat AI Lab also reads the file Claude Code asks to change, to show the change with its line numbers, and the output file Claude Code writes for a background command.

AI Lab has no server, no account and no telemetry. It listens only on this machine, on named pipes and on a loopback port with a per-session token, for the hooks and the browser tools of its own sessions. Network traffic comes from the agents you run, from Git when you fetch, pull or push, from the pages opened in the browser pane, from the update check, which asks GitHub for the latest release of this repository, and from the extensions you turn on.

## FAQ

**Does it work with Codex?** Yes: a Codex session runs in its own terminal, and the Harness section shows what Codex loads in the project. AI Lab only knows whether a Codex process is alive; state, report, session changes and resuming a conversation exist for Claude Code only.

**Do sessions keep running when I close AI Lab?** No. There are no background processes: closing AI Lab ends the agents, after asking if some are still working. Reopening it brings them back.

**Does it change my Claude Code settings?** No. Hooks, options and the browser server are passed at startup with `--settings` and `--mcp-config`, from files outside your repository and outside `~/.claude`.

**How does it compare with Claude Desktop?** Claude Desktop is Anthropic's app for Claude, and it does things AI Lab doesn't: cloud and SSH sessions, scheduled tasks, macOS and Linux. AI Lab is for Windows, and for you if you also use Codex, want your own Claude Code CLI in a terminal, or want commits and token usage kept apart session by session.

**macOS or Linux?** Not yet. AI Lab runs on 64-bit Windows only.

**Why does SmartScreen warn me?** The installer is not code-signed yet.

**How does it update?** At startup and every four hours AI Lab looks for a newer release on GitHub and downloads it in the background. When it is ready, the status bar says so: **Restart and update** closes AI Lab, installs the new version and reopens it with the sessions that were open; otherwise it installs the next time you close AI Lab. **About AI Lab** in the menu shows the state and checks again on request. Versions up to 0.3.1 have no updater: install the next one by hand once.

## Development

```sh
npm test             # Vitest
npm run typecheck    # tsc -b
npm run pacchetto    # build and NSIS installer in dist/
```

An Electron app with a Svelte 5 interface; terminals use xterm.js and node-pty, data is stored with `node:sqlite`. The code is split into layers (`src/domain`, `src/application`, `src/infrastructure`, `src/presentation` for the main process and the extension process, `src/renderer` for the interface), checked by `tests/presidi`; error codes are listed in `ERROR_CODES.md`. Identifiers and comments are in Italian.

**Releases.** Pushing a tag `vX.Y.Z` on a commit of `master` runs `.github/workflows/release.yml`: it checks that the tag matches `package.json`, runs the type check and the tests, builds the installer on Windows and publishes the release with the installer, its `.blockmap` and `latest.yml`, the files the updater reads.

## License

GPL-3.0-or-later. See [LICENSE](LICENSE). © 2026 Roberto Ferro.

The bundled fonts, Inter and JetBrains Mono, are licensed under the SIL Open Font License 1.1 ([`src/renderer/caratteri`](src/renderer/caratteri)).

AI Lab is an independent project. Claude Code is a product of Anthropic, Codex of OpenAI. The video and the screenshots show sample projects and scripted conversations.
