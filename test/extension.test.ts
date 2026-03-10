import * as assert from "assert";
import * as path from "path";
import * as os from "os";
import * as fs from "fs";
import { parseRevList, parseStatusBranchLine, isBehindRemote, isAheadOfRemote } from "../src/git/gitParser";
import { RepoDetector } from "../src/repo/repoDetector";

// ---------------------------------------------------------------------------
// GitParser tests
// ---------------------------------------------------------------------------

describe("GitParser - parseRevList", () => {
  it("parses standard tab-separated output", () => {
    const result = parseRevList("0\t3");
    assert.ok(result);
    assert.strictEqual(result!.ahead, 0);
    assert.strictEqual(result!.behind, 3);
  });

  it("parses space-separated output", () => {
    const result = parseRevList("2 5");
    assert.ok(result);
    assert.strictEqual(result!.ahead, 2);
    assert.strictEqual(result!.behind, 5);
  });

  it("parses when ahead and behind are both zero", () => {
    const result = parseRevList("0\t0");
    assert.ok(result);
    assert.strictEqual(result!.ahead, 0);
    assert.strictEqual(result!.behind, 0);
  });

  it("returns null for empty string", () => {
    assert.strictEqual(parseRevList(""), null);
  });

  it("returns null for malformed input (single value)", () => {
    assert.strictEqual(parseRevList("3"), null);
  });

  it("returns null for non-numeric input", () => {
    assert.strictEqual(parseRevList("abc\tdef"), null);
  });

  it("handles whitespace-padded output", () => {
    const result = parseRevList("  1\t4  ");
    assert.ok(result);
    assert.strictEqual(result!.ahead, 1);
    assert.strictEqual(result!.behind, 4);
  });
});

describe("GitParser - parseStatusBranchLine", () => {
  it("parses branch with behind count", () => {
    const result = parseStatusBranchLine("## main...origin/main [behind 3]");
    assert.ok(result);
    assert.strictEqual(result!.localBranch, "main");
    assert.strictEqual(result!.remoteBranch, "origin/main");
    assert.strictEqual(result!.behind, 3);
    assert.strictEqual(result!.ahead, 0);
  });

  it("parses branch with ahead count", () => {
    const result = parseStatusBranchLine("## feature/login...origin/feature/login [ahead 2]");
    assert.ok(result);
    assert.strictEqual(result!.localBranch, "feature/login");
    assert.strictEqual(result!.ahead, 2);
    assert.strictEqual(result!.behind, 0);
  });

  it("parses branch with both ahead and behind", () => {
    const result = parseStatusBranchLine("## dev...origin/dev [ahead 1, behind 2]");
    assert.ok(result);
    assert.strictEqual(result!.ahead, 1);
    assert.strictEqual(result!.behind, 2);
  });

  it("parses branch with no divergence", () => {
    const result = parseStatusBranchLine("## main...origin/main");
    assert.ok(result);
    assert.strictEqual(result!.ahead, 0);
    assert.strictEqual(result!.behind, 0);
  });

  it("parses branch with no upstream", () => {
    const result = parseStatusBranchLine("## main");
    assert.ok(result);
    assert.strictEqual(result!.localBranch, "main");
    assert.strictEqual(result!.remoteBranch, null);
  });

  it("returns null for non-branch lines", () => {
    assert.strictEqual(parseStatusBranchLine(" M src/index.ts"), null);
    assert.strictEqual(parseStatusBranchLine(""), null);
  });
});

describe("GitParser - isBehindRemote / isAheadOfRemote", () => {
  it("identifies behind correctly", () => {
    assert.strictEqual(isBehindRemote({ ahead: 0, behind: 3 }), true);
    assert.strictEqual(isBehindRemote({ ahead: 0, behind: 0 }), false);
  });

  it("identifies ahead correctly", () => {
    assert.strictEqual(isAheadOfRemote({ ahead: 2, behind: 0 }), true);
    assert.strictEqual(isAheadOfRemote({ ahead: 0, behind: 0 }), false);
  });
});

// ---------------------------------------------------------------------------
// RepoDetector tests
// ---------------------------------------------------------------------------

describe("RepoDetector - isGitRepository", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "reposync-test-"));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("returns true when .git directory exists", () => {
    fs.mkdirSync(path.join(tmpDir, ".git"));
    assert.strictEqual(RepoDetector.isGitRepository(tmpDir), true);
  });

  it("returns true when .git file exists (worktree)", () => {
    fs.writeFileSync(path.join(tmpDir, ".git"), "gitdir: ../.git/worktrees/branch");
    assert.strictEqual(RepoDetector.isGitRepository(tmpDir), true);
  });

  it("returns false when .git does not exist", () => {
    assert.strictEqual(RepoDetector.isGitRepository(tmpDir), false);
  });

  it("returns false for empty path", () => {
    assert.strictEqual(RepoDetector.isGitRepository(""), false);
  });
});

describe("RepoDetector - findGitRoot", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "reposync-root-test-"));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("returns the first path that is a git repo", () => {
    const nonRepo = path.join(tmpDir, "non-repo");
    const repo = path.join(tmpDir, "repo");
    fs.mkdirSync(nonRepo);
    fs.mkdirSync(repo);
    fs.mkdirSync(path.join(repo, ".git"));

    const result = RepoDetector.findGitRoot([nonRepo, repo]);
    assert.strictEqual(result, repo);
  });

  it("returns null when no paths are git repos", () => {
    const dir1 = path.join(tmpDir, "a");
    const dir2 = path.join(tmpDir, "b");
    fs.mkdirSync(dir1);
    fs.mkdirSync(dir2);

    assert.strictEqual(RepoDetector.findGitRoot([dir1, dir2]), null);
  });

  it("returns null for an empty array", () => {
    assert.strictEqual(RepoDetector.findGitRoot([]), null);
  });
});