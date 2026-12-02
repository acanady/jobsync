import React from "react";
import { Link } from "@react-pdf/renderer";
import { defaultResumeExportSettings } from "@/models/resumeExport.model";
import { buildSimpleStyles } from "@/components/profile/resume-pdf/styles/simple.styles";
import { buildProfessionalStyles } from "@/components/profile/resume-pdf/styles/professional.styles";
import { SimpleResumeDocument } from "@/components/profile/resume-pdf/SimpleTemplate";
import { ProfessionalResumeDocument } from "@/components/profile/resume-pdf/ProfessionalTemplate";
import { projectPdfParts } from "@/components/profile/resume-pdf/projectParts";
import { Resume, SectionType } from "@/models/profile.model";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/toast", () => ({ toastError: vi.fn(), toastSuccess: vi.fn() }));
import { canExportResume } from "@/components/profile/resume-container/useResumePdfExport";

// Expands function components and gathers every string and Link target, so a
// template can be checked without running react-pdf's layout engine.
function collect(node: React.ReactNode, out = { text: [] as string[], links: [] as string[] }) {
  if (node == null || typeof node === "boolean") return out;
  if (typeof node === "string" || typeof node === "number") {
    out.text.push(String(node));
    return out;
  }
  if (Array.isArray(node)) {
    node.forEach((n) => collect(n, out));
    return out;
  }
  const el = node as React.ReactElement<any>;
  if (typeof el.type === "function" && el.type !== Link) {
    return collect((el.type as any)(el.props), out);
  }
  if (el.type === Link) out.links.push(el.props.src);
  return collect(el.props?.children, out);
}

const marker = (label: string) => React.createElement("TEXT", null, label);

const resume: Resume = {
  id: "r1",
  title: "Dev",
  ResumeSections: [
    {
      resumeId: "r1",
      sectionTitle: "Side Projects",
      sectionType: SectionType.PROJECT,
      projects: [
        {
          id: "p1",
          name: "JobSync",
          role: "Solo developer",
          url: "https://github.com/me/jobsync/",
          technologies: "Next.js, Prisma",
          startDate: new Date("2024-03-15T12:00:00Z"),
          endDate: null,
          description: "<p>x</p>",
        },
        { id: "p2", name: "Blog", description: "<p>y</p>" },
      ],
    },
  ],
};

const htmlNodes = {
  summary: [],
  experiences: [],
  educations: [],
  projects: [[marker("DESC-1")], [marker("DESC-2")]],
};

describe("projectPdfParts", () => {
  it("formats dates, a dotted tech list and a bare link", () => {
    expect(projectPdfParts(resume.ResumeSections![0].projects![0])).toEqual({
      dates: "Mar 2024 – Present",
      technologies: "Next.js · Prisma",
      linkText: "github.com/me/jobsync",
    });
  });
  it("gives empty parts for a bare project", () => {
    expect(projectPdfParts({ name: "x", description: "" })).toEqual({
      dates: "",
      technologies: "",
      linkText: "",
    });
  });
});

describe.each([
  [
    "Simple",
    () =>
      SimpleResumeDocument({
        resume,
        htmlNodes,
        styles: buildSimpleStyles(defaultResumeExportSettings).styles,
        showPageNumbers: false,
      }),
  ],
  [
    "Professional",
    () =>
      ProfessionalResumeDocument({
        resume,
        htmlNodes,
        styles: buildProfessionalStyles(defaultResumeExportSettings).styles,
        showPageNumbers: false,
      }),
  ],
])("%s template — projects", (_name, renderDoc) => {
  const { text, links } = collect(renderDoc());
  const joined = text.join("|");

  it("renders the section title and every project", () => {
    expect(text).toContain("Side Projects");
    expect(text).toContain("JobSync");
    expect(text).toContain("Blog");
  });

  it("shows the role, dates and technologies", () => {
    expect(joined).toContain("Solo developer");
    expect(joined).toContain("Mar 2024 – Present");
    expect(joined).toContain("Next.js · Prisma");
  });

  it("links the project URL", () => {
    expect(links).toEqual(["https://github.com/me/jobsync/"]);
    expect(text).toContain("github.com/me/jobsync");
  });

  it("places each project's own description after it", () => {
    const i1 = text.indexOf("JobSync");
    const d1 = text.indexOf("DESC-1");
    const i2 = text.indexOf("Blog");
    const d2 = text.indexOf("DESC-2");
    expect(i1).toBeLessThan(d1);
    expect(d1).toBeLessThan(i2);
    expect(i2).toBeLessThan(d2);
  });

  it("renders the section only once", () => {
    expect(text.filter((t) => t === "Side Projects")).toHaveLength(1);
  });
});

describe("canExportResume", () => {
  it("counts a resume with only projects as exportable", () => {
    expect(
      canExportResume({
        id: "r1",
        title: "x",
        ResumeSections: [
          {
            resumeId: "r1",
            sectionTitle: "Projects",
            sectionType: SectionType.PROJECT,
            projects: [{ name: "a", description: "b" }],
          },
        ],
      }),
    ).toBe(true);
  });
});
