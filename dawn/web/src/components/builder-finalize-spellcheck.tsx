import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import type { BuilderContent, BuilderLayout, BuilderSpellcheckIssue } from "@/lib/types";
import { cn } from "@/lib/utils";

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

function isPopulated(value: string | undefined) {
  return Boolean(value?.trim());
}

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
  return <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{field.label}</p>
    <p className="mt-2 text-sm leading-6 text-subtle">“{sentence.before}<mark className="rounded bg-warning-soft px-0.5 text-foreground">{sentence.match}</mark>{sentence.after}”</p>
    <p className="mt-2 text-sm text-subtle">{issue.message}</p>
    {stale && <p className="mt-2 text-xs text-warning" role="status">This field changed after the check. Run the check again before applying a fix.</p>}
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {issue.replacements.map((replacement, index) => <Button key={`${issue.ruleId}-${replacement}-${index}`} type="button" size="sm" variant={index === 0 ? "default" : "outline"} disabled={stale} onClick={() => onApply(replacement)}>{index === 0 ? "Apply" : "Use"} <span className="max-w-48 truncate">“{replacement}”</span></Button>)}
      <Button type="button" size="sm" variant="ghost" onClick={onIgnore}>Ignore</Button>
      <Button type="button" size="sm" variant="ghost" onClick={onAddDictionary}>Add to dictionary</Button>
    </div>
  </div>;
}

type BuilderFinalizeSpellcheckProps = {
  resumeId: string;
  content: BuilderContent;
  updateContent: (updater: (current: BuilderContent) => BuilderContent) => void;
  layout: BuilderLayout;
  onLayoutChange: (layout: BuilderLayout) => void;
};

export function BuilderFinalizeSpellcheck({ resumeId, content, updateContent, layout, onLayoutChange }: BuilderFinalizeSpellcheckProps) {
  const [spellcheckState, setSpellcheckState] = useState<"idle" | "loading" | "success" | "unavailable" | "error">("idle");
  const [spellcheckIssues, setSpellcheckIssues] = useState<BuilderSpellcheckIssue[]>([]);
  const [spellcheckSnapshots, setSpellcheckSnapshots] = useState<Record<string, string>>({});
  const [spellcheckFieldMap, setSpellcheckFieldMap] = useState<Record<string, SpellcheckField>>({});
  const [spellcheckError, setSpellcheckError] = useState<string | null>(null);
  const [spellcheckNotice, setSpellcheckNotice] = useState<string | null>(null);
  const [recheckingFieldId, setRecheckingFieldId] = useState<string | null>(null);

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

  const updateLayout = <K extends keyof BuilderLayout>(key: K, value: BuilderLayout[K]) => onLayoutChange({ ...layout, [key]: value });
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
    onLayoutChange(nextLayout);
    setSpellcheckIssues((current) => filterSpellcheckIssues(current, Object.values(spellcheckFieldMap), nextLayout));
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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Spelling &amp; grammar</CardTitle>
        <CardDescription>Check your headline, summary, bullets, and education descriptions. Names, contact details, employers, institutions, and URLs are skipped.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="spellcheck-language">Language</Label>
          <select id="spellcheck-language" value={layout.spellcheckLanguage} onChange={(event) => { updateLayout("spellcheckLanguage", event.target.value as BuilderLayout["spellcheckLanguage"]); setSpellcheckState("idle"); setSpellcheckIssues([]); setSpellcheckError(null); setSpellcheckNotice(null); }} className="flex h-10 w-full rounded-xl border border-input bg-field px-3 text-sm outline-none focus:ring-2 focus:ring-ring">
            <option value="en-US">English (US)</option>
            <option value="en-GB">English (UK)</option>
          </select>
        </div>
        <Button type="button" className="w-full" variant="outline" onClick={() => void runSpellcheck()} disabled={spellcheckState === "loading" || recheckingFieldId !== null}>
          {spellcheckState === "loading" ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
          {spellcheckState === "loading" ? "Checking..." : "Check spelling & grammar"}
        </Button>
        {spellcheckError && <div className={cn("rounded-xl border p-3 text-sm", spellcheckState === "unavailable" ? "border-warning-border bg-warning-soft text-warning" : "border-danger-border bg-danger-soft text-danger")} role="alert">{spellcheckError}</div>}
        {spellcheckNotice && <div className="rounded-xl border border-warning-border bg-warning-soft p-3 text-xs leading-5 text-warning" role="status">{spellcheckNotice}</div>}
        {spellcheckState === "success" && spellcheckIssues.length === 0 && <div className="rounded-xl border border-brand-border bg-accent p-3 text-sm text-accent-foreground" role="status">{currentSpellcheckFields.length > 0 ? "No issues found in the selected fields." : "There is no headline, summary, bullet, or education description to check yet."}</div>}
        {spellcheckGroups.length > 0 && <div className="space-y-5" aria-live="polite">
          {spellcheckGroups.map((group) => <section key={group.section} className="space-y-3" aria-labelledby={`spellcheck-${group.section}-title`}>
            <h3 id={`spellcheck-${group.section}-title`} className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{spellcheckSectionTitles[group.section]}</h3>
            {group.issues.map(({ issue, field, currentText }) => <SpellcheckIssueCard key={`${issue.fieldId}-${issue.offset}-${issue.ruleId}`} issue={issue} field={field} currentText={currentText} onApply={(replacement) => applySpellcheckIssue(issue, replacement)} onIgnore={() => ignoreSpellcheckRule(issue)} onAddDictionary={() => addSpellcheckDictionaryWord(issue)} />)}
          </section>)}
        </div>}
        {recheckingFieldId && <p className="text-xs text-muted-foreground" role="status"><Loader2 className="mr-1 inline h-3 w-3 animate-spin" /> Re-checking the updated field...</p>}
        {spellcheckState === "idle" && <p className="text-xs leading-5 text-muted-foreground">Run a check when you are ready. Nothing changes in your resume until you choose Apply.</p>}
      </CardContent>
    </Card>
  );
}
