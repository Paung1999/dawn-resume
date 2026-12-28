import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { api } from "@/lib/api";
import type { ResumePreview } from "@/lib/types";
import { Button } from "@/components/ui/button";

/** Paper stays white in both themes. */
const SHEET = "bg-white shadow-xl shadow-slate-900/15";

/** An uploaded resume in its original layout where possible. The panel around it is the page's own. */
export function ResumeDocumentPreview({ resumeId, data }: { resumeId: string; data: ResumePreview }) {
  const isPdf = data.file?.format === "PDF";
  const isDocx = data.file?.format === "DOCX";
  const sourceFile = useQuery({
    queryKey: ["resume-source-file", resumeId],
    queryFn: () => api.getResumeSourceFile(resumeId),
    enabled: isPdf
  });
  const docxPreview = useQuery({
    queryKey: ["resume-docx-preview", resumeId],
    queryFn: () => api.getResumeDocxPreview(resumeId),
    enabled: isDocx
  });
  const pdfRef = useRef<PDFDocumentProxy | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);
  const measuredWidthRef = useRef(0);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [containerWidth, setContainerWidth] = useState(0);
  const [pdfError, setPdfError] = useState("");

  useEffect(() => {
    if (!sourceFile.data) return;
    let cancelled = false;
    setPdfError("");
    void (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        const document = await pdfjs.getDocument({ data: new Uint8Array(await sourceFile.data.arrayBuffer()) }).promise;
        if (cancelled) {
          await document.cleanup();
          return;
        }
        if (pdfRef.current) await pdfRef.current.cleanup();
        pdfRef.current = document;
        setPdf(document);
        setPageNumber(1);
      } catch {
        if (!cancelled) setPdfError("The PDF could not be rendered in the visual preview.");
      }
    })();
    return () => { cancelled = true; };
  }, [sourceFile.data]);

  useEffect(() => () => {
    renderTaskRef.current?.cancel();
    if (pdfRef.current) void pdfRef.current.cleanup();
  }, []);

  useEffect(() => {
    if (!pdf || !canvasContainerRef.current) return;
    const element = canvasContainerRef.current;
    const measure = () => {
      const nextWidth = element.clientWidth;
      if (Math.abs(nextWidth - measuredWidthRef.current) <= 1) return;
      measuredWidthRef.current = nextWidth;
      setContainerWidth(nextWidth);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [pdf]);

  useEffect(() => {
    if (!pdf || !canvasRef.current || !containerWidth) return;
    let cancelled = false;
    void (async () => {
      try {
        const previousRender = renderTaskRef.current;
        previousRender?.cancel();
        if (previousRender) {
          try {
            await previousRender.promise;
          } catch {
            // A resize or page change cancels the previous render intentionally.
          }
        }
        if (cancelled || !canvasRef.current) return;
        const page = await pdf.getPage(pageNumber);
        if (cancelled || !canvasRef.current) return;
        const baseViewport = page.getViewport({ scale: 1 });
        const scale = Math.max(0.35, containerWidth / baseViewport.width);
        const viewport = page.getViewport({ scale });
        const outputScale = window.devicePixelRatio || 1;
        const canvas = canvasRef.current;
        const context = canvas.getContext("2d");
        if (!context) return;
        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        context.setTransform(outputScale, 0, 0, outputScale, 0, 0);
        const renderTask = page.render({ canvas, canvasContext: context, viewport });
        renderTaskRef.current = renderTask;
        await renderTask.promise;
        if (renderTaskRef.current === renderTask) renderTaskRef.current = null;
      } catch (error) {
        if (!cancelled && (!(error instanceof Error) || error.name !== "RenderingCancelledException")) {
          setPdfError("This PDF page could not be rendered.");
        }
      }
    })();
    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
    };
  }, [containerWidth, pageNumber, pdf]);

  if (isPdf && !sourceFile.isError && !pdfError) {
    return (
      <div className="space-y-4">
        <div ref={canvasContainerRef}>
          {!pdf && <p className="text-muted-foreground">Opening your resume...</p>}
          <canvas ref={canvasRef} role="img" aria-label={`Page ${pageNumber} of ${data.resume.name}`} className={pdf ? `h-auto max-w-full ${SHEET}` : "hidden"} />
        </div>
        {pdf && pdf.numPages > 1 && (
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" disabled={pageNumber <= 1} onClick={() => setPageNumber((current) => current - 1)}>Previous page</Button>
            <Button type="button" variant="outline" disabled={pageNumber >= pdf.numPages} onClick={() => setPageNumber((current) => current + 1)}>Next page</Button>
            <span role="status" className="text-muted-foreground">Page {pageNumber} of {pdf.numPages}</span>
          </div>
        )}
      </div>
    );
  }

  if (isDocx && docxPreview.isLoading) return <p className="text-muted-foreground">Opening your resume...</p>;

  if (isDocx && docxPreview.data?.html) {
    const srcDoc = `<!doctype html><html><head><meta charset="UTF-8"><style>body{font-family:Arial,sans-serif;color:#1e293b;line-height:1.5;margin:0;padding:32px;background:#fff;overflow-x:hidden}img{max-width:100%;height:auto}table{max-width:100%;border-collapse:collapse}td,th{padding:6px;border:1px solid #cbd5e1}h1,h2,h3{color:#0f172a}a{color:#0f766e}</style></head><body>${docxPreview.data.html}</body></html>`;
    return <iframe title="Uploaded DOCX resume preview" srcDoc={srcDoc} sandbox="" className={`block h-[42rem] w-full ${SHEET}`} />;
  }

  // Text files, and files whose own layout could not be shown.
  return (
    <div className="space-y-4">
      {(isPdf || isDocx) && <p role="status" className="text-muted-foreground">The original layout could not be shown, so this is the text dawn reads.</p>}
      <pre tabIndex={0} aria-label="Resume text" className={`max-h-[42rem] overflow-auto whitespace-pre-wrap break-words p-6 font-sans text-sm leading-6 text-slate-900 ${SHEET}`}>{data.preview.text || "No readable text was found."}</pre>
    </div>
  );
}
