import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Download, Loader2, Printer, Radar, Save } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { buildBuilderPreviewSections } from "@/components/builder-resume-paper";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { BuilderContent, BuilderLayout, BuilderResumeIssue } from "@/lib/types";

function isPopulated(value: string | undefined) {
  return Boolean(value?.trim());
}

function renderBuilderPlainText(content: BuilderContent, layout: BuilderLayout) {
  const lines = [content.contact.name, content.contact.headline, [content.contact.country, content.contact.city, content.contact.postcode].filter(isPopulated).join(", ") || content.contact.location, content.contact.phone, content.contact.email].filter(isPopulated);
  for (const section of buildBuilderPreviewSections(content, layout.sectionOrder)) {
    lines.push("", section.title);
    for (const item of section.items) {
      if (item.title) lines.push(item.title);
      if (item.subtitle) lines.push(item.subtitle);
      if (item.meta) lines.push(item.meta);
      if (item.details) lines.push(item.details);
      if (item.technologies?.length) lines.push(`Technologies: ${item.technologies.join(", ")}`);
      for (const bullet of item.bullets ?? []) lines.push(`• ${bullet}`);
    }
  }
  return lines.join("\n").trim();
}

function downloadBuilderText(content: BuilderContent, layout: BuilderLayout, fileName: string) {
  const blob = new Blob([renderBuilderPlainText(content, layout)], { type: "text/plain;charset=utf-8" });
  downloadBuilderBlob(blob, `${fileName.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "resume"}.txt`);
}

function downloadBuilderBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type BuilderFinalizeActionsProps = {
  resumeId: string;
  resumeName: string;
  content: BuilderContent;
  layout: BuilderLayout;
  issues: BuilderResumeIssue[];
  validationPending: boolean;
  onValidateNow: (content: BuilderContent) => Promise<BuilderResumeIssue[]>;
  onFocusIssue: (issue: BuilderResumeIssue) => void;
  onSaveNow: () => Promise<unknown>;
  onFinish: () => void;
};

export function BuilderFinalizeActions({ resumeId, resumeName, content, layout, issues, validationPending, onValidateNow, onFocusIssue, onSaveNow, onFinish }: BuilderFinalizeActionsProps) {
  const navigate = useNavigate();
  const [openingCheck, setOpeningCheck] = useState(false);
  // Save first so the ATS Checker scores what is on screen.
  const openJobCheck = async () => {
    setOpeningCheck(true);
    try {
      await onSaveNow();
    } catch {
      // The check page still opens; it scores the last saved draft.
    }
    navigate(`/app/check?resumeId=${encodeURIComponent(resumeId)}`);
  };
  const [pdfExporting, setPdfExporting] = useState(false);
  const [pdfExportError, setPdfExportError] = useState<string | null>(null);
  const [pendingExport, setPendingExport] = useState<"text" | "pdf" | null>(null);
  const saveVersion = useMutation({
    mutationFn: async () => {
      await onSaveNow();
      return api.createBuilderVersion(resumeId);
    }
  });
  const performPdfExport = async () => {
    if (pdfExporting) return;
    setPdfExportError(null);
    setPdfExporting(true);
    try {
      try {
        await onSaveNow();
      } catch (error) {
        setPdfExportError(error instanceof ApiError
          ? `Could not save this resume: ${error.message}`
          : "Could not save the latest resume changes. Check your connection and retry.");
        return;
      }

      let blob: Blob;
      try {
        blob = await api.exportBuilderPdf(resumeId);
      } catch (error) {
        setPdfExportError(error instanceof ApiError
          ? error.message
          : "Could not reach the server-side PDF exporter. Check the API connection and retry.");
        return;
      }

      try {
        const fileName = `${resumeName.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "resume"}.pdf`;
        downloadBuilderBlob(blob, fileName);
      } catch {
        setPdfExportError("The PDF was generated, but the browser could not start the download. Check browser download settings and retry.");
      }
    } finally {
      setPdfExporting(false);
    }
  };
  const performExport = async (kind: "text" | "pdf") => {
    if (kind === "text") {
      downloadBuilderText(content, layout, resumeName);
      return;
    }
    await performPdfExport();
  };
  const requestExport = async (kind: "text" | "pdf") => {
    setPdfExportError(null);
    try {
      const latestIssues = await onValidateNow(content);
      if (latestIssues.some((issue) => issue.severity === "error")) {
        setPendingExport(kind);
        return;
      }
      await performExport(kind);
    } catch {
      // The validation panel reports the request error and the export remains available to retry.
    }
  };
  const fixFirstIssue = () => {
    const firstError = issues.find((issue) => issue.severity === "error");
    setPendingExport(null);
    if (firstError) onFocusIssue(firstError);
  };
  const confirmExportAnyway = () => {
    const kind = pendingExport;
    setPendingExport(null);
    if (kind) void performExport(kind);
  };
  const issueErrorCount = issues.filter((issue) => issue.severity === "error").length;

  return (
    <>
      <aside className="min-w-0 xl:sticky xl:top-28 xl:col-start-3" aria-label="Resume actions">
        <div className="flex flex-col items-stretch gap-2 xl:items-end">
          <Button className="w-full justify-end rounded-full" type="button" variant="outline" disabled={validationPending} onClick={() => void requestExport("text")}><Download className="h-4 w-4" /> Download text</Button>
          <Button className="w-full justify-end rounded-full" type="button" variant="outline" disabled={pdfExporting || validationPending} onClick={() => void requestExport("pdf")}>{pdfExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} Print / save PDF</Button>
          <Button className="w-full justify-end rounded-full" type="button" variant="outline" disabled={saveVersion.isPending} onClick={() => saveVersion.mutate()}>{saveVersion.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save version</Button>
          <Button className="w-full justify-end rounded-full" type="button" variant="outline" disabled={openingCheck} onClick={() => void openJobCheck()}>{openingCheck ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radar className="h-4 w-4" />} Check against a job</Button>
          <div className="mt-2 w-full border-t border-border pt-3">
            <Button className="w-full justify-end rounded-full bg-brand text-brand-foreground shadow-sm hover:bg-brand/90" type="button" variant="default" onClick={onFinish}>Finish resume <ArrowRight className="h-4 w-4" /></Button>
          </div>
          {saveVersion.isSuccess && <p className="w-full text-right text-xs text-brand">Version saved.</p>}
          {saveVersion.error && <p className="w-full text-right text-xs text-danger">{saveVersion.error instanceof ApiError ? saveVersion.error.message : "Could not save this version."}</p>}
          {pdfExportError && <p className="w-full text-right text-xs text-danger" role="alert">{pdfExportError}</p>}
        </div>
      </aside>
      {pendingExport && <ConfirmDialog open title="Review before exporting?" description={`${issueErrorCount} errors remain. Fix the issues or export this resume anyway.`} cancelLabel="Fix issues" confirmLabel="Export anyway" confirmVariant="default" onCancel={fixFirstIssue} onConfirm={confirmExportAnyway} />}
    </>
  );
}
