import prisma from "@/lib/db";
import { SectionType } from "@/models/profile.model";
import type { ImportProject } from "@/models/resumeImport.schema";
import { projectFields } from "@/lib/resumeProjects";
import { getOrCreateResumeSection, parseImportDate, wrapAsHtml } from "./shared";

export async function saveProjectCard(
  resumeId: string,
  userId: string,
  d: ImportProject,
): Promise<void> {
  const name = d.name?.trim();
  if (!name) throw new Error("Project name is missing");

  const section = await getOrCreateResumeSection(
    resumeId,
    SectionType.PROJECT,
    "Projects",
  );

  await prisma.resumeSection.update({
    where: { id: section.id, Resume: { profile: { userId } } },
    data: {
      projects: {
        create: projectFields({
          name,
          role: d.role,
          url: d.url,
          technologies: d.technologies,
          startDate: parseImportDate(d.startDate),
          endDate: parseImportDate(d.endDate),
          description: wrapAsHtml(d.description),
        }),
      },
    },
  });
}
