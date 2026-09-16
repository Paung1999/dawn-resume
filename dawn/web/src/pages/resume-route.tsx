import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api } from "@/lib/api";
import { ResumeEditorPage } from "@/pages/resume-editor";
import { UploadedResumePage } from "@/pages/uploaded-resume";

export function ResumeRoutePage() {
  const { resumeId } = useParams();
  const resume = useQuery({ queryKey: ["resume", resumeId], queryFn: () => api.getResume(resumeId!), enabled: Boolean(resumeId) });

  if (resume.isLoading) return <p className="text-sm text-muted-foreground">Loading resume...</p>;
  if (!resume.data || !resumeId) return <p className="text-sm text-red-600">Resume not found.</p>;
  return resume.data.resume.sourceType === "IMPORTED" ? <UploadedResumePage resumeId={resumeId} /> : <ResumeEditorPage />;
}
