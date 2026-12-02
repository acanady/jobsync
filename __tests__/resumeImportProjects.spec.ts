import { resolveImportCard } from "@/actions/resumeImport.actions";
import {
  ImportProjectSchema,
  ResumeImportSchema,
} from "@/models/resumeImport.schema";
import {
  buildPendingCards,
  filterUnrecognizedSections,
} from "@/components/profile/resume-container/pendingCards";
import { RESUME_IMPORT_SYSTEM_PROMPT } from "@/lib/ai/prompts/resume-import/system";
import { SectionType } from "@/models/profile.model";
import { getCurrentUser } from "@/utils/user.utils";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

vi.mock("@prisma/client", () => {
  const mPrismaClient = {
    resume: { findUnique: vi.fn() },
    resumeSection: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
  };
  return {
    PrismaClient: vi.fn(function () {
      return mPrismaClient;
    }),
  };
});
vi.mock("@/utils/user.utils", () => ({ getCurrentUser: vi.fn() }));

describe("ImportProjectSchema", () => {
  it("accepts a full project", () => {
    const r = ImportProjectSchema.parse({
      name: "JobSync",
      role: "Lead",
      url: "github.com/me/jobsync",
      technologies: "Next.js, Prisma",
      startDate: "2024",
      endDate: "Present",
      description: "• Built it",
    });
    expect(r.technologies).toBe("Next.js, Prisma");
  });

  it("joins technologies sent as an array", () => {
    const r = ImportProjectSchema.parse({
      name: "X",
      technologies: ["Go", "Redis"],
    });
    expect(r.technologies).toBe("Go, Redis");
  });

  it("defaults missing dates and description to empty", () => {
    const r = ImportProjectSchema.parse({ name: "X" });
    expect(r).toMatchObject({ startDate: "", endDate: "", description: "" });
  });

  it("drops a technologies value of the wrong shape instead of failing", () => {
    const r = ImportProjectSchema.parse({ name: "X", technologies: { a: 1 } });
    expect(r.technologies).toBeUndefined();
  });
});

describe("ResumeImportSchema projects", () => {
  it("parses projects and defaults to none", () => {
    expect(ResumeImportSchema.parse({ summary: "" }).projects).toEqual([]);
    const r = ResumeImportSchema.parse({
      summary: "",
      projects: [{ name: "JobSync" }],
    });
    expect(r.projects[0].name).toBe("JobSync");
  });

  it("does not void the whole import over a malformed projects value", () => {
    const r = ResumeImportSchema.safeParse({
      summary: "Hi",
      projects: "Projects: JobSync",
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.summary).toBe("Hi");
      expect(r.data.projects).toEqual([]);
    }
  });
});

describe("pending import cards", () => {
  it("adds a card for each named project, after the other sections", () => {
    const cards = buildPendingCards({
      summary: "Hi",
      projects: [{ name: "JobSync" }, { name: "" }, { name: "Blog" }],
    } as any);
    expect(cards.map((c) => c.id)).toEqual(["summary", "project-0", "project-2"]);
    expect(cards[1].card).toEqual({ type: "project", data: { name: "JobSync" } });
  });

  it("no longer reports a Projects heading as unrecognized", () => {
    expect(
      filterUnrecognizedSections(["Projects", "Personal Projects", "Awards"]),
    ).toEqual(["Awards"]);
  });

  it("tells the model to extract projects", () => {
    expect(RESUME_IMPORT_SYSTEM_PROMPT).toContain(
      "- projects: personal, academic, open-source or portfolio projects",
    );
  });
});

describe("resolveImportCard — project", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (getCurrentUser as any).mockResolvedValue({ id: "user-1" });
    (prisma.resume.findUnique as any).mockResolvedValue({ id: "resume-1" });
    (prisma.resumeSection.findFirst as any).mockResolvedValue(null);
    (prisma.resumeSection.create as any).mockResolvedValue({ id: "section-1" });
  });

  it("creates a Projects section and saves the parsed project", async () => {
    const result = await resolveImportCard("resume-1", {
      type: "project",
      data: {
        name: " JobSync ",
        role: "",
        url: "github.com/me/jobsync",
        technologies: "Next.js, Prisma",
        startDate: "Mar 2024",
        endDate: "Present",
        description: "• Built AI matching\n• Shipped it",
      },
    });

    expect(result).toEqual({ success: true, status: "saved" });
    expect(prisma.resumeSection.create).toHaveBeenCalledWith({
      data: {
        resumeId: "resume-1",
        sectionTitle: "Projects",
        sectionType: SectionType.PROJECT,
      },
      select: { id: true },
    });
    const update = (prisma.resumeSection.update as any).mock.calls[0][0];
    expect(update.where).toEqual({
      id: "section-1",
      Resume: { profile: { userId: "user-1" } },
    });
    const created = update.data.projects.create;
    expect(created).toMatchObject({
      name: "JobSync",
      role: null,
      url: "https://github.com/me/jobsync",
      technologies: "Next.js, Prisma",
      endDate: null,
      description: "<p>• Built AI matching</p><p>• Shipped it</p>",
    });
    expect(created.startDate).toEqual(new Date("Mar 1, 2024"));
  });

  it("adds to an existing Projects section", async () => {
    (prisma.resumeSection.findFirst as any).mockResolvedValue({ id: "section-9" });

    await resolveImportCard("resume-1", {
      type: "project",
      data: { name: "Blog", startDate: "", endDate: "", description: "" },
    });

    expect(prisma.resumeSection.create).not.toHaveBeenCalled();
    expect((prisma.resumeSection.update as any).mock.calls[0][0].where.id).toBe(
      "section-9",
    );
  });

  it("refuses a project with no name", async () => {
    const result = await resolveImportCard("resume-1", {
      type: "project",
      data: { name: "  ", startDate: "", endDate: "", description: "" },
    });
    expect(result.success).toBe(false);
    expect(prisma.resumeSection.update).not.toHaveBeenCalled();
  });
});
