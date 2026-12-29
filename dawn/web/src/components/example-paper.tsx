import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BuilderResumePaper } from "@/components/builder-resume-paper";
import { ResumeLinksContext } from "@/components/resume-primitives";
import type { BuilderContent, BuilderLayout } from "@/lib/types";
import { cn } from "@/lib/utils";

const A4_WIDTH_PX = 794;
/** On phones a whole A4 page would be too small to read, so the resume is laid out on a narrower one. */
const NARROW_WIDTH_PX = 480;
const NARROW_MARGIN = { top: 10, bottom: 10, left: 10, right: 10 };
const HIGHLIGHT = "example-note";

/** Finds each phrase in the page's text, also where it runs across several elements. */
export function findPhrases(root: HTMLElement, phrases: string[]) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Array<{ node: Text; start: number }> = [];
  let text = "";
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    nodes.push({ node, start: text.length });
    text += node.data;
  }
  const nodeAt = (offset: number) => nodes.filter(({ start }) => start <= offset).at(-1)!;
  return phrases.flatMap((phrase) => {
    const start = text.indexOf(phrase);
    if (start < 0) return [];
    const last = start + phrase.length - 1;
    const range = document.createRange();
    range.setStart(nodeAt(start).node, start - nodeAt(start).start);
    range.setEnd(nodeAt(last).node, last - nodeAt(last).start + 1);
    return [range];
  });
}

type ExamplePaperProps = {
  content: BuilderContent;
  layout: BuilderLayout;
  /** Words to mark. Older browsers can't mark them, and show the resume as it is. */
  phrases?: string[];
  /** Whether the text is hints rather than a finished resume. */
  hints?: boolean;
  /** Always lay out a whole A4 page, for small pictures of it. */
  thumbnail?: boolean;
};

/** An invented resume, drawn with its template and scaled to the space it has. */
export function ExamplePaper({ content, layout, phrases, hints = false, thumbnail = false }: ExamplePaperProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const [frameWidth, setFrameWidth] = useState(0);
  const [pageHeight, setPageHeight] = useState(0);
  const narrow = !thumbnail && frameWidth > 0 && frameWidth < NARROW_WIDTH_PX;
  const width = narrow ? NARROW_WIDTH_PX : A4_WIDTH_PX;
  const scale = frameWidth / width || 0.3;
  const pageLayout = useMemo(() => narrow ? { ...layout, pageMargin: NARROW_MARGIN } : layout, [layout, narrow]);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    const page = pageRef.current;
    if (!frame || !page) return;
    const measure = () => { setFrameWidth(frame.clientWidth); setPageHeight(page.offsetHeight); };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(page);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!phrases?.length || !pageRef.current || typeof Highlight === "undefined" || !CSS.highlights) return;
    CSS.highlights.set(HIGHLIGHT, new Highlight(...findPhrases(pageRef.current, phrases)));
    return () => { CSS.highlights.delete(HIGHLIGHT); };
  }, [phrases, content, pageLayout]);

  return (
    <div ref={frameRef} className="example-paper relative w-full overflow-hidden bg-white" data-hints={hints || undefined} style={{ height: pageHeight * scale || undefined }}>
      <div ref={pageRef} className={cn("absolute left-0 top-0 origin-top-left", narrow && "[&_.builder-paper]:!min-h-0")} style={{ width, transform: `scale(${scale})` }}>
        <ResumeLinksContext.Provider value={false}>
          <BuilderResumePaper content={content} layout={pageLayout} />
        </ResumeLinksContext.Provider>
      </div>
    </div>
  );
}
