# AI Lab

AI Lab is a Windows desktop app that keeps Claude Code, Codex and PowerShell sessions in one window. Each session is a terminal and belongs to a project, which is a Git repository with its worktrees. For Claude Code sessions it shows the state (working, waiting for an answer, turn finished) and token usage.

![The AI Lab window: the project tree with its sessions on the left, a session's terminal in the centre.](.github/readme/hero.jpg)

The screenshots show the real app on sample projects; the terminal output follows a script.

## Installation

1. Download `AI-Lab-Setup-<version>.exe` from the [releases page](https://github.com/RobyFerro/AI-Lab/releases/latest).
2. Run it. The installer is not signed: if Windows SmartScreen blocks it, choose "More info", then "Run anyway".
3. Open AI Lab, add a project folder (`Ctrl+Shift+O`) and create a session.

Requirements:

- 64-bit Windows.
- Claude Code on the `PATH`. If it is installed elsewhere, set its path under Settings › Agents › Programs.
- Node.js on the `PATH`. Claude Code reports its state to AI Lab through hooks that run a script with `node`: without it, a Claude Code session does not start.
- Git on the `PATH`.
- Codex is optional.

AI Lab stores projects, sessions and preferences in `%APPDATA%\ade`.

## Features

### Sessions

A session runs `claude`, `codex` or `powershell.exe` in a terminal, in the project folder or in one of its worktrees. Up to four sessions can be shown side by side (`Ctrl+\`).

The state of a Claude Code session comes from its hooks (`SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `Notification`, `Stop`). AI Lab adds them at startup through a file passed to `--settings`, which lives outside the repository and leaves `~/.claude/settings.json` untouched. A session stopped on a permission prompt or a question is marked "Waiting for you"; if the window is not in the foreground a Windows notification is shown, and clicking it opens that session.

Closing AI Lab ends the processes. On the next launch the tabs come back and the sessions that were running are restarted; Claude Code sessions resume their conversation with `--resume`. The tree also lists Claude Code conversations started from another terminal in the project's folders, and they can be resumed from there.

Claude Code environment variables (for example `MCP_TIMEOUT` or `BASH_DEFAULT_TIMEOUT_MS`) can be set at three levels: AI Lab, project, session. The most specific level wins.

### Report

For each Claude Code session: input and output tokens, cache reads and writes, share of the context window in use, tokens per turn, the last five actions and subagent usage. The numbers are read from the `.jsonl` files Claude Code writes in `~/.claude/projects` (or in `CLAUDE_CONFIG_DIR`). Cost and subscription limits are not shown.

![The Report panel next to the terminal: tokens, context window, tokens per turn and latest actions.](.github/readme/report.jpg)

### Files and Git

The Commit panel separates the session's changes from those of the whole folder. The session's changes are the files Claude Code touched with `Write`, `Edit`, `MultiEdit` or `NotebookEdit`. Each file can be viewed as a diff and edited in a built-in editor. The same panel handles commit (optionally with push, or amending the last one), pull, and restoring a file. The history shows the branch graph and can be filtered to the commits made by the session.

![A file open in diff view, the Commit panel on the right and the Git history at the bottom.](.github/readme/file-git.jpg)

### Project

A project page has six sections: Summary, Harness, Git, Worktrees, Activity and Settings. Harness lists, read-only, what an agent loads in that folder and estimates the tokens it adds to the context at each start. For Claude Code that is instructions, skills, agents, commands, hooks, MCP servers, permissions and plugins; for Codex, `AGENTS.md`, skills, prompts and MCP servers.

![The Harness section of a project: its skills and the content of one of them.](.github/readme/progetto.jpg)

### Worktrees

A new worktree is created in `<repository>.worktrees\<name>`, on the branch `ade/<name>` unless you give another one, starting from the project's base branch. In the project settings you can set a command to run in PowerShell in every new worktree, for example `npm install`. The section also lists worktrees created outside AI Lab, each with its branch, changes and sessions.

![The Worktree section: four working copies with branch, changes and sessions.](.github/readme/worktree.jpg)

### Language

The interface is available in English and Italian. By default it follows the Windows display language, falling back to English; Settings › Language overrides it, and the change applies without a restart. Texts live in `src/presentation/contracts/lingue/<language>/<area>.json` (i18next JSON v4): a new language is a new folder with the same files, and `tests/lingue` checks that every language has the same keys and parameters as Italian.

### Browser

A browser panel opens next to the terminal (`Ctrl+Shift+B`), with its own profile, separate from the system browser. AI Lab passes it to Claude Code as the MCP server `ailab-browser` (with `--mcp-config`, in addition to the servers already configured): the agent can open tabs, read the page, click, fill in forms, take screenshots, run JavaScript and read console and network. Only `http` and `https` addresses are opened.

## Limitations

- There is no auto-update: a new version installs over the previous one.
- State, report and session changes exist only for Claude Code. For a Codex session AI Lab only knows whether the process is alive. A PowerShell session is a terminal with no report.
- Files an agent changes through a shell command are not counted among the session's changes: they appear under "Whole folder".

## Development

```sh
git clone https://github.com/RobyFerro/AI-Lab.git
cd AI-Lab
npm install
npm run dev
```

- `npm test`: tests with Vitest.
- `npm run typecheck`: type check with `tsc -b`.
- `npm run pacchetto`: build and NSIS installer in `dist/`.

It is an Electron app with a Svelte 5 interface. Terminals use xterm.js and node-pty; data is stored in SQLite (`node:sqlite`). The code is split into layers: `src/domain`, `src/application`, `src/infrastructure`, `src/presentation` (main process) and `src/renderer` (interface). Architecture checks are in `tests/presidi`, error codes in `ERROR_CODES.md`. Identifiers and comments in the code are in Italian.

## License

[GPL-3.0-or-later](LICENSE). © 2026 Roberto Ferro.

AI Lab is an independent project: Claude Code is a product of Anthropic, Codex of OpenAI.
