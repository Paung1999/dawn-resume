import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { BuilderResumePaper } from "@/components/builder-resume-paper";
import { ResumePhotoProvider } from "@/components/resume-primitives";
import { api } from "@/lib/api";
import type { BuilderContent, BuilderLayout } from "@/lib/types";

export function ResumePrintPage() {
  const { resumeId } = useParams();
  const [searchParams] = useSearchParams();
  const [token] = useState(() => searchParams.get("token"));
  const [resume, setResume] = useState<{ content: BuilderContent; layout: BuilderLayout; photo?: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("token")) return;

    url.searchParams.delete("token");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, []);

  useEffect(() => {
    let active = true;
    if (!resumeId || !token) {
      setError("This print link is invalid or has expired.");
      return () => { active = false; };
    }

    api.getBuilderPrintData(resumeId, token)
      .then((result) => { if (active) setResume(result); })
      .catch(() => { if (active) setError("This print link is invalid or has expired."); });

    return () => { active = false; };
  }, [resumeId, token]);

  if (error) return <main className="resume-print-error">{error}</main>;
  if (!resume) return <main className="resume-print-loading" aria-label="Preparing resume for print" />;

  return (
    <main className="builder-print-sheet resume-print-page" data-resume-print-ready="true">
      <ResumePhotoProvider url={resume.photo}>
        <BuilderResumePaper content={resume.content} layout={resume.layout} />
      </ResumePhotoProvider>
    </main>
  );
}
