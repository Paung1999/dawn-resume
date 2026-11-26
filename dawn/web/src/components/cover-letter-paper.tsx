import type { CSSProperties } from "react";
import { getFontDef } from "@/lib/font-registry";
import { getAccentColor } from "@/components/resume-primitives";
import type { BuilderLayout, CoverLetterSender } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * A cover letter as it will print: the sender's name and contact line in the resume's font and accent,
 * the date, the job it's for, then the letter. Always white paper, like the resume.
 */
export function CoverLetterPaper({ sender, job, date, body, className }: {
  sender: CoverLetterSender;
  job: { title: string; company?: string | null };
  date: string | Date;
  body: string;
  className?: string;
}) {
  const accent = getAccentColor(sender.accentColor as BuilderLayout["accentColor"]);
  const style = { fontFamily: getFontDef(sender.typographyKey).stack, "--letter-accent": accent } as CSSProperties;
  const paragraphs = body.split(/\n{2,}/).map((paragraph) => paragraph.trim()).filter(Boolean);
  const formattedDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date(date));

  return (
    <article className={cn("cover-letter-paper", className)} style={style} aria-label="Cover letter preview">
      <header className="cover-letter-header">
        <p className="cover-letter-name">{sender.name || "Your name"}</p>
        {sender.contactLine && <p className="cover-letter-contact">{sender.contactLine}</p>}
      </header>
      <p className="cover-letter-meta">{formattedDate}</p>
      <p className="cover-letter-meta cover-letter-subject">Re: {job.title}{job.company ? `, ${job.company}` : ""}</p>
      <div className="cover-letter-body">
        {paragraphs.length ? paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>) : <p className="cover-letter-empty">Your letter appears here.</p>}
      </div>
    </article>
  );
}
