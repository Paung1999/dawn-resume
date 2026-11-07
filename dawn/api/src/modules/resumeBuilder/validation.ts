import type { ResumeContent } from "./schema";

export type ResumeIssueSeverity = "error" | "warning";
export type ResumeIssueStep = "heading" | "education" | "experience" | "skills" | "additional" | "summary";

export type ResumeIssue = {
  id: string;
  severity: ResumeIssueSeverity;
  rule: string;
  message: string;
  location: { step: ResumeIssueStep; entryId?: string; field: string };
};

type TextField = {
  step: ResumeIssueStep;
  entryId?: string;
  field: string;
  text: string;
};

const placeholderPattern = /\[[^\]]*\]|\{[^}]*\}|\bXX\s*%|\bTBD\b|\blorem\b/i;

function hasText(value: string | undefined) {
  return Boolean(value?.trim());
}

function normalizeText(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function editDistanceWithin(left: string, right: string, limit: number) {
  if (Math.abs(left.length - right.length) > limit) return false;
  if (left.length > right.length) return editDistanceWithin(right, left, limit);
  const infinity = limit + 1;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index <= limit ? index : infinity);
  for (let i = 1; i <= left.length; i += 1) {
    const current = Array.from({ length: right.length + 1 }, () => infinity);
    if (i <= limit) current[0] = i;
    let rowMinimum = current[0]!;
    const start = Math.max(1, i - limit);
    const end = Math.min(right.length, i + limit);
    for (let j = start; j <= end; j += 1) {
      current[j] = Math.min(
        previous[j]! + 1,
        current[j - 1]! + 1,
        previous[j - 1]! + (left[i - 1] === right[j - 1] ? 0 : 1)
      );
      rowMinimum = Math.min(rowMinimum, current[j]!);
    }
    if (rowMinimum > limit) return false;
    previous = current;
  }
  return previous[right.length]! <= limit;
}

function isNearDuplicate(left: string, right: string) {
  const a = normalizeText(left);
  const b = normalizeText(right);
  const maxLength = Math.max(a.length, b.length);
  if (!maxLength) return false;
  return editDistanceWithin(a, b, Math.floor(maxLength * 0.15));
}

function parseDate(value: string | undefined): number | undefined {
  if (!value?.trim()) return undefined;
  const text = value.trim();
  let match = /^(\d{4})(?:[-/](\d{1,2})(?:[-/](\d{1,2}))?)?$/.exec(text);
  if (match) return Number(match[1]) * 372 + Number(match[2] ?? 1) * 31 + Number(match[3] ?? 1);
  match = /^(\d{1,2})[-/](\d{4})$/.exec(text);
  if (match) return Number(match[2]) * 372 + Number(match[1]) * 31 + 1;

  const months: Record<string, number> = {
    jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3,
    apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7,
    aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10,
    october: 10, nov: 11, november: 11, dec: 12, december: 12
  };
  match = /^([A-Za-z]{3,9})\.?\s+(\d{4})$/.exec(text) ?? /^(\d{4})\s+([A-Za-z]{3,9})\.?$/.exec(text);
  if (match) {
    const monthText = /^\d{4}$/.test(match[1]!) ? match[2]! : match[1]!;
    const yearText = /^\d{4}$/.test(match[1]!) ? match[1]! : match[2]!;
    const month = months[monthText.toLowerCase()];
    if (month) return Number(yearText) * 372 + month * 31 + 1;
  }

  return undefined;
}

function collectTextFields(content: ResumeContent): TextField[] {
  const fields: TextField[] = [];
  const add = (step: ResumeIssueStep, field: string, text: string | undefined, entryId?: string) => {
    if (text !== undefined) fields.push({ step, field, text, ...(entryId ? { entryId } : {}) });
  };

  for (const field of ["name", "headline", "country", "city", "postcode", "location", "phone", "email"] as const) {
    add("heading", `contact.${field}`, content.contact[field]);
  }
  (content.contact.links ?? []).forEach((link, index) => {
    add("heading", `links[${index}].label`, link.label);
    add("heading", `links[${index}].url`, link.url);
  });
  add("summary", "summary", content.summary);

  content.education.forEach((entry) => {
    for (const field of ["degree", "institution", "fieldOfStudy", "location", "startDate", "endDate", "details"] as const) {
      add("education", field, entry[field], entry.id);
    }
  });
  content.experience.forEach((entry) => {
    for (const field of ["title", "employer", "location", "employmentType", "startDate", "endDate"] as const) {
      add("experience", field, entry[field], entry.id);
    }
    (entry.bullets ?? []).forEach((bullet, index) => add("experience", `bullets[${index}]`, bullet, entry.id));
  });
  content.skills.forEach((group) => {
    add("skills", "category", group.category, group.id);
    group.items.forEach((item, index) => add("skills", `items[${index}]`, item, group.id));
  });
  (content.projects ?? []).forEach((entry) => {
    for (const field of ["name", "role", "url", "startDate", "endDate", "description"] as const) add("additional", field, entry[field], entry.id);
    (entry.technologies ?? []).forEach((item, index) => add("additional", `technologies[${index}]`, item, entry.id));
    (entry.bullets ?? []).forEach((bullet, index) => add("additional", `bullets[${index}]`, bullet, entry.id));
  });
  (content.certifications ?? []).forEach((entry) => {
    for (const field of ["name", "issuer", "issueDate", "expiryDate", "credentialId", "url", "date"] as const) add("additional", field, entry[field], entry.id);
  });
  (content.awards ?? []).forEach((entry) => {
    for (const field of ["title", "issuer", "date", "description", "name", "details"] as const) add("additional", field, entry[field], entry.id);
  });
  (content.languages ?? []).forEach((entry) => {
    add("additional", "language", entry.language, entry.id);
    add("additional", "proficiency", entry.proficiency, entry.id);
  });
  (content.customSections ?? []).forEach((section) => {
    add("additional", "title", section.title, section.id);
    section.entries.forEach((entry) => {
      for (const field of ["title", "subtitle", "startDate", "endDate"] as const) add("additional", field, entry[field], entry.id);
      entry.bullets.forEach((bullet, index) => add("additional", `bullets[${index}]`, bullet, entry.id));
    });
  });
  return fields;
}

function emptyEntryIssue(entryId: string, step: ResumeIssueStep, field: string): ResumeIssue {
  return {
    id: `empty-entry-${step}-${entryId}`,
    severity: "warning",
    rule: "empty-entry",
    message: "This entry is empty and will be skipped in the resume document.",
    location: { step, entryId, field }
  };
}

function entryHasText(values: Array<string | undefined>) {
  return values.some(hasText);
}

function metadataOnlyBullet(bullet: string, metadata: Array<string | undefined>) {
  const bulletTokens = normalizeText(bullet).split(/\s+/).filter(Boolean);
  if (!bulletTokens.length) return false;
  const ignored = new Set(["at", "as", "from", "to", "through", "until", "between", "the", "experience", "role", "position", "job", "current", "present", "working", "works", "employed", "located", "based", "served", "was", "is"]);
  const tokens = bulletTokens.filter((token) => !ignored.has(token));
  if (!tokens.length) return false;
  const metadataTokens = new Set(metadata.flatMap((value) => normalizeText(value ?? "").split(/\s+/).filter(Boolean)));
  return tokens.every((token) => metadataTokens.has(token));
}

/** Validate resume content without mutating it or relying on external state. */
export function validateResume(content: ResumeContent): ResumeIssue[] {
  const issues: ResumeIssue[] = [];
  const add = (issue: ResumeIssue) => issues.push(issue);

  for (const field of collectTextFields(content)) {
    if (!placeholderPattern.test(field.text)) continue;
    add({
      id: `placeholder-${field.step}-${field.entryId ?? "resume"}-${field.field}`,
      severity: "error",
      rule: "placeholder-text",
      message: "Replace this placeholder or draft marker with complete, verified text.",
      location: { step: field.step, ...(field.entryId ? { entryId: field.entryId } : {}), field: field.field }
    });
  }

  const bullets = [
    ...content.experience.flatMap((entry) => (entry.bullets ?? []).map((text, bulletIndex) => ({ entryId: entry.id, step: "experience" as const, bulletIndex, text }))),
    ...(content.projects ?? []).flatMap((entry) => (entry.bullets ?? []).map((text, bulletIndex) => ({ entryId: entry.id, step: "additional" as const, bulletIndex, text }))),
    ...(content.customSections ?? []).flatMap((section) => section.entries.flatMap((entry) => entry.bullets.map((text, bulletIndex) => ({ entryId: entry.id, step: "additional" as const, bulletIndex, text }))))
  ].filter((bullet) => hasText(bullet.text));
  const exactBulletGroups = new Map<string, typeof bullets>();
  for (const bullet of bullets) {
    const normalized = normalizeText(bullet.text);
    const group = exactBulletGroups.get(normalized) ?? [];
    group.push(bullet);
    exactBulletGroups.set(normalized, group);
  }
  const reportedDuplicates = new Set<string>();
  const reportDuplicate = (bullet: (typeof bullets)[number]) => {
    const key = `${bullet.step}:${bullet.entryId}:${bullet.bulletIndex}`;
    if (reportedDuplicates.has(key)) return;
    reportedDuplicates.add(key);
    add({
      id: `duplicate-bullet-${bullet.step}-${bullet.entryId}-${bullet.bulletIndex}`,
      severity: "error",
      rule: "duplicate-bullet",
      message: "This bullet duplicates or closely repeats another resume bullet.",
      location: { step: bullet.step, entryId: bullet.entryId, field: `bullets[${bullet.bulletIndex}]` }
    });
  };
  for (const group of exactBulletGroups.values()) group.slice(1).forEach(reportDuplicate);

  const uniqueBulletGroups = [...exactBulletGroups.entries()].map(([normalized, group]) => ({ normalized, bullets: group }));
  const trigramIndex = new Map<string, number[]>();
  const candidatePairs = new Set<string>();
  uniqueBulletGroups.forEach(({ normalized }, index) => {
    for (let offset = 0; offset <= normalized.length - 3; offset += 1) {
      const gram = normalized.slice(offset, offset + 3);
      const previousIndexes = trigramIndex.get(gram) ?? [];
      for (const previousIndex of previousIndexes) {
        if (previousIndex < index) candidatePairs.add(`${previousIndex}:${index}`);
      }
      if (!previousIndexes.includes(index)) previousIndexes.push(index);
      trigramIndex.set(gram, previousIndexes);
    }
  });
  for (const pair of candidatePairs) {
    const [leftIndex, rightIndex] = pair.split(":").map(Number);
    const left = uniqueBulletGroups[leftIndex!];
    const right = uniqueBulletGroups[rightIndex!];
    if (!left || !right || !isNearDuplicate(left.normalized, right.normalized)) continue;
    right.bullets.forEach(reportDuplicate);
  }

  for (const entry of content.experience) {
    (entry.bullets ?? []).forEach((bullet, index) => {
      if (!hasText(bullet) || !metadataOnlyBullet(bullet, [entry.title, entry.employer, entry.location, entry.startDate, entry.endDate, entry.current ? "Present" : undefined])) return;
      add({
        id: `metadata-only-bullet-${entry.id}-${index}`,
        severity: "warning",
        rule: "metadata-only-bullet",
        message: "This bullet only repeats the role, employer, location, or dates already shown for this entry.",
        location: { step: "experience", entryId: entry.id, field: `bullets[${index}]` }
      });
    });
  }
  for (const entry of content.projects ?? []) {
    (entry.bullets ?? []).forEach((bullet, index) => {
      if (!hasText(bullet) || !metadataOnlyBullet(bullet, [entry.name, entry.role, entry.startDate, entry.endDate])) return;
      add({ id: `metadata-only-bullet-project-${entry.id}-${index}`, severity: "warning", rule: "metadata-only-bullet", message: "This bullet only repeats project details already shown for this entry.", location: { step: "additional", entryId: entry.id, field: `bullets[${index}]` } });
    });
  }
  for (const section of content.customSections ?? []) {
    for (const entry of section.entries) entry.bullets.forEach((bullet, index) => {
      if (!hasText(bullet) || !metadataOnlyBullet(bullet, [entry.title, entry.subtitle, entry.startDate, entry.endDate])) return;
      add({ id: `metadata-only-bullet-custom-${entry.id}-${index}`, severity: "warning", rule: "metadata-only-bullet", message: "This bullet only repeats custom entry details already shown for this entry.", location: { step: "additional", entryId: entry.id, field: `bullets[${index}]` } });
    });
  }

  const checkDates = (entry: { id: string; startDate?: string; endDate?: string; current?: boolean; inProgress?: boolean }, step: "experience" | "education" | "additional", values: Array<string | undefined>, focusField: string, requireEndDate = true) => {
    if (!entryHasText(values)) return;
    const end = parseDate(entry.endDate);
    const start = parseDate(entry.startDate);
    if (start !== undefined && end !== undefined && end < start) {
      add({
        id: `date-order-${step}-${entry.id}`,
        severity: "error",
        rule: "end-before-start",
        message: "The end date is earlier than the start date.",
        location: { step, entryId: entry.id, field: focusField }
      });
    }
    if (requireEndDate && !entry.current && !entry.inProgress && !hasText(entry.endDate)) {
      add({
        id: `missing-end-date-${step}-${entry.id}`,
        severity: "error",
        rule: "missing-end-date",
        message: "Add an end date or mark this entry as current/in progress.",
        location: { step, entryId: entry.id, field: focusField }
      });
    }
  };

  for (const entry of content.experience) {
    checkDates(entry, "experience", [entry.title, entry.employer, entry.location, entry.employmentType, entry.startDate, entry.endDate, ...(entry.bullets ?? [])], "endDate");
  }
  for (const entry of content.education) {
    checkDates(entry, "education", [entry.degree, entry.institution, entry.fieldOfStudy, entry.location, entry.startDate, entry.endDate, entry.details], "endDate");
  }
  for (const entry of content.projects ?? []) {
    checkDates(entry, "additional", [entry.name, entry.role, entry.url, entry.startDate, entry.endDate, entry.description, ...(entry.technologies ?? []), ...(entry.bullets ?? [])], "endDate", false);
  }
  for (const entry of content.certifications ?? []) {
    checkDates({ id: entry.id, startDate: entry.issueDate ?? entry.date, endDate: entry.expiryDate }, "additional", [entry.name, entry.issuer, entry.issueDate, entry.expiryDate, entry.credentialId, entry.url, entry.date], "expiryDate", false);
  }
  for (const section of content.customSections ?? []) {
    for (const entry of section.entries) checkDates(entry, "additional", [entry.title, entry.subtitle, entry.startDate, entry.endDate, ...entry.bullets], "endDate", false);
  }

  const summary = content.summary ?? "";
  if (summary) {
    const pronouns = /\b(?:he|she|his|her|him)\b/i.test(summary);
    if (pronouns) add({ id: "summary-third-person-pronouns", severity: "warning", rule: "summary-pronouns", message: "Rewrite the summary without third-person pronouns.", location: { step: "summary", field: "summary" } });
    const name = normalizeText(content.contact.name ?? "");
    const normalizedSummary = normalizeText(summary);
    if (name && (normalizedSummary === name || normalizedSummary.startsWith(`${name} `))) add({ id: "summary-starts-with-name", severity: "warning", rule: "summary-name", message: "Start the summary with professional context, not the person's name.", location: { step: "summary", field: "summary" } });
    if (/\b(?:seasoned|hardworking|results[ -]driven|motivated|passionate|dedicated|dynamic|enthusiastic|proactive|self[ -]motivated|detail[ -]oriented)\b/i.test(summary)) add({ id: "summary-filler-adjectives", severity: "warning", rule: "summary-filler", message: "Replace generic filler adjectives with specific evidence.", location: { step: "summary", field: "summary" } });
  }

  for (const entry of content.experience) {
    if (!entryHasText([entry.title, entry.employer, entry.location, entry.employmentType, entry.startDate, entry.endDate, ...(entry.bullets ?? [])])) add(emptyEntryIssue(entry.id, "experience", "title"));
  }
  for (const entry of content.education) {
    if (!entryHasText([entry.degree, entry.institution, entry.fieldOfStudy, entry.location, entry.startDate, entry.endDate, entry.details])) add(emptyEntryIssue(entry.id, "education", "degree"));
  }
  for (const group of content.skills) {
    if (!(group.items ?? []).some(hasText)) add(emptyEntryIssue(group.id, "skills", "items"));
  }
  for (const entry of content.projects ?? []) {
    if (!entryHasText([entry.name, entry.role, entry.url, entry.startDate, entry.endDate, entry.description, ...(entry.technologies ?? []), ...(entry.bullets ?? [])])) add(emptyEntryIssue(entry.id, "additional", "name"));
  }
  for (const entry of content.certifications ?? []) {
    if (!entryHasText([entry.name, entry.issuer, entry.issueDate, entry.expiryDate, entry.credentialId, entry.url, entry.date])) add(emptyEntryIssue(entry.id, "additional", "name"));
  }
  for (const entry of content.awards ?? []) {
    if (!entryHasText([entry.title, entry.issuer, entry.date, entry.description, entry.name, entry.details])) add(emptyEntryIssue(entry.id, "additional", "title"));
  }
  for (const entry of content.languages ?? []) {
    if (!hasText(entry.language)) add(emptyEntryIssue(entry.id, "additional", "language"));
  }
  for (const section of content.customSections ?? []) {
    if (!section.entries.some((entry) => entryHasText([entry.title, entry.subtitle, entry.startDate, entry.endDate, ...entry.bullets]))) {
      add(emptyEntryIssue(section.id, "additional", "title"));
    }
    for (const entry of section.entries) {
      if (!entryHasText([entry.title, entry.subtitle, entry.startDate, entry.endDate, ...entry.bullets])) add(emptyEntryIssue(entry.id, "additional", "title"));
    }
  }

  return issues;
}
