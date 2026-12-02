// Shared by the project actions and the resume import, so a project saved
// either way is stored the same: blank optionals as null, links with a scheme.

const blank = (v: string | null | undefined): string | null => {
  const t = v?.trim();
  return t ? t : null;
};

export function normalizeProjectUrl(url: string | null | undefined): string | null {
  const t = blank(url);
  // "N/A", "private repo" and the like are not links.
  if (!t || /\s/.test(t) || !t.includes(".")) return null;
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

export interface ProjectFieldsInput {
  name: string;
  role?: string | null;
  url?: string | null;
  technologies?: string | null;
  startDate?: Date | null;
  endDate?: Date | null;
  ongoing?: boolean;
  description: string;
}

export function projectFields(input: ProjectFieldsInput) {
  return {
    name: input.name.trim(),
    role: blank(input.role),
    url: normalizeProjectUrl(input.url),
    technologies: blank(input.technologies),
    startDate: input.startDate ?? null,
    // Ongoing has no end date; an end date with no start is kept as given.
    endDate: input.ongoing ? null : (input.endDate ?? null),
    description: input.description,
  };
}

/** "Mar 2024 – Present", "2023", or "" — for cards, PDFs and AI text. */
export function formatProjectDates(
  start: Date | string | null | undefined,
  end: Date | string | null | undefined,
  fmt: (d: Date) => string,
): string {
  const s = start ? fmt(new Date(start)) : "";
  const e = end ? fmt(new Date(end)) : "";
  if (s && e) return s === e ? s : `${s} – ${e}`;
  if (s) return `${s} – Present`;
  return e;
}
