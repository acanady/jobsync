import { format } from "date-fns";
import type { Project } from "@/models/profile.model";
import { formatProjectDates } from "@/lib/resumeProjects";

// The text pieces both PDF templates lay out for a project entry.
export function projectPdfParts(p: Project) {
  return {
    dates: formatProjectDates(p.startDate, p.endDate, (d) =>
      format(d, "MMM yyyy"),
    ),
    technologies: (p.technologies ?? "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .join(" · "),
    linkText: p.url ? p.url.replace(/^https?:\/\//i, "").replace(/\/$/, "") : "",
  };
}
