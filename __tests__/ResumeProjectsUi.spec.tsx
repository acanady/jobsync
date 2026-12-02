import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Resume, ResumeSection } from "@/models/profile.model";
import { SectionType } from "@/models/profile.model";

const { actions, toast } = vi.hoisted(() => ({
  actions: {
    addProject: vi.fn(),
    updateProject: vi.fn(),
    deleteProject: vi.fn(),
    deleteResumeById: vi.fn(),
    deleteCertification: vi.fn(),
    deleteSkillsSection: vi.fn(),
    setDefaultResume: vi.fn(),
  },
  toast: {
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
    toastActionResult: vi.fn(),
  },
}));

vi.mock("@/actions/profile.actions", () => actions);
vi.mock("@/lib/toast", () => toast);
vi.mock("@/components/TiptapEditor", () => ({
  default: ({ field }: any) => (
    <textarea
      data-testid="tiptap-editor"
      value={field.value || ""}
      onChange={(e) => field.onChange(e.target.value)}
    />
  ),
}));
vi.mock("@/components/DatePicker", () => ({
  DatePicker: ({ field, isEnabled }: any) => (
    <input
      type="date"
      data-testid={`datepicker-${field.name}`}
      value={field.value ? new Date(field.value).toISOString().split("T")[0] : ""}
      onChange={(e) => field.onChange(new Date(e.target.value))}
      disabled={!isEnabled}
    />
  ),
}));
vi.mock("@/components/TipTapContentViewer", () => ({
  TipTapContentViewer: ({ content }: { content: string }) => (
    <div data-testid="viewer">{content}</div>
  ),
}));
vi.mock("@/components/agent/AgentChatProvider", () => ({
  useAgentChat: () => ({
    open: vi.fn(),
    sendMessage: vi.fn(),
    clear: vi.fn(),
    approvalPending: false,
  }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: vi.fn(), refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("@/actions/resumeImport.actions", () => ({ resolveImportCard: vi.fn() }));
vi.mock("@/actions/userSettings.actions", () => ({
  getUserSettings: vi.fn(async () => ({ success: false })),
}));
vi.mock("@/utils/ai.utils", () => ({
  checkOllamaConnection: vi.fn(async () => ({ isConnected: false })),
}));

import AddProject from "@/components/profile/AddProject";
import ProjectCard from "@/components/profile/ProjectCard";
import ResumeContainer from "@/components/profile/ResumeContainer";

const projectSection: ResumeSection = {
  id: "section-1",
  resumeId: "r1",
  sectionTitle: "Projects",
  sectionType: SectionType.PROJECT,
  projects: [
    {
      id: "p1",
      name: "JobSync",
      role: "Solo developer",
      url: "https://github.com/me/jobsync",
      technologies: "Next.js, Prisma",
      startDate: new Date("2024-03-15T12:00:00Z"),
      endDate: null,
      description: "<p>Built AI matching</p>",
    },
    { id: "p2", name: "Blog", description: "<p>A blog</p>" },
  ],
};

describe("ProjectCard", () => {
  it("shows each project's details, tech badges and link", () => {
    render(
      <ProjectCard
        projectSection={projectSection}
        openDialogForEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    const [first, second] = screen.getAllByTestId("project-card");
    expect(within(first).getByText("JobSync")).toBeInTheDocument();
    expect(within(first).getByText("Solo developer")).toBeInTheDocument();
    expect(within(first).getByText("Mar 2024 – Present")).toBeInTheDocument();
    expect(within(first).getByText("Next.js")).toBeInTheDocument();
    expect(within(first).getByText("Prisma")).toBeInTheDocument();
    expect(
      within(first).getByRole("link", { name: /github.com\/me\/jobsync/ }),
    ).toHaveAttribute("href", "https://github.com/me/jobsync");
    expect(within(second).queryByRole("link")).toBeNull();
    expect(within(second).getByTestId("viewer")).toHaveTextContent("A blog");
  });

  it("edits and deletes the project it belongs to", async () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    render(
      <ProjectCard
        projectSection={projectSection}
        openDialogForEdit={onEdit}
        onDelete={onDelete}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Edit Blog" }));
    expect(onEdit).toHaveBeenCalledWith("p2");

    await userEvent.click(screen.getByRole("button", { name: "Delete JobSync" }));
    await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledWith("p1");
  });
});

describe("AddProject", () => {
  beforeEach(() => vi.clearAllMocks());

  it("adds a project with a new section title", async () => {
    actions.addProject.mockResolvedValue({ success: true });
    const setOpen = vi.fn();
    render(
      <AddProject
        resumeId="r1"
        sectionId={undefined}
        dialogOpen
        setDialogOpen={setOpen}
      />,
    );
    expect(screen.getByText("Add Project")).toBeInTheDocument();
    await userEvent.type(screen.getByPlaceholderText("Ex: Projects"), "Side Projects");
    await userEvent.type(screen.getByPlaceholderText("Ex: JobSync"), "Tracker");
    await userEvent.type(
      screen.getByPlaceholderText("https://github.com/you/project"),
      "github.com/me/tracker",
    );
    await userEvent.type(
      screen.getByPlaceholderText(/Next.js, TypeScript/),
      "Go, Redis",
    );
    await userEvent.type(
      screen.getByTestId("tiptap-editor"),
      "Built a tracker in Go",
    );
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(actions.addProject).toHaveBeenCalled());
    expect(actions.addProject.mock.calls[0][0]).toMatchObject({
      resumeId: "r1",
      sectionTitle: "Side Projects",
      name: "Tracker",
      url: "github.com/me/tracker",
      technologies: "Go, Redis",
      description: "Built a tracker in Go",
    });
    expect(actions.updateProject).not.toHaveBeenCalled();
    await waitFor(() => expect(setOpen).toHaveBeenCalledWith(false));
  });

  it("shows a validation error and saves nothing for a bad link", async () => {
    render(
      <AddProject resumeId="r1" sectionId="section-1" dialogOpen setDialogOpen={vi.fn()} />,
    );
    expect(screen.queryByPlaceholderText("Ex: Projects")).toBeNull();
    await userEvent.type(screen.getByPlaceholderText("Ex: JobSync"), "Tracker");
    await userEvent.type(
      screen.getByPlaceholderText("https://github.com/you/project"),
      "not a link",
    );
    await userEvent.type(screen.getByTestId("tiptap-editor"), "Built a tracker in Go");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText(/Enter a valid link/)).toBeInTheDocument();
    expect(actions.addProject).not.toHaveBeenCalled();
  });

  it("edits an existing project: prefilled, ongoing, and saved by id", async () => {
    actions.updateProject.mockResolvedValue({ success: true });
    render(
      <AddProject
        resumeId="r1"
        sectionId="section-1"
        dialogOpen
        setDialogOpen={vi.fn()}
        projectToEdit={{ ...projectSection, projects: [projectSection.projects![0]] }}
      />,
    );
    expect(screen.getByText("Edit Project")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Ex: JobSync")).toHaveValue("JobSync");
    expect(screen.getByRole("switch", { name: "Ongoing project" })).toBeChecked();
    expect(screen.getByTestId("datepicker-endDate")).toBeDisabled();

    const name = screen.getByPlaceholderText("Ex: JobSync");
    await userEvent.clear(name);
    await userEvent.type(name, "JobSync 2");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(actions.updateProject).toHaveBeenCalled());
    expect(actions.updateProject.mock.calls[0][0]).toMatchObject({
      id: "p1",
      name: "JobSync 2",
      ongoing: true,
    });
    expect(actions.addProject).not.toHaveBeenCalled();
  });

  it("reports a failed save and stays open", async () => {
    actions.addProject.mockResolvedValue({ success: false, message: "Nope" });
    const setOpen = vi.fn();
    render(
      <AddProject resumeId="r1" sectionId="section-1" dialogOpen setDialogOpen={setOpen} />,
    );
    await userEvent.type(screen.getByPlaceholderText("Ex: JobSync"), "Tracker");
    await userEvent.type(screen.getByTestId("tiptap-editor"), "Built a tracker in Go");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(toast.toastError).toHaveBeenCalledWith("Nope"));
    expect(setOpen).not.toHaveBeenCalledWith(false);
  });
});

describe("ResumeContainer — projects", () => {
  beforeEach(() => vi.clearAllMocks());

  const resume: Resume = {
    id: "r1",
    title: "Dev Resume",
    ResumeSections: [projectSection],
  };

  it("shows the projects section", () => {
    render(<ResumeContainer resume={resume} defaultResumeId={null} />);
    expect(screen.getAllByTestId("project-card")).toHaveLength(2);
  });

  it("offers Add Project in the Add Section menu", async () => {
    render(<ResumeContainer resume={resume} defaultResumeId={null} />);
    await userEvent.click(screen.getByRole("button", { name: /add section/i }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Add Project" }));
    expect(await screen.findByText("Add Project", { selector: "h2" })).toBeInTheDocument();
  });

  it("opens the edit dialog for the clicked project", async () => {
    render(<ResumeContainer resume={resume} defaultResumeId={null} />);
    await userEvent.click(screen.getByRole("button", { name: "Edit Blog" }));
    expect(await screen.findByText("Edit Project")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Ex: JobSync")).toHaveValue("Blog");
  });

  it("deletes a project through the action", async () => {
    actions.deleteProject.mockResolvedValue({ success: true });
    render(<ResumeContainer resume={resume} defaultResumeId={null} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete Blog" }));
    await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => expect(actions.deleteProject).toHaveBeenCalledWith("p2"));
    expect(toast.toastActionResult).toHaveBeenCalled();
  });
});
