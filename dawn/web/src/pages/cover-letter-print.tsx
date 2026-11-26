import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { CoverLetterPaper } from "@/components/cover-letter-paper";
import { api } from "@/lib/api";

type PrintData = Awaited<ReturnType<typeof api.getCoverLetterPrintData>>;

/** Opened by the API's PDF renderer with a two-minute print token. */
export function CoverLetterPrintPage() {
  const { jobId } = useParams();
  const [searchParams] = useSearchParams();
  const [token] = useState(() => searchParams.get("token"));
  const [letter, setLetter] = useState<PrintData | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Remove the token from the address bar so it isn't kept in history.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("token")) return;
    url.searchParams.delete("token");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, []);

  useEffect(() => {
    let active = true;
    if (!jobId || !token) {
      setError("This print link is invalid or has expired.");
      return () => { active = false; };
    }
    api.getCoverLetterPrintData(jobId, token)
      .then((result) => { if (active) setLetter(result); })
      .catch(() => { if (active) setError("This print link is invalid or has expired."); });
    return () => { active = false; };
  }, [jobId, token]);

  if (error) return <main className="resume-print-error">{error}</main>;
  if (!letter) return <main className="resume-print-loading" aria-label="Preparing cover letter for print" />;

  return (
    // The PDF renderer waits for data-resume-print-ready, the same signal the resume print page uses.
    <main className="builder-print-sheet cover-letter-print-page" data-resume-print-ready="true">
      <CoverLetterPaper sender={letter.sender} job={letter.job} date={letter.date} body={letter.body} />
    </main>
  );
}
