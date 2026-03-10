import * as vscode from "vscode";
import { RepoDetector } from "./repo/repoDetector";
import { GitService } from "./git/gitService";
import { Notifier } from "./notifications/notifier";
import { BranchWatcher } from "./events/branchWatcher";

/**
 * Extension entry point.
 *
 * Activation is gated by `workspaceContains:.git` in package.json,
 * so this function only runs when VS Code has confirmed a .git folder exists.
 *
 * Lifecycle:
 * 1. Detect workspace root
 * 2. Confirm it is a Git repo (safety check)
 * 3. Run initial sync check
 * 4. Start branch watcher for ongoing checks
 * 5. Register manual check command
 */
export async function activate(
  context: vscode.ExtensionContext
): Promise<void> {
  console.log("[RepoSync] Activating...");

  const workspaceFolders = vscode.workspace.workspaceFolders;

  if (!workspaceFolders || workspaceFolders.length === 0) {
    console.log("[RepoSync] No workspace folders found. Extension dormant.");
    return;
  }

  // V1: Single workspace folder only
  const folderPaths = workspaceFolders.map((f) => f.uri.fsPath);
  const gitRoot = RepoDetector.findGitRoot(folderPaths);

  if (!gitRoot) {
    console.log("[RepoSync] No Git repository found in workspace. Dormant.");
    return;
  }

  console.log(`[RepoSync] Git repository detected at: ${gitRoot}`);

  const gitService = new GitService(gitRoot);
  const branchWatcher = new BranchWatcher(gitService, gitRoot);

  /**
   * Core check function — fetches remote state and notifies if behind.
   */
  const runSyncCheck = async (): Promise<void> => {
    console.log("[RepoSync] Running sync check...");

    const status = await gitService.getSyncStatus();

    if (!status) {
      // Null means we couldn't determine status (no upstream, fetch failed, etc.)
      // Fail silently — do not nag the user for things outside their control.
      return;
    }

    if (status.behind > 0) {
      Notifier.showBehindWarning(status);
    } else {
      console.log("[RepoSync] Branch is up to date. No notification needed.");
    }
  };

  // Run the check on extension activation (i.e., when VS Code opens)
  await runSyncCheck();

  // Watch for branch changes and re-check on every switch
  const watcherDisposable = branchWatcher.start(runSyncCheck);
  context.subscriptions.push(watcherDisposable);

  // Register a manual check command accessible via the Command Palette
  const manualCheckCommand = vscode.commands.registerCommand(
    "reposync.checkNow",
    async () => {
      vscode.window.showInformationMessage("RepoSync: Checking branch status...");
      await runSyncCheck();
    }
  );
  context.subscriptions.push(manualCheckCommand);

  // Re-run check when a new workspace folder is opened (handles multi-folder edge cases)
  const workspaceChangeDisposable = vscode.workspace.onDidChangeWorkspaceFolders(
    async () => {
      await runSyncCheck();
    }
  );
  context.subscriptions.push(workspaceChangeDisposable);

  console.log("[RepoSync] Fully activated.");
}

/**
 * Called when the extension is deactivated (VS Code closes, extension disabled, etc.)
 * Disposables registered in context.subscriptions are cleaned up automatically.
 */
export function deactivate(): void {
  console.log("[RepoSync] Deactivated.");
}