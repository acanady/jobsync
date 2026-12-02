// Numeric semver compare. Pre-release/build suffixes are ignored: a release
// tagged v1.2.0-beta counts as 1.2.0.
function parseVersion(value: string): number[] | null {
  const core = value.trim().replace(/^v/i, "").split(/[-+]/)[0];
  if (!/^\d+(\.\d+)*$/.test(core)) return null;
  return core.split(".").map(Number);
}

/**
 * True when the fork's newest commit is later than this build — the code
 * running here is older than what `git pull` would fetch. An unknown build
 * time or commit date never reports an update.
 */
export function isCommitNewerThanBuild(
  commitDate: string | null | undefined,
  builtAt: string | null | undefined,
): boolean {
  if (!commitDate || !builtAt) return false;
  const commit = Date.parse(commitDate);
  const built = Date.parse(builtAt);
  if (Number.isNaN(commit) || Number.isNaN(built)) return false;
  return commit > built;
}

export function isNewerVersion(latest: string, current: string): boolean {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  if (!a || !b) return false;

  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) return diff > 0;
  }
  return false;
}
