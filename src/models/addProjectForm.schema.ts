import { z } from "zod";

// Accepts a bare domain ("github.com/me/app") as well as a full URL; the
// action adds https:// before saving.
const LINK_RE = /^(https?:\/\/)?[^\s/$.?#][^\s]*\.[^\s]{2,}$/i;

export const AddProjectFormSchema = z.object({
  id: z.string().optional(),
  resumeId: z.string().optional(),
  sectionId: z.string().optional(),
  sectionTitle: z.string().default("Projects").optional(),
  name: z
    .string({ error: "Project name is required." })
    .trim()
    .min(2, { message: "Project name must be at least 2 characters." }),
  role: z.string().trim().max(120).nullable().optional(),
  url: z
    .string()
    .trim()
    .refine((v) => v === "" || LINK_RE.test(v), {
      message: "Enter a valid link, e.g. https://github.com/you/project",
    })
    .nullable()
    .optional(),
  technologies: z.string().trim().max(300).nullable().optional(),
  startDate: z.date().nullable().optional(),
  endDate: z.date().nullable().optional(),
  ongoing: z.boolean().default(false).optional(),
  description: z.string().min(10, {
    message: "Description must be at least 10 characters.",
  }),
}).refine(
  (d) => d.ongoing || !d.startDate || !d.endDate || d.endDate >= d.startDate,
  { message: "End date can't be before the start date.", path: ["endDate"] },
);

export type AddProjectForm = z.infer<typeof AddProjectFormSchema>;
