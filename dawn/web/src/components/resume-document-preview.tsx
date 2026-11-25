import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { ChevronLeft, ChevronRight, FileText, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import type { ResumePreview } from "@/lib/types";
import { Button } from "@/components/ui/button";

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

  if (isPdf) {
    return <div className="space-y-4 p-4 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-accent px-4 py-3 text-xs text-accent-foreground"><span><strong>Original PDF preview</strong> · fitted to the card with no nested browser toolbar.</span>{pdf && <div className="flex items-center gap-2"><span className="font-medium">Page {pageNumber} of {pdf.numPages}</span><Button type="button" variant="outline" size="sm" aria-label="Previous page" disabled={pageNumber <= 1} onClick={() => setPageNumber((current) => current - 1)}><ChevronLeft className="h-4 w-4" /> Previous</Button><Button type="button" variant="outline" size="sm" aria-label="Next page" disabled={pageNumber >= pdf.numPages} onClick={() => setPageNumber((current) => current + 1)}>Next <ChevronRight className="h-4 w-4" /></Button></div>}</div><div ref={canvasContainerRef} className="flex max-h-[760px] min-h-[520px] justify-center overflow-y-auto [scrollbar-gutter:stable] overflow-x-hidden rounded-2xl border bg-canvas p-4 shadow-inner sm:p-6">{sourceFile.isLoading && <div className="flex items-center gap-2 self-center text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin text-brand" /> Loading the original document...</div>}{(sourceFile.isError || pdfError) && <div className="flex max-w-sm flex-col items-center justify-center self-center text-center"><FileText className="h-8 w-8 text-danger" /><p className="mt-3 text-sm font-medium">Visual preview unavailable</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{pdfError || "The original PDF could not be loaded. The ATS-readable text is still available below."}</p></div>}<canvas ref={canvasRef} className={pdf && !pdfError ? "h-auto max-w-full rounded-sm bg-card shadow-xl" : "hidden"} /></div><details className="rounded-xl border bg-surface-muted px-4 py-3"><summary className="cursor-pointer text-sm font-medium text-subtle">Show ATS-readable text</summary><pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap border-t pt-3 font-sans text-xs leading-6 text-muted-foreground">{data.preview.text || "No readable text was found."}</pre></details></div>;
  }

  if (isDocx && docxPreview.data?.html) {
    const srcDoc = `<!doctype html><html><head><meta charset="UTF-8"><style>body{font-family:Arial,sans-serif;color:#1e293b;line-height:1.5;margin:0;padding:32px;background:#fff;overflow-x:hidden}img{max-width:100%;height:auto}table{max-width:100%;border-collapse:collapse}td,th{padding:6px;border:1px solid #cbd5e1}h1,h2,h3{color:#0f172a}a{color:#0f766e}</style></head><body>${docxPreview.data.html}</body></html>`;
    return <div className="space-y-4 p-4 sm:p-6"><div className="rounded-xl border bg-accent px-4 py-3 text-xs text-accent-foreground"><strong>Original DOCX preview</strong> · images and document structure are preserved where available.</div><div className="overflow-hidden rounded-2xl border bg-canvas shadow-inner"><iframe title="Uploaded DOCX resume preview" srcDoc={srcDoc} sandbox="" className="h-[720px] w-full bg-card" /></div><details className="rounded-xl border bg-surface-muted px-4 py-3"><summary className="cursor-pointer text-sm font-medium text-subtle">Show ATS-readable text</summary><pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap border-t pt-3 font-sans text-xs leading-6 text-muted-foreground">{data.preview.text || "No readable text was found."}</pre></details></div>;
  }

  return <div className="space-y-4 p-5 sm:p-7">{isDocx && docxPreview.isLoading && <div className="flex items-center gap-2 rounded-xl border bg-surface-muted px-4 py-3 text-xs text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin text-brand" /> Preparing the original DOCX preview...</div>}{isDocx && docxPreview.isError && <div className="rounded-xl bg-warning-soft px-4 py-3 text-xs text-warning">The visual DOCX preview could not be loaded, so we are showing the ATS-readable text below.</div>}<div className="rounded-xl border bg-surface-muted px-4 py-3 text-xs text-muted-foreground"><span className="font-medium text-subtle">ATS-readable text:</span> {data.file?.format === "DOCX" ? "DOCX files are analyzed as text in the browser preview." : "text from your structured resume"}</div><pre className="max-h-[560px] overflow-auto whitespace-pre-wrap rounded-2xl border bg-card p-5 font-sans text-sm leading-7 text-subtle shadow-inner">{data.preview.text || "No readable text was found."}</pre>{data.file?.warnings?.length ? <div className="rounded-xl bg-warning-soft p-4 text-sm text-warning"><p className="font-medium">Review these parsing notes</p><ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-warning">{data.file.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul></div> : null}</div>;
}
