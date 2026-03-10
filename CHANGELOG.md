# Changelog

All notable changes to RepoSync will be documented here.

## [1.0.0] - Initial Release

### Added
- Detects when the local branch is behind the upstream remote branch
- Notifies the developer with a VS Code warning message
- Shows commit count in the warning
- Warns additionally if there are uncommitted or staged changes
- Watches `.git/HEAD` for branch switch events
- Manual check via Command Palette: `RepoSync: Check Branch Status Now`
- Cross-platform support: Windows, macOS, Linux
- Graceful error handling (no crashes on fetch failure, no upstream, etc.)