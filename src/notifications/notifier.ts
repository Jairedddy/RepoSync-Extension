import * as vscode from "vscode";
import { SyncStatus } from "../git/gitService";

/**
 * Notifier is responsible for formatting and displaying all user-facing
 * VS Code notifications. It has no Git logic — it only knows about
 * how to present information to the user.
 */
export class Notifier {
  /**
   * Shows a warning notification when the branch is behind remote.
   * Includes uncommitted change warnings if relevant.
   *
   * Does NOT run git pull. Does NOT require user interaction to dismiss.
   */
  static showBehindWarning(status: SyncStatus): void {
    const lines: string[] = [];

    // Primary message
    lines.push(
      `RepoSync: Your branch is ${status.behind} commit${status.behind !== 1 ? "s" : ""} behind ${status.upstreamBranch}.`
    );

    // Additional context for uncommitted work
    if (status.hasStagedChanges && status.hasUncommittedChanges) {
      lines.push("You have staged and unstaged changes.");
      lines.push("Pulling may cause conflicts.");
    } else if (status.hasStagedChanges) {
      lines.push("You have staged changes.");
      lines.push("Pulling may cause conflicts.");
    } else if (status.hasUncommittedChanges) {
      lines.push("You also have uncommitted changes.");
      lines.push("Pulling may cause conflicts.");
    } else {
      lines.push("Run 'git pull' before starting work.");
    }

    const message = lines.join(" ");

    // showWarningMessage with no buttons — purely informational.
    // The user does not need to click anything.
    vscode.window.showWarningMessage(message);
  }

  /**
   * Shows a subtle info message when the repo is fully up to date.
   * This is intentionally silent in most cases — only call if needed for debugging.
   */
  static showUpToDate(upstreamBranch: string): void {
    vscode.window.showInformationMessage(
      `RepoSync: Your branch is up to date with ${upstreamBranch}.`
    );
  }

  /**
   * Shows an error message when the Git check fails unexpectedly.
   * This is a last resort — most errors should be swallowed silently.
   */
  static showError(message: string): void {
    vscode.window.showErrorMessage(`RepoSync: ${message}`);
  }

  /**
   * Shows a message when no upstream is configured.
   * Only used for manual check triggers, not automatic checks.
   */
  static showNoUpstream(branchName: string | null): void {
    const branch = branchName || "current branch";
    vscode.window.showInformationMessage(
      `RepoSync: No upstream configured for '${branch}'. Set one with 'git push -u origin <branch>'.`
    );
  }
}