import * as fs from "fs";
import * as path from "path";

/**
 * RepoDetector determines whether a given folder is a Git repository.
 *
 * Detection strategy:
 * 1. Check for a `.git` directory or file at the workspace root.
 *    A `.git` file (rather than directory) is used in Git worktrees.
 *
 * This check is intentionally synchronous and cheap — it runs before
 * we bother spawning any Git processes.
 */
export class RepoDetector {
  /**
   * Returns true if the given folder path contains a .git entry.
   * Works for both normal repos (.git directory) and worktrees (.git file).
   */
  static isGitRepository(folderPath: string): boolean {
    if (!folderPath) {
      return false;
    }

    try {
      const gitPath = path.join(folderPath, ".git");
      return fs.existsSync(gitPath);
    } catch (err) {
      // Filesystem errors (permissions, etc.) should not crash the extension
      console.warn(
        `[RepoSync] RepoDetector.isGitRepository error: ${(err as Error).message}`
      );
      return false;
    }
  }

  /**
   * Returns the first workspace folder path that is a Git repo, or null.
   * In V1 we only support single-folder workspaces, but this future-proofs
   * the detection logic by iterating instead of blindly taking index 0.
   */
  static findGitRoot(folderPaths: string[]): string | null {
    for (const folderPath of folderPaths) {
      if (RepoDetector.isGitRepository(folderPath)) {
        return folderPath;
      }
    }
    return null;
  }
}