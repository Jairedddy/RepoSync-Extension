# RepoSync

**Warns you when your local branch is behind the remote upstream — before you start coding.**

RepoSync is a lightweight VS Code extension that automatically checks whether your current Git branch is behind its upstream remote. It notifies you the moment you open a project, switch branches, or trigger a manual check — so you never accidentally start work on a stale branch.

## Features

- **Automatic sync check on startup** — runs a `git fetch` and compares your branch the instant VS Code opens a Git repository.
- **Branch switch detection** — watches `.git/HEAD` for changes and re-checks whenever you switch branches.
- **Commit count in warnings** — tells you exactly how many commits you're behind (e.g., *"3 commits behind origin/main"*).
- **Uncommitted change awareness** — warns you if pulling might cause conflicts due to staged or unstaged changes.
- **Manual check via Command Palette** — run `RepoSync: Check Branch Status Now` at any time.
- **Non-intrusive** — silent when your branch is up to date. No buttons, no modals, just a warning notification when it matters.
- **Graceful error handling** — network failures, missing upstreams, and detached HEADs are handled silently without crashing or nagging.
- **Cross-platform** — works on Windows, macOS, and Linux.

## Installation

### From the VS Code Marketplace

Search for **RepoSync** in the Extensions sidebar (`Ctrl+Shift+X` / `Cmd+Shift+X`) and click **Install**.

### From VSIX

```bash
code --install-extension reposync-1.0.0.vsix
```

## Usage

Once installed, RepoSync activates automatically in any workspace that contains a `.git` directory. No configuration is required.

### Automatic checks

RepoSync runs a sync check:

1. When VS Code opens a Git repository
2. When you switch branches (checkout, switch, rebase)
3. When workspace folders change

### Manual check

Open the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`) and run:

```
RepoSync: Check Branch Status Now
```

### Notification examples

| Scenario | Notification |
|---|---|
| Branch is behind | *"Your branch is 3 commits behind origin/main. Run 'git pull' before starting work."* |
| Behind with uncommitted changes | *"Your branch is 2 commits behind origin/main. You also have uncommitted changes. Pulling may cause conflicts."* |
| Up to date | No notification (silent) |

## Requirements

- **VS Code** 1.80.0 or later
- **Git** installed and available on your system `PATH`
- A repository with a configured upstream tracking branch (`git push -u origin <branch>`)

## How It Works

RepoSync follows a simple lifecycle:

1. **Detect** — checks that the workspace contains a `.git` directory
2. **Fetch** — runs `git fetch --quiet` to update remote tracking refs (non-destructive)
3. **Compare** — uses `git rev-list --left-right --count` to determine ahead/behind counts
4. **Notify** — displays a VS Code warning if the branch is behind, with context about local changes

Branch switches are detected by watching the `.git/HEAD` file with `fs.watch`, the same approach used by many popular Git extensions.

## Project Structure

```
src/
├── extension.ts                 # Extension entry point and lifecycle
├── git/
│   ├── gitService.ts            # Git CLI command execution
│   └── gitParser.ts             # Stateless parsing of Git output
├── repo/
│   └── repoDetector.ts          # Git repository detection
├── notifications/
│   └── notifier.ts              # VS Code notification formatting
└── events/
    └── branchWatcher.ts         # .git/HEAD file watcher
```

## Development

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- [npm](https://www.npmjs.com/)

### Setup

```bash
git clone https://github.com/your-username/reposync.git
cd reposync
npm install
```

### Build

```bash
npm run compile
```

### Watch mode

```bash
npm run watch
```

### Run tests

```bash
npm test
```

### Lint

```bash
npm run lint
```

### Package

```bash
npm run package
```

This produces a `.vsix` file you can install locally or distribute.

### Debug in VS Code

1. Open the project in VS Code
2. Press `F5` to launch the Extension Development Host
3. Open a Git repository in the new window
4. Check the **Output** panel (`RepoSync` channel) for logs

## Contributing

Contributions are welcome. Please open an issue first to discuss proposed changes.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/my-feature`)
3. Commit your changes
4. Push to the branch (`git push origin feature/my-feature`)
5. Open a Pull Request

## License

This project is licensed under the [MIT License](LICENSE).
