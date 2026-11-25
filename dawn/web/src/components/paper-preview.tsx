import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { BuilderLayout } from "@/lib/types";

const A4_WIDTH = 794;
const PX_PER_MM = 96 / 25.4;
const A4_PAGE_HEIGHT = 297 * PX_PER_MM;

type PageMargin = BuilderLayout["pageMargin"];
type PageBreak = { page: number; top: number };
type PageSimulation = { pageCount: number; breaks: PageBreak[] };
type FlowBlock = {
  height: number;
  top: number;
  avoid: boolean;
  leadingGap?: number;
  splitParts?: number[];
};

type PaperPreviewProps = {
  children: ReactNode;
  fixedScale?: number;
  ariaHidden?: boolean;
  pageMargin?: PageMargin;
  showPageBreaks?: boolean;
  onPageCountChange?: (pageCount: number) => void;
};

function cssPixels(value: string) {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function elementBox(element: Element, paperRect: DOMRect, scale: number) {
  const rect = element.getBoundingClientRect();
  return {
    top: (rect.top - paperRect.top) / scale,
    bottom: (rect.bottom - paperRect.top) / scale,
    height: rect.height / scale
  };
}

function splitEntryForOverflow(entry: Element, scale: number, pageHeight: number) {
  const directChildren = Array.from(entry.children) as HTMLElement[];
  const bulletList = directChildren.find((child) => child.classList.contains("resume-bullets"));
  if (!bulletList) return undefined;

  const entryBox = entry.getBoundingClientRect();
  const bulletBox = bulletList.getBoundingClientRect();
  const beforeBullets = Math.max(0, (bulletBox.top - entryBox.top) / scale);
  const lineHeight = cssPixels(getComputedStyle(bulletList).lineHeight);
  const maxLines = Math.max(2, Math.floor(pageHeight / Math.max(lineHeight, 1)));
  const parts = [beforeBullets];

  for (const bullet of Array.from(bulletList.children)) {
    const height = bullet.getBoundingClientRect().height / scale;
    const lineCount = Math.max(1, Math.round(height / Math.max(lineHeight, 1)));
    if (height <= pageHeight || lineCount < 4) {
      parts.push(height);
      continue;
    }

    // An oversized list item can fragment in print. Keep at least two lines on each side of a split.
    let remainingLines = lineCount;
    while (remainingLines > maxLines) {
      const linesForThisPage = Math.max(2, maxLines - 2);
      parts.push(linesForThisPage * lineHeight);
      remainingLines -= linesForThisPage;
    }
    parts.push(Math.max(2, remainingLines) * lineHeight);
  }
  return parts.filter((height) => height > 0);
}

function simulatePageFlow(content: HTMLElement, pageMargin: PageMargin): PageSimulation {
  const paper = content.querySelector<HTMLElement>(".builder-paper");
  if (!paper) return { pageCount: 1, breaks: [] };
  const paperRect = paper.getBoundingClientRect();
  const scale = paper.offsetWidth > 0 ? paperRect.width / paper.offsetWidth : 1;
  const pageHeight = Math.max(1, (297 - pageMargin.top - pageMargin.bottom) * PX_PER_MM);
  const blocks: FlowBlock[] = [];
  const header = paper.querySelector<HTMLElement>(":scope > .resume-header");
  let domCursor = header ? elementBox(header, paperRect, scale).bottom : 0;

  if (header) {
    const box = elementBox(header, paperRect, scale);
    // The following section block already includes the header's trailing margin in its measured flow gap.
    blocks.push({ top: box.top, height: box.height, avoid: true });
    domCursor = box.bottom;
  }

  const resumeContent = paper.querySelector<HTMLElement>(":scope > .resume-content");
  // Sidebar layouts flow their main column; the side column is checked separately below.
  const flowRoot = resumeContent?.querySelector<HTMLElement>("[data-flow-main]") ?? resumeContent;
  for (const section of Array.from(flowRoot?.children ?? [])) {
    const heading = section.querySelector<HTMLElement>(":scope > h3");
    const entries = section.querySelector<HTMLElement>(":scope > div");
    const items = Array.from(entries?.children ?? []);
    if (!heading) continue;

    const headingBox = elementBox(heading, paperRect, scale);
    const firstItem = items[0];
    if (firstItem) {
      const firstBox = elementBox(firstItem, paperRect, scale);
      blocks.push({
        top: headingBox.top,
        height: Math.max(0, firstBox.bottom - domCursor),
        avoid: true,
        ...(firstItem.classList.contains("resume-entry")
          ? { splitParts: splitEntryForOverflow(firstItem, scale, pageHeight) }
          : {})
      });
      domCursor = firstBox.bottom;
      for (const item of items.slice(1)) {
        const box = elementBox(item, paperRect, scale);
        blocks.push({
          top: box.top,
          height: Math.max(0, box.bottom - domCursor),
          avoid: item.classList.contains("resume-entry"),
          leadingGap: Math.max(0, box.top - domCursor),
          ...(item.classList.contains("resume-entry")
            ? { splitParts: splitEntryForOverflow(item, scale, pageHeight) }
            : {})
        });
        domCursor = box.bottom;
      }
    } else {
      blocks.push({
        top: headingBox.top,
        height: Math.max(0, headingBox.bottom - domCursor),
        avoid: true
      });
      domCursor = headingBox.bottom;
    }
  }

  // This is a screen-layout simulation; Chromium can paginate a few pixels differently in print,
  // especially for long entries and multi-column templates. The UI labels the guide approximate.
  let pageCount = 1;
  let used = 0;
  const breaks: PageBreak[] = [];
  const startNextPage = (top: number) => {
    pageCount += 1;
    used = 0;
    breaks.push({ page: pageCount, top });
  };
  const placePart = (height: number, avoid: boolean, top: number, leadingGap = 0) => {
    if (height <= 0) return;
    if (avoid && height <= pageHeight && height > pageHeight - used) {
      startNextPage(top);
      // A flex gap before an entry does not repeat after Chromium pushes that entry to the next page.
      height = Math.max(0, height - leadingGap);
    }
    else if (!avoid && height > pageHeight - used && used > 0) startNextPage(top);

    let remaining = height;
    while (remaining > pageHeight) {
      if (used > 0) startNextPage(top);
      remaining -= pageHeight;
      used = pageHeight;
      startNextPage(top);
    }
    used += remaining;
    if (used > pageHeight + 0.5) {
      startNextPage(top);
      used = remaining;
    }
  };

  for (const block of blocks) {
    if (block.avoid && block.height > pageHeight && block.splitParts?.length) {
      if (block.height <= pageHeight - used) {
        used += block.height;
        continue;
      }
      if (used > 0) startNextPage(block.top);
      let partTop = block.top;
      for (const part of block.splitParts) {
        placePart(part, true, partTop);
        partTop += part;
      }
      continue;
    }
    placePart(block.height, block.avoid, block.top, block.leadingGap);
  }

  // A side column taller than the main column still needs pages of its own.
  const aside = resumeContent?.querySelector<HTMLElement>("[data-flow-aside]");
  if (aside) {
    const box = elementBox(aside, paperRect, scale);
    const paddingTop = cssPixels(getComputedStyle(paper).paddingTop);
    const asidePages = Math.ceil(Math.max(0, box.bottom - paddingTop) / pageHeight);
    while (pageCount < asidePages) {
      pageCount += 1;
      breaks.push({ page: pageCount, top: paddingTop + (pageCount - 1) * pageHeight });
    }
  }

  return { pageCount: Math.max(1, pageCount), breaks };
}

export function PaperPreview({
  children,
  fixedScale,
  ariaHidden = false,
  pageMargin,
  showPageBreaks = false,
  onPageCountChange
}: PaperPreviewProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [availableWidth, setAvailableWidth] = useState(0);
  const [contentHeight, setContentHeight] = useState(A4_PAGE_HEIGHT);
  const [simulation, setSimulation] = useState<PageSimulation>({ pageCount: 1, breaks: [] });

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;

    const measure = () => {
      const nextWidth = Math.ceil(viewport.clientWidth);
      const nextHeight = Math.ceil(content.scrollHeight);
      setAvailableWidth((current) => current === nextWidth ? current : nextWidth);
      setContentHeight((current) => current === nextHeight ? current : nextHeight);
      if (pageMargin) setSimulation(simulatePageFlow(content, pageMargin));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(content);
    const paper = content.querySelector<HTMLElement>(".builder-paper");
    if (paper) observer.observe(paper);

    return () => observer.disconnect();
  }, [pageMargin?.top, pageMargin?.bottom, pageMargin?.left, pageMargin?.right]);

  const scale = fixedScale ?? (availableWidth > 0 ? Math.min(1, availableWidth / A4_WIDTH) : 1);
  const sheetScale = Math.max(0.01, scale);
  const pageCount = pageMargin ? simulation.pageCount : Math.max(1, Math.ceil(contentHeight / A4_PAGE_HEIGHT));
  const sheetHeight = pageCount * A4_PAGE_HEIGHT;
  const reservedWidth = A4_WIDTH * sheetScale;
  const reservedHeight = sheetHeight * sheetScale;

  useLayoutEffect(() => { onPageCountChange?.(pageCount); }, [onPageCountChange, pageCount]);

  return (
    <div
      aria-hidden={ariaHidden}
      className={`w-full overflow-x-hidden bg-canvas ${fixedScale === undefined ? "p-4 sm:p-8" : ""}`}
      data-preview-page-count={pageMargin ? pageCount : undefined}
    >
      <div ref={viewportRef} className="flex w-full justify-center">
        <div
          className="relative shrink-0 overflow-hidden"
          style={{ width: reservedWidth, height: reservedHeight }}
        >
          <div
            className="absolute left-1/2 top-0 h-full w-[794px] -translate-x-1/2"
            style={{ height: `${sheetHeight}px` }}
          >
            <div
              className="relative bg-white shadow-xl shadow-slate-900/15" /* paper: white in every theme */
              style={{
                width: `${A4_WIDTH}px`,
                height: `${sheetHeight}px`,
                transform: `scale(${sheetScale})`,
                transformOrigin: "top center"
              }}
            >
              <div ref={contentRef}>{children}</div>
              {showPageBreaks && simulation.breaks.map((pageBreak) => (
                <div
                  key={pageBreak.page}
                  aria-hidden="true"
                  className="preview-page-break-guide pointer-events-none absolute inset-x-0 z-30 border-t-2 border-dashed border-amber-500"
                  style={{ top: `${pageBreak.top}px` }}
                >
                  <span className="absolute -top-3 right-1 rounded bg-warning-soft px-1.5 py-0.5 text-[9px] font-semibold leading-none text-warning shadow-sm">Page {pageBreak.page}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
