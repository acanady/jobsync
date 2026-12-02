"use server";
import prisma from "@/lib/db";
import { handleError } from "@/lib/utils";
import { AddProjectFormSchema } from "@/models/addProjectForm.schema";
import { SectionType } from "@/models/profile.model";
import { projectFields } from "@/lib/resumeProjects";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertResumeOwnership, requireUser } from "./shared";

type ProjectInput = z.infer<typeof AddProjectFormSchema>;

export const addProject = async (
  data: ProjectInput,
): Promise<any | undefined> => {
  try {
    const user = await requireUser();
    const parsed = AddProjectFormSchema.parse(data);

    await assertResumeOwnership(parsed.resumeId!, user.id);

    // A section id from the client must belong to this resume and be a
    // projects section; otherwise a new section is created.
    const existing = parsed.sectionId
      ? await prisma.resumeSection.findFirst({
          where: {
            id: parsed.sectionId,
            resumeId: parsed.resumeId!,
            sectionType: SectionType.PROJECT,
          },
          select: { id: true },
        })
      : null;
    if (parsed.sectionId && !existing) {
      throw new Error("Projects section not found");
    }

    const sectionId =
      existing?.id ??
      (
        await prisma.resumeSection.create({
          data: {
            resumeId: parsed.resumeId!,
            sectionTitle: parsed.sectionTitle?.trim() || "Projects",
            sectionType: SectionType.PROJECT,
          },
        })
      ).id;

    const result = await prisma.project.create({
      data: { ...projectFields(parsed), resumeSectionId: sectionId },
    });
    revalidatePath(`/dashboard/profile/resume/${parsed.resumeId}`);
    return { data: result, success: true };
  } catch (error) {
    return handleError(error, "Failed to add project.");
  }
};

export const updateProject = async (
  data: ProjectInput,
): Promise<any | undefined> => {
  try {
    const user = await requireUser();
    const parsed = AddProjectFormSchema.parse(data);
    if (!parsed.id) throw new Error("Project id is required");

    const result = await prisma.project.update({
      where: {
        id: parsed.id,
        ResumeSection: { Resume: { profile: { userId: user.id } } },
      },
      data: projectFields(parsed),
    });
    revalidatePath(`/dashboard/profile/resume/${parsed.resumeId}`);
    return { data: result, success: true };
  } catch (error) {
    return handleError(error, "Failed to update project.");
  }
};

export const deleteProject = async (
  projectId: string,
): Promise<any | undefined> => {
  try {
    const user = await requireUser();

    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        ResumeSection: { Resume: { profile: { userId: user.id } } },
      },
      select: {
        id: true,
        resumeSectionId: true,
        ResumeSection: { select: { resumeId: true } },
      },
    });
    if (!project) throw new Error("Project not found or access denied");

    await prisma.$transaction(async (tx) => {
      await tx.project.delete({ where: { id: project.id } });
      // Drop the section with its last entry so no empty heading lingers
      const remaining = await tx.project.count({
        where: { resumeSectionId: project.resumeSectionId },
      });
      if (remaining === 0) {
        await tx.resumeSection.delete({
          where: { id: project.resumeSectionId! },
        });
      }
    });

    revalidatePath(
      `/dashboard/profile/resume/${project.ResumeSection?.resumeId}`,
    );
    return { success: true };
  } catch (error) {
    return handleError(error, "Failed to delete project.");
  }
};
