import { useCallback, useEffect, useRef, useState } from "react";
import { scrollBehavior } from "@/lib/motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, Eye, FileText, Loader2, RefreshCw, Save } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { BuilderAdditionalSectionsStage } from "@/components/builder-additional-sections-stage";
import { accentOptions } from "@/components/template-gallery";
import { DawnLogo } from "@/components/dawn-logo";
import { FONTS, fontGroups, type FontDef } from "@/lib/font-registry";
import type { BuilderArrivalState, BuilderContent, BuilderLayout, BuilderResumeIssue } from "@/lib/types";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/lib/use-page-title";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type StageKey, type FoundationStage, stages, foundationStages, validStage, validateStage, stageComplete, stageHasContent, completionPercent, issueTargetId, fallbackIssueTarget } from "@/components/builder-stage-rules";
import { HeadingStage } from "@/components/builder-heading-stage";
import { EducationStage } from "@/components/builder-education-stage";
import { ExperienceStage } from "@/components/builder-experience-stage";
import { SkillsStage } from "@/components/builder-skills-stage";
import { SummaryStage } from "@/components/builder-summary-stage";
import { FinalizeStage } from "@/components/builder-finalize-stage";
import { BuilderPreviewDialog } from "@/components/builder-preview-dialog";
import { ResumePhotoProvider } from "@/components/resume-primitives";
import { useBuilderPhoto } from "@/lib/resume-photo";

function draftSnapshot(draft: { content: BuilderContent; layout: BuilderLayout; name: string }) {
  return JSON.stringify([draft.content, draft.layout, draft.name]);
}

export function ResumeBuilderPage() {
  const { resumeId, stage: stageParam } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  // Set by the import and tailor pages; kept while moving between stages until dismissed.
  const [arrival, setArrival] = useState(() => {
    const state = location.state as Partial<BuilderArrivalState> | null;
    return typeof state?.notice === "string" ? state as BuilderArrivalState : undefined;
  });
  const dismissArrivalBanner = () => {
    setArrival(undefined);
    navigate(location.pathname, { replace: true, state: null });
  };
  const stage = validStage(stageParam);
  usePageTitle(`${stages.find((item) => item.key === stage)?.label ?? "Resume"} · Resume Builder`);
  const resume = useQuery({
    queryKey: ["builder-resume", resumeId],
    queryFn: () => api.getBuilderResume(resumeId!),
    enabled: Boolean(resumeId)
  });
  const resumeHealth = useQuery({
    queryKey: ["builder-resume-health", resumeId],
    queryFn: () => api.getBuilderResumeHealth(resumeId!),
    enabled: Boolean(resumeId)
  });
  // Every preview on the page (stage preview, Finalize, template thumbnails) reads the photo from one provider.
  const photo = useBuilderPhoto(resumeId);
  const [content, setContent] = useState<BuilderContent | null>(null);
  const [layout, setLayout] = useState<BuilderLayout | null>(null);
  const [name, setName] = useState("");
  const [savedContentSnapshot, setSavedContentSnapshot] = useState("");
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [resumeIssues, setResumeIssues] = useState<BuilderResumeIssue[] | null>(null);
  const [resumeValidationPending, setResumeValidationPending] = useState(stage === "finalize");
  const [resumeValidationError, setResumeValidationError] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ issue: BuilderResumeIssue; token: number } | null>(null);
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [focusedPreviewSection, setFocusedPreviewSection] = useState<Exclude<StageKey, "finalize"> | undefined>();
  const [offline, setOffline] = useState(() => typeof navigator !== "undefined" && !navigator.onLine);
  const closePreviewDialog = useCallback(() => setPreviewDialogOpen(false), []);
  const hydratedId = useRef("");
  const savedUpdatedAt = useRef("");
  const savePromiseRef = useRef<Promise<unknown> | null>(null);
  const draftRef = useRef<{ content: BuilderContent; layout: BuilderLayout; name: string } | null>(null);
  // The draft as the server last stored it. Saving an identical draft would only bump updatedAt, which reorders the
  // "Your resumes" list and changes its "Edited" date even though the user changed nothing.
  const savedDraftRef = useRef("");
  const skipHydrationAutoSaveRef = useRef(false);
  const validationRequestRef = useRef(0);
  const recoveryKey = `dawn:resume-builder:${resumeId}`;

  useEffect(() => {
    if (!resume.data || hydratedId.current === resume.data.id) return;
    hydratedId.current = resume.data.id;
    savedUpdatedAt.current = resume.data.updatedAt;
    skipHydrationAutoSaveRef.current = true;

    type RecoveryDraft = { content?: BuilderContent; layout?: BuilderLayout; name?: string };
    let recovered: RecoveryDraft | undefined;
    try {
      const stored = window.localStorage.getItem(recoveryKey);
      if (stored) recovered = JSON.parse(stored) as RecoveryDraft;
    } catch {
      recovered = undefined;
    }

    setContent(recovered?.content ?? resume.data.content);
    setLayout(recovered?.layout ?? resume.data.layout);
    setName(recovered?.name ?? resume.data.name);
    setSavedContentSnapshot(JSON.stringify(resume.data.content));
    savedDraftRef.current = draftSnapshot({ content: resume.data.content, layout: resume.data.layout, name: resume.data.name });
  }, [recoveryKey, resume.data]);

  useEffect(() => {
    if (content && layout) {
      draftRef.current = { content, layout, name };
      try {
        window.localStorage.setItem(recoveryKey, JSON.stringify({ content, layout, name }));
      } catch {
        // Local recovery is best effort; the server remains the source of truth after a successful save.
      }
    }
  }, [content, layout, name, recoveryKey]);

  useEffect(() => {
    const onOffline = () => setOffline(true);
    const onOnline = () => setOffline(false);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  useEffect(() => {
    setFocusedPreviewSection(undefined);
    setPreviewDialogOpen(false);
  }, [stage]);

  const stagePreviewSection = stage === "finalize" ? undefined : stage;

  useEffect(() => {
    if (!stagePreviewSection) return;
    const onFieldFocus = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) return;
      setFocusedPreviewSection(stagePreviewSection);
      if (window.innerWidth < 1280) return;
      window.requestAnimationFrame(() => {
        document.getElementById(`builder-preview-section-${stagePreviewSection}`)?.scrollIntoView({ behavior: scrollBehavior(), block: "nearest" });
      });
    };
    document.addEventListener("focusin", onFieldFocus);
    return () => document.removeEventListener("focusin", onFieldFocus);
  }, [stagePreviewSection]);

  const save = useMutation({
    mutationFn: (input: { content: BuilderContent; layout: BuilderLayout; name: string }) => api.updateBuilderResume(resumeId!, {
      content: input.content,
      layout: input.layout,
      name: input.name,
      expectedUpdatedAt: savedUpdatedAt.current || undefined
    }),
    onSuccess: (updated, variables) => {
      savedUpdatedAt.current = updated.updatedAt;
      setSavedContentSnapshot(JSON.stringify(variables.content));
      savedDraftRef.current = draftSnapshot(variables);
      queryClient.setQueryData(["builder-resume", resumeId], updated);
      queryClient.invalidateQueries({ queryKey: ["builder-resumes"] });
      queryClient.invalidateQueries({ queryKey: ["builder-resume-health", resumeId] });
      try {
        window.localStorage.removeItem(recoveryKey);
      } catch {
        // Ignore storage cleanup failures.
      }
    }
  });

  const saveNow = () => {
    if (!draftRef.current) return Promise.resolve();
    if (savePromiseRef.current) return savePromiseRef.current;
    if (draftSnapshot(draftRef.current) === savedDraftRef.current) return Promise.resolve();
    const promise = save.mutateAsync(draftRef.current).finally(() => {
      savePromiseRef.current = null;
    });
    savePromiseRef.current = promise;
    return promise;
  };

  // Saves pending edits first so the check scores what is on screen.
  const checkJob = useMutation({
    mutationFn: async (jobId: string) => {
      await saveNow();
      return api.createAnalysis(resumeId!, jobId);
    },
    onSuccess: (analysis) => navigate(`/app/analyses/${analysis.id}`)
  });

  useEffect(() => {
    if (!content || !layout || !hydratedId.current) return;
    if (skipHydrationAutoSaveRef.current) {
      skipHydrationAutoSaveRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      if (draftRef.current && !save.isPending) void saveNow().catch(() => undefined);
    }, 850);
    return () => window.clearTimeout(timer);
  }, [content, layout, name]);

  const setDraftContent = (updater: (current: BuilderContent) => BuilderContent) => {
    setValidationErrors([]);
    setContent((current) => current ? updater(current) : current);
  };

  const validateDraftNow = useCallback(async (draft: BuilderContent) => {
    if (!resumeId) return [] as BuilderResumeIssue[];
    const requestId = ++validationRequestRef.current;
    setResumeValidationPending(true);
    setResumeValidationError(null);
    try {
      const response = await api.validateBuilderResume(resumeId, draft);
      if (validationRequestRef.current === requestId) setResumeIssues(response.issues);
      return response.issues;
    } catch (error) {
      if (validationRequestRef.current === requestId) setResumeValidationError(error instanceof ApiError ? error.message : "Could not review this resume right now.");
      throw error;
    } finally {
      if (validationRequestRef.current === requestId) setResumeValidationPending(false);
    }
  }, [resumeId]);

  useEffect(() => {
    if (stage !== "finalize" || !content) return;
    validationRequestRef.current += 1;
    setResumeValidationPending(true);
    const timer = window.setTimeout(() => { void validateDraftNow(content).catch(() => undefined); }, 300);
    return () => {
      window.clearTimeout(timer);
      validationRequestRef.current += 1;
      setResumeValidationPending(false);
    };
  }, [stage, content, validateDraftNow]);

  useEffect(() => {
    const issue = focusRequest?.issue;
    if (!issue || stage !== issue.location.step || ((issue.location.step === "experience" || issue.location.step === "education" || issue.location.step === "additional") && issue.location.entryId)) return;
    let secondFrame = 0;
    const frame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        const target = document.getElementById(issueTargetId(issue));
        (target ?? fallbackIssueTarget(issue))?.focus();
        (target ?? fallbackIssueTarget(issue))?.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
      });
    });
    return () => { window.cancelAnimationFrame(frame); window.cancelAnimationFrame(secondFrame); };
  }, [focusRequest, stage]);

  const completion = content ? completionPercent(content) : 0;
  const contentHasUnsavedHealthChanges = Boolean(content && savedContentSnapshot && JSON.stringify(content) !== savedContentSnapshot);
  const healthIsStale = contentHasUnsavedHealthChanges || resumeHealth.data?.reviewState === "stale";
  const healthStatusLabel = resumeHealth.isError
    ? "Score unavailable"
    : healthIsStale
      ? "Stale · content changed"
      : resumeHealth.data?.reviewState === "current"
        ? "Current"
        : resumeHealth.data?.reviewState === "unavailable"
          ? "AI review unavailable"
          : "Not checked yet";
  const hasResumeErrors = Boolean(resumeIssues?.some((issue) => issue.severity === "error"));
  const stageIndex = stages.findIndex((item) => item.key === stage);
  const nextStage = stages[stageIndex + 1]?.key;
  const previousStage = stages[Math.max(stageIndex - 1, 0)]?.key;

  function moveTo(next: StageKey) {
    void saveNow().catch(() => undefined);
    navigate(`/app/resumes/${resumeId}/build/${next}`);
  }

  function finishBuilder() {
    void saveNow().then(() => navigate("/app?builder=complete")).catch(() => undefined);
  }

  function goNext() {
    if (!content || !nextStage) return;
    const errors = validateStage(stage, content);
    if (errors.length) {
      setValidationErrors(errors);
      return;
    }
    setValidationErrors([]);
    moveTo(nextStage);
  }

  function retrySave() {
    save.reset();
    void saveNow().catch(() => undefined);
  }

  if (resume.isLoading || !content || !layout) return <div className="flex min-h-[560px] items-center justify-center gap-3 text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin text-brand" /> Loading your builder...</div>;
  if (resume.isError) return <div className="mx-auto max-w-xl py-16 text-center"><p className="eyebrow">Resume Builder</p><h1 className="mt-3 text-2xl font-semibold">This builder draft is unavailable.</h1><p className="mt-2 text-sm text-muted-foreground">It may have been archived or you may need to reload the page.</p><Link to="/app/resumes/new" className={cn(buttonVariants(), "mt-6")}>Start another resume</Link></div>;

  const statusLabel = offline ? "Offline · Retry" : save.isPending ? "Saving..." : save.error ? "Save failed" : "Saved";
  const highlightSection = focusedPreviewSection ?? (stage === "heading" ? "heading" : foundationStages.includes(stage as FoundationStage) ? stage as FoundationStage : stage === "summary" ? "summary" : stage === "skills" ? "skills" : undefined);

  return (
    <ResumePhotoProvider url={photo.url}>
    <div className="builder-workspace min-h-screen dark:bg-background">
      <header className="sticky top-0 z-20 flex flex-col gap-3 glass border-b px-5 py-4 dark:bg-card/95 dark:backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="flex min-w-0 items-center gap-3"><Link to="/app" className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Back to dashboard"><ArrowLeft className="h-4 w-4" /></Link><div className="min-w-0"><p className="truncate text-sm font-semibold">Resume Builder</p><div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span className={cn("inline-flex items-center gap-1", (offline || save.error) && "text-danger")}><Save className="h-3 w-3" />{statusLabel}</span><span aria-hidden="true">·</span><span>{hasResumeErrors ? "Needs review" : resumeValidationError ? "Review unavailable" : resumeValidationPending && stage === "finalize" ? "Reviewing content..." : `${completion}% complete`}</span>{(offline || save.error) && <Button type="button" variant="ghost" size="sm" className="h-6 px-2 text-xs text-subtle" onClick={retrySave}><RefreshCw className="h-3 w-3" /> Retry</Button>}</div></div></div>
        <div className="flex items-center gap-2"><Input aria-label="Internal resume name" value={name} onChange={(event) => setName(event.target.value)} className="h-9 w-full max-w-[240px] bg-card text-xs" autoComplete="off" /><Badge className="hidden border-brand-border bg-accent text-accent-foreground sm:inline-flex">Draft</Badge></div>
      </header>

      <div className={cn("grid", stage !== "finalize" ? "lg:grid-cols-[250px_minmax(0,1fr)]" : "lg:grid-cols-[250px_minmax(0,1fr)]")}>
        <aside className="border-b bg-slate-950 px-5 py-7 text-white lg:sticky lg:top-[73px] lg:h-[calc(100vh-73px)] lg:self-start lg:overflow-y-auto lg:border-b-0 lg:px-6">
          <div className="flex items-center gap-2 text-sm font-semibold"><DawnLogo className="block w-32" /><span>builder</span></div>
          <div className="mt-8 rounded-xl border border-slate-700 bg-slate-900/70 p-3" aria-live="polite">
            <div className="flex items-center justify-between gap-2"><p className="text-xs font-medium text-slate-300">Resume health</p><span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium", healthIsStale ? "bg-amber-200 text-amber-950" : "bg-slate-700 text-slate-200")}>{healthStatusLabel}</span></div>
            <div className="mt-2 flex items-baseline gap-2"><span className="text-3xl font-semibold tracking-tight text-white">{resumeHealth.data?.overallScore ?? "—"}</span><span className="text-xs text-slate-400">/ 100</span><Badge className="ml-auto border-teal-300/30 bg-teal-300/10 text-teal-200">{resumeHealth.data?.grade ?? "—"}</Badge></div>
          </div>
          <nav aria-label="Resume builder stages" className="mt-8 grid grid-cols-2 gap-2 lg:block lg:space-y-2">
            {stages.map((item, index) => {
              const completed = stageComplete(item.key, content);
              const attention = stageHasContent(item.key, content) && !completed;
              const active = item.key === stage;
              return <button key={item.key} type="button" onClick={() => moveTo(item.key)} aria-current={active ? "step" : undefined} className={cn("group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition", active ? "bg-white text-slate-950" : "text-slate-300 hover:bg-slate-800 hover:text-white")}><span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs", active ? "border-slate-950 bg-slate-950 text-white" : completed ? "border-teal-300 bg-teal-300 text-slate-950" : attention ? "border-amber-300 text-amber-200" : "border-slate-600 text-slate-300")}>{completed ? <Check className="h-4 w-4" /> : attention ? "!" : index + 1}</span><span className="min-w-0"><span className="block text-sm font-medium">{item.label}</span><span className={cn("mt-0.5 hidden text-[11px] lg:block", active ? "text-slate-500" : "text-slate-500")}>{item.description}</span></span></button>;
            })}
          </nav>
        </aside>

        <div className={cn("min-w-0 dark:bg-background", stage === "finalize" ? "px-3 py-7 sm:px-5 lg:px-7 xl:px-8 2xl:px-10" : "px-5 py-9 sm:px-8 lg:px-10 xl:px-14")}>
          <div className={cn("mx-auto", stage === "finalize" ? "w-full max-w-[1600px]" : "w-full max-w-5xl")}>
            {arrival && (
              <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-brand-border bg-accent p-4 text-sm text-accent-foreground sm:flex-row sm:items-start" role="status">
                <FileText className="mt-0.5 hidden h-4 w-4 shrink-0 text-brand sm:block" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p>{arrival.notice}</p>
                  {checkJob.error && <p className="mt-1 text-danger">{checkJob.error instanceof ApiError ? checkJob.error.message : "Could not start the check."}</p>}
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {arrival.checkJob && (
                    <Button type="button" size="sm" disabled={checkJob.isPending} onClick={() => checkJob.mutate(arrival.checkJob!.id)}>
                      {checkJob.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Starting check...</> : <>Check against {arrival.checkJob.title}</>}
                    </Button>
                  )}
                  <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={dismissArrivalBanner}>Dismiss</Button>
                </div>
              </div>
            )}
            {stage !== "finalize" && <div className="mb-6 flex flex-wrap items-center justify-between gap-3 glass rounded-2xl border px-4 py-3"><div><p className="text-sm font-semibold text-foreground">Quick style</p><p className="text-xs text-muted-foreground">Adjust the resume typography and accent as you build.</p></div><div className="flex flex-wrap items-center gap-2"><select aria-label="Resume font" value={layout.typographyKey} onChange={(event) => setLayout({ ...layout, typographyKey: event.target.value as BuilderLayout["typographyKey"] })} className="h-9 rounded-lg border border-input bg-card px-3 text-sm">{fontGroups.map((group) => <optgroup key={group} label={group}>{FONTS.filter((font) => font.group === group).map((font: FontDef) => <option key={font.key} value={font.key}>{font.note ? `${font.label} (${font.note})` : font.label}</option>)}</optgroup>)}</select><div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1" aria-label="Resume accent color">{accentOptions.map((option) => <button key={option.key} type="button" title={option.name} aria-label={`Set ${option.name} accent`} aria-pressed={layout.accentColor === option.key} onClick={() => setLayout({ ...layout, accentColor: option.key })} className={cn("h-6 w-6 rounded-full", option.swatch, layout.accentColor === option.key && "ring-2 ring-offset-2 ring-foreground")} />)}</div><Button type="button" size="sm" variant={layout.boldBody ? "default" : "outline"} aria-pressed={layout.boldBody} onClick={() => setLayout({ ...layout, boldBody: !layout.boldBody })} className="font-bold">B</Button><Button type="button" variant="outline" onClick={() => setPreviewDialogOpen(true)}><Eye className="h-4 w-4" />Show preview</Button></div></div>}
            {stage === "heading" && <HeadingStage content={content} updateContent={setDraftContent} errors={validationErrors} language={layout.spellcheckLanguage} resumeId={resumeId} templateKey={layout.templateKey} />}
            {stage === "education" && <EducationStage content={content} updateContent={setDraftContent} errors={validationErrors} language={layout.spellcheckLanguage} focusRequest={focusRequest?.issue.location.step === "education" ? focusRequest : null} />}
            {stage === "experience" && <ExperienceStage resumeId={resumeId!} content={content} updateContent={setDraftContent} errors={validationErrors} language={layout.spellcheckLanguage} focusRequest={focusRequest?.issue.location.step === "experience" ? focusRequest : null} />}
            {stage === "skills" && <SkillsStage resumeId={resumeId!} content={content} updateContent={setDraftContent} errors={validationErrors} />}
            {stage === "additional" && <BuilderAdditionalSectionsStage content={content} updateContent={setDraftContent} errors={validationErrors} layout={layout} setLayout={setLayout} focusRequest={focusRequest?.issue.location.step === "additional" ? focusRequest : null} />}
            {stage === "summary" && <SummaryStage resumeId={resumeId!} content={content} updateContent={setDraftContent} errors={validationErrors} language={layout.spellcheckLanguage} />}
            {stage === "finalize" && <FinalizeStage resumeId={resumeId!} resumeName={name} content={content} updateContent={setDraftContent} layout={layout} setLayout={setLayout} issues={resumeIssues ?? []} validationPending={resumeValidationPending} validationError={resumeValidationError} health={resumeHealth.data} healthStale={healthIsStale} healthLoading={resumeHealth.isLoading} onValidateNow={validateDraftNow} onFocusIssue={(issue) => { setFocusRequest({ issue, token: Date.now() }); navigate(`/app/resumes/${resumeId}/build/${issue.location.step}`); }} onSaveNow={saveNow} onFinish={finishBuilder} />}
            <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t pt-5"><Button variant="ghost" onClick={() => previousStage && moveTo(previousStage)} disabled={stageIndex === 0}><ArrowLeft className="h-4 w-4" /> Back</Button><div className="flex flex-wrap justify-end gap-3">{stageIndex < stages.length - 1 ? <Button size="lg" onClick={goNext}>Next: {stages[stageIndex + 1]?.label} <ArrowRight className="h-4 w-4" /></Button> : <Button size="lg" onClick={() => void saveNow().catch(() => undefined)} disabled={save.isPending}><Save className="h-4 w-4" /> {save.isPending ? "Saving..." : "Save draft"}</Button>}</div></div>
            {validationErrors.length > 0 && <p className="mt-3 text-right text-xs text-danger" role="alert">Complete the highlighted details before continuing.</p>}
            {save.error && <p className="mt-2 text-right text-xs text-danger">{save.error instanceof ApiError ? save.error.message : "Your edits are kept locally. Retry when the connection is ready."}</p>}
          </div>
        </div>

        {stage !== "finalize" && previewDialogOpen && <BuilderPreviewDialog content={content} layout={layout} highlightSection={highlightSection} onClose={closePreviewDialog} />}
      </div>
    </div>
    </ResumePhotoProvider>
  );
}
