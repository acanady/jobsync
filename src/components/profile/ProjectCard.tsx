"use client";
import { ResumeSection } from "@/models/profile.model";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { ExternalLink, Pencil, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { TipTapContentViewer } from "../TipTapContentViewer";
import { formatProjectDates } from "@/lib/resumeProjects";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "../ui/alert-dialog";

interface ProjectCardProps {
  projectSection: ResumeSection;
  openDialogForEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

function ProjectCard({ projectSection, openDialogForEdit, onDelete }: ProjectCardProps) {
  const { sectionTitle, projects } = projectSection;
  return (
    <>
      <CardTitle className="pl-6 py-3">{sectionTitle}</CardTitle>
      {projects?.map(
        ({ id, name, role, url, technologies, startDate, endDate, description }) => {
          const dates = formatProjectDates(startDate, endDate, (d) =>
            format(d, "MMM yyyy"),
          );
          const techs = (technologies ?? "")
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean);
          return (
            <Card key={id} data-testid="project-card">
              <CardHeader className="p-2 pb-0 flex-row justify-between relative">
                <CardTitle className="text-xl pl-4 pr-20">{name}</CardTitle>
                <div className="flex gap-1 absolute top-2 right-2">
                  <Button
                    title="Edit"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => openDialogForEdit(id!)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span className="sr-only">Edit {name}</span>
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        title="Delete"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span className="sr-only">Delete {name}</span>
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete project?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will remove &quot;{name}&quot; from this resume.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-destructive-bg text-destructive-foreground hover:bg-destructive-bg/90"
                          onClick={() => onDelete(id!)}
                        >
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </CardHeader>
              <CardContent>
                {role && <h3>{role}</h3>}
                {dates && <CardDescription>{dates}</CardDescription>}
                {url && (
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sm text-blue-500 hover:underline mt-1 break-all"
                  >
                    {url.replace(/^https?:\/\//i, "")}
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                )}
                {techs.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {techs.map((t) => (
                      <Badge key={t} variant="secondary">
                        {t}
                      </Badge>
                    ))}
                  </div>
                )}
                <div className="pt-4">
                  <TipTapContentViewer content={description} />
                </div>
              </CardContent>
            </Card>
          );
        },
      )}
    </>
  );
}

export default ProjectCard;
