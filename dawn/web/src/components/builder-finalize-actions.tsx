import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "@/lib/api";
import { buildBuilderPreviewSections } from "@/components/builder-resume-paper";
import { TextButton } from "@/components/builder-stage-layout";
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
};

/** Downloads, asking first when something still needs fixing. */
export function BuilderFinalizeDownload({ resumeId, resumeName, content, layout, issues, validationPending, onValidateNow, onFocusIssue, onSaveNow }: BuilderFinalizeActionsProps) {
  const [pdfExporting, setPdfExporting] = useState(false);
  const [pdfExportError, setPdfExportError] = useState<string | null>(null);
  const [pendingExport, setPendingExport] = useState<"text" | "pdf" | null>(null);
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
    <div className="mt-4 flex flex-col gap-2.5">
      <Button type="button" className="h-[3.25rem] text-lg" disabled={pdfExporting || validationPending} onClick={() => void requestExport("pdf")}>{pdfExporting ? "Making your PDF..." : "Download PDF"}</Button>
      <Button type="button" variant="outline" className="text-base" disabled={validationPending} onClick={() => void requestExport("text")}>Download as text</Button>
      {pdfExportError && <p className="text-danger" role="alert">{pdfExportError}</p>}
      {pendingExport && <ConfirmDialog open title="Download it anyway?" description={`${issueErrorCount === 1 ? "One thing still needs" : `${issueErrorCount} things still need`} fixing on this resume.`} cancelLabel="Fix it first" confirmLabel="Download anyway" confirmVariant="default" onCancel={fixFirstIssue} onConfirm={confirmExportAnyway} />}
    </div>
  );
}

/** Opens a job check with this resume selected. */
export function BuilderJobCheck({ resumeId, onSaveNow }: Pick<BuilderFinalizeActionsProps, "resumeId" | "onSaveNow">) {
  const navigate = useNavigate();
  const [openingCheck, setOpeningCheck] = useState(false);
  // Save first so the check scores what is on screen.
  const openJobCheck = async () => {
    setOpeningCheck(true);
    try {
      await onSaveNow();
    } catch {
      // The check page still opens; it scores the last saved draft.
    }
    navigate(`/app/check?resumeId=${encodeURIComponent(resumeId)}`);
  };
  return <TextButton disabled={openingCheck} onClick={() => void openJobCheck()}>{openingCheck ? "Opening..." : "Check it against a job"}</TextButton>;
}

export function BuilderSaveVersion({ resumeId, onSaveNow }: Pick<BuilderFinalizeActionsProps, "resumeId" | "onSaveNow">) {
  const saveVersion = useMutation({
    mutationFn: async () => {
      await onSaveNow();
      return api.createBuilderVersion(resumeId);
    }
  });
  return (
    <>
      <TextButton disabled={saveVersion.isPending} onClick={() => saveVersion.mutate()}>{saveVersion.isPending ? "Saving..." : "Save version"}</TextButton>
      {saveVersion.data && <p role="status">Version {saveVersion.data.versionNumber} saved.</p>}
      {saveVersion.error && <p className="text-danger" role="alert">{saveVersion.error instanceof ApiError ? saveVersion.error.message : "Could not save this version."}</p>}
    </>
  );
}
