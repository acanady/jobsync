import { convertResumeForMatch } from "@/lib/scraper/automation-run/resumeText";
import type { ResumeWithSections } from "@/lib/scraper/automation-run/types";

const section = (sectionType: string, extra: object = {}) => ({
  sectionType,
  summary: null,
  workExperiences: [],
  educations: [],
  licenseOrCertifications: [],
  skills: [],
  ...extra,
});

describe("convertResumeForMatch — projects", () => {
  it("adds the automation's resume projects to the match text", async () => {
    const resume = {
      id: "r1",
      title: "Dev",
      ContactInfo: null,
      ResumeSections: [
        section("project", {
          projects: [
            {
              name: "JobSync",
              role: null,
              url: "https://github.com/me/jobsync",
              technologies: "Next.js",
              startDate: null,
              endDate: null,
              description: "<p>Job tracker</p>",
            },
          ],
        }),
      ],
    } as unknown as ResumeWithSections;

    const text = await convertResumeForMatch(resume);
    expect(text).toContain("## PROJECTS");
    expect(text).toContain("Project: JobSync");
    expect(text).toContain("Technologies: Next.js");
    expect(text).toContain("Link: https://github.com/me/jobsync");
    expect(text).toContain("Job tracker");
  });

  it("skips a projects section with no entries or none loaded", async () => {
    const resume = {
      id: "r1",
      title: "Dev",
      ContactInfo: null,
      ResumeSections: [section("project", { projects: [] }), section("project")],
    } as unknown as ResumeWithSections;
    expect(await convertResumeForMatch(resume)).not.toContain("PROJECTS");
  });
});
