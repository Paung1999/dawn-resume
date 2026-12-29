import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { scrollBehavior } from "@/lib/motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { api, ApiError } from "@/lib/api";
import { BuilderAdditionalSectionsStage } from "@/components/builder-additional-sections-stage";
import { BuilderResumePaper } from "@/components/builder-resume-paper";
import { DawnLogo } from "@/components/dawn-logo";
import { OutOf100 } from "@/components/out-of";
import type { BuilderArrivalState, BuilderContent, BuilderLayout, BuilderResumeIssue } from "@/lib/types";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/lib/use-page-title";
import { PaperPreview } from "@/components/paper-preview";
import { StageNote, StepErrors, TextButton } from "@/components/builder-stage-layout";
import { Button, buttonVariants } from "@/components/ui/button";
import { builderHints } from "@/lib/example-resumes";
import { type StageKey, stages, validStage, stepIssues, fixCount, issueTargetId, startedStepIssues } from "@/components/builder-stage-rules";
import { HeadingStage } from "@/components/builder-heading-stage";
import { EducationStage } from "@/components/builder-education-stage";
import { ExperienceStage } from "@/components/builder-experience-stage";
import { SkillsStage } from "@/components/builder-skills-stage";
import { SummaryStage } from "@/components/builder-summary-stage";
import { FinalizeStage } from "@/components/builder-finalize-stage";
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
  // Every preview on the page (step preview, Finish, template thumbnails) reads the photo from one provider.
  const photo = useBuilderPhoto(resumeId);
  const [content, setContent] = useState<BuilderContent | null>(null);
  const [layout, setLayout] = useState<BuilderLayout | null>(null);
  const [name, setName] = useState("");
  const [savedContentSnapshot, setSavedContentSnapshot] = useState("");
  const [validationErrors, setValidationErrors] = useState<BuilderResumeIssue[]>([]);
  const [resumeIssues, setResumeIssues] = useState<BuilderResumeIssue[] | null>(null);
  const [resumeValidationPending, setResumeValidationPending] = useState(stage === "finalize");
  const [resumeValidationError, setResumeValidationError] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ issue: BuilderResumeIssue; token: number } | null>(null);
  const [focusedPreviewSection, setFocusedPreviewSection] = useState<Exclude<StageKey, "finalize"> | undefined>();
  const stepsRef = useRef<HTMLElement>(null);
  const [offline, setOffline] = useState(() => typeof navigator !== "undefined" && !navigator.onLine);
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
    setValidationErrors([]);
    window.scrollTo(0, 0);
  }, [stage]);

  // On phones the steps scroll sideways, so keep the current one in view.
  const ready = Boolean(content && layout);
  useLayoutEffect(() => {
    const steps = stepsRef.current;
    const current = steps?.querySelector<HTMLElement>("[aria-current]");
    if (steps && current) steps.scrollLeft = current.offsetLeft - (steps.clientWidth - current.offsetWidth) / 2;
  }, [stage, ready]);

  const stagePreviewSection = stage === "finalize" ? undefined : stage;

  useEffect(() => {
    if (!stagePreviewSection) return;
    const onFieldFocus = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) return;
      setFocusedPreviewSection(stagePreviewSection);
      if (window.innerWidth < 1024) return;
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
      // The server checks the writing; the steps know which fields are still missing.
      const issues = [...stages.flatMap((item) => startedStepIssues(item.key, draft)), ...response.issues];
      if (validationRequestRef.current === requestId) setResumeIssues(issues);
      return issues;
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
    // Steps with entries that open and close move focus themselves, in useEntryEditing.
    if (!issue || stage !== issue.location.step || ["education", "experience", "additional"].includes(stage)) return;
    let secondFrame = 0;
    const frame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        const target = document.getElementById(issueTargetId(issue));
        target?.focus({ preventScroll: true });
        target?.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
      });
    });
    return () => { window.cancelAnimationFrame(frame); window.cancelAnimationFrame(secondFrame); };
  }, [focusRequest, stage]);

  const contentHasUnsavedHealthChanges = Boolean(content && savedContentSnapshot && JSON.stringify(content) !== savedContentSnapshot);
  const healthIsStale = contentHasUnsavedHealthChanges || resumeHealth.data?.reviewState === "stale";
  const stageIndex = stages.findIndex((item) => item.key === stage);
  const nextStage = stages[stageIndex + 1]?.key;
  const previousStage = stages[stageIndex - 1]?.key;

  const stepPath = (step: StageKey) => `/app/resumes/${resumeId}/build/${step}`;

  function leaveStep() {
    setFocusRequest(null);
    void saveNow().catch(() => undefined);
  }

  function finishBuilder() {
    void saveNow().then(() => navigate("/app?builder=complete")).catch(() => undefined);
  }

  function goNext() {
    if (!content || !nextStage) return;
    const errors = stepIssues(stage, content);
    if (errors.length) {
      setValidationErrors(errors);
      setFocusRequest({ issue: errors[0], token: Date.now() });
      return;
    }
    leaveStep();
    navigate(stepPath(nextStage));
  }

  function retrySave() {
    save.reset();
    void saveNow().catch(() => undefined);
  }

  if (resume.isError && !content) return (
    <div className="mx-auto max-w-[77.5rem] px-5 py-12 sm:px-8">
      <h1 className="text-[2rem] font-semibold leading-tight">This resume could not be loaded</h1>
      <p className="mt-1.5 text-muted-foreground">It may have been deleted, or the connection dropped.</p>
      <div className="mt-5 flex flex-wrap gap-3"><Button type="button" className="text-base" onClick={() => void resume.refetch()}>Try again</Button><Link to="/app" className={cn(buttonVariants({ variant: "outline" }), "text-base")}>Go to Overview</Link></div>
    </div>
  );
  if (!content || !layout) return <p className="px-5 py-12 text-muted-foreground sm:px-8" role="status">Loading your resume...</p>;

  const hints = builderHints(layout.exampleKey);
  const stepFocus = focusRequest?.issue.location.step === stage ? focusRequest : null;
  const stepErrors = Object.fromEntries(validationErrors.map((issue) => [issueTargetId(issue), issue.message]));
  const saveFailed = offline || Boolean(save.error);
  const saveStatus = offline ? "Offline" : save.isPending ? "Saving..." : save.error ? "Not saved" : "Saved";

  return (
    <ResumePhotoProvider url={photo.url}>
      {/* The top bar stays on screen, so what is focused must stop below it. */}
      <div className="[&_:is(input,select,textarea)]:text-base [&_:is(input,select,textarea,button,summary)]:scroll-mt-32">
        <header className="z-20 border-b bg-card dark:bg-sidebar md:sticky md:top-0">
          <div className="flex items-center gap-x-6 gap-y-2 px-5 pt-3 sm:px-8">
            <Link to="/app" aria-label="Back to overview" onClick={leaveStep} className="flex h-11 shrink-0 items-center rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><DawnLogo themed className="block w-24 lg:w-[7.25rem]" /></Link>
            <input aria-label="Resume name" title="Only you see this name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="off" className="h-11 min-w-0 max-w-[18rem] flex-1 truncate rounded-control border border-transparent bg-transparent px-2.5 !text-lg font-semibold hover:border-input focus-visible:border-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            <span role="status" className={cn("mr-auto whitespace-nowrap", saveFailed ? "font-semibold text-danger" : "hidden text-muted-foreground sm:inline")}>{saveStatus}</span>
            {resumeHealth.data && <span className="hidden whitespace-nowrap text-muted-foreground md:inline">Health <strong className="ml-1 text-xl font-semibold tabular-nums text-foreground">{resumeHealth.data.overallScore}</strong><OutOf100 /></span>}
            {stage !== "finalize" && <Link to={stepPath("finalize")} onClick={leaveStep} className={cn(buttonVariants({ variant: "outline" }), "hidden whitespace-nowrap text-base md:inline-flex")}>Review and download</Link>}
          </div>
          <nav ref={stepsRef} aria-label="Resume steps" className="relative flex gap-7 overflow-x-auto px-5 [scrollbar-width:none] sm:px-8 [&::-webkit-scrollbar]:hidden">
            {stages.map((item) => {
              const active = item.key === stage;
              const fixes = fixCount(item.key, content);
              return (
                <Link key={item.key} to={stepPath(item.key)} onClick={leaveStep} aria-current={active ? "step" : undefined} className={cn("flex h-12 shrink-0 items-center gap-2 whitespace-nowrap border-y-[3px] border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring", active ? "border-b-brand font-semibold text-foreground" : "text-muted-foreground hover:text-foreground")}>
                  {item.label}{fixes > 0 && <span className="text-[0.9375rem] font-semibold text-warning">{fixes} to fix</span>}
                </Link>
              );
            })}
          </nav>
        </header>

        {saveFailed && (
          <div role="alert" className="flex flex-wrap items-center gap-x-5 border-b border-danger-border bg-danger-soft px-5 py-1.5 text-danger sm:px-8">
            <p>{offline ? "You're offline. Your changes are kept in this browser." : save.error instanceof ApiError ? save.error.message : "Your changes could not be saved. They are kept in this browser."}</p>
            <TextButton className="text-danger" onClick={retrySave}>Try again</TextButton>
          </div>
        )}
        {arrival && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-panel-line bg-secondary px-5 py-2.5 sm:px-8" role="status">
            <p className="min-w-0 break-words">{arrival.notice}</p>
            {arrival.checkJob && <TextButton disabled={checkJob.isPending} onClick={() => checkJob.mutate(arrival.checkJob!.id)}>{checkJob.isPending ? "Starting the check..." : `Check against ${arrival.checkJob.title}`}</TextButton>}
            <TextButton className="font-normal" onClick={dismissArrivalBanner}>Dismiss</TextButton>
            {checkJob.error && <p className="basis-full text-danger">{checkJob.error instanceof ApiError ? checkJob.error.message : "Could not start the check."}</p>}
          </div>
        )}

        {stage === "finalize" ? (
          <FinalizeStage resumeId={resumeId!} resumeName={name} content={content} updateContent={setDraftContent} layout={layout} setLayout={setLayout} issues={resumeIssues ?? []} validationPending={resumeValidationPending} validationError={resumeValidationError} health={resumeHealth.data} healthStale={healthIsStale} healthLoading={resumeHealth.isLoading} onValidateNow={validateDraftNow} onFocusIssue={(issue) => { setFocusRequest({ issue, token: Date.now() }); navigate(stepPath(issue.location.step)); }} onSaveNow={saveNow} onFinish={finishBuilder} />
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] lg:min-h-[calc(100vh-6.75rem)] lg:grid-cols-[minmax(0,6fr)_minmax(0,7fr)]">
            <div className="px-5 pb-12 pt-9 sm:px-8 lg:px-10">
              <div className="mx-auto max-w-[40rem]">
                <StepErrors.Provider value={stepErrors}>
                  {stage === "heading" && <HeadingStage content={content} updateContent={setDraftContent} language={layout.spellcheckLanguage} resumeId={resumeId} templateKey={layout.templateKey} />}
                  {stage === "education" && <EducationStage content={content} updateContent={setDraftContent} language={layout.spellcheckLanguage} focusRequest={stepFocus} />}
                  {stage === "experience" && <ExperienceStage hints={hints} resumeId={resumeId!} content={content} updateContent={setDraftContent} language={layout.spellcheckLanguage} focusRequest={stepFocus} />}
                  {stage === "skills" && <SkillsStage hints={hints} resumeId={resumeId!} content={content} updateContent={setDraftContent} />}
                  {stage === "additional" && <BuilderAdditionalSectionsStage content={content} updateContent={setDraftContent} layout={layout} setLayout={setLayout} focusRequest={stepFocus} />}
                  {stage === "summary" && <SummaryStage hints={hints} resumeId={resumeId!} content={content} updateContent={setDraftContent} language={layout.spellcheckLanguage} />}
                </StepErrors.Provider>
                {validationErrors.length > 0 && <div className="mt-7"><StageNote role="alert"><span className="font-semibold">Before you go on:</span> {[...new Set(validationErrors.map((issue) => issue.message))].join(" ")}</StageNote></div>}
                <div className="mt-7 flex justify-between gap-4">
                  {previousStage ? <Link to={stepPath(previousStage)} onClick={leaveStep} className={cn(buttonVariants({ variant: "outline" }), "text-base")}>Back</Link> : <span />}
                  <Button type="button" className="text-base" onClick={goNext}>Next: {stages[stageIndex + 1]?.label}</Button>
                </div>
              </div>
            </div>
            <section aria-label="Resume preview" className="bg-canvas">
              <div className="mx-auto max-w-[48rem] lg:sticky lg:top-[6.75rem] lg:max-h-[calc(100vh-6.75rem)] lg:overflow-y-auto">
                <PaperPreview pageMargin={layout.pageMargin}><BuilderResumePaper content={content} layout={layout} highlightSection={focusedPreviewSection} /></PaperPreview>
              </div>
            </section>
          </div>
        )}
      </div>
    </ResumePhotoProvider>
  );
}
