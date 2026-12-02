import {
  formatProjectDates,
  normalizeProjectUrl,
  projectFields,
} from "@/lib/resumeProjects";
import { formatProjectsForAi } from "@/lib/ai/tools/projectsText";
import { AddProjectFormSchema } from "@/models/addProjectForm.schema";

const yearOnly = (d: Date) => String(d.getUTCFullYear());

describe("normalizeProjectUrl", () => {
  it("adds https:// to a bare domain and keeps an existing scheme", () => {
    expect(normalizeProjectUrl("github.com/me/app")).toBe(
      "https://github.com/me/app",
    );
    expect(normalizeProjectUrl("http://demo.dev")).toBe("http://demo.dev");
    expect(normalizeProjectUrl("  HTTPS://x.io  ")).toBe("HTTPS://x.io");
  });

  it("drops blanks and text that is not a link", () => {
    expect(normalizeProjectUrl("")).toBeNull();
    expect(normalizeProjectUrl("   ")).toBeNull();
    expect(normalizeProjectUrl(null)).toBeNull();
    expect(normalizeProjectUrl("N/A")).toBeNull();
    expect(normalizeProjectUrl("private repo.zip please")).toBeNull();
  });
});

describe("projectFields", () => {
  const base = { name: "  JobSync ", description: "<p>Built it</p>" };

  it("trims the name and stores blank optionals as null", () => {
    expect(
      projectFields({ ...base, role: " ", technologies: "", url: "" }),
    ).toEqual({
      name: "JobSync",
      role: null,
      url: null,
      technologies: null,
      startDate: null,
      endDate: null,
      description: "<p>Built it</p>",
    });
  });

  it("keeps the end date unless the project is ongoing", () => {
    const startDate = new Date("2024-01-01");
    const endDate = new Date("2024-06-01");
    expect(projectFields({ ...base, startDate, endDate }).endDate).toBe(endDate);
    expect(
      projectFields({ ...base, startDate, endDate, ongoing: true }).endDate,
    ).toBeNull();
  });

  it("trims role and technologies", () => {
    const out = projectFields({
      ...base,
      role: " Solo developer ",
      technologies: " React, Prisma ",
    });
    expect(out.role).toBe("Solo developer");
    expect(out.technologies).toBe("React, Prisma");
  });
});

describe("formatProjectDates", () => {
  const jan23 = new Date("2023-01-15T00:00:00Z");
  const jun24 = new Date("2024-06-15T00:00:00Z");

  it("joins a start and end", () => {
    expect(formatProjectDates(jan23, jun24, yearOnly)).toBe("2023 – 2024");
  });
  it("collapses an identical start and end", () => {
    expect(formatProjectDates(jan23, jan23, yearOnly)).toBe("2023");
  });
  it("shows an open project as running to the present", () => {
    expect(formatProjectDates(jan23, null, yearOnly)).toBe("2023 – Present");
  });
  it("shows an end date on its own, and nothing without dates", () => {
    expect(formatProjectDates(null, jun24, yearOnly)).toBe("2024");
    expect(formatProjectDates(null, undefined, yearOnly)).toBe("");
  });
  it("accepts serialized dates", () => {
    expect(formatProjectDates(jan23.toISOString(), null, yearOnly)).toBe(
      "2023 – Present",
    );
  });
});

describe("formatProjectsForAi", () => {
  it("lists every field that is set, with the description as plain text", () => {
    const text = formatProjectsForAi([
      {
        name: "JobSync",
        role: "Solo developer",
        url: "https://github.com/me/jobsync",
        technologies: "Next.js, Prisma",
        startDate: new Date("2024-03-15T12:00:00Z"),
        endDate: null,
        description: "<ul><li><p>Built AI matching</p></li></ul>",
      },
    ]);
    expect(text).toContain("Project: JobSync");
    expect(text).toContain("Role: Solo developer");
    expect(text).toContain("Technologies: Next.js, Prisma");
    expect(text).toContain("Dates: Mar 2024 – Present");
    expect(text).toContain("Link: https://github.com/me/jobsync");
    expect(text).toContain("Built AI matching");
    expect(text).not.toContain("<li>");
  });

  it("omits unset fields and separates projects with a blank line", () => {
    const text = formatProjectsForAi([
      { name: "A", description: "<p>one</p>" },
      { name: "B", description: "<p>two</p>" },
    ]);
    expect(text).not.toMatch(/Role:|Technologies:|Dates:|Link:/);
    expect(text.split("\n\n")).toHaveLength(2);
  });

  it("returns nothing for no projects", () => {
    expect(formatProjectsForAi([])).toBe("");
    expect(formatProjectsForAi(undefined)).toBe("");
  });
});

describe("AddProjectFormSchema", () => {
  const valid = {
    resumeId: "r1",
    name: "JobSync",
    description: "<p>Built a job tracker</p>",
  };

  it("accepts the minimum: a name and a description", () => {
    expect(AddProjectFormSchema.safeParse(valid).success).toBe(true);
  });

  it("requires a name of at least 2 characters", () => {
    expect(AddProjectFormSchema.safeParse({ ...valid, name: " a " }).success).toBe(
      false,
    );
  });

  it("requires a description", () => {
    expect(
      AddProjectFormSchema.safeParse({ ...valid, description: "short" }).success,
    ).toBe(false);
  });

  it("accepts full and bare links, and an empty link", () => {
    for (const url of ["https://github.com/me/x", "github.com/me/x", ""]) {
      expect(AddProjectFormSchema.safeParse({ ...valid, url }).success).toBe(true);
    }
  });

  it("rejects text that is not a link", () => {
    const r = AddProjectFormSchema.safeParse({ ...valid, url: "my project" });
    expect(r.success).toBe(false);
  });

  it("rejects an end date before the start date unless ongoing", () => {
    const dates = {
      startDate: new Date("2024-05-01"),
      endDate: new Date("2024-01-01"),
    };
    const bad = AddProjectFormSchema.safeParse({ ...valid, ...dates });
    expect(bad.success).toBe(false);
    if (!bad.success) expect(bad.error.issues[0].path).toEqual(["endDate"]);
    expect(
      AddProjectFormSchema.safeParse({ ...valid, ...dates, ongoing: true })
        .success,
    ).toBe(true);
  });
});
