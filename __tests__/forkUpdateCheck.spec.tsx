import { render, screen } from "@testing-library/react";
import { isCommitNewerThanBuild } from "@/lib/version";
import { APP_CONSTANTS } from "@/lib/constants";

const { auth } = vi.hoisted(() => ({ auth: vi.fn() }));
vi.mock("@/auth", () => ({ auth }));
vi.mock("@/lib/telemetry", () => ({ log: { error: vi.fn() } }));

import { GET } from "@/app/api/version/route";
import { SupportDialog } from "@/components/SupportDialog";

describe("isCommitNewerThanBuild", () => {
  const built = "2026-12-02T12:00:00.000Z";
  it("is true only for a commit after the build", () => {
    expect(isCommitNewerThanBuild("2026-12-02T12:00:01Z", built)).toBe(true);
    expect(isCommitNewerThanBuild("2026-12-02T12:00:00Z", built)).toBe(false);
    expect(isCommitNewerThanBuild("2026-12-01T09:00:00Z", built)).toBe(false);
  });
  it("never reports an update when either date is missing or invalid", () => {
    expect(isCommitNewerThanBuild(null, built)).toBe(false);
    expect(isCommitNewerThanBuild("2027-01-01T00:00:00Z", undefined)).toBe(false);
    expect(isCommitNewerThanBuild("soon", built)).toBe(false);
    expect(isCommitNewerThanBuild("2027-01-01T00:00:00Z", "?")).toBe(false);
  });
});

describe("GET /api/version", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("JOBSYNC_BUILT_AT", "2026-12-02T12:00:00.000Z");
    auth.mockResolvedValue({ user: { id: "user-1" } });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  const commit = (date: string) => ({
    ok: true,
    json: async () => ({
      sha: "abcdef1234567890",
      commit: { committer: { date } },
    }),
  });

  it("checks the fork's branch, never upstream's releases", async () => {
    fetchMock.mockResolvedValue(commit("2026-12-01T00:00:00Z"));
    await GET();
    const url = fetchMock.mock.calls[0][0] as string;
    expect(url).toBe(
      "https://api.github.com/repos/acanady/jobsync/commits/acanady-dev",
    );
    expect(url).not.toMatch(/gsync/i);
    expect(APP_CONSTANTS.UPDATE_REPO).toBe("acanady/jobsync");
  });

  it("reports newer fork code with a link to its commits", async () => {
    fetchMock.mockResolvedValue(commit("2026-12-03T00:00:00Z"));
    const body = await (await GET()).json();
    expect(body).toMatchObject({
      latest: "abcdef1",
      updateAvailable: true,
      releaseUrl: "https://github.com/acanady/jobsync/commits/acanady-dev",
    });
  });

  it("reports nothing when this build already has the newest commit", async () => {
    fetchMock.mockResolvedValue(commit("2026-12-01T00:00:00Z"));
    const body = await (await GET()).json();
    expect(body.updateAvailable).toBe(false);
    expect(body.releaseUrl).toBeNull();
  });

  it("degrades to no update when GitHub fails or is unreachable", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, json: async () => ({}) });
    expect((await (await GET()).json()).updateAvailable).toBe(false);
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    expect((await (await GET()).json()).updateAvailable).toBe(false);
  });

  it("requires a session", async () => {
    auth.mockResolvedValue(null);
    expect((await GET()).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("SupportDialog update notice", () => {
  it("links the fork's commits and gives the fork's update commands", () => {
    render(
      <SupportDialog
        open
        onOpenChange={vi.fn()}
        version={{
          current: "1.1.22",
          latest: "abcdef1",
          updateAvailable: true,
          releaseUrl: "https://github.com/acanady/jobsync/commits/acanady-dev",
        }}
      />,
    );
    expect(
      screen.getByRole("link", { name: /Newer code \(abcdef1\)/ }),
    ).toHaveAttribute("href", "https://github.com/acanady/jobsync/commits/acanady-dev");
    expect(screen.getByText("docker compose up -d --build")).toBeInTheDocument();
    expect(screen.getByText(/upstream's deploy scripts/)).toBeInTheDocument();
  });

  it("shows no notice without an update", () => {
    render(
      <SupportDialog
        open
        onOpenChange={vi.fn()}
        version={{ current: "1.1.22", latest: "abcdef1", updateAvailable: false, releaseUrl: null }}
      />,
    );
    expect(screen.queryByText(/Newer code/)).toBeNull();
  });
});
