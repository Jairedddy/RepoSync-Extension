/**
 * GitParser is a pure utility module for parsing raw Git command output strings.
 * All functions here are stateless and side-effect free — easy to unit test.
 */

export interface RevListResult {
  ahead: number;
  behind: number;
}

export interface StatusBranchInfo {
  localBranch: string | null;
  remoteBranch: string | null;
  behind: number;
  ahead: number;
}

/**
 * Parses the output of `git rev-list --left-right --count HEAD...@{upstream}`.
 *
 * Expected format: "0\t3"
 * Left side = ahead (local commits not on remote)
 * Right side = behind (remote commits not on local)
 *
 * Returns null if the format is unexpected.
 */
export function parseRevList(output: string): RevListResult | null {
  if (!output || typeof output !== "string") {
    return null;
  }

  const trimmed = output.trim();
  // Accept both tab-separated and space-separated output
  const parts = trimmed.split(/[\t ]+/);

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
 * Parses the first line of `git status -sb` output.
 *
 * Example inputs:
 *   "## main...origin/main [behind 3]"
 *   "## main...origin/main [ahead 1, behind 2]"
 *   "## main...origin/main"
 *   "## HEAD (no branch)"
 *
 * Returns branch info with parsed ahead/behind counts.
 */
export function parseStatusBranchLine(line: string): StatusBranchInfo | null {
  if (!line || !line.startsWith("##")) {
    return null;
  }

  // Strip the "## " prefix
  const content = line.slice(3).trim();

  // Extract the branch and tracking parts
  const branchSeparatorIndex = content.indexOf("...");

  if (branchSeparatorIndex === -1) {
    // No upstream configured
    return {
      localBranch: content.split(" ")[0] || null,
      remoteBranch: null,
      ahead: 0,
      behind: 0,
    };
  }

  const localBranch = content.slice(0, branchSeparatorIndex);
  const rest = content.slice(branchSeparatorIndex + 3);

  // Remote branch may be followed by " [ahead X, behind Y]" or " [behind Y]" etc.
  const bracketStart = rest.indexOf("[");
  const remoteBranch =
    bracketStart === -1 ? rest.trim() : rest.slice(0, bracketStart).trim();

  let ahead = 0;
  let behind = 0;

  if (bracketStart !== -1) {
    const bracketContent = rest.slice(bracketStart + 1, rest.indexOf("]"));

    const aheadMatch = bracketContent.match(/ahead (\d+)/);
    const behindMatch = bracketContent.match(/behind (\d+)/);

    if (aheadMatch) {
      ahead = parseInt(aheadMatch[1], 10);
    }
    if (behindMatch) {
      behind = parseInt(behindMatch[1], 10);
    }
  }

  return {
    localBranch: localBranch || null,
    remoteBranch: remoteBranch || null,
    ahead,
    behind,
  };
}

/**
 * Returns true if the given rev-list result means the branch is behind remote.
 */
export function isBehindRemote(result: RevListResult): boolean {
  return result.behind > 0;
}

/**
 * Returns true if there are local commits not yet pushed.
 */
export function isAheadOfRemote(result: RevListResult): boolean {
  return result.ahead > 0;
}