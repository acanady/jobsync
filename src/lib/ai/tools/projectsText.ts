import { removeHtmlTags } from "./text-processing";
import { formatProjectDates } from "@/lib/resumeProjects";

export interface ProjectForText {
  name: string;
  role?: string | null;
  url?: string | null;
  technologies?: string | null;
  startDate?: Date | string | null;
  endDate?: Date | string | null;
  description: string;
}

const monthYear = (d: Date) =>
  d.toLocaleDateString("en-US", { month: "short", year: "numeric" });

/** The projects block of the resume text every AI feature reads. */
export function formatProjectsForAi(projects?: ProjectForText[] | null): string {
  if (!projects || projects.length === 0) return "";
  return projects
    .map((p) => {
      const dates = formatProjectDates(p.startDate, p.endDate, monthYear);
      const desc = removeHtmlTags(p.description);
      return [
        `Project: ${p.name}`,
        p.role ? `Role: ${p.role}` : "",
        p.technologies ? `Technologies: ${p.technologies}` : "",
        dates ? `Dates: ${dates}` : "",
        p.url ? `Link: ${p.url}` : "",
        desc ? `Description: ${desc}` : "",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");
}
