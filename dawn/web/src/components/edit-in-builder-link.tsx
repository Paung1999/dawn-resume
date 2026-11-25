import { Link } from "react-router-dom";
import { PenLine } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Opens the import review page that turns an uploaded resume into an editable Builder resume. */
export function EditInBuilderLink({ resumeId, className }: { resumeId: string; className?: string }) {
  return (
    <Link to={`/app/resumes/import/${encodeURIComponent(resumeId)}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "shrink-0", className)}>
      <PenLine className="h-4 w-4" aria-hidden="true" /> Edit in Builder
    </Link>
  );
}
