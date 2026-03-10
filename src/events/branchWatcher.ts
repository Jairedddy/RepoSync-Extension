import * as vscode from "vscode";
import * as fs from "fs";
import * as path from "path";
import { GitService } from "../git/gitService";
import { Notifier } from "../notifications/notifier";

/**
 * BranchWatcher monitors the current Git branch and triggers a sync check
 * whenever it detects a branch change.
 *
 * Implementation strategy:
 * VS Code does not have a first-class "branch changed" event in its API
 * (outside of the Git extension's internal state, which we avoid depending on).
 * Instead, we watch the .git/HEAD file — Git updates this file whenever the
 * active branch changes (checkout, switch, rebase, etc.).
 *
 * This is the same approach used by many popular Git extensions.
 */
export class BranchWatcher {
  private fileWatcher: fs.FSWatcher | null = null;
  private lastBranch: string = "";
  private debounceTimer: NodeJS.Timeout | null = null;
  private readonly DEBOUNCE_MS = 1000;

  constructor(
    private readonly gitService: GitService,
    private readonly workspaceRoot: string
  ) {}

  /**
   * Starts watching .git/HEAD for changes.
   * Calls the provided callback whenever a branch change is detected.
   */
  start(onBranchChange: () => Promise<void>): vscode.Disposable {
    const headFilePath = path.join(this.workspaceRoot, ".git", "HEAD");

    try {
      this.fileWatcher = fs.watch(headFilePath, async (eventType) => {
        if (eventType === "change") {
          // Debounce: Git can write to HEAD multiple times in quick succession
          // during operations like rebase. Wait until it settles.
          if (this.debounceTimer) {
            clearTimeout(this.debounceTimer);
          }

          this.debounceTimer = setTimeout(async () => {
            const newBranch = await this.gitService.getCurrentBranch();

            if (newBranch !== this.lastBranch) {
              console.log(
                `[RepoSync] Branch changed: ${this.lastBranch} → ${newBranch}`
              );
              this.lastBranch = newBranch;
              await onBranchChange();
            }
          }, this.DEBOUNCE_MS);
        }
      });

      // Seed the initial branch name so first comparison works correctly
      this.gitService.getCurrentBranch().then((branch) => {
        this.lastBranch = branch;
      });

      console.log("[RepoSync] Branch watcher started.");
    } catch (err) {
      console.warn(
        `[RepoSync] Could not watch .git/HEAD: ${(err as Error).message}`
      );
    }

    // Return a disposable so the extension can clean up on deactivation
    return new vscode.Disposable(() => this.stop());
  }

  /**
   * Stops the file watcher and clears any pending debounce timers.
   */
  stop(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }

    if (this.fileWatcher) {
      this.fileWatcher.close();
      this.fileWatcher = null;
      console.log("[RepoSync] Branch watcher stopped.");
    }
  }
}