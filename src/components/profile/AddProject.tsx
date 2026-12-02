"use client";
import {
  AddProjectFormSchema,
  type AddProjectForm,
} from "@/models/addProjectForm.schema";
import { Project, ResumeSection } from "@/models/profile.model";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { FormDialogFooter } from "../FormDialogFooter";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "../ui/form";
import { Input } from "../ui/input";
import { DatePicker } from "../DatePicker";
import { Switch } from "../ui/switch";
import TiptapEditor from "../TiptapEditor";
import { useEffect, useTransition } from "react";
import { toastSuccess, toastError } from "@/lib/toast";
import { addProject, updateProject } from "@/actions/profile.actions";

type AddProjectProps = {
  resumeId: string | undefined;
  sectionId: string | undefined;
  dialogOpen: boolean;
  setDialogOpen: (e: boolean) => void;
  projectToEdit?: ResumeSection | null;
};

function AddProject({
  resumeId,
  sectionId,
  dialogOpen,
  setDialogOpen,
  projectToEdit,
}: AddProjectProps) {
  const editing = !!projectToEdit?.projects?.length;
  const [isPending, startTransition] = useTransition();

  const form = useForm<AddProjectForm>({
    resolver: zodResolver(AddProjectFormSchema),
    defaultValues: { resumeId, sectionId, ongoing: false },
  });

  const { watch, reset, formState, resetField } = form;
  const ongoing = watch("ongoing");

  useEffect(() => {
    if (editing) {
      const p: Project = projectToEdit!.projects!.at(0)!;
      reset(
        {
          id: p.id,
          resumeId,
          sectionId,
          name: p.name,
          role: p.role ?? "",
          url: p.url ?? "",
          technologies: p.technologies ?? "",
          startDate: p.startDate ? new Date(p.startDate) : undefined,
          endDate: p.endDate ? new Date(p.endDate) : undefined,
          // An entry with a start and no end is still running.
          ongoing: !!p.startDate && !p.endDate,
          description: p.description,
        },
        { keepDefaultValues: true },
      );
    } else {
      reset({ resumeId, sectionId, ongoing: false }, { keepDefaultValues: true });
    }
  }, [editing, projectToEdit, resumeId, sectionId, reset]);

  const onSubmit = (data: AddProjectForm) => {
    startTransition(async () => {
      const res = editing ? await updateProject(data) : await addProject(data);
      if (!res?.success) {
        toastError(res?.message ?? "Failed to save project.");
        return;
      }
      reset();
      setDialogOpen(false);
      toastSuccess(`Project has been ${editing ? "updated" : "added"} successfully`);
    });
  };

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      <DialogContent className="h-full md:h-[85%] lg:max-h-screen md:max-w-[40rem] overflow-y-scroll">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Project" : "Add Project"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Update this project on your resume."
              : "Add a personal, school or open-source project to your resume."}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="grid grid-cols-1 md:grid-cols-2 gap-4 p-2"
          >
            {!sectionId && (
              <>
                <div className="md:col-span-2">
                  <FormField
                    control={form.control}
                    name="sectionTitle"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Section Title</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            value={field.value ?? ""}
                            placeholder="Ex: Projects"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <hr className="md:col-span-2" />
              </>
            )}

            <div className="md:col-span-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Project Name</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        value={field.value ?? ""}
                        placeholder="Ex: JobSync"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div>
              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Role (optional)</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        value={field.value ?? ""}
                        placeholder="Ex: Solo developer"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div>
              <FormField
                control={form.control}
                name="url"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Link (optional)</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        value={field.value ?? ""}
                        placeholder="https://github.com/you/project"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="md:col-span-2">
              <FormField
                control={form.control}
                name="technologies"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Technologies (optional)</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        value={field.value ?? ""}
                        placeholder="Ex: Next.js, TypeScript, Prisma, Docker"
                      />
                    </FormControl>
                    <FormDescription>Separate with commas.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex flex-col">
              <FormField
                control={form.control}
                name="startDate"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Start Date (optional)</FormLabel>
                    <DatePicker
                      field={field}
                      presets={false}
                      isEnabled={true}
                      captionLayout={true}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex flex-col">
              <FormField
                control={form.control}
                name="endDate"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>End Date (optional)</FormLabel>
                    <DatePicker
                      field={field}
                      presets={false}
                      isEnabled={!ongoing}
                      captionLayout={true}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex items-center">
              <FormField
                control={form.control}
                name="ongoing"
                render={({ field }) => (
                  <FormItem className="flex flex-row">
                    <Switch
                      aria-label="Ongoing project"
                      checked={!!field.value}
                      onCheckedChange={(c) => {
                        field.onChange(c);
                        if (c) resetField("endDate");
                      }}
                    />
                    <FormLabel className="flex items-center ml-4 mb-2">
                      {field.value ? "Ongoing" : "Finished"}
                    </FormLabel>
                  </FormItem>
                )}
              />
            </div>

            <div className="md:col-span-2">
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <TiptapEditor field={field} />
                    </FormControl>
                    <FormDescription>
                      What it does, what you built, and the results — bullet
                      points work best.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormDialogFooter
              onCancel={() => setDialogOpen(false)}
              isPending={isPending}
              saveDisabled={!formState.isDirty}
            />
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export default AddProject;
