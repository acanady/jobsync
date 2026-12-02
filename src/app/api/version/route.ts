import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { APP_CONSTANTS } from "@/lib/constants";
import { isCommitNewerThanBuild } from "@/lib/version";
import { AppVersionInfo } from "@/models/version.model";
import packageJson from "../../../../package.json";
import { log } from "@/lib/telemetry";

const { UPDATE_REPO, UPDATE_BRANCH } = APP_CONSTANTS;
const BRANCH_URL = `https://api.github.com/repos/${UPDATE_REPO}/commits/${UPDATE_BRANCH}`;
const CHANGES_URL = `https://github.com/${UPDATE_REPO}/commits/${UPDATE_BRANCH}`;

// This fork ships no releases, so the check reads the newest commit on its
// branch. A self-hosted instance can be offline or rate-limited; that is not
// an error worth surfacing, so every failure degrades to "no update".
async function fetchLatestCommit() {
  const res = await fetch(BRANCH_URL, {
    headers: { Accept: "application/vnd.github+json" },
    next: { revalidate: APP_CONSTANTS.UPDATE_CHECK_REVALIDATE_SECONDS },
  });
  if (!res.ok) return null;

  const data = await res.json();
  const sha = data?.sha;
  const date = data?.commit?.committer?.date;
  return typeof sha === "string" && typeof date === "string"
    ? { sha: sha.slice(0, 7), date }
    : null;
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  let latest: Awaited<ReturnType<typeof fetchLatestCommit>> = null;
  try {
    latest = await fetchLatestCommit();
  } catch (error) {
    log.error("[Version] Update check failed", { error: String(error) });
  }

  const updateAvailable = isCommitNewerThanBuild(
    latest?.date,
    process.env.JOBSYNC_BUILT_AT,
  );

  const info: AppVersionInfo = {
    current: packageJson.version,
    latest: latest?.sha ?? null,
    updateAvailable,
    releaseUrl: updateAvailable ? CHANGES_URL : null,
  };

  return NextResponse.json(info, { status: 200 });
}
