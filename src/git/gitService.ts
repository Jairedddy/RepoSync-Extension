import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

export interface GitCommandResult {
  stdout: string;
  stderr: string;
}

export interface SyncStatus {
  behind: number;
  ahead: number;
  hasUncommittedChanges: boolean;
  hasStagedChanges: boolean;
  upstreamBranch: string | null;
  currentBranch: string | null;
}

/**
 * GitService is the single layer responsible for executing all Git CLI commands.
 * It does NOT parse results — that is delegated to GitParser.
 * It handles errors gracefully so callers never crash from Git failures.
 */
export class GitService {
  constructor(private readonly workspaceRoot: string) {}

  /**
   * Runs `git fetch` to update remote tracking refs.
   * This is non-destructive and does not modify the working tree.
   */
  async fetch(): Promise<void> {
    try {
      await this.run("git fetch --quiet");
    } catch (err) {
      // Fetch failures (e.g. no internet) are non-fatal.
      // We will still attempt to check local vs cached remote state.
      console.warn(`[RepoSync] git fetch failed: ${(err as Error).message}`);
    }
  }

  /**
   * Returns the short-format status output including branch tracking info.
   * Example output: ## main...origin/main [behind 3]
   */
  async getStatus(): Promise<string> {
    const result = await this.run("git status -sb");
    return result.stdout.trim();
  }

  /**
   * Returns left-right commit counts between HEAD and upstream.
   * Output format: "<ahead>\t<behind>"
   * Example: "0\t3" means local is 0 ahead, 3 behind upstream.
   */
  async getRevList(): Promise<string> {
    const result = await this.run(
      "git rev-list --left-right --count HEAD...@{upstream}"
    );
    return result.stdout.trim();
  }

  /**
   * Returns the name of the current branch.
   * Falls back to empty string on detached HEAD or error.
   */
  async getCurrentBranch(): Promise<string> {
    try {
      const result = await this.run("git rev-parse --abbrev-ref HEAD");
      return result.stdout.trim();
    } catch {
      return "";
    }
  }

  /**
   * Returns the upstream tracking branch for the current branch.
   * Example: "origin/main"
   */
  async getUpstreamBranch(): Promise<string | null> {
    try {
      const result = await this.run(
        "git rev-parse --abbrev-ref --symbolic-full-name @{upstream}"
      );
      return result.stdout.trim() || null;
    } catch {
      return null;
    }
  }

  /**
   * Checks whether the working tree has uncommitted (unstaged) changes.
   */
  async hasUnstagedChanges(): Promise<boolean> {
    try {
      const result = await this.run("git diff --quiet");
      // Exit code 0 = no changes; non-zero = has changes (caught in catch)
      return false;
    } catch {
      return true;
    }
  }

  /**
   * Checks whether there are staged changes ready to commit.
   */
  async hasStagedChanges(): Promise<boolean> {
    try {
      await this.run("git diff --cached --quiet");
      return false;
    } catch {
      return true;
    }
  }

  /**
   * Assembles the full SyncStatus by running all relevant Git checks.
   * This is the primary method callers should use.
   */
  async getSyncStatus(): Promise<SyncStatus | null> {
    try {
      await this.fetch();

      const upstream = await this.getUpstreamBranch();
      const currentBranch = await this.getCurrentBranch();

      // If there is no upstream configured, we cannot check sync status.
      if (!upstream) {
        console.log(
          "[RepoSync] No upstream branch configured. Skipping check."
        );
        return null;
      }

      const revListOutput = await this.getRevList();
      const parsed = this.parseRevList(revListOutput);

      if (!parsed) {
        console.warn("[RepoSync] Could not parse rev-list output.");
        return null;
      }

      const hasUnstaged = await this.hasUnstagedChanges();
      const hasStaged = await this.hasStagedChanges();

      return {
        ahead: parsed.ahead,
        behind: parsed.behind,
        hasUncommittedChanges: hasUnstaged,
        hasStagedChanges: hasStaged,
        upstreamBranch: upstream,
        currentBranch: currentBranch,
      };
    } catch (err) {
      console.error(
        `[RepoSync] getSyncStatus failed: ${(err as Error).message}`
      );
      return null;
    }
  }

  /**
   * Parses "ahead\tbehind" output from git rev-list.
   */
  private parseRevList(
    output: string
  ): { ahead: number; behind: number } | null {
    const parts = output.split(/\s+/);
    if (parts.length < 2) {
      return null;
    }
    const ahead = parseInt(parts[0], 10);
    const behind = parseInt(parts[1], 10);
    if (isNaN(ahead) || isNaN(behind)) {
      return null;
    }
    return { ahead, behind };
  }

  /**
   * Internal command runner. Executes in the workspace root directory.
   * Throws on non-zero exit codes so callers can handle failures.
   */
  private async run(command: string): Promise<GitCommandResult> {
    return execAsync(command, {
      cwd: this.workspaceRoot,
      // Prevent Git from opening interactive prompts (e.g. password dialogs)
      env: {
        ...process.env,
        GIT_TERMINAL_PROMPT: "0",
        GIT_ASKPASS: "echo",
      },
    });
  }
}