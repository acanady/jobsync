import { addProject, deleteProject, updateProject } from "@/actions/profile.actions";
import { SectionType } from "@/models/profile.model";
import { getCurrentUser } from "@/utils/user.utils";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

vi.mock("@prisma/client", () => {
  const mPrismaClient = {
    resume: { findUnique: vi.fn() },
    resumeSection: {
      create: vi.fn(),
      findFirst: vi.fn(),
      delete: vi.fn(),
    },
    project: {
      create: vi.fn(),
      update: vi.fn(),
      findFirst: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
    $transaction: vi.fn(),
  };
  return {
    PrismaClient: vi.fn(function () {
      return mPrismaClient;
    }),
  };
});

vi.mock("@/utils/user.utils", () => ({ getCurrentUser: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const form = {
  resumeId: "resume-1",
  sectionTitle: "Side Projects",
  name: "JobSync",
  role: "Solo developer",
  url: "github.com/me/jobsync",
  technologies: "Next.js, Prisma",
  startDate: new Date("2024-01-01"),
  endDate: new Date("2024-06-01"),
  ongoing: false,
  description: "<p>Built a job tracker</p>",
};

describe("project actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (getCurrentUser as any).mockResolvedValue({ id: "user-1" });
    (prisma.resume.findUnique as any).mockResolvedValue({ id: "resume-1" });
    (prisma.resumeSection.create as any).mockResolvedValue({ id: "section-new" });
    (prisma.project.create as any).mockResolvedValue({ id: "project-1" });
    (prisma.project.update as any).mockResolvedValue({ id: "project-1" });
  });

  describe("addProject", () => {
    it("creates a PROJECT section and stores the normalized fields", async () => {
      const result = await addProject(form);

      expect(result.success).toBe(true);
      expect((prisma.resume.findUnique as any).mock.calls[0][0].where).toEqual({
        id: "resume-1",
        profile: { userId: "user-1" },
      });
      expect(prisma.resumeSection.create).toHaveBeenCalledWith({
        data: {
          resumeId: "resume-1",
          sectionTitle: "Side Projects",
          sectionType: SectionType.PROJECT,
        },
      });
      expect(prisma.project.create).toHaveBeenCalledWith({
        data: {
          name: "JobSync",
          role: "Solo developer",
          url: "https://github.com/me/jobsync",
          technologies: "Next.js, Prisma",
          startDate: form.startDate,
          endDate: form.endDate,
          description: "<p>Built a job tracker</p>",
          resumeSectionId: "section-new",
        },
      });
    });

    it("titles a new section Projects when no title is given", async () => {
      await addProject({ ...form, sectionTitle: "  " });
      expect(
        (prisma.resumeSection.create as any).mock.calls[0][0].data.sectionTitle,
      ).toBe("Projects");
    });

    it("adds to the resume's existing projects section", async () => {
      (prisma.resumeSection.findFirst as any).mockResolvedValue({
        id: "section-1",
      });

      await addProject({ ...form, sectionId: "section-1" });

      expect((prisma.resumeSection.findFirst as any).mock.calls[0][0].where).toEqual({
        id: "section-1",
        resumeId: "resume-1",
        sectionType: SectionType.PROJECT,
      });
      expect(prisma.resumeSection.create).not.toHaveBeenCalled();
      expect(
        (prisma.project.create as any).mock.calls[0][0].data.resumeSectionId,
      ).toBe("section-1");
    });

    it("refuses a section id that is not this resume's projects section", async () => {
      (prisma.resumeSection.findFirst as any).mockResolvedValue(null);

      const result = await addProject({ ...form, sectionId: "other-section" });

      expect(result.success).toBe(false);
      expect(prisma.project.create).not.toHaveBeenCalled();
      expect(prisma.resumeSection.create).not.toHaveBeenCalled();
    });

    it("refuses a resume the user does not own", async () => {
      (prisma.resume.findUnique as any).mockResolvedValue(null);

      const result = await addProject(form);

      expect(result.success).toBe(false);
      expect(prisma.resumeSection.create).not.toHaveBeenCalled();
      expect(prisma.project.create).not.toHaveBeenCalled();
    });

    it("validates on the server too", async () => {
      const result = await addProject({ ...form, name: "" });
      expect(result.success).toBe(false);
      expect(prisma.project.create).not.toHaveBeenCalled();
    });
  });

  describe("updateProject", () => {
    it("scopes the update to the user and clears the end date when ongoing", async () => {
      const result = await updateProject({
        ...form,
        id: "project-1",
        ongoing: true,
        role: "",
      });

      expect(result.success).toBe(true);
      const call = (prisma.project.update as any).mock.calls[0][0];
      expect(call.where).toEqual({
        id: "project-1",
        ResumeSection: { Resume: { profile: { userId: "user-1" } } },
      });
      expect(call.data.endDate).toBeNull();
      expect(call.data.role).toBeNull();
    });

    it("needs a project id", async () => {
      const result = await updateProject(form);
      expect(result.success).toBe(false);
      expect(prisma.project.update).not.toHaveBeenCalled();
    });
  });

  describe("deleteProject", () => {
    beforeEach(() => {
      (prisma.$transaction as any).mockImplementation((fn: any) => fn(prisma));
      (prisma.project.findFirst as any).mockResolvedValue({
        id: "project-1",
        resumeSectionId: "section-1",
        ResumeSection: { resumeId: "resume-1" },
      });
    });

    it("scopes the lookup through section -> resume -> profile", async () => {
      (prisma.project.findFirst as any).mockResolvedValue(null);

      const result = await deleteProject("someone-elses-project");

      expect(result.success).toBe(false);
      expect((prisma.project.findFirst as any).mock.calls[0][0].where).toEqual({
        id: "someone-elses-project",
        ResumeSection: { Resume: { profile: { userId: "user-1" } } },
      });
      expect(prisma.project.delete).not.toHaveBeenCalled();
    });

    it("keeps the section while other projects remain", async () => {
      (prisma.project.count as any).mockResolvedValue(1);

      const result = await deleteProject("project-1");

      expect(result.success).toBe(true);
      expect(prisma.project.delete).toHaveBeenCalledWith({
        where: { id: "project-1" },
      });
      expect(prisma.resumeSection.delete).not.toHaveBeenCalled();
    });

    it("removes the section with its last project", async () => {
      (prisma.project.count as any).mockResolvedValue(0);

      await deleteProject("project-1");

      expect(prisma.resumeSection.delete).toHaveBeenCalledWith({
        where: { id: "section-1" },
      });
    });
  });
});
