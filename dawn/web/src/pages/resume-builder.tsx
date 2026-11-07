import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FilePlus2,
  GripVertical,
  Lightbulb,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  X
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { BuilderResumePaper, buildBuilderPreviewSections } from "@/components/builder-resume-paper";
import { BuilderAdditionalSectionsStage } from "@/components/builder-additional-sections-stage";
import { DawnLogo } from "@/components/dawn-logo";
import { PaperPreview } from "@/components/paper-preview";
import { getTemplateDef, templateRegistry, type TemplateKey, type TemplateCategory } from "@/lib/template-registry";
import { FONTS } from "@/lib/font-registry";
import type {
  BuilderContent,
  BuilderEducationEntry,
  BuilderExperienceEntry,
  BuilderLayout,
  BuilderResumeHealth,
  BuilderResumeIssue,
  ResumeCheckFinding,
  BuilderSkillGroup,
  BuilderSpellcheckIssue
} from "@/lib/types";
import { DEFAULT_PAGE_MARGIN } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

type StageKey = "heading" | "education" | "experience" | "skills" | "additional" | "summary" | "finalize";
type FoundationStage = "heading" | "education" | "experience";

const stages: Array<{ key: StageKey; label: string; description: string }> = [
  { key: "heading", label: "Heading", description: "How employers can reach you" },
  { key: "education", label: "Education", description: "Degrees and training" },
  { key: "experience", label: "Experience", description: "Your strongest work" },
  { key: "skills", label: "Skills", description: "Relevant capabilities" },
  { key: "additional", label: "Additional sections", description: "Projects, certifications, and awards" },
  { key: "summary", label: "Summary", description: "Your professional story" },
  { key: "finalize", label: "Finalize", description: "Design and review" }
];

const foundationStages: FoundationStage[] = ["heading", "education", "experience"];

function makeId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function validStage(value: string | undefined): StageKey {
  return stages.some((stage) => stage.key === value) ? value as StageKey : "heading";
}

function isPopulated(value: string | undefined) {
  return Boolean(value?.trim());
}

function bulletNeedsDetails(value: string) {
  return /\[[^\]]*\]|\{[^}]*\}|\bXX\s*%|\bTBD\b|\blorem\b/i.test(value);
}

function entryHasContent(entry: object) {
  return Object.entries(entry).some(([key, value]) => {
    if (key === "id" || typeof value === "boolean") return false;
    return Array.isArray(value) ? value.some((item) => typeof item === "string" && isPopulated(item)) : typeof value === "string" && isPopulated(value);
  });
}

function emailError(value: string | undefined, required = false) {
  if (!isPopulated(value)) return required ? "Email address is required." : undefined;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value!.trim()) ? undefined : "Enter a valid email address.";
}

function phoneError(value: string | undefined, required = false) {
  if (!isPopulated(value)) return required ? "Phone number is required." : undefined;
  return /^[+()\d\s.-]{7,60}$/.test(value!.trim()) ? undefined : "Enter a valid phone number.";
}

function urlError(value: string | undefined, required = false) {
  if (!isPopulated(value)) return required ? "URL is required." : undefined;
  try {
    const url = new URL(value!.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? undefined : "Use an http:// or https:// URL.";
  } catch {
    return "Enter a valid URL, including https://.";
  }
}

function educationEntryError(entry: BuilderEducationEntry): string | undefined {
  if (!entryHasContent(entry)) return undefined;
  if (!isPopulated(entry.degree)) return "Add a degree or qualification.";
  if (!isPopulated(entry.institution)) return "Add the institution.";
  return undefined;
}

function experienceEntryError(entry: BuilderExperienceEntry): string | undefined {
  if (!entryHasContent(entry)) return undefined;
  if (!isPopulated(entry.title)) return "Add the job title.";
  if (!isPopulated(entry.employer)) return "Add the employer.";
  return undefined;
}

function validateStage(stage: StageKey, content: BuilderContent) {
  if (stage === "heading") {
    const errors = [
      !isPopulated(content.contact.name) ? "Enter your full name." : undefined,
      emailError(content.contact.email, true),
      phoneError(content.contact.phone, true),
      !isPopulated(content.contact.headline) ? "Enter a professional headline." : undefined,
      !isPopulated(content.contact.country) && !isPopulated(content.contact.location) ? "Enter your country or region." : undefined,
      ...(content.contact.links ?? []).flatMap((link, index) => [
        !isPopulated(link.label) || !isPopulated(link.url) ? `Complete link ${index + 1}, or remove it.` : undefined,
        urlError(link.url)
      ])
    ];
    return errors.filter((error): error is string => Boolean(error));
  }

  if (stage === "education") return content.education.map(educationEntryError).filter((error): error is string => Boolean(error));
  if (stage === "experience") return content.experience.map(experienceEntryError).filter((error): error is string => Boolean(error));
  if (stage === "skills") return content.skills.map((group): string | undefined => {
    const hasCategory = isPopulated(group.category);
    const hasItems = group.items.some(isPopulated);
    return hasCategory && !hasItems ? "Add at least one skill to each named group." : undefined;
  }).filter((error): error is string => Boolean(error));
  if (stage === "additional") return [
    ...content.projects.flatMap((entry) => urlError(entry.url) ? [`${entry.name || "Project"}: ${urlError(entry.url)}`] : []),
    ...content.certifications.flatMap((entry) => urlError(entry.url) ? [`${entry.name || "Certification"}: ${urlError(entry.url)}`] : [])
  ];
  if (stage === "summary") return content.summary.trim().length >= 20 ? [] : ["Write a summary of at least 20 characters, or continue editing before moving on."];
  return [];
}

function stageComplete(stage: StageKey, content: BuilderContent): boolean {
  if (validateStage(stage, content).length > 0) return false;
  switch (stage) {
    case "heading": return isPopulated(content.contact.name) && isPopulated(content.contact.email);
    case "education": return content.education.some((entry) => entryHasContent(entry));
    case "experience": return content.experience.some((entry) => entryHasContent(entry));
    case "skills": return content.skills.some((group) => group.items.some(isPopulated));
    case "additional": return true;
    case "summary": return content.summary.trim().length >= 20;
    case "finalize": return stages.slice(0, -1).every((item) => stageComplete(item.key, content));
  }
}

function stageHasContent(stage: StageKey, content: BuilderContent) {
  if (stage === "heading") return Object.values(content.contact).some((value) => Array.isArray(value) ? value.length > 0 : isPopulated(String(value)));
  if (stage === "education") return content.education.some(entryHasContent);
  if (stage === "experience") return content.experience.some(entryHasContent);
  if (stage === "skills") return content.skills.some((group) => isPopulated(group.category) || group.items.some(isPopulated));
  if (stage === "additional") return content.projects.some(entryHasContent) || content.certifications.some(entryHasContent) || content.awards.some(entryHasContent);
  if (stage === "summary") return isPopulated(content.summary);
  return stage === "finalize" && stageComplete(stage, content);
}

function completionPercent(content: BuilderContent) {
  const completed = stages.filter((stage) => stageComplete(stage.key, content)).length;
  return Math.round(completed / stages.length * 100);
}

function issueTargetId(issue: BuilderResumeIssue) {
  const { field, entryId } = issue.location;
  if (field === "summary") return "builder-summary";
  if (field.startsWith("contact.")) {
    const contactField = field.slice("contact.".length);
    return ({ name: "builder-name-field", headline: "builder-headline", country: "builder-country", location: "builder-country", city: "builder-city", postcode: "builder-postcode", phone: "builder-phone", email: "builder-email" } as Record<string, string>)[contactField] ?? "builder-headline";
  }
  const linkMatch = /^links\[(\d+)\]\.(label|url)$/.exec(field);
  if (linkMatch) return `builder-link-${linkMatch[2]}-${linkMatch[1]}`;
  if (!entryId) return "builder-headline";
  const bulletMatch = /^bullets\[(\d+)\]$/.exec(field);
  if (bulletMatch) return `${entryId}-bullet-${bulletMatch[1]}`;
  const itemMatch = /^(items|technologies)\[(\d+)\]$/.exec(field);
  if (itemMatch) return `${entryId}-${itemMatch[1]}`;
  if (field === "startDate") return `${entryId}-start`;
  if (field === "endDate") return `${entryId}-end`;
  if (field === "employmentType") return `${entryId}-type`;
  return `${entryId}-${field}`;
}

function fallbackIssueTarget(issue: BuilderResumeIssue) {
  if (issue.location.step === "skills") {
    return document.querySelector<HTMLElement>("textarea[id$='-items'], input[id$='-category']")
      ?? document.getElementById("builder-add-skill-group");
  }
  if (issue.location.step === "education") return document.querySelector<HTMLElement>("input[id$='-degree']");
  if (issue.location.step === "experience") return document.querySelector<HTMLElement>("input[id$='-title']")
    ?? Array.from(document.querySelectorAll<HTMLElement>("button")).find((button) => button.textContent?.includes("Add more experience"));
  if (issue.location.step === "additional") return document.querySelector<HTMLElement>("#additional-sections-stage button");
  if (issue.location.step === "summary") return document.getElementById("builder-summary");
  return document.getElementById("builder-headline");
}

function resumeHealthRecommendationIssue(finding: ResumeCheckFinding, content: BuilderContent): BuilderResumeIssue {
  const text = `${finding.section} ${finding.title} ${finding.suggestedAction}`.toLowerCase();
  if (text.includes("summary")) {
    return { id: `health-${finding.id}`, severity: "warning", rule: "resume-health-recommendation", message: finding.suggestedAction, location: { step: "summary", field: "summary" } };
  }
  if (/contact|email|phone/.test(text)) {
    const title = finding.title.toLowerCase();
    const field = title.includes("phone") ? "contact.phone" : "contact.email";
    return { id: `health-${finding.id}`, severity: "warning", rule: "resume-health-recommendation", message: finding.suggestedAction, location: { step: "heading", field } };
  }
  if (text.includes("skill")) {
    const group = content.skills[0];
    return { id: `health-${finding.id}`, severity: "warning", rule: "resume-health-recommendation", message: finding.suggestedAction, location: { step: "skills", ...(group ? { entryId: group.id } : {}), field: "items[0]" } };
  }
  if (/project|certification|award/.test(text)) {
    if (text.includes("certification")) {
      const entry = content.certifications[0];
      return { id: `health-${finding.id}`, severity: "warning", rule: "resume-health-recommendation", message: finding.suggestedAction, location: { step: "additional", ...(entry ? { entryId: entry.id } : {}), field: "name" } };
    }
    if (text.includes("award")) {
      const entry = content.awards[0];
      return { id: `health-${finding.id}`, severity: "warning", rule: "resume-health-recommendation", message: finding.suggestedAction, location: { step: "additional", ...(entry ? { entryId: entry.id } : {}), field: "title" } };
    }
    const entry = content.projects[0];
    return { id: `health-${finding.id}`, severity: "warning", rule: "resume-health-recommendation", message: finding.suggestedAction, location: { step: "additional", ...(entry ? { entryId: entry.id } : {}), field: "bullets[0]" } };
  }
  const entry = content.experience[0];
  return { id: `health-${finding.id}`, severity: "warning", rule: "resume-health-recommendation", message: finding.suggestedAction, location: { step: "experience", ...(entry ? { entryId: entry.id } : {}), field: "bullets[0]" } };
}

export function ResumeBuilderStartPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const create = useMutation({
    mutationFn: () => api.createBuilderResume({ name: name.trim() || "Untitled resume" }),
    onSuccess: (resume) => navigate(`/app/resumes/${resume.id}/build/heading`)
  });

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 lg:px-12 lg:py-16">
      <div className="max-w-2xl">
        <p className="eyebrow">Resume Builder</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">Build your resume from the facts that matter.</h1>
        <p className="mt-4 text-base leading-7 text-muted-foreground">dawn will guide you through your contact details, education, and experience. Your draft stays editable as you move between stages.</p>
      </div>

      <Card className="mt-10 overflow-hidden border-slate-900 bg-slate-950 text-white">
        <CardContent className="grid gap-10 p-7 md:grid-cols-[1.1fr_0.9fr] md:p-10">
          <div className="flex flex-col justify-between gap-10">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold"><DawnLogo className="block w-32" /><span>builder</span></div>
              <h2 className="mt-6 max-w-xl text-3xl font-semibold tracking-tight">A calm, guided foundation for a stronger resume.</h2>
              <p className="mt-4 max-w-xl text-sm leading-6 text-slate-300">Start with a blank resume. You can revisit each foundation stage, reorder entries, and see the saved document take shape alongside your work.</p>
            </div>
            <div className="grid gap-3 text-sm text-slate-300 sm:grid-cols-3">
              {stages.slice(0, 3).map((stage, index) => <div key={stage.key} className="flex items-center gap-2"><span className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-700 text-xs text-teal-300">{index + 1}</span>{stage.label}</div>)}
            </div>
          </div>

          <div className="rounded-2xl bg-white p-6 text-slate-950 shadow-xl shadow-black/20 md:p-8">
            <div className="flex items-center gap-3"><FilePlus2 className="h-5 w-5 text-teal-700" /><div><p className="font-semibold">Start a blank resume</p><p className="text-xs text-muted-foreground">Choose an internal name for your draft.</p></div></div>
            <form className="mt-7 space-y-5" onSubmit={(event) => { event.preventDefault(); create.mutate(); }}>
              <div className="space-y-2"><Label htmlFor="builder-name">Resume name</Label><Input id="builder-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Product engineer resume" autoComplete="off" /><p className="text-xs text-muted-foreground">This owner-facing label will not appear on the resume.</p></div>
              {create.error && <p className="text-sm text-red-700">{create.error instanceof ApiError ? create.error.message : "Could not start the builder."}</p>}
              <Button type="submit" size="lg" className="w-full" disabled={create.isPending}>{create.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Creating draft...</> : <>Start building <ArrowRight className="h-4 w-4" /></>}</Button>
            </form>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function ResumeBuilderPage() {
  const { resumeId, stage: stageParam } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const stage = validStage(stageParam);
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
        document.getElementById(`builder-preview-section-${stagePreviewSection}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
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
    const promise = save.mutateAsync(draftRef.current).finally(() => {
      savePromiseRef.current = null;
    });
    savePromiseRef.current = promise;
    return promise;
  };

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
        (target ?? fallbackIssueTarget(issue))?.scrollIntoView({ behavior: "smooth", block: "center" });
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

  if (resume.isLoading || !content || !layout) return <div className="flex min-h-[560px] items-center justify-center gap-3 text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin text-teal-700" /> Loading your builder...</div>;
  if (resume.isError) return <div className="mx-auto max-w-xl py-16 text-center"><p className="eyebrow">Resume Builder</p><h1 className="mt-3 text-2xl font-semibold">This builder draft is unavailable.</h1><p className="mt-2 text-sm text-muted-foreground">It may have been archived or you may need to reload the page.</p><Link to="/app/resumes/new" className="mt-6 inline-flex"><Button>Start another resume</Button></Link></div>;

  const statusLabel = offline ? "Offline · Retry" : save.isPending ? "Saving..." : save.error ? "Save failed" : "Saved";
  const highlightSection = focusedPreviewSection ?? (stage === "heading" ? "heading" : foundationStages.includes(stage as FoundationStage) ? stage as FoundationStage : stage === "summary" ? "summary" : stage === "skills" ? "skills" : undefined);

  return (
    <div className="builder-workspace min-h-screen bg-slate-100">
      <header className="sticky top-0 z-20 flex flex-col gap-3 border-b bg-white/95 px-5 py-4 shadow-sm backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="flex min-w-0 items-center gap-3"><Link to="/app" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-950" aria-label="Back to dashboard"><ArrowLeft className="h-4 w-4" /></Link><div className="min-w-0"><p className="truncate text-sm font-semibold">Resume Builder</p><div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span className={cn("inline-flex items-center gap-1", (offline || save.error) && "text-red-700")}><Save className="h-3 w-3" />{statusLabel}</span><span aria-hidden="true">·</span><span>{hasResumeErrors ? "Needs review" : resumeValidationError ? "Review unavailable" : resumeValidationPending && stage === "finalize" ? "Reviewing content..." : `${completion}% complete`}</span>{(offline || save.error) && <Button type="button" variant="ghost" size="sm" className="h-6 px-2 text-xs text-slate-700" onClick={retrySave}><RefreshCw className="h-3 w-3" /> Retry</Button>}</div></div></div>
        <div className="flex items-center gap-2"><Input aria-label="Internal resume name" value={name} onChange={(event) => setName(event.target.value)} className="h-9 w-full max-w-[240px] bg-white text-xs" autoComplete="off" /><Badge className="hidden border-teal-200 bg-teal-50 text-teal-800 sm:inline-flex">Draft</Badge></div>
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

        <main className={cn("min-w-0 bg-white", stage === "finalize" ? "px-3 py-7 sm:px-5 lg:px-7 xl:px-8 2xl:px-10" : "px-5 py-9 sm:px-8 lg:px-10 xl:px-14")}>
          <div className={cn("mx-auto", stage === "finalize" ? "w-full max-w-[1600px]" : "w-full max-w-5xl")}>
            {stage !== "finalize" && <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"><div><p className="text-sm font-semibold text-slate-900">Quick style</p><p className="text-xs text-slate-500">Adjust the resume typography and accent as you build.</p></div><div className="flex flex-wrap items-center gap-2"><select aria-label="Resume font" value={layout.typographyKey} onChange={(event) => setLayout({ ...layout, typographyKey: event.target.value as BuilderLayout["typographyKey"] })} className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm">{FONTS.map((font) => <option key={font.key} value={font.key}>{font.label}</option>)}</select><div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1" aria-label="Resume accent color">{accentOptions.map((option) => <button key={option.key} type="button" title={option.name} aria-label={`Set ${option.name} accent`} aria-pressed={layout.accentColor === option.key} onClick={() => setLayout({ ...layout, accentColor: option.key })} className={cn("h-6 w-6 rounded-full", option.swatch, layout.accentColor === option.key && "ring-2 ring-offset-2 ring-slate-700")} />)}</div><Button type="button" size="sm" variant={layout.boldBody ? "default" : "outline"} aria-pressed={layout.boldBody} onClick={() => setLayout({ ...layout, boldBody: !layout.boldBody })} className="font-bold">B</Button><Button type="button" variant="outline" onClick={() => setPreviewDialogOpen(true)}><Eye className="h-4 w-4" />Show preview</Button></div></div>}
            {stage === "heading" && <HeadingStage content={content} updateContent={setDraftContent} errors={validationErrors} language={layout.spellcheckLanguage} />}
            {stage === "education" && <EducationStage content={content} updateContent={setDraftContent} errors={validationErrors} language={layout.spellcheckLanguage} focusRequest={focusRequest?.issue.location.step === "education" ? focusRequest : null} />}
            {stage === "experience" && <ExperienceStage resumeId={resumeId!} content={content} updateContent={setDraftContent} errors={validationErrors} language={layout.spellcheckLanguage} focusRequest={focusRequest?.issue.location.step === "experience" ? focusRequest : null} />}
            {stage === "skills" && <SkillsStage resumeId={resumeId!} content={content} updateContent={setDraftContent} errors={validationErrors} />}
            {stage === "additional" && <BuilderAdditionalSectionsStage content={content} updateContent={setDraftContent} errors={validationErrors} layout={layout} setLayout={setLayout} focusRequest={focusRequest?.issue.location.step === "additional" ? focusRequest : null} />}
            {stage === "summary" && <SummaryStage resumeId={resumeId!} content={content} updateContent={setDraftContent} errors={validationErrors} language={layout.spellcheckLanguage} />}
            {stage === "finalize" && <FinalizeStage resumeId={resumeId!} resumeName={name} content={content} updateContent={setDraftContent} layout={layout} setLayout={setLayout} issues={resumeIssues ?? []} validationPending={resumeValidationPending} validationError={resumeValidationError} health={resumeHealth.data} healthStale={healthIsStale} healthLoading={resumeHealth.isLoading} onValidateNow={validateDraftNow} onFocusIssue={(issue) => { setFocusRequest({ issue, token: Date.now() }); navigate(`/app/resumes/${resumeId}/build/${issue.location.step}`); }} onSaveNow={saveNow} onFinish={finishBuilder} />}
            <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t pt-5"><Button variant="ghost" onClick={() => previousStage && moveTo(previousStage)} disabled={stageIndex === 0}><ArrowLeft className="h-4 w-4" /> Back</Button><div className="flex flex-wrap justify-end gap-3">{stageIndex < stages.length - 1 ? <Button size="lg" onClick={goNext}>Next: {stages[stageIndex + 1]?.label} <ArrowRight className="h-4 w-4" /></Button> : <Button size="lg" onClick={() => void saveNow().catch(() => undefined)} disabled={save.isPending}><Save className="h-4 w-4" /> {save.isPending ? "Saving..." : "Save draft"}</Button>}</div></div>
            {validationErrors.length > 0 && <p className="mt-3 text-right text-xs text-red-700" role="alert">Complete the highlighted details before continuing.</p>}
            {save.error && <p className="mt-2 text-right text-xs text-red-700">{save.error instanceof ApiError ? save.error.message : "Your edits are kept locally. Retry when the connection is ready."}</p>}
          </div>
        </main>

        {stage !== "finalize" && previewDialogOpen && <BuilderPreviewDialog content={content} layout={layout} highlightSection={highlightSection} onClose={closePreviewDialog} />}
      </div>
    </div>
  );
}

function BuilderPreviewDialog({ content, layout, highlightSection, onClose }: { content: BuilderContent; layout: BuilderLayout; highlightSection?: Exclude<StageKey, "finalize">; onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusInitial = window.requestAnimationFrame(() => {
      const firstFocusable = dialogRef.current?.querySelector<HTMLElement>("button, input, textarea, select, [href], [tabindex]:not([tabindex='-1'])");
      (firstFocusable ?? dialogRef.current)?.focus();
    });
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>("button, input, textarea, select, [href], [tabindex]:not([tabindex='-1'])")).filter((element) => !element.hasAttribute("disabled"));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    window.addEventListener("keydown", trapFocus);
    return () => {
      window.cancelAnimationFrame(focusInitial);
      window.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("keydown", trapFocus);
      returnFocus?.focus();
    };
  }, [onClose]);

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation"><div ref={dialogRef} tabIndex={-1} className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="builder-preview-dialog-title"><div className="flex shrink-0 items-center justify-between gap-4 border-b px-5 py-4"><div><p className="eyebrow">Resume preview</p><h2 id="builder-preview-dialog-title" className="mt-1 text-xl font-semibold">Your resume</h2></div><Button type="button" size="icon" variant="ghost" aria-label="Close resume preview" onClick={onClose}><X className="h-5 w-5" /></Button></div><div className="min-h-0 overflow-y-auto"><PaperPreview><BuilderResumePaper content={content} layout={layout} highlightSection={highlightSection} /></PaperPreview></div></div></div>;
}

function Field({ label, id, children, hint, error, valid, required }: { label: string; id: string; children: ReactNode; hint?: string; error?: string; valid?: boolean; required?: boolean }) {
  return <div className="space-y-2"><div className="flex items-center justify-between gap-2"><Label htmlFor={id}>{label}{required && <span className="ml-1 text-red-600" aria-hidden="true">*</span>}</Label>{valid && <CheckCircle2 className="h-4 w-4 text-teal-700" aria-label="Valid" />}</div>{children}{error && <p className="text-xs text-red-700" role="alert">{error}</p>}{hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}</div>;
}

function StageIntro({ eyebrow, title, description, tip, errors, wide = false, children }: { eyebrow: string; title: string; description: string; tip?: string; errors?: string[]; wide?: boolean; children: ReactNode }) {
  return <div className={cn("w-full", wide ? "max-w-none" : "mx-auto max-w-4xl")}><p className="eyebrow">{eyebrow}</p><h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1><p className="mt-3 max-w-3xl text-base leading-7 text-muted-foreground">{description}</p>{tip && <div className="mt-6 flex max-w-3xl items-start gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-4 text-sm leading-6 text-teal-950"><Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" /><p>{tip}</p></div>}{errors && errors.length > 0 && <div className="mt-5 max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900" role="alert"><p className="font-medium">A few details need your attention</p><ul className="mt-2 list-disc space-y-1 pl-5">{Array.from(new Set(errors)).map((error) => <li key={error}>{error}</li>)}</ul></div>}<div className="mt-8">{children}</div></div>;
}

function HeadingStage({ content, updateContent, errors, language }: { content: BuilderContent; updateContent: (updater: (current: BuilderContent) => BuilderContent) => void; errors: string[]; language: BuilderLayout["spellcheckLanguage"] }) {
  const updateContact = (field: "name" | "headline" | "country" | "city" | "postcode" | "phone" | "email", value: string) => updateContent((current) => ({ ...current, contact: { ...current.contact, [field]: value } }));
  const nameError = !isPopulated(content.contact.name) ? "Full name is required." : undefined;
  const headlineError = !isPopulated(content.contact.headline) ? "Professional headline is required." : undefined;
  const countryValue = content.contact.country ?? content.contact.location ?? "";
  const countryError = !isPopulated(countryValue) ? "Country or region is required." : undefined;
  const emailFieldError = emailError(content.contact.email, true);
  const phoneFieldError = phoneError(content.contact.phone, true);
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState<string | undefined>();

  const addLink = () => {
    const label = linkLabel.trim();
    const url = linkUrl.trim();
    const error = !label ? "Add a label for the link." : urlError(url, true);
    if (error) {
      setLinkError(error);
      return;
    }
    updateContent((current) => ({ ...current, contact: { ...current.contact, links: [...(current.contact.links ?? []), { label, url }] } }));
    setLinkLabel("");
    setLinkUrl("");
    setLinkError(undefined);
  };

  return <StageIntro eyebrow="Step 1 of 7" title="How should employers reach you?" description="Add the contact details and professional context you want at the top of your resume." tip="Use a professional email address and a headline that accurately describes the work you want next." errors={errors}><div className="space-y-7"><Card><CardHeader><CardTitle className="text-base">Contact details</CardTitle><CardDescription>Fields marked with an asterisk are required to continue.</CardDescription></CardHeader><CardContent className="grid gap-5 sm:grid-cols-2"><Field id="builder-name-field" label="Full name" required valid={!nameError} error={nameError}><Input id="builder-name-field" value={content.contact.name} onChange={(event) => updateContact("name", event.target.value)} placeholder="Your full name" autoComplete="name" aria-invalid={Boolean(nameError)} /></Field><Field id="builder-headline" label="Professional headline" required error={headlineError} valid={!headlineError}><Input id="builder-headline" value={content.contact.headline ?? ""} onChange={(event) => updateContact("headline", event.target.value)} placeholder="Product designer" aria-invalid={Boolean(headlineError)} spellCheck lang={language} /></Field><Field id="builder-country" label="Country or region" required error={countryError} valid={!countryError}><Input id="builder-country" value={countryValue} onChange={(event) => updateContact("country", event.target.value)} placeholder="Country or region" autoComplete="country-name" aria-invalid={Boolean(countryError)} /></Field><Field id="builder-city" label="City"><Input id="builder-city" value={content.contact.city ?? ""} onChange={(event) => updateContact("city", event.target.value)} placeholder="City" autoComplete="address-level2" /></Field><Field id="builder-postcode" label="Postcode" hint="Optional — leave this blank if it is not useful in your region."><Input id="builder-postcode" value={content.contact.postcode ?? ""} onChange={(event) => updateContact("postcode", event.target.value)} placeholder="Postcode" autoComplete="postal-code" /></Field><Field id="builder-phone" label="Phone" required error={phoneFieldError} valid={!phoneFieldError}><Input id="builder-phone" type="tel" value={content.contact.phone ?? ""} onChange={(event) => updateContact("phone", event.target.value)} placeholder="+1 555 0100" autoComplete="tel" aria-invalid={Boolean(phoneFieldError)} /></Field><Field id="builder-email" label="Email address" required error={emailFieldError} valid={!emailFieldError}><Input id="builder-email" type="email" value={content.contact.email ?? ""} onChange={(event) => updateContact("email", event.target.value)} placeholder="you@example.com" autoComplete="email" aria-invalid={Boolean(emailFieldError)} /></Field></CardContent></Card>

      <Card><CardHeader><CardTitle className="text-base">Links</CardTitle><CardDescription>Optional — add a portfolio, LinkedIn profile, or another professional link.</CardDescription></CardHeader><CardContent className="space-y-4">{(content.contact.links ?? []).map((link, index) => { const error = urlError(link.url); return <div key={`${link.label}-${index}`} className="rounded-xl border border-slate-200 p-4"><div className="grid gap-4 sm:grid-cols-[0.8fr_1.2fr_auto]"><Field id={`builder-link-label-${index}`} label="Label"><Input id={`builder-link-label-${index}`} value={link.label} onChange={(event) => updateContent((current) => ({ ...current, contact: { ...current.contact, links: current.contact.links?.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item) } }))} placeholder="LinkedIn" /></Field><Field id={`builder-link-url-${index}`} label="URL" error={error} valid={!error}><Input id={`builder-link-url-${index}`} type="url" value={link.url} onChange={(event) => updateContent((current) => ({ ...current, contact: { ...current.contact, links: current.contact.links?.map((item, itemIndex) => itemIndex === index ? { ...item, url: event.target.value } : item) } }))} placeholder="https://linkedin.com/in/you" aria-invalid={Boolean(error)} /></Field><Button type="button" size="icon" variant="ghost" className="mt-7" aria-label={`Remove ${link.label || `link ${index + 1}`}`} onClick={() => updateContent((current) => ({ ...current, contact: { ...current.contact, links: current.contact.links?.filter((_, itemIndex) => itemIndex !== index) } }))}><Trash2 className="h-4 w-4 text-red-600" /></Button></div></div>; })}<div className="grid gap-4 rounded-xl border border-dashed border-slate-300 p-4 sm:grid-cols-[0.8fr_1.2fr_auto]"><Field id="builder-new-link-label" label="Label"><Input id="builder-new-link-label" value={linkLabel} onChange={(event) => { setLinkLabel(event.target.value); setLinkError(undefined); }} placeholder="Portfolio" /></Field><Field id="builder-new-link-url" label="URL" error={linkError}><Input id="builder-new-link-url" type="url" value={linkUrl} onChange={(event) => { setLinkUrl(event.target.value); setLinkError(undefined); }} placeholder="https://example.com" /></Field><Button type="button" variant="outline" className="mt-7" onClick={addLink}><Plus className="h-4 w-4" /> Add link</Button></div></CardContent></Card></div></StageIntro>;
}

function EducationStage({ content, updateContent, errors, language, focusRequest }: { content: BuilderContent; updateContent: (updater: (current: BuilderContent) => BuilderContent) => void; errors: string[]; language: BuilderLayout["spellcheckLanguage"]; focusRequest: { issue: BuilderResumeIssue; token: number } | null }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  useEffect(() => {
    const entryId = focusRequest?.issue.location.entryId;
    if (focusRequest?.issue.location.step === "education" && entryId && editingId !== entryId) setEditingId(entryId);
  }, [focusRequest, editingId]);
  useEffect(() => {
    const issue = focusRequest?.issue;
    if (issue?.location.step !== "education" || !issue.location.entryId || editingId !== issue.location.entryId) return;
    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(issueTargetId(issue)) ?? fallbackIssueTarget(issue);
      target?.focus();
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusRequest, editingId]);
  const update = (id: string, patch: Partial<BuilderEducationEntry>) => updateContent((current) => ({ ...current, education: current.education.map((entry) => entry.id === id ? { ...entry, ...patch } : entry) }));
  const add = () => { const id = makeId("education"); updateContent((current) => ({ ...current, education: [...current.education, { id }] })); setEditingId(id); };
  const remove = (id: string) => { updateContent((current) => ({ ...current, education: current.education.filter((entry) => entry.id !== id) })); if (editingId === id) setEditingId(null); };
  const move = (index: number, direction: -1 | 1) => updateContent((current) => ({ ...current, education: moveItem(current.education, index, direction) }));

  return <StageIntro eyebrow="Step 2 of 7" title="What education should employers see?" description="Add degrees, training, or other study that supports the roles you want next." tip="Only the details you save here appear in the document. Prompts about missing details stay in the builder." errors={errors}><div className="space-y-4">{content.education.map((entry, index) => { const error = educationEntryError(entry); const isEditing = editingId === entry.id; return <Card key={entry.id} className="border-slate-200"><CardHeader className="flex-row items-start justify-between gap-4 pb-4"><div className="min-w-0"><Badge className={cn("border-slate-200", error ? "bg-amber-50 text-amber-800" : "bg-slate-50 text-slate-600")}>Education {index + 1}</Badge><CardTitle className="mt-3 truncate text-base">{entry.degree || entry.institution || "New education entry"}</CardTitle><CardDescription className="mt-1">{entry.institution && entry.degree ? `${entry.institution}${entry.location ? ` · ${entry.location}` : ""}` : error || "Add the saved details you want employers to see."}</CardDescription>{error && <p className="mt-2 text-xs text-amber-800" role="status">Needs attention: {error}</p>}</div><div className="flex shrink-0 gap-1"><Button type="button" size="sm" variant="outline" onClick={() => setEditingId(isEditing ? null : entry.id)} aria-expanded={isEditing}>{isEditing ? <><ChevronUp className="h-4 w-4" /> Hide</> : <><ChevronDown className="h-4 w-4" /> Edit</>}</Button><Button type="button" size="icon" variant="ghost" aria-label="Move education up" onClick={() => move(index, -1)} disabled={index === 0}><ArrowUp className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label="Move education down" onClick={() => move(index, 1)} disabled={index === content.education.length - 1}><ArrowDown className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label="Delete education" onClick={() => remove(entry.id)}><Trash2 className="h-4 w-4 text-red-600" /></Button></div></CardHeader>{isEditing && <CardContent className="grid gap-4 border-t pt-5 sm:grid-cols-2"><Field id={`${entry.id}-degree`} label="Degree or qualification"><Input id={`${entry.id}-degree`} value={entry.degree ?? ""} onChange={(event) => update(entry.id, { degree: event.target.value })} placeholder="Bachelor of Science" /></Field><Field id={`${entry.id}-institution`} label="Institution"><Input id={`${entry.id}-institution`} value={entry.institution ?? ""} onChange={(event) => update(entry.id, { institution: event.target.value })} placeholder="University name" /></Field><Field id={`${entry.id}-field`} label="Field of study"><Input id={`${entry.id}-field`} value={entry.fieldOfStudy ?? ""} onChange={(event) => update(entry.id, { fieldOfStudy: event.target.value })} placeholder="Computer science" /></Field><Field id={`${entry.id}-location`} label="Location"><Input id={`${entry.id}-location`} value={entry.location ?? ""} onChange={(event) => update(entry.id, { location: event.target.value })} placeholder="City, country" /></Field><Field id={`${entry.id}-start`} label="Start date"><Input id={`${entry.id}-start`} value={entry.startDate ?? ""} onChange={(event) => update(entry.id, { startDate: event.target.value })} placeholder="2019" /></Field><Field id={`${entry.id}-end`} label="End date"><Input id={`${entry.id}-end`} value={entry.inProgress ? "" : entry.endDate ?? ""} disabled={entry.inProgress} onChange={(event) => update(entry.id, { endDate: event.target.value })} placeholder="2023" /></Field><label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2"><input type="checkbox" checked={entry.inProgress ?? false} onChange={(event) => update(entry.id, { inProgress: event.target.checked })} className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600" /> This education is in progress</label><div className="space-y-2 sm:col-span-2"><Label htmlFor={`${entry.id}-details`}>Coursework, honors, or description <span className="font-normal text-muted-foreground">(optional)</span></Label><Textarea id={`${entry.id}-details`} className="min-h-24" value={entry.details ?? ""} onChange={(event) => update(entry.id, { details: event.target.value })} placeholder="Relevant coursework, honors, or a short description" spellCheck lang={language} /></div></CardContent>}</Card>; })}<button type="button" onClick={add} className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 p-5 text-sm font-semibold text-teal-700 transition hover:border-teal-500 hover:bg-teal-50"><Plus className="h-4 w-4" /> Add another education</button></div></StageIntro>;
}

function ExperienceStage({ resumeId, content, updateContent, errors, language, focusRequest }: { resumeId: string; content: BuilderContent; updateContent: (updater: (current: BuilderContent) => BuilderContent) => void; errors: string[]; language: BuilderLayout["spellcheckLanguage"]; focusRequest: { issue: BuilderResumeIssue; token: number } | null }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [suggestionEntryId, setSuggestionEntryId] = useState<string | null>(null);
  useEffect(() => {
    const entryId = focusRequest?.issue.location.entryId;
    if (focusRequest?.issue.location.step === "experience" && entryId && editingId !== entryId) setEditingId(entryId);
  }, [focusRequest, editingId]);
  useEffect(() => {
    const issue = focusRequest?.issue;
    if (issue?.location.step !== "experience" || !issue.location.entryId || editingId !== issue.location.entryId) return;
    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(issueTargetId(issue)) ?? fallbackIssueTarget(issue);
      target?.focus();
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusRequest, editingId]);
  const experienceSuggestions = useMutation({ mutationFn: (entry: BuilderExperienceEntry) => api.getBuilderExperienceSuggestions(resumeId, { jobTitle: entry.title?.trim() || undefined, employer: entry.employer?.trim() || undefined }) });
  const update = (id: string, patch: Partial<BuilderExperienceEntry>) => updateContent((current) => ({ ...current, experience: current.experience.map((entry) => entry.id === id ? { ...entry, ...patch } : entry) }));
  const add = () => { const id = makeId("experience"); updateContent((current) => ({ ...current, experience: [...current.experience, { id, bullets: [] }] })); setEditingId(id); };
  const remove = (id: string) => { updateContent((current) => ({ ...current, experience: current.experience.filter((entry) => entry.id !== id) })); if (editingId === id) setEditingId(null); };
  const move = (index: number, direction: -1 | 1) => updateContent((current) => ({ ...current, experience: moveItem(current.experience, index, direction) }));
  const updateBullet = (id: string, index: number, value: string) => update(id, { bullets: content.experience.find((entry) => entry.id === id)?.bullets?.map((bullet, bulletIndex) => bulletIndex === index ? value : bullet) ?? [] });
  const addBullet = (id: string) => update(id, { bullets: [...(content.experience.find((entry) => entry.id === id)?.bullets ?? []), ""] });
  const removeBullet = (id: string, index: number) => update(id, { bullets: (content.experience.find((entry) => entry.id === id)?.bullets ?? []).filter((_, bulletIndex) => bulletIndex !== index) });
  const moveBullet = (id: string, index: number, direction: -1 | 1) => update(id, { bullets: moveItem(content.experience.find((entry) => entry.id === id)?.bullets ?? [], index, direction) });

  return <StageIntro eyebrow="Step 3 of 7" title="Which experience should stand out?" description="Add roles, projects, or other work and describe the contributions you can support." tip="Keep achievements ordered from strongest to most relevant. An empty entry stays out of the actual resume document." errors={errors}><div className="space-y-4">{content.experience.map((entry, index) => { const error = experienceEntryError(entry); const isEditing = editingId === entry.id; const bullets = entry.bullets ?? []; return <Card key={entry.id} className="border-slate-200"><CardHeader className="flex-row items-start justify-between gap-4 pb-4"><div className="min-w-0"><Badge className={cn("border-slate-200", error ? "bg-amber-50 text-amber-800" : "bg-slate-50 text-slate-600")}>Experience {index + 1}</Badge><CardTitle className="mt-3 truncate text-base">{entry.title || entry.employer || "New experience entry"}</CardTitle><CardDescription className="mt-1">{entry.employer && entry.title ? `${entry.employer}${entry.location ? ` · ${entry.location}` : ""}` : error || "Add the saved details you want employers to see."}</CardDescription>{error && <p className="mt-2 text-xs text-amber-800" role="status">Needs attention: {error}</p>}</div><div className="flex shrink-0 gap-1"><Button type="button" size="sm" variant="outline" onClick={() => setEditingId(isEditing ? null : entry.id)} aria-expanded={isEditing}>{isEditing ? <><ChevronUp className="h-4 w-4" /> Hide</> : <><ChevronDown className="h-4 w-4" /> Edit</>}</Button><Button type="button" size="icon" variant="ghost" aria-label="Move experience up" onClick={() => move(index, -1)} disabled={index === 0}><ArrowUp className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label="Move experience down" onClick={() => move(index, 1)} disabled={index === content.experience.length - 1}><ArrowDown className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label="Delete experience" onClick={() => remove(entry.id)}><Trash2 className="h-4 w-4 text-red-600" /></Button></div></CardHeader>{isEditing && <CardContent className="grid gap-4 border-t pt-5 sm:grid-cols-2"><Field id={`${entry.id}-title`} label="Job title"><Input id={`${entry.id}-title`} value={entry.title ?? ""} onChange={(event) => update(entry.id, { title: event.target.value })} placeholder="Product engineer" /></Field><Field id={`${entry.id}-employer`} label="Employer"><Input id={`${entry.id}-employer`} value={entry.employer ?? ""} onChange={(event) => update(entry.id, { employer: event.target.value })} placeholder="Company name" /></Field><Field id={`${entry.id}-location`} label="Location"><Input id={`${entry.id}-location`} value={entry.location ?? ""} onChange={(event) => update(entry.id, { location: event.target.value })} placeholder="City or remote" /></Field><Field id={`${entry.id}-type`} label="Employment type"><Input id={`${entry.id}-type`} value={entry.employmentType ?? ""} onChange={(event) => update(entry.id, { employmentType: event.target.value })} placeholder="Full-time" /></Field><Field id={`${entry.id}-start`} label="Start date"><Input id={`${entry.id}-start`} value={entry.startDate ?? ""} onChange={(event) => update(entry.id, { startDate: event.target.value })} placeholder="Jan 2022" /></Field><Field id={`${entry.id}-end`} label="End date"><Input id={`${entry.id}-end`} value={entry.current ? "" : entry.endDate ?? ""} disabled={entry.current} onChange={(event) => update(entry.id, { endDate: event.target.value })} placeholder="May 2024" /></Field><label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2"><input type="checkbox" checked={entry.current ?? false} onChange={(event) => update(entry.id, { current: event.target.checked })} className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600" /> I currently work here</label><div className="space-y-3 sm:col-span-2"><div className="flex items-center justify-between gap-3"><div><Label>Achievement bullets</Label><p className="mt-1 text-xs text-muted-foreground">Add one contribution per row and arrange the order with the controls.</p></div><div className="flex gap-2"><Button type="button" size="sm" variant="outline" disabled={experienceSuggestions.isPending} onClick={() => { setSuggestionEntryId(entry.id); experienceSuggestions.mutate(entry); }}><Sparkles className="h-4 w-4" />{experienceSuggestions.isPending && suggestionEntryId === entry.id ? "Thinking..." : "AI suggestions"}</Button><Button type="button" size="sm" variant="outline" onClick={() => addBullet(entry.id)}><Plus className="h-4 w-4" /> Add bullet</Button></div></div>{bullets.map((bullet, bulletIndex) => <div key={`${entry.id}-bullet-${bulletIndex}`} className="flex items-center gap-2"><Input id={`${entry.id}-bullet-${bulletIndex}`} aria-label={`Achievement bullet ${bulletIndex + 1}`} value={bullet} onChange={(event) => updateBullet(entry.id, bulletIndex, event.target.value)} placeholder="Improved a process by..." spellCheck lang={language} />{bulletNeedsDetails(bullet) && <Badge className="shrink-0 border-amber-200 bg-amber-50 text-[10px] text-amber-800">Fill in details</Badge>}<Button type="button" size="icon" variant="ghost" aria-label="Move bullet up" onClick={() => moveBullet(entry.id, bulletIndex, -1)} disabled={bulletIndex === 0}><ArrowUp className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label="Move bullet down" onClick={() => moveBullet(entry.id, bulletIndex, 1)} disabled={bulletIndex === bullets.length - 1}><ArrowDown className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label="Delete bullet" onClick={() => removeBullet(entry.id, bulletIndex)}><X className="h-4 w-4 text-red-600" /></Button></div>)}{suggestionEntryId === entry.id && experienceSuggestions.error && <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900" role="alert">Suggestions are unavailable right now. You can keep writing your own bullets.</p>}{suggestionEntryId === entry.id && experienceSuggestions.data && <div className="space-y-3 rounded-xl border border-violet-200 bg-violet-50/60 p-4"><p className="text-sm font-semibold text-violet-950">AI starting points</p><p className="text-xs leading-5 text-violet-900">{experienceSuggestions.data.summary} Review every detail before adding.</p>{experienceSuggestions.data.notice && <p className="text-xs text-amber-900">{experienceSuggestions.data.notice}</p>}{experienceSuggestions.data.suggestions.length === 0 ? <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">No grounded bullet suggestions were returned from the job title and employer alone. Add responsibilities or results you can verify.</p> : experienceSuggestions.data.suggestions.map((suggestion, suggestionIndex) => <div key={`${suggestionIndex}-${suggestion.text}`} className="flex items-start gap-3 rounded-lg bg-white p-3"><p className="min-w-0 flex-1 text-sm leading-6 text-slate-800">{suggestion.text}{bulletNeedsDetails(suggestion.text) && <Badge className="ml-2 border-amber-200 bg-amber-50 text-[10px] text-amber-800">Fill in details</Badge>}<span className="mt-1 block text-xs text-slate-500">{suggestion.rationale}</span></p><Button type="button" size="sm" variant="outline" onClick={() => { update(entry.id, { bullets: [...bullets, suggestion.text] }); }}>Add</Button></div>)}</div>}</div></CardContent>}</Card>; })}<button type="button" onClick={add} className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 p-5 text-sm font-semibold text-teal-700 transition hover:border-teal-500 hover:bg-teal-50"><Plus className="h-4 w-4" /> Add more experience</button></div></StageIntro>;
}

const skillSuggestionColors = [
  "border-cyan-200 bg-cyan-50 text-cyan-950 hover:border-cyan-400 hover:bg-cyan-100",
  "border-violet-200 bg-violet-50 text-violet-950 hover:border-violet-400 hover:bg-violet-100",
  "border-amber-200 bg-amber-50 text-amber-950 hover:border-amber-400 hover:bg-amber-100",
  "border-rose-200 bg-rose-50 text-rose-950 hover:border-rose-400 hover:bg-rose-100",
  "border-emerald-200 bg-emerald-50 text-emerald-950 hover:border-emerald-400 hover:bg-emerald-100",
  "border-blue-200 bg-blue-50 text-blue-950 hover:border-blue-400 hover:bg-blue-100"
];

function SkillsStage({ resumeId, content, updateContent, errors }: { resumeId: string; content: BuilderContent; updateContent: (updater: (current: BuilderContent) => BuilderContent) => void; errors: string[] }) {
  const [role, setRole] = useState(content.contact.headline ?? "");
  const [targetGroupId, setTargetGroupId] = useState(content.skills[0]?.id ?? "");
  const suggestions = useMutation({ mutationFn: () => api.getBuilderSkillSuggestions(resumeId, { targetRole: role.trim() || undefined }) });
  const skillCount = content.skills.reduce((total, group) => total + group.items.filter(isPopulated).length, 0);
  const groupCount = content.skills.filter((group) => group.items.some(isPopulated)).length;
  const targetGroup = content.skills.find((group) => group.id === targetGroupId) ?? content.skills[0];
  const update = (id: string, patch: Partial<BuilderSkillGroup>) => updateContent((current) => ({ ...current, skills: current.skills.map((group) => group.id === id ? { ...group, ...patch } : group) }));
  const addGroup = () => {
    const id = makeId("skills");
    updateContent((current) => ({ ...current, skills: [...current.skills, { id, category: "", items: [] }] }));
    setTargetGroupId(id);
  };
  const remove = (id: string) => updateContent((current) => ({ ...current, skills: current.skills.filter((group) => group.id !== id) }));
  const move = (index: number, direction: -1 | 1) => updateContent((current) => ({ ...current, skills: moveItem(current.skills, index, direction) }));
  const isSuggestedSkillAdded = (name: string) => {
    const normalized = name.trim().toLowerCase();
    return content.skills.some((group) => group.items.some((item) => item.trim().toLowerCase() === normalized));
  };
  useEffect(() => {
    if (targetGroupId && content.skills.some((group) => group.id === targetGroupId)) return;
    setTargetGroupId(content.skills[0]?.id ?? "");
  }, [content.skills, targetGroupId]);

  const toggleSuggestion = (name: string) => updateContent((current) => {
    const normalized = name.trim().toLowerCase();
    const alreadyAdded = current.skills.some((group) => group.items.some((item) => item.trim().toLowerCase() === normalized));
    if (alreadyAdded) {
      return { ...current, skills: current.skills.map((group) => ({ ...group, items: group.items.filter((item) => item.trim().toLowerCase() !== normalized) })) };
    }

    const target = current.skills.find((group) => group.id === targetGroupId) ?? current.skills[0];
    if (!target) return current;
    return { ...current, skills: current.skills.map((group) => group.id === target.id ? { ...group, items: [...group.items.filter(isPopulated), name.trim()] } : group) };
  });

  return <StageIntro eyebrow="Step 4 of 7" title="What skills would you like to highlight?" description="Group the capabilities you can support, then use optional examples to find useful gaps worth considering." tip="Suggestions are recommendations, not facts. Add a skill only when your experience supports it." errors={errors}><div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]"><Card><CardHeader><CardTitle className="text-base">Your skills</CardTitle><CardDescription>Keep categories distinct so the final document stays easy to scan.</CardDescription><p className="text-xs text-muted-foreground">{skillCount} {skillCount === 1 ? "skill" : "skills"} across {groupCount} {groupCount === 1 ? "group" : "groups"} with saved items.</p></CardHeader><CardContent className="space-y-4">{content.skills.map((group, index) => <div key={group.id} className="rounded-xl border border-slate-200 p-4"><div className="flex items-start gap-2"><Field id={`${group.id}-category`} label="Category" hint="Optional"><Input id={`${group.id}-category`} value={group.category} onChange={(event) => update(group.id, { category: event.target.value })} placeholder="Languages or tools" /></Field><div className="mt-7 flex gap-1"><Button type="button" size="icon" variant="ghost" aria-label="Move skill group up" onClick={() => move(index, -1)} disabled={index === 0}><ArrowUp className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label="Move skill group down" onClick={() => move(index, 1)} disabled={index === content.skills.length - 1}><ArrowDown className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label="Delete skill group" onClick={() => remove(group.id)}><Trash2 className="h-4 w-4 text-red-600" /></Button></div></div><div className="mt-3 space-y-2"><Label htmlFor={`${group.id}-items`}>Skills</Label><Textarea id={`${group.id}-items`} className="min-h-24" value={group.items.join(", ")} onChange={(event) => update(group.id, { items: event.target.value.split(",").map((item) => item.trim()) })} placeholder="React, TypeScript, PostgreSQL" /><p className="text-xs text-muted-foreground">Separate skills with commas.</p></div></div>)}<button id="builder-add-skill-group" type="button" onClick={addGroup} className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 p-4 text-sm font-semibold text-teal-700 hover:border-teal-500 hover:bg-teal-50"><Plus className="h-4 w-4" /> Add skill group</button></CardContent></Card><Card className="border-teal-200 bg-teal-50/50"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Sparkles className="h-4 w-4 text-teal-700" /> Explore examples</CardTitle><CardDescription>Ask for role-aware suggestions. Nothing is added until you choose it.</CardDescription></CardHeader><CardContent className="space-y-4"><Field id="skills-role" label="Target role" hint="Optional"><Input id="skills-role" value={role} onChange={(event) => setRole(event.target.value)} placeholder="Target role" /></Field>{content.skills.length > 1 ? <div className="space-y-2"><Label htmlFor="skills-target-group">Add suggestions to</Label><select id="skills-target-group" value={targetGroup?.id ?? ""} onChange={(event) => setTargetGroupId(event.target.value)} className="flex h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring">{content.skills.map((group, index) => <option key={group.id} value={group.id}>{group.category.trim() || `Skill group ${index + 1}`}</option>)}</select><p className="text-xs text-muted-foreground">The AI category is only context; suggestions go to your selected group.</p></div> : content.skills.length === 1 ? <p className="rounded-xl border border-slate-200 bg-white/70 p-3 text-xs leading-5 text-teal-950">Suggestions will be added to <span className="font-semibold">{targetGroup?.category.trim() || "your skill group"}</span>. The AI category will not create a new group.</p> : <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900" role="status">Create a skill group first. Suggestions will be added to the group you choose.</p>}<Button type="button" variant="outline" className="w-full bg-white" disabled={suggestions.isPending} onClick={() => suggestions.mutate()}>{suggestions.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Finding examples...</> : <><Sparkles className="h-4 w-4" /> Suggest skills</>}</Button>{suggestions.error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">Suggestions are unavailable right now. Your skills editor remains available.</div>}{suggestions.data && <div className="space-y-3">{suggestions.data.notice && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900" role="status">{suggestions.data.notice}</div>}<p className="text-xs leading-5 text-teal-950">{suggestions.data.summary}</p><p className="text-xs leading-5 text-teal-950/80">Click a skill to add it. Click it again to remove it.</p><div className="flex flex-wrap gap-2">{suggestions.data.suggestions.map((suggestion, index) => { const added = isSuggestedSkillAdded(suggestion.name); return <button key={suggestion.id} type="button" disabled={!targetGroup && !added} aria-pressed={added} aria-label={`${added ? "Remove" : "Add"} ${suggestion.name}`} onClick={() => toggleSuggestion(suggestion.name)} className={cn("rounded-full border px-3 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:cursor-not-allowed", skillSuggestionColors[index % skillSuggestionColors.length], added && "opacity-45 saturate-50")}>{suggestion.name}</button>; })}</div></div>}</CardContent></Card></div></StageIntro>;
}

function SummaryStage({ resumeId, content, updateContent, errors, language }: { resumeId: string; content: BuilderContent; updateContent: (updater: (current: BuilderContent) => BuilderContent) => void; errors: string[]; language: BuilderLayout["spellcheckLanguage"] }) {
  const suggestions = useMutation({ mutationFn: () => api.getBuilderSummarySuggestions(resumeId, { targetRole: content.contact.headline || undefined }) });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!suggestions.data) return;
    const first = suggestions.data.drafts[0]?.id ?? null;
    setSelectedId(first);
    setExpandedId(first);
    setDialogOpen(true);
  }, [suggestions.data]);

  useEffect(() => {
    if (!dialogOpen) return;
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setDialogOpen(false); };
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>("button, input, textarea, select, [href], [tabindex]:not([tabindex='-1'])")).filter((element) => !element.hasAttribute("disabled"));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    window.addEventListener("keydown", trapFocus);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("keydown", trapFocus);
      returnFocus?.focus();
    };
  }, [dialogOpen]);

  const selected = suggestions.data?.drafts.find((draft) => draft.id === selectedId);
  const assistanceNotice = suggestions.data?.source === "deterministic-fallback"
    ? suggestions.data.notice
    : suggestions.data?.source === "deterministic"
      ? "These local drafts are deterministic examples based on your saved content. Review every detail before using one."
      : "These drafts are AI-generated. Review every detail before using one.";
  return <StageIntro eyebrow="Step 6 of 7" title="Tell us about your background" description="Write a concise introduction that connects your strengths to the work you want to do next." tip="Aim for two to four sentences. Specific evidence is more useful than a list of general adjectives." errors={errors}><div className="space-y-5"><Card><CardHeader><CardTitle className="text-base">Your professional summary</CardTitle><CardDescription>This is saved as your resume content. AI drafts remain separate until you explicitly use one.</CardDescription></CardHeader><CardContent><Textarea id="builder-summary" className="min-h-44" value={content.summary} onChange={(event) => updateContent((current) => ({ ...current, summary: event.target.value }))} placeholder="Write a short introduction about your role, strengths, and the value you bring..." spellCheck lang={language} /><div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted-foreground">{content.summary.trim().length} characters</p><Button type="button" variant="outline" disabled={suggestions.isPending} onClick={() => suggestions.mutate()}><Sparkles className="h-4 w-4" />{suggestions.isPending ? "Drafting..." : "Suggest summaries"}</Button></div></CardContent></Card>{suggestions.error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">Summary suggestions are unavailable right now. You can write and save your own summary.</div>}{dialogOpen && suggestions.data && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation"><div ref={dialogRef} tabIndex={-1} className="max-h-[min(760px,90vh)] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="summary-dialog-title"><div className="flex items-start justify-between gap-4"><div><p className="eyebrow">AI assistance</p><h2 id="summary-dialog-title" className="mt-2 text-xl font-semibold">Drafts based on your saved experience</h2><p className="mt-2 text-sm text-muted-foreground">{assistanceNotice}</p></div><Button type="button" size="icon" variant="ghost" aria-label="Close summary suggestions" onClick={() => setDialogOpen(false)}><X className="h-5 w-5" /></Button></div><div className="mt-6 space-y-3">{suggestions.data.drafts.length === 0 ? <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">No grounded summary draft could be built from the saved details. Add supporting experience or skills, or write your own summary here.</p> : suggestions.data.drafts.map((draft) => { const expanded = expandedId === draft.id; const selectedDraft = selectedId === draft.id; return <div key={draft.id} className={cn("rounded-xl border p-4", selectedDraft ? "border-teal-500 bg-teal-50/60 ring-2 ring-teal-100" : "border-slate-200 bg-white")}><div className="flex items-start gap-3"><button type="button" aria-label={`Select ${draft.title}`} aria-pressed={selectedDraft} onClick={() => setSelectedId(draft.id)} className={cn("mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border", selectedDraft ? "border-teal-700 bg-teal-700" : "border-slate-400")}>{selectedDraft && <Check className="h-3 w-3 text-white" />}</button><button type="button" className="min-w-0 flex-1 text-left" onClick={() => { setSelectedId(draft.id); setExpandedId(expanded ? null : draft.id); }}><p className="font-medium">{draft.title}</p><p className={cn("mt-2 text-sm leading-6 text-slate-700", !expanded && "line-clamp-2")}>{draft.text}</p>{expanded && <p className="mt-3 text-xs leading-5 text-muted-foreground">Why this draft: {draft.rationale}</p>}</button><Button type="button" size="icon" variant="ghost" aria-label={`${expanded ? "Collapse" : "Expand"} ${draft.title}`} onClick={() => setExpandedId(expanded ? null : draft.id)}>{expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</Button></div></div>; })}</div><div className="mt-6 flex flex-wrap items-center justify-between gap-3"><Button type="button" variant="ghost" onClick={() => setDialogOpen(false)}>I’ll add my own</Button><Button type="button" disabled={!selected} onClick={() => { if (selected) updateContent((current) => ({ ...current, summary: selected.text })); setDialogOpen(false); }}>Use this version</Button></div></div></div>}</div></StageIntro>;
}

const templateSampleContent: BuilderContent = {
  contact: {
    name: "Jordan Lee",
    headline: "Product Designer",
    city: "New York, NY",
    email: "jordan.lee@example.com"
  },
  summary: "Product designer creating clear, accessible experiences for growing teams.",
  experience: [{
    id: "thumbnail-experience",
    title: "Product Designer",
    employer: "Northstar Labs",
    location: "New York, NY",
    startDate: "2021",
    current: true,
    bullets: ["Led product discovery and shipped customer-facing workflows.", "Improved task completion through clearer interaction patterns."]
  }],
  education: [{
    id: "thumbnail-education",
    degree: "B.A. Design",
    institution: "State University",
    location: "New York, NY",
    endDate: "2020"
  }],
  skills: [{ id: "thumbnail-skills", category: "Design", items: ["Figma", "Prototyping", "Research"] }],
  projects: [],
  certifications: [],
  awards: [],
  languages: [],
  customSections: []
};

function isResumeMostlyEmpty(content: BuilderContent) {
  const contactValues = [
    content.contact.name,
    content.contact.headline,
    content.contact.country,
    content.contact.city,
    content.contact.phone,
    content.contact.email
  ].filter(isPopulated).length + (content.contact.links?.length ?? 0);
  const sections = buildBuilderPreviewSections(content, []);
  return sections.length < 2 && contactValues < 3;
}

const TemplateThumbnail = memo(function TemplateThumbnail({ content, layout, templateKey }: { content: BuilderContent; layout: BuilderLayout; templateKey: TemplateKey }) {
  return (
    <div className="pointer-events-none min-w-0 overflow-hidden rounded-lg bg-slate-200">
      <PaperPreview fixedScale={0.28} ariaHidden>
        <BuilderResumePaper content={content} layout={{ ...layout, templateKey }} />
      </PaperPreview>
    </div>
  );
});

type TemplateFilter = "all" | "ats-safe" | TemplateCategory;

const templateFilters: Array<{ key: TemplateFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "ats-safe", label: "ATS-safe" },
  { key: "classic", label: "Classic" },
  { key: "modern", label: "Modern" },
  { key: "minimal", label: "Minimal" }
];

function TemplateGalleryDialog({ content, layout, onClose, onSelect }: { content: BuilderContent; layout: BuilderLayout; onClose: () => void; onSelect: (templateKey: TemplateKey) => void }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<TemplateFilter>("all");
  const thumbnailContent = isResumeMostlyEmpty(content) ? templateSampleContent : content;
  const templates = templateRegistry.filter((template) => filter === "all" || (filter === "ats-safe" ? template.atsSafe : template.category === filter));

  useEffect(() => {
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusInitial = window.requestAnimationFrame(() => {
      const firstFocusable = dialogRef.current?.querySelector<HTMLElement>("button, [href], [tabindex]:not([tabindex='-1'])");
      (firstFocusable ?? dialogRef.current)?.focus();
    });
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>("button, [href], [tabindex]:not([tabindex='-1'])")).filter((element) => !element.hasAttribute("disabled"));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    window.addEventListener("keydown", trapFocus);
    return () => {
      window.cancelAnimationFrame(focusInitial);
      window.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("keydown", trapFocus);
      returnFocus?.focus();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation">
      <div ref={dialogRef} tabIndex={-1} className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="template-gallery-title">
        <div className="flex shrink-0 items-start justify-between gap-4 border-b px-5 py-4 sm:px-6">
          <div>
            <p className="eyebrow">Resume templates</p>
            <h2 id="template-gallery-title" className="mt-1 text-xl font-semibold">Choose a template</h2>
            <p className="mt-1 text-sm text-muted-foreground">Templates change presentation only. Your saved content stays the same.</p>
          </div>
          <Button type="button" size="icon" variant="ghost" aria-label="Close template gallery" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>
        <div className="min-h-0 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="flex flex-wrap gap-2" aria-label="Filter templates">
            {templateFilters.map((option) => (
              <button key={option.key} type="button" aria-pressed={filter === option.key} onClick={() => setFilter(option.key)} className={cn("rounded-full border px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500", filter === option.key ? "border-teal-600 bg-teal-50 text-teal-900" : "border-slate-200 text-slate-600 hover:border-slate-400")}>{option.label}</button>
            ))}
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((template) => {
              const selected = layout.templateKey === template.key;
              return (
                <button key={template.key} type="button" aria-label={`Use ${template.name} template`} aria-pressed={selected} onClick={() => { onSelect(template.key); onClose(); }} className={cn("min-w-0 rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500", selected ? "border-teal-600 bg-teal-50 ring-2 ring-teal-100" : "border-slate-200 hover:border-slate-400")}>
                  <TemplateThumbnail content={thumbnailContent} layout={layout} templateKey={template.key} />
                  <div className="mt-3 flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{template.name}</span>
                    {template.atsSafe && <Badge className="shrink-0 border-teal-200 bg-teal-50 text-[10px] text-teal-800">ATS-safe</Badge>}
                  </div>
                  {!template.atsSafe && <p className="mt-1 text-[11px] text-amber-700">Two-column layout — review ATS compatibility.</p>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

const accentOptions: Array<{ key: BuilderLayout["accentColor"]; name: string; swatch: string }> = [
  { key: "navy", name: "Navy", swatch: "bg-slate-950" },
  { key: "teal", name: "Teal", swatch: "bg-teal-600" },
  { key: "slate", name: "Slate", swatch: "bg-slate-500" },
  { key: "burgundy", name: "Burgundy", swatch: "bg-rose-900" },
  { key: "forest", name: "Forest", swatch: "bg-emerald-800" }
];

const sectionTitles: Record<string, string> = {
  summary: "Summary",
  experience: "Experience",
  education: "Education",
  skills: "Skills",
  projects: "Projects",
  certifications: "Certifications",
  awards: "Awards",
  languages: "Languages"
};

const typographyOptions: Array<{ key: BuilderLayout["typographyKey"]; name: string }> = FONTS.map(({ key, label }) => ({ key, name: label }));

const densityOptions: Array<{ key: BuilderLayout["densityKey"]; name: string; glyphClass: string }> = [
  { key: "compact", name: "Small", glyphClass: "text-base" },
  { key: "comfortable", name: "Normal", glyphClass: "text-xl" },
  { key: "airy", name: "Large", glyphClass: "text-2xl" }
];

type SpacingField = "sectionSpacing" | "paragraphSpacing" | "lineSpacing";

const spacingControls: Record<SpacingField, { label: string; min: number; max: number; step: number; defaultValue: number }> = {
  sectionSpacing: { label: "Section spacing", min: 8, max: 28, step: 1, defaultValue: 16 },
  paragraphSpacing: { label: "Paragraph spacing", min: 0, max: 10, step: 0.5, defaultValue: 4 },
  lineSpacing: { label: "Line spacing", min: 1.1, max: 1.8, step: 0.05, defaultValue: 1.35 }
};

function formatSpacingValue(key: SpacingField, value: number) {
  const formatted = Number(value.toFixed(2)).toString();
  return key === "lineSpacing" ? formatted : `${formatted} pt`;
}

function SpacingRange({ id, field, value, onValueChange, onValueCommit }: { id: string; field: SpacingField; value: number; onValueChange: (value: number) => void; onValueCommit: (value: number) => void }) {
  const control = spacingControls[field];
  const updateValue = (values: number[], callback: (value: number) => void) => callback(values[0] ?? value);
  return <div className="space-y-2"><div className="flex items-center justify-between gap-2"><Label htmlFor={id}>{control.label}</Label><div className="flex items-center gap-2"><span className="whitespace-nowrap text-xs font-medium text-slate-700">{formatSpacingValue(field, value)}</span><Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => { onValueChange(control.defaultValue); onValueCommit(control.defaultValue); }}>Reset</Button></div></div><Slider id={id} min={control.min} max={control.max} step={control.step} value={[value]} onValueChange={(values) => updateValue(values, onValueChange)} onValueCommit={(values) => updateValue(values, onValueCommit)} aria-label={control.label} aria-valuetext={formatSpacingValue(field, value)} /><div className="flex justify-between gap-2 text-[11px] text-muted-foreground"><span>{formatSpacingValue(field, control.min)}</span><span>{formatSpacingValue(field, control.max)}</span></div></div>;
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

type SpellcheckFieldSection = "headline" | "summary" | "experience" | "education";

type SpellcheckField = {
  id: string;
  section: SpellcheckFieldSection;
  label: string;
  text: string;
};

const spellcheckSectionTitles: Record<SpellcheckFieldSection, string> = {
  headline: "Headline",
  summary: "Summary",
  experience: "Experience",
  education: "Education"
};

function collectSpellcheckFields(content: BuilderContent): SpellcheckField[] {
  const fields: SpellcheckField[] = [];
  if (isPopulated(content.contact.headline)) {
    fields.push({ id: "contact.headline", section: "headline", label: "Headline", text: content.contact.headline! });
  }
  if (isPopulated(content.summary)) {
    fields.push({ id: "summary", section: "summary", label: "Summary", text: content.summary });
  }
  content.experience.forEach((entry) => {
    (entry.bullets ?? []).forEach((bullet, index) => {
      if (!isPopulated(bullet)) return;
      const entryLabel = entry.title || entry.employer || "Experience entry";
      fields.push({
        id: `experience.${entry.id}.bullet.${index}`,
        section: "experience",
        label: `${entryLabel} · Bullet ${index + 1}`,
        text: bullet
      });
    });
  });
  content.education.forEach((entry) => {
    if (!isPopulated(entry.details)) return;
    const entryLabel = entry.degree || entry.institution || "Education entry";
    fields.push({
      id: `education.${entry.id}.details`,
      section: "education",
      label: `${entryLabel} · Description`,
      text: entry.details!
    });
  });
  return fields;
}

function replaceSpellcheckField(content: BuilderContent, fieldId: string, nextText: string) {
  if (fieldId === "contact.headline") {
    return { ...content, contact: { ...content.contact, headline: nextText } };
  }
  if (fieldId === "summary") {
    return { ...content, summary: nextText };
  }

  const parts = fieldId.split(".");
  if (parts[0] === "experience" && parts[2] === "bullet") {
    const entryId = parts[1];
    const bulletIndex = Number(parts[3]);
    if (entryId && Number.isInteger(bulletIndex)) {
      return {
        ...content,
        experience: content.experience.map((entry) => entry.id === entryId
          ? { ...entry, bullets: (entry.bullets ?? []).map((bullet, index) => index === bulletIndex ? nextText : bullet) }
          : entry)
      };
    }
  }
  if (parts[0] === "education" && parts[2] === "details") {
    const entryId = parts[1];
    if (entryId) {
      return {
        ...content,
        education: content.education.map((entry) => entry.id === entryId ? { ...entry, details: nextText } : entry)
      };
    }
  }
  return content;
}

function filterSpellcheckIssues(issues: BuilderSpellcheckIssue[], fields: SpellcheckField[], layout: BuilderLayout) {
  const fieldsById = new Map(fields.map((field) => [field.id, field]));
  const ignoredRules = new Set(layout.ignoredSpellcheckRules);
  const dictionary = layout.spellcheckDictionaryWords.map((word) => word.trim().toLocaleLowerCase());
  return issues.filter((issue) => {
    const field = fieldsById.get(issue.fieldId);
    if (!field || ignoredRules.has(issue.ruleId)) return false;
    const matchedText = field.text.slice(issue.offset, issue.offset + issue.length).trim().toLocaleLowerCase();
    return !matchedText || !dictionary.includes(matchedText);
  });
}

function getIssueSentence(text: string, offset: number, length: number) {
  const previousStops = [
    text.lastIndexOf(".", Math.max(0, offset - 1)),
    text.lastIndexOf("!", Math.max(0, offset - 1)),
    text.lastIndexOf("?", Math.max(0, offset - 1)),
    text.lastIndexOf("\n", Math.max(0, offset - 1))
  ];
  let start = Math.max(...previousStops) + 1;
  while (start < offset && /\s/.test(text[start] ?? "")) start += 1;
  const nextStops = [".", "!", "?", "\n"]
    .map((stop) => text.indexOf(stop, offset + length))
    .filter((index) => index >= 0);
  const end = nextStops.length ? Math.min(...nextStops) + 1 : text.length;
  return {
    before: text.slice(start, offset),
    match: text.slice(offset, offset + length),
    after: text.slice(offset + length, end)
  };
}

function SpellcheckIssueCard({ issue, field, currentText, onApply, onIgnore, onAddDictionary }: {
  issue: BuilderSpellcheckIssue;
  field: SpellcheckField;
  currentText?: string;
  onApply: (replacement: string) => void;
  onIgnore: () => void;
  onAddDictionary: () => void;
}) {
  const sentence = getIssueSentence(field.text, issue.offset, issue.length);
  const stale = currentText !== field.text;
  return <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">{field.label}</p>
    <p className="mt-2 text-sm leading-6 text-slate-800">“{sentence.before}<mark className="rounded bg-amber-100 px-0.5 text-slate-950">{sentence.match}</mark>{sentence.after}”</p>
    <p className="mt-2 text-sm text-slate-700">{issue.message}</p>
    {stale && <p className="mt-2 text-xs text-amber-800" role="status">This field changed after the check. Run the check again before applying a fix.</p>}
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {issue.replacements.map((replacement, index) => <Button key={`${issue.ruleId}-${replacement}-${index}`} type="button" size="sm" variant={index === 0 ? "default" : "outline"} disabled={stale} onClick={() => onApply(replacement)}>{index === 0 ? "Apply" : "Use"} <span className="max-w-48 truncate">“{replacement}”</span></Button>)}
      <Button type="button" size="sm" variant="ghost" onClick={onIgnore}>Ignore</Button>
      <Button type="button" size="sm" variant="ghost" onClick={onAddDictionary}>Add to dictionary</Button>
    </div>
  </div>;
}

function FinalizeStage({ resumeId, resumeName, content, updateContent, layout, setLayout, issues, validationPending, validationError, health, healthStale, healthLoading, onValidateNow, onFocusIssue, onSaveNow, onFinish }: { resumeId: string; resumeName: string; content: BuilderContent; updateContent: (updater: (current: BuilderContent) => BuilderContent) => void; layout: BuilderLayout; setLayout: (layout: BuilderLayout) => void; issues: BuilderResumeIssue[]; validationPending: boolean; validationError: string | null; health?: BuilderResumeHealth; healthStale: boolean; healthLoading: boolean; onValidateNow: (content: BuilderContent) => Promise<BuilderResumeIssue[]>; onFocusIssue: (issue: BuilderResumeIssue) => void; onSaveNow: () => Promise<unknown>; onFinish: () => void }) {
  const queryClient = useQueryClient();
  const [draggedSection, setDraggedSection] = useState<string | null>(null);
  const [dragOverSection, setDragOverSection] = useState<string | null>(null);
  const [liveLayout, setLiveLayout] = useState<BuilderLayout | null>(null);
  const [showPageBreaks, setShowPageBreaks] = useState(true);
  const [previewPageCount, setPreviewPageCount] = useState(1);
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [pdfExporting, setPdfExporting] = useState(false);
  const [pdfExportError, setPdfExportError] = useState<string | null>(null);
  const [pendingExport, setPendingExport] = useState<"text" | "pdf" | null>(null);
  const [healthReviewLoading, setHealthReviewLoading] = useState(false);
  const [healthReviewError, setHealthReviewError] = useState<string | null>(null);
  const [spellcheckState, setSpellcheckState] = useState<"idle" | "loading" | "success" | "unavailable" | "error">("idle");
  const [spellcheckIssues, setSpellcheckIssues] = useState<BuilderSpellcheckIssue[]>([]);
  const [spellcheckSnapshots, setSpellcheckSnapshots] = useState<Record<string, string>>({});
  const [spellcheckFieldMap, setSpellcheckFieldMap] = useState<Record<string, SpellcheckField>>({});
  const [spellcheckError, setSpellcheckError] = useState<string | null>(null);
  const [spellcheckNotice, setSpellcheckNotice] = useState<string | null>(null);
  const [recheckingFieldId, setRecheckingFieldId] = useState<string | null>(null);
  const closeTemplateDialog = useCallback(() => setTemplateDialogOpen(false), []);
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
      await onSaveNow();
      const blob = await api.exportBuilderPdf(resumeId);
      const fileName = `${resumeName.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "resume"}.pdf`;
      downloadBuilderBlob(blob, fileName);
    } catch (error) {
      setPdfExportError(error instanceof ApiError ? error.message : "Could not export this resume as a PDF.");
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
  const runHealthReview = async () => {
    if (healthReviewLoading) return;
    setHealthReviewError(null);
    setHealthReviewLoading(true);
    try {
      await onSaveNow();
      await queryClient.cancelQueries({ queryKey: ["builder-resume-health", resumeId] });
      const result = await api.checkBuilderResumeHealth(resumeId);
      queryClient.setQueryData(["builder-resume-health", resumeId], result);
    } catch (error) {
      setHealthReviewError(error instanceof ApiError ? error.message : "Could not check resume health. Try again.");
    } finally {
      setHealthReviewLoading(false);
    }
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
  const updateLayout = <K extends keyof BuilderLayout>(key: K, value: BuilderLayout[K]) => { setLiveLayout(null); setLayout({ ...layout, [key]: value }); };
  const previewSpacing = (key: SpacingField, value: number) => setLiveLayout((current) => ({ ...(current ?? layout), [key]: value }));
  const commitSpacing = (key: SpacingField, value: number) => { setLiveLayout(null); setLayout({ ...(liveLayout ?? layout), [key]: value }); };
  const pageMargin = (liveLayout ?? layout).pageMargin ?? DEFAULT_PAGE_MARGIN;
  const previewPageMargin = (axis: "vertical" | "horizontal", value: number) => {
    const base = (liveLayout ?? layout).pageMargin ?? DEFAULT_PAGE_MARGIN;
    setLiveLayout({
      ...(liveLayout ?? layout),
      pageMargin: axis === "vertical"
        ? { ...base, top: value, bottom: value }
        : { ...base, left: value, right: value }
    });
  };
  const commitPageMargin = (axis: "vertical" | "horizontal", value: number) => {
    const base = (liveLayout ?? layout).pageMargin ?? DEFAULT_PAGE_MARGIN;
    setLiveLayout(null);
    setLayout({
      ...(liveLayout ?? layout),
      pageMargin: axis === "vertical"
        ? { ...base, top: value, bottom: value }
        : { ...base, left: value, right: value }
    });
  };
  const runSpellcheck = async () => {
    const fields = collectSpellcheckFields(content);
    const fieldMap = Object.fromEntries(fields.map((field) => [field.id, field]));
    setSpellcheckFieldMap(fieldMap);
    setSpellcheckSnapshots(Object.fromEntries(fields.map((field) => [field.id, field.text])));
    setSpellcheckIssues([]);
    setSpellcheckError(null);
    setSpellcheckNotice(null);
    setSpellcheckState("loading");
    if (fields.length === 0) {
      setSpellcheckState("success");
      return;
    }
    if (fields.some((field) => field.text.length > 2000)) {
      setSpellcheckState("error");
      setSpellcheckError("Each checked field must be 2,000 characters or fewer. Shorten the text and try again.");
      return;
    }
    try {
      const response = await api.checkBuilderSpelling(resumeId, {
        language: layout.spellcheckLanguage,
        fields: fields.map(({ id, text }) => ({ id, text }))
      });
      setSpellcheckIssues(filterSpellcheckIssues(response.issues, fields, layout));
      setSpellcheckState("success");
    } catch (error) {
      setSpellcheckState(error instanceof ApiError && error.code === "SPELLCHECK_UNAVAILABLE" ? "unavailable" : "error");
      setSpellcheckError(error instanceof ApiError && error.code === "SPELLCHECK_UNAVAILABLE"
        ? "Spelling and grammar checking is temporarily unavailable. Try again later."
        : "We couldn’t check the selected fields right now. Please try again.");
    }
  };
  const recheckField = async (fieldId: string, nextText?: string) => {
    const currentField = collectSpellcheckFields(content).find((field) => field.id === fieldId);
    const savedField = spellcheckFieldMap[fieldId];
    const field = currentField ? { ...currentField, ...(nextText === undefined ? {} : { text: nextText }) } : nextText === undefined || !savedField ? undefined : { ...savedField, text: nextText };
    if (!field) {
      setSpellcheckIssues((current) => current.filter((issue) => issue.fieldId !== fieldId));
      return;
    }
    setRecheckingFieldId(fieldId);
    setSpellcheckState("loading");
    setSpellcheckError(null);
    try {
      const response = await api.checkBuilderSpelling(resumeId, {
        language: layout.spellcheckLanguage,
        fields: [{ id: field.id, text: field.text }]
      });
      setSpellcheckFieldMap((current) => ({ ...current, [field.id]: field }));
      setSpellcheckSnapshots((current) => ({ ...current, [field.id]: field.text }));
      const visibleIssues = filterSpellcheckIssues(response.issues, [field], layout);
      setSpellcheckIssues((current) => [...current.filter((issue) => issue.fieldId !== field.id), ...visibleIssues]);
      setSpellcheckState("success");
    } catch (error) {
      setSpellcheckState(error instanceof ApiError && error.code === "SPELLCHECK_UNAVAILABLE" ? "unavailable" : "error");
      setSpellcheckError(error instanceof ApiError && error.code === "SPELLCHECK_UNAVAILABLE"
        ? "Spelling and grammar checking is temporarily unavailable. Try again later."
        : "We couldn’t re-check this field right now. Please try again.");
    } finally {
      setRecheckingFieldId(null);
    }
  };
  const applySpellcheckIssue = (issue: BuilderSpellcheckIssue, replacement: string) => {
    const currentField = collectSpellcheckFields(content).find((field) => field.id === issue.fieldId);
    const checkedText = spellcheckSnapshots[issue.fieldId];
    if (!currentField || checkedText === undefined || currentField.text !== checkedText) {
      setSpellcheckNotice("This field changed after the check. Run the check again before applying a fix.");
      return;
    }
    if (issue.offset < 0 || issue.length < 0 || issue.offset + issue.length > currentField.text.length) {
      setSpellcheckNotice("This result is no longer aligned with the field. Run the check again before applying a fix.");
      return;
    }
    const nextText = currentField.text.slice(0, issue.offset) + replacement + currentField.text.slice(issue.offset + issue.length);
    updateContent((current) => replaceSpellcheckField(current, issue.fieldId, nextText));
    setSpellcheckIssues((current) => current.filter((candidate) => candidate.fieldId !== issue.fieldId));
    setSpellcheckNotice(null);
    void recheckField(issue.fieldId, nextText);
  };
  const ignoreSpellcheckRule = (issue: BuilderSpellcheckIssue) => {
    if (!layout.ignoredSpellcheckRules.includes(issue.ruleId)) {
      updateLayout("ignoredSpellcheckRules", [...layout.ignoredSpellcheckRules, issue.ruleId]);
    }
    setSpellcheckIssues((current) => current.filter((candidate) => candidate.ruleId !== issue.ruleId));
  };
  const addSpellcheckDictionaryWord = (issue: BuilderSpellcheckIssue) => {
    const field = spellcheckFieldMap[issue.fieldId];
    const word = field?.text.slice(issue.offset, issue.offset + issue.length).trim();
    if (!word) return;
    if (word.length > 120) {
      setSpellcheckNotice("This match is too long to add as one dictionary word.");
      return;
    }
    const words = layout.spellcheckDictionaryWords.includes(word)
      ? layout.spellcheckDictionaryWords
      : [...layout.spellcheckDictionaryWords, word];
    const nextLayout = { ...layout, spellcheckDictionaryWords: words };
    setLiveLayout(null);
    setLayout(nextLayout);
    setSpellcheckIssues((current) => filterSpellcheckIssues(current, Object.values(spellcheckFieldMap), nextLayout));
  };
  const visibleSectionKeys = buildBuilderPreviewSections(content, layout.sectionOrder).map((section) => section.key);
  const sectionLabel = (key: string) => key.startsWith("custom:")
    ? content.customSections.find((section) => `custom:${section.id}` === key)?.title || "Custom section"
    : sectionTitles[key] ?? key;
  const replaceVisibleSectionOrder = (visibleOrder: string[]) => {
    const savedOrder = layout.sectionOrder.filter((key) => key !== "customSections");
    for (const key of visibleSectionKeys) if (key.startsWith("custom:") && !savedOrder.includes(key)) savedOrder.push(key);
    const visible = new Set(visibleSectionKeys);
    let index = 0;
    return savedOrder.map((key) => visible.has(key) ? visibleOrder[index++] ?? key : key);
  };
  const moveSection = (key: string, direction: -1 | 1) => {
    const index = visibleSectionKeys.indexOf(key);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= visibleSectionKeys.length) return;
    const nextVisible = [...visibleSectionKeys];
    [nextVisible[index], nextVisible[target]] = [nextVisible[target]!, nextVisible[index]!];
    setLiveLayout(null);
    setLayout({ ...layout, sectionOrder: replaceVisibleSectionOrder(nextVisible) });
  };
  const reorderSection = (fromKey: string, toKey: string) => {
    if (fromKey === toKey) return;
    const next = [...visibleSectionKeys];
    const fromIndex = next.indexOf(fromKey);
    const toIndex = next.indexOf(toKey);
    if (fromIndex < 0 || toIndex < 0) return;
    next.splice(fromIndex, 1);
    next.splice(toIndex, 0, fromKey);
    setLiveLayout(null);
    setLayout({ ...layout, sectionOrder: replaceVisibleSectionOrder(next) });
  };
  const currentTemplate = getTemplateDef(layout.templateKey);
  const thumbnailContent = isResumeMostlyEmpty(content) ? templateSampleContent : content;
  const selectTemplate = (templateKey: TemplateKey) => {
    setLiveLayout(null);
    setLayout({ ...layout, templateKey, atsSafe: getTemplateDef(templateKey).atsSafe });
  };
  const currentSpellcheckFields = collectSpellcheckFields(content);
  const spellcheckIssueEntries = spellcheckIssues.map((issue) => {
    const field = spellcheckFieldMap[issue.fieldId];
    if (!field) return undefined;
    return { issue, field, currentText: currentSpellcheckFields.find((candidate) => candidate.id === issue.fieldId)?.text };
  }).filter((entry): entry is { issue: BuilderSpellcheckIssue; field: SpellcheckField; currentText: string | undefined } => Boolean(entry));
  const spellcheckGroups = (Object.keys(spellcheckSectionTitles) as SpellcheckFieldSection[]).map((section) => ({
    section,
    issues: spellcheckIssueEntries.filter((entry) => entry.field.section === section)
  })).filter((group) => group.issues.length > 0);
  const issueStepTitles: Record<BuilderResumeIssue["location"]["step"], string> = {
    heading: "Heading",
    education: "Education",
    experience: "Experience",
    skills: "Skills",
    additional: "Additional sections",
    summary: "Summary"
  };
  const issueErrorCount = issues.filter((issue) => issue.severity === "error").length;
  const issueGroups = (Object.keys(issueStepTitles) as Array<keyof typeof issueStepTitles>).map((step) => ({
    step,
    title: issueStepTitles[step],
    issues: issues.filter((issue) => issue.location.step === step)
  })).filter((group) => group.issues.length > 0);
  const healthLenses = [
    { key: "documentSynopsis", label: "ATS Compatibility", section: health?.documentSynopsis },
    { key: "dataIdentification", label: "Resume Completeness", section: health?.dataIdentification },
    { key: "lexicalAnalysis", label: "Writing Quality", section: health?.lexicalAnalysis },
    { key: "semanticAnalysis", label: "Career Impact", section: health?.semanticAnalysis }
  ];
  const recommendationOrder = { high: 0, medium: 1, low: 2 };
  const topHealthRecommendations = [...(health?.recommendations ?? [])]
    .sort((left, right) => recommendationOrder[left.severity] - recommendationOrder[right.severity])
    .slice(0, 3);

  return (
    <StageIntro
      eyebrow="Step 7 of 7"
      title="Review your resume"
      description="Adjust the design, then download or finish."
      wide
    >
      <Card className={cn("mb-6 border", issueErrorCount ? "border-red-200 bg-red-50/40" : "border-slate-200")}>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
        <div><CardTitle className="text-base">Issues</CardTitle><CardDescription>{validationPending ? "Checking the current draft…" : validationError ? "The draft could not be reviewed. Retry before exporting." : issueErrorCount ? `${issueErrorCount} issues need attention before export.` : issues.length ? "Warnings are shown for review; they do not block export." : "No content issues found."}</CardDescription></div>
            <Badge className={cn("border", validationPending ? "border-slate-200 bg-white text-slate-600" : validationError ? "border-red-200 bg-red-100 text-red-800" : issueErrorCount ? "border-red-200 bg-red-100 text-red-800" : "border-teal-200 bg-teal-50 text-teal-800")}>{validationPending ? "Checking…" : validationError ? "Review unavailable" : issueErrorCount ? `${issueErrorCount} issues to fix` : "Ready to export"}</Badge>
          </div>
        </CardHeader>
        {validationError && <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-0"><p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="alert">{validationError}</p><Button type="button" variant="outline" disabled={validationPending} onClick={() => { void onValidateNow(content).catch(() => undefined); }}>Retry content review</Button></CardContent>}
        {issueGroups.length > 0 && <CardContent className="grid gap-5 pt-0 md:grid-cols-2">
          {issueGroups.map((group) => <section key={group.step} aria-labelledby={`resume-issues-${group.step}`} className="space-y-2">
            <h3 id={`resume-issues-${group.step}`} className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">{group.title}</h3>
            <ul className="space-y-2">{group.issues.map((issue) => <li key={issue.id}><button type="button" onClick={() => onFocusIssue(issue)} className="flex w-full items-start gap-2 rounded-lg border border-slate-200 bg-white p-3 text-left text-sm leading-5 text-slate-800 hover:border-teal-400 hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"><Badge className={cn("mt-0.5 shrink-0 border", issue.severity === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-amber-200 bg-amber-50 text-amber-800")}>{issue.severity}</Badge><span className="flex-1">{issue.message}<span className="mt-1 block text-xs font-medium text-teal-800">Go to {group.title.toLowerCase()} field</span></span></button></li>)}</ul>
          </section>)}
        </CardContent>}
      </Card>
      <Card className="mb-6 border-teal-200 bg-gradient-to-br from-teal-50/70 to-white">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div><CardTitle className="text-base">Resume health</CardTitle><CardDescription className="mt-1">Advisory score from the same Resume Checker signals. It never blocks export.</CardDescription></div>
            <div className="flex items-center gap-3">
              <div className="text-right"><p className="text-2xl font-semibold tracking-tight text-slate-950">{health?.overallScore ?? "—"}<span className="ml-1 text-xs font-normal text-slate-500">/ 100</span></p><Badge className="border-teal-200 bg-teal-50 text-teal-900">Grade {health?.grade ?? "—"}</Badge></div>
              <Button type="button" onClick={() => void runHealthReview()} disabled={healthReviewLoading || healthLoading}>
                {healthReviewLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {healthReviewLoading ? "Reviewing..." : healthReviewError || health?.reviewState === "unavailable" ? "Retry AI review" : "Check my resume"}
              </Button>
            </div>
          </div>
          <p className={cn("text-xs", healthStale ? "text-amber-800" : health?.reviewState === "current" ? "text-teal-800" : "text-slate-500")} role="status">
            {healthStale ? "Stale · resume content changed since the last AI review." : health?.reviewState === "current" ? "AI review is current for this resume." : health?.reviewState === "unavailable" ? "AI review unavailable. The deterministic score is shown; retry when ready." : healthLoading ? "Loading deterministic resume signals…" : "Not checked yet · the score below uses deterministic resume signals."}
          </p>
          {healthReviewError && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{healthReviewError}</p>}
          {health?.aiReviewUnavailable && health.aiErrorMessage && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="alert">{health.aiErrorMessage}</p>}
        </CardHeader>
        {health && <CardContent className="grid gap-6 pt-0 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="space-y-3" aria-label="Resume health lens scores">
            {healthLenses.map(({ key, label, section }) => {
              const score = section?.score ?? 0;
              return <div key={key}><div className="mb-1.5 flex justify-between gap-3 text-sm"><span className="text-slate-700">{label}</span><span className="font-semibold text-slate-900">{score}</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-teal-600 transition-[width]" style={{ width: `${Math.max(0, Math.min(100, score))}%` }} /></div></div>;
            })}
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Top recommendations</h3>
            {topHealthRecommendations.length ? <ul className="mt-2 space-y-2">{topHealthRecommendations.map((finding) => {
              const issue = resumeHealthRecommendationIssue(finding, content);
              return <li key={finding.id}><button type="button" onClick={() => onFocusIssue(issue)} className="w-full rounded-lg border border-slate-200 bg-white p-3 text-left hover:border-teal-400 hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"><span className="block text-sm font-medium text-slate-900">{finding.title}</span><span className="mt-1 block text-xs leading-5 text-slate-600">{finding.suggestedAction}</span><span className="mt-1.5 block text-xs font-medium text-teal-800">Go to {issueStepTitles[issue.location.step].toLowerCase()} field</span></button></li>;
            })}</ul> : <p className="mt-2 text-sm text-slate-600">No recommendations returned yet. Run the review after adding your resume details.</p>}
          </div>
        </CardContent>}
      </Card>
      <div className="grid items-start gap-8 xl:grid-cols-[minmax(250px,280px)_minmax(0,1fr)_minmax(190px,220px)]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Design and formatting</CardTitle>
              <CardDescription>Set the look of your resume.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Tabs defaultValue="template" className="w-full">
                <TabsList className="grid h-9 w-full grid-cols-3" aria-label="Resume design settings">
                  <TabsTrigger value="template" className="min-w-0 px-1 text-[11px] sm:px-2 sm:text-xs">Template</TabsTrigger>
                  <TabsTrigger value="text" className="min-w-0 px-1 text-[11px] sm:px-2 sm:text-xs">Text</TabsTrigger>
                  <TabsTrigger value="layout" className="min-w-0 px-1 text-[11px] sm:px-2 sm:text-xs">Layout</TabsTrigger>
                </TabsList>

                <TabsContent value="template" className="space-y-5">
                  <div className="space-y-3">
                    <Label>Current template</Label>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                      <TemplateThumbnail content={thumbnailContent} layout={layout} templateKey={layout.templateKey} />
                      <div className="flex items-center justify-between gap-3 px-1 pb-1 pt-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">{currentTemplate.name}</p>
                          <p className="mt-1 text-[11px] text-slate-500">{currentTemplate.atsSafe ? "ATS-safe" : "Review ATS compatibility"}</p>
                        </div>
                        <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => setTemplateDialogOpen(true)}>Change template</Button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <Label>Accent color</Label>
                    <div className="flex flex-wrap gap-2">
                      {accentOptions.map((option) => (
                        <button key={option.key} type="button" aria-label={`Use ${option.name} accent`} onClick={() => updateLayout("accentColor", option.key)} className={cn("flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition", layout.accentColor === option.key ? "border-teal-600 ring-2 ring-teal-100" : "border-slate-200 hover:border-slate-400")}>
                          <span className={cn("h-4 w-4 rounded-full", option.swatch)} />{option.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="text" className="space-y-5">
                  <div className="space-y-3">
                    <Label>Font size</Label>
                    <div className="grid grid-cols-3 gap-2">
                      {densityOptions.map((option) => (
                        <button key={option.key} type="button" aria-label={`Use ${option.name.toLowerCase()} font size`} onClick={() => updateLayout("densityKey", option.key)} className={cn("rounded-xl border px-3 py-3 text-center transition", layout.densityKey === option.key ? "border-teal-600 bg-teal-50 ring-2 ring-teal-100" : "border-slate-200 hover:border-slate-400")}>
                          <span className={cn("block font-serif font-semibold leading-none", option.glyphClass)}>A</span>
                          <span className="mt-2 block text-xs font-medium">{option.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="final-typography">Font</Label>
                    <select id="final-typography" value={layout.typographyKey} onChange={(event) => updateLayout("typographyKey", event.target.value as BuilderLayout["typographyKey"])} className="flex h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring">
                      {typographyOptions.map((option) => <option key={option.key} value={option.key}>{option.name}</option>)}
                    </select>
                  </div>
                </TabsContent>

                <TabsContent value="layout" className="space-y-5">
                  <div className="space-y-5">
                    <div className="space-y-2">
                      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2"><Label htmlFor="final-page-margin-vertical">Top and bottom</Label><div className="flex items-center gap-2"><span className="text-xs font-medium text-slate-700">{pageMargin.top} mm</span><Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" aria-label="Reset top and bottom margins" onClick={() => commitPageMargin("vertical", DEFAULT_PAGE_MARGIN.top)}>Reset</Button></div></div>
                          <Slider id="final-page-margin-vertical" min={10} max={30} step={1} value={[pageMargin.top]} onValueChange={([value]) => previewPageMargin("vertical", value ?? pageMargin.top)} onValueCommit={([value]) => commitPageMargin("vertical", value ?? pageMargin.top)} aria-label="Top and bottom" aria-valuetext={`${pageMargin.top} mm`} />
                          <div className="flex justify-between text-[11px] text-muted-foreground"><span>10 mm</span><span>30 mm</span></div>
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2"><Label htmlFor="final-page-margin-horizontal">Left and right</Label><div className="flex items-center gap-2"><span className="text-xs font-medium text-slate-700">{pageMargin.left} mm</span><Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" aria-label="Reset left and right margins" onClick={() => commitPageMargin("horizontal", DEFAULT_PAGE_MARGIN.left)}>Reset</Button></div></div>
                          <Slider id="final-page-margin-horizontal" min={10} max={30} step={1} value={[pageMargin.left]} onValueChange={([value]) => previewPageMargin("horizontal", value ?? pageMargin.left)} onValueCommit={([value]) => commitPageMargin("horizontal", value ?? pageMargin.left)} aria-label="Left and right" aria-valuetext={`${pageMargin.left} mm`} />
                          <div className="flex justify-between text-[11px] text-muted-foreground"><span>10 mm</span><span>30 mm</span></div>
                        </div>
                      </div>
                    </div>
                    <SpacingRange id="final-spacing" field="sectionSpacing" value={(liveLayout ?? layout).sectionSpacing} onValueChange={(value) => previewSpacing("sectionSpacing", value)} onValueCommit={(value) => commitSpacing("sectionSpacing", value)} />
                    <SpacingRange id="final-paragraph-spacing" field="paragraphSpacing" value={(liveLayout ?? layout).paragraphSpacing} onValueChange={(value) => previewSpacing("paragraphSpacing", value)} onValueCommit={(value) => commitSpacing("paragraphSpacing", value)} />
                    <SpacingRange id="final-line-spacing" field="lineSpacing" value={(liveLayout ?? layout).lineSpacing} onValueChange={(value) => previewSpacing("lineSpacing", value)} onValueCommit={(value) => commitSpacing("lineSpacing", value)} />
                  </div>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Section order</CardTitle>
                      <CardDescription>Drag rows to reorder.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2" role="list" aria-label="Resume section order">
                      {visibleSectionKeys.map((key, index) => (
                        <div
                          key={key}
                          role="listitem"
                          draggable
                          tabIndex={0}
                          aria-label={`${sectionLabel(key)} section. Drag to reorder.`}
                          onDragStart={(event) => { setDraggedSection(key); event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", key); }}
                          onDragOver={(event) => { event.preventDefault(); setDragOverSection(key); }}
                          onDrop={(event) => { event.preventDefault(); reorderSection(draggedSection || event.dataTransfer.getData("text/plain"), key); setDraggedSection(null); setDragOverSection(null); }}
                          onDragEnd={() => { setDraggedSection(null); setDragOverSection(null); }}
                          onKeyDown={(event) => { if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return; event.preventDefault(); moveSection(key, event.key === "ArrowUp" ? -1 : 1); }}
                          className={cn("flex cursor-grab select-none items-center gap-2 rounded-xl border bg-white p-3 outline-none transition duration-200 active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-teal-500", dragOverSection === key && draggedSection !== key ? "border-teal-500 bg-teal-50 ring-2 ring-teal-100" : "border-slate-200", draggedSection === key && "opacity-50")}
                        >
                          <GripVertical className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
                          <span className="min-w-0 flex-1 truncate text-sm font-medium" title={sectionLabel(key)}>{sectionLabel(key)}</span>
                          <div className="flex w-[5.5rem] shrink-0 justify-end gap-1">
                            <Button type="button" size="icon" variant="ghost" aria-label={`Move ${sectionLabel(key)} up`} onClick={() => moveSection(key, -1)} disabled={index === 0}><ArrowUp className="h-4 w-4" /></Button>
                            <Button type="button" size="icon" variant="ghost" aria-label={`Move ${sectionLabel(key)} down`} onClick={() => moveSection(key, 1)} disabled={index === visibleSectionKeys.length - 1}><ArrowDown className="h-4 w-4" /></Button>
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Spelling &amp; grammar</CardTitle>
              <CardDescription>Check your headline, summary, bullets, and education descriptions. Names, contact details, employers, institutions, and URLs are skipped.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="spellcheck-language">Language</Label>
                <select id="spellcheck-language" value={layout.spellcheckLanguage} onChange={(event) => { updateLayout("spellcheckLanguage", event.target.value as BuilderLayout["spellcheckLanguage"]); setSpellcheckState("idle"); setSpellcheckIssues([]); setSpellcheckError(null); setSpellcheckNotice(null); }} className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring">
                  <option value="en-US">English (US)</option>
                  <option value="en-GB">English (UK)</option>
                </select>
              </div>
              <Button type="button" className="w-full" variant="outline" onClick={() => void runSpellcheck()} disabled={spellcheckState === "loading" || recheckingFieldId !== null}>
                {spellcheckState === "loading" ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                {spellcheckState === "loading" ? "Checking..." : "Check spelling & grammar"}
              </Button>
              {spellcheckError && <div className={cn("rounded-xl border p-3 text-sm", spellcheckState === "unavailable" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-red-200 bg-red-50 text-red-900")} role="alert">{spellcheckError}</div>}
              {spellcheckNotice && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900" role="status">{spellcheckNotice}</div>}
              {spellcheckState === "success" && spellcheckIssues.length === 0 && <div className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-sm text-teal-950" role="status">{currentSpellcheckFields.length > 0 ? "No issues found in the selected fields." : "There is no headline, summary, bullet, or education description to check yet."}</div>}
              {spellcheckGroups.length > 0 && <div className="space-y-5" aria-live="polite">
                {spellcheckGroups.map((group) => <section key={group.section} className="space-y-3" aria-labelledby={`spellcheck-${group.section}-title`}>
                  <h3 id={`spellcheck-${group.section}-title`} className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">{spellcheckSectionTitles[group.section]}</h3>
                  {group.issues.map(({ issue, field, currentText }) => <SpellcheckIssueCard key={`${issue.fieldId}-${issue.offset}-${issue.ruleId}`} issue={issue} field={field} currentText={currentText} onApply={(replacement) => applySpellcheckIssue(issue, replacement)} onIgnore={() => ignoreSpellcheckRule(issue)} onAddDictionary={() => addSpellcheckDictionaryWord(issue)} />)}
                </section>)}
              </div>}
              {recheckingFieldId && <p className="text-xs text-muted-foreground" role="status"><Loader2 className="mr-1 inline h-3 w-3 animate-spin" /> Re-checking the updated field...</p>}
              {spellcheckState === "idle" && <p className="text-xs leading-5 text-muted-foreground">Run a check when you are ready. Nothing changes in your resume until you choose Apply.</p>}
            </CardContent>
          </Card>
        </div>

        <section className="min-w-0 xl:col-start-2" aria-labelledby="paper-preview-title">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <p id="paper-preview-title" className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Paper preview</p>
              <label className="flex items-center gap-1.5 text-xs text-slate-600"><input type="checkbox" checked={showPageBreaks} onChange={(event) => setShowPageBreaks(event.target.checked)} aria-label="Show page breaks" />Show page breaks</label>
              <span className="text-[11px] text-slate-500">Approximate · {previewPageCount} {previewPageCount === 1 ? "page" : "pages"}</span>
            </div>
            <span className={cn("rounded-full border px-2.5 py-1 text-[11px] font-medium", validationPending ? "border-slate-200 bg-slate-50 text-slate-600" : issueErrorCount || validationError ? "border-red-200 bg-red-50 text-red-800" : "border-teal-200 bg-teal-50 text-teal-800")}>{validationPending ? "Checking…" : validationError ? "Review unavailable" : issueErrorCount ? `${issueErrorCount} issues to fix` : "Ready to export"}</span>
          </div>
          <div className="mx-auto w-full max-w-[1040px]">
            <div id="resume-preview" className="builder-print-sheet">
              <PaperPreview pageMargin={pageMargin} showPageBreaks={showPageBreaks} onPageCountChange={setPreviewPageCount}>
                <BuilderResumePaper content={content} layout={liveLayout ?? layout} />
              </PaperPreview>
            </div>
          </div>
        </section>

        <aside className="min-w-0 xl:sticky xl:top-28 xl:col-start-3" aria-label="Resume actions">
          <div className="flex flex-col items-stretch gap-2 xl:items-end">
            <Button className="w-full justify-end rounded-full" type="button" variant="outline" disabled={validationPending} onClick={() => void requestExport("text")}><Download className="h-4 w-4" /> Download text</Button>
            <Button className="w-full justify-end rounded-full" type="button" variant="outline" disabled={pdfExporting || validationPending} onClick={() => void requestExport("pdf")}>{pdfExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} Print / save PDF</Button>
            <Button className="w-full justify-end rounded-full" type="button" variant="outline" disabled={saveVersion.isPending} onClick={() => saveVersion.mutate()}>{saveVersion.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save version</Button>
            <div className="mt-2 w-full border-t border-slate-200 pt-3">
              <Button className="w-full justify-end rounded-full bg-teal-600 text-white shadow-sm hover:bg-teal-700 hover:text-white" type="button" variant="default" onClick={onFinish}>Finish resume <ArrowRight className="h-4 w-4" /></Button>
            </div>
            {saveVersion.isSuccess && <p className="w-full text-right text-xs text-teal-700">Version saved.</p>}
            {saveVersion.error && <p className="w-full text-right text-xs text-red-700">{saveVersion.error instanceof ApiError ? saveVersion.error.message : "Could not save this version."}</p>}
            {pdfExportError && <p className="w-full text-right text-xs text-red-700" role="alert">{pdfExportError}</p>}
          </div>
        </aside>
      </div>
      {pendingExport && <ConfirmDialog open title="Review before exporting?" description={`${issueErrorCount} errors remain. Fix the issues or export this resume anyway.`} cancelLabel="Fix issues" confirmLabel="Export anyway" confirmVariant="default" onCancel={fixFirstIssue} onConfirm={confirmExportAnyway} />}
      {templateDialogOpen && <TemplateGalleryDialog content={content} layout={layout} onClose={closeTemplateDialog} onSelect={selectTemplate} />}
    </StageIntro>
  );
}

function moveItem<T>(items: T[], index: number, direction: -1 | 1) {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const copy = [...items];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
}
