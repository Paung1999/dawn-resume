import { forwardRef, useMemo } from "react";
import { cn } from "@/lib/utils";
import { splitByPlaces } from "@/lib/resume-text";

const HEADING = /^(professional |career |executive |work |relevant |technical |core |key |personal )?(summary|profile|objective|experience|employment|work history|projects|skills|education|certifications?|licenses?|languages|awards|achievements|references|interests|volunteering)( (and|&) [a-z]+)?:?$/i;

type ResumeTextPaperProps = {
  label: string;
  text: string;
  places: Array<{ start: number; end: number }>;
  /** Positions in `places` to mark. */
  shown: Set<number>;
  /** Marked positions to bring forward. They get a `data-selected` attribute. */
  selected?: Set<number>;
  markClass: (selected: boolean) => string;
};

/** The checked version's text on white paper, in both themes. Beside a list on wide screens, it scrolls in its own frame. */
export const ResumeTextPaper = forwardRef<HTMLDivElement, ResumeTextPaperProps>(function ResumeTextPaper({ label, text, places, shown, selected, markClass }, ref) {
  const lines = useMemo(() => splitByPlaces(text, places, shown), [text, places, shown]);
  const nameLine = lines.findIndex((parts) => parts.some((part) => part.text.trim()));
  return (
    <div
      ref={ref}
      role="region"
      aria-label={label}
      tabIndex={0}
      className="min-w-0 break-words bg-white p-6 font-[Inter,Arial,sans-serif] text-sm leading-[1.6] text-slate-800 shadow-xl shadow-slate-900/15 [color-scheme:light] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-10 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7.5rem)] lg:overflow-y-auto"
    >
      {lines.map((parts, index) => {
        const plain = parts.map((part) => part.text).join("").trim();
        if (!plain) return <div key={index} className="h-3" />;
        const content = parts.map((part, position) => {
          if (part.place === undefined) return part.text;
          const isSelected = Boolean(selected?.has(part.place));
          return <mark key={position} data-selected={isSelected || undefined} className={cn("-mx-[3px] box-decoration-clone px-[3px] py-0.5 text-slate-900", markClass(isSelected))}>{part.text}</mark>;
        });
        if (index === nameLine && plain.length <= 60) return <p key={index} className="text-[1.75rem] font-bold leading-tight tracking-tight text-slate-900">{content}</p>;
        if (HEADING.test(plain)) return <p key={index} className="mb-1.5 mt-2 border-b border-slate-900 pb-1 font-bold text-slate-900">{content}</p>;
        return <p key={index} className={/^\s*[•▪●◦*-]/.test(plain) ? "pl-4 -indent-3" : undefined}>{content}</p>;
      })}
    </div>
  );
});
