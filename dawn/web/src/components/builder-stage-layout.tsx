import { cloneElement, createContext, useCallback, useContext, useEffect, useState, type AriaAttributes, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { ArrowUp, X } from "lucide-react";
import { scrollBehavior } from "@/lib/motion";
import type { BuilderContent, BuilderResumeIssue } from "@/lib/types";
import { cn } from "@/lib/utils";
import { bulletNeedsDetails, issueTargetId, moveItem } from "@/components/builder-stage-rules";
import { describeField } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type UpdateContent = (updater: (current: BuilderContent) => BuilderContent) => void;
export type FocusRequest = { issue: BuilderResumeIssue; token: number } | null;

export const SELECT = "h-11 w-full rounded-control border border-input bg-field px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const CHECKBOX = "h-5 w-5 shrink-0 accent-[hsl(var(--ring))]";

/** An action that looks like a link. */
export function TextButton({ className, ...props }: ComponentProps<"button">) {
  return <button type="button" className={cn("inline-flex min-h-11 items-center rounded text-left font-semibold text-brand underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50", className)} {...props} />;
}

/** What Next found missing on this step, by field id. Shown at each field until something is edited. */
export const StepErrors = createContext<Record<string, string>>({});

/** A labelled field. Its input is tied to the error or hint shown under it. */
export function Field({ label, id, children, hint, error: ownError, required, wide }: { label: string; id: string; children: ReactElement<AriaAttributes>; hint?: string; error?: string; required?: boolean; /** Takes the whole row in a two-column form. */ wide?: boolean }) {
  const stepError = useContext(StepErrors)[id];
  const error = ownError ?? stepError;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  return (
    <div className={cn("min-w-0 space-y-2", wide && "col-span-full")}>
      <Label htmlFor={id} className="block text-[0.9375rem] font-semibold">{label}{required && <span className="ml-1 text-warning" aria-hidden="true">*</span>}</Label>
      {cloneElement(children, describeField({ error: error && errorId, hint: !error && hint && hintId }))}
      {error && <p id={errorId} className="text-sm text-warning" role="alert">{error}</p>}
      {hint && !error && <p id={hintId} className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function CheckField({ children, ...props }: Omit<ComponentProps<"input">, "type">) {
  return <label className="col-span-full flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" className={CHECKBOX} {...props} /><span>{children}</span></label>;
}

/** Fields side by side where there is room. */
export function FieldGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-[repeat(auto-fit,minmax(min(13rem,100%),1fr))] gap-[1.125rem]">{children}</div>;
}

export function StageIntro({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div>
      <h1 className="text-balance text-[2rem] font-semibold leading-tight tracking-tight">{title}</h1>
      <p className="mb-6 mt-1.5 max-w-[60ch] text-muted-foreground">{description}</p>
      {children}
    </div>
  );
}

/** A named part of a step, such as Links under Heading. */
export function StageSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return <section className="mt-10"><h2 className="text-[1.375rem] font-semibold leading-tight">{title}</h2>{description && <p className="mt-1 max-w-[60ch] text-muted-foreground">{description}</p>}<div className="mt-3.5 border-t border-foreground">{children}</div></section>;
}

/** Something to know about suggestions, such as why there are none. */
export function StageNote({ children, role = "status" }: { children: ReactNode; role?: "status" | "alert" }) {
  return <p role={role} className="mt-3 border-l-[3px] border-warning bg-warning-soft p-3 text-warning">{children}</p>;
}

function focusAfterRender(find: () => HTMLElement | null | undefined, scroll = false) {
  let second = 0;
  const first = window.requestAnimationFrame(() => {
    second = window.requestAnimationFrame(() => {
      const target = find();
      target?.focus(scroll ? { preventScroll: true } : undefined);
      if (scroll) target?.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
    });
  });
  return () => { window.cancelAnimationFrame(first); window.cancelAnimationFrame(second); };
}

export type EntryEditing = { editingId: string | null; open: (id: string) => void; close: (id: string) => void; removed: (addButtonId: string) => void };

/** Which entry on a step is open. Moves focus along, and opens the entry an issue points to. */
export function useEntryEditing(firstId: string | undefined, focusRequest: FocusRequest, targetId: (issue: BuilderResumeIssue) => string = issueTargetId): EntryEditing {
  const [editingId, setEditingId] = useState<string | null>(firstId ?? null);
  useEffect(() => {
    if (!focusRequest) return;
    const { issue } = focusRequest;
    const { entryId } = issue.location;
    if (entryId) setEditingId(entryId);
    return focusAfterRender(() => document.getElementById(targetId(issue)) ?? document.querySelector<HTMLElement>(entryId ? `[data-entry="${CSS.escape(entryId)}"] :is(input, textarea, select, button)` : "[data-add-entry]"), true);
    // Only a new request moves focus; `targetId` may be a new function on every render.
  }, [focusRequest]);
  const open = useCallback((id: string) => {
    setEditingId(id);
    focusAfterRender(() => document.querySelector<HTMLElement>(`[data-entry="${CSS.escape(id)}"] :is(input, textarea, select)`));
  }, []);
  const close = useCallback((id: string) => {
    setEditingId(null);
    focusAfterRender(() => document.querySelector<HTMLElement>(`[data-entry="${CSS.escape(id)}"] button`));
  }, []);
  const removed = useCallback((addButtonId: string) => focusAfterRender(() => document.getElementById(addButtonId)), []);
  return { editingId, open, close, removed };
}

type StageEntryProps = {
  entry: { id: string };
  /** What the entry is, for button names: "job", "project". */
  kind: string;
  title?: string;
  detail?: string;
  error?: string;
  index: number;
  total: number;
  editing: EntryEditing;
  addButtonId: string;
  /** Ask before deleting. Empty entries go at once. */
  hasContent: boolean;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
  children: ReactNode;
};

/** One entry in a list: a row with Edit, or its fields when open. */
export function StageEntry({ entry, kind, title, detail, error, index, total, editing, addButtonId, hasContent, onMove, onDelete, children }: StageEntryProps) {
  const [confirming, setConfirming] = useState(false);
  const name = title?.trim() || `New ${kind}`;
  const remove = () => { setConfirming(false); onDelete(); editing.removed(addButtonId); };

  if (editing.editingId !== entry.id) {
    return (
      <div data-entry={entry.id} className="flex items-center justify-between gap-4 border-b border-border py-3.5">
        <div className="min-w-0 break-words">
          <p className="text-lg font-semibold leading-snug">{name}</p>
          {detail && <p className="text-muted-foreground">{detail}</p>}
          {error && <p id={`${entry.id}-error`} className="text-warning">{error}</p>}
        </div>
        <TextButton aria-label={`Edit ${name}`} aria-describedby={error ? `${entry.id}-error` : undefined} onClick={() => editing.open(entry.id)}>Edit</TextButton>
      </div>
    );
  }
  return (
    <div data-entry={entry.id} role="group" aria-label={name} className="border-b border-border pb-3 pt-[1.375rem]">
      <FieldGrid>{children}</FieldGrid>
      <div className="mt-4 flex flex-wrap items-center gap-x-6">
        <TextButton onClick={() => editing.close(entry.id)}>Done</TextButton>
        {index > 0 && <TextButton aria-label={`Move ${kind} up`} onClick={() => onMove(-1)}>Move up</TextButton>}
        {index < total - 1 && <TextButton aria-label={`Move ${kind} down`} onClick={() => onMove(1)}>Move down</TextButton>}
        <TextButton aria-label={`Delete ${kind}`} className="ml-auto text-danger" onClick={() => hasContent ? setConfirming(true) : remove()}>Delete</TextButton>
      </div>
      <ConfirmDialog open={confirming} title={`Delete ${name}?`} description="This removes it from your resume." onCancel={() => setConfirming(false)} onConfirm={remove} />
    </div>
  );
}

export function AddEntryButton({ id, children, onClick }: { id: string; children: ReactNode; onClick: () => void }) {
  return <TextButton id={id} data-add-entry="" className="mt-2" onClick={onClick}>{children}</TextButton>;
}

/** The lines under a job or project. */
export function BulletEditor({ entryId, bullets, onChange, language, placeholder, hints, children }: { entryId: string; bullets: string[]; onChange: (bullets: string[]) => void; language?: string; placeholder: string; /** What to write on each line, for a resume started from an example. */ hints?: string[]; children?: ReactNode }) {
  const add = () => {
    onChange([...bullets, ""]);
    focusAfterRender(() => document.getElementById(`${entryId}-bullet-${bullets.length}`));
  };
  const remove = (index: number) => {
    onChange(bullets.filter((_, position) => position !== index));
    focusAfterRender(() => document.getElementById(`${entryId}-bullet-${Math.max(0, index - 1)}`) ?? document.getElementById(`${entryId}-add-line`));
  };
  return (
    <div className="col-span-full">
      <p className="text-[0.9375rem] font-semibold">What you did</p>
      <ul className="mt-2 space-y-2.5">
        {bullets.map((bullet, index) => (
          <li key={index}>
            <div className="flex items-start">
              <Textarea id={`${entryId}-bullet-${index}`} aria-label={`Line ${index + 1}`} rows={2} className="min-h-[4.25rem] min-w-0 py-2 leading-normal [field-sizing:content]" value={bullet} onChange={(event) => onChange(bullets.map((item, position) => position === index ? event.target.value : item))} placeholder={hints?.[index] ?? placeholder} spellCheck lang={language} />
              {bullets.length > 1 && <Button type="button" size="icon" variant="ghost" className={cn("ml-1 h-11 w-9 shrink-0 text-muted-foreground sm:w-11", index === 0 && "invisible")} aria-label={`Move line ${index + 1} up`} onClick={() => { onChange(moveItem(bullets, index, -1)); focusAfterRender(() => document.getElementById(`${entryId}-bullet-${index - 1}`)); }}><ArrowUp className="h-5 w-5" /></Button>}
              <Button type="button" size="icon" variant="ghost" className="h-11 w-9 shrink-0 text-muted-foreground sm:w-11" aria-label={`Remove line ${index + 1}`} onClick={() => remove(index)}><X className="h-5 w-5" /></Button>
            </div>
            {bulletNeedsDetails(bullet) && <p className="mt-1 text-sm text-warning">Replace the placeholder with your own details.</p>}
          </li>
        ))}
      </ul>
      <div className="mt-1.5 flex flex-wrap gap-x-7">
        <TextButton id={`${entryId}-add-line`} onClick={add}>Add a line</TextButton>
        {children}
      </div>
    </div>
  );
}
