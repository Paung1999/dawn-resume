export type SkillGroup = {
  category: string;
  items: string[];
};

export type Contact = {
  name: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
  github: string;
};

export type Experience = {
  company: string;
  title: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  bullets: string[];
};

export type Education = {
  school: string;
  degree: string;
  location: string;
  startDate: string;
  endDate: string;
  details: string;
};

export type Project = {
  name: string;
  description: string;
  link: string;
  bullets: string[];
};

export type DocumentView = {
  headerName: string;
  headerHeadline: string;
  contactLine: string;
  summary: string;
  experience: Experience[];
  education: Education[];
  skillGroups: SkillGroup[];
  projects: Project[];
  certifications: string[];
  awards: string[];
  languages: string[];
  hasExperience: boolean;
  documentText: string;
};

function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function stringArray(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean)
    : [];
}

function objectValue(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export function formatRange(start: string, end: string, current = false) {
  return [start, current ? "Present" : end].filter(Boolean).join(" – ");
}

export function normalizeSkillGroups(value: unknown): SkillGroup[] {
  if (!Array.isArray(value)) return [];
  if (value.every((item) => typeof item === "string")) {
    const items = stringArray(value);
    return items.length ? [{ category: "", items }] : [];
  }
  return value.flatMap((entry) => {
    if (typeof entry === "string") {
      const item = entry.trim();
      return item ? [{ category: "", items: [item] }] : [];
    }
    const group = objectValue(entry);
    const items = stringArray(group.items ?? group.skills);
    if (!items.length) return [];
    return [{ category: stringValue(group.category ?? group.label), items }];
  });
}

export function parseSkillGroupsForEditor(value: unknown): SkillGroup[] {
  if (!Array.isArray(value) || value.length === 0) return [];
  if (value.every((item) => typeof item === "string")) {
    return [{ category: "", items: stringArray(value) }];
  }
  return value.map((entry) => {
    if (typeof entry === "string") return { category: "", items: entry.trim() ? [entry.trim()] : [] };
    const group = objectValue(entry);
    return {
      category: stringValue(group.category ?? group.label),
      items: stringArray(group.items ?? group.skills)
    };
  });
}

export function isExperiencePopulated(item: Experience) {
  return Boolean(
    item.title
    || item.company
    || item.location
    || item.startDate
    || item.endDate
    || item.current
    || item.bullets.length
  );
}

export function isEducationPopulated(item: Education) {
  return Boolean(item.school || item.degree || item.location || item.startDate || item.endDate || item.details);
}

export function isProjectPopulated(item: Project) {
  return Boolean(item.name || item.description || item.link || item.bullets.length);
}

export function formatSkillGroupLine(group: SkillGroup) {
  const items = group.items.join(" · ");
  return group.category ? `${group.category}: ${items}` : items;
}

export function toDocumentView(contentJson: Record<string, unknown>): DocumentView {
  const rawContact = objectValue(contentJson.contact);
  const contact: Contact = {
    name: stringValue(rawContact.name),
    headline: stringValue(rawContact.headline),
    email: stringValue(rawContact.email),
    phone: stringValue(rawContact.phone),
    location: stringValue(rawContact.location),
    website: stringValue(rawContact.website),
    linkedin: stringValue(rawContact.linkedin),
    github: stringValue(rawContact.github)
  };
  const experience = (Array.isArray(contentJson.experience) ? contentJson.experience : []).map((value) => {
    const item = objectValue(value);
    return {
      company: stringValue(item.company),
      title: stringValue(item.title),
      location: stringValue(item.location),
      startDate: stringValue(item.startDate),
      endDate: stringValue(item.endDate),
      current: item.current === true,
      bullets: stringArray(item.bullets)
    };
  }).filter(isExperiencePopulated);
  const education = (Array.isArray(contentJson.education) ? contentJson.education : []).map((value) => {
    const item = objectValue(value);
    return {
      school: stringValue(item.school),
      degree: stringValue(item.degree),
      location: stringValue(item.location),
      startDate: stringValue(item.startDate),
      endDate: stringValue(item.endDate),
      details: stringValue(item.details)
    };
  }).filter(isEducationPopulated);
  const projects = (Array.isArray(contentJson.projects) ? contentJson.projects : []).map((value) => {
    const item = objectValue(value);
    return {
      name: stringValue(item.name),
      description: stringValue(item.description),
      link: stringValue(item.link),
      bullets: stringArray(item.bullets)
    };
  }).filter(isProjectPopulated);
  const skillGroups = normalizeSkillGroups(contentJson.skills);
  const view: DocumentView = {
    headerName: contact.name,
    headerHeadline: contact.headline,
    contactLine: [contact.email, contact.phone, contact.location, contact.website, contact.linkedin, contact.github]
      .filter(Boolean)
      .join("  ·  "),
    summary: stringValue(contentJson.summary),
    experience,
    education,
    skillGroups,
    projects,
    certifications: stringArray(contentJson.certifications),
    awards: stringArray(contentJson.awards),
    languages: stringArray(contentJson.languages),
    hasExperience: experience.length > 0,
    documentText: ""
  };
  view.documentText = documentTextFromView(view);
  return view;
}

export function documentTextFromView(view: DocumentView) {
  const lines: string[] = [];
  if (view.headerName) lines.push(view.headerName);
  if (view.headerHeadline) lines.push(view.headerHeadline);
  if (view.contactLine) lines.push(view.contactLine.replace(/ {2}· {2}/g, " · "));
  if (view.summary) lines.push("", "SUMMARY", view.summary);
  if (view.experience.length) {
    lines.push("", "EXPERIENCE");
    view.experience.forEach((item) => {
      const heading = [item.title, item.company].filter(Boolean).join(", ");
      if (heading) lines.push(heading);
      const meta = [formatRange(item.startDate, item.endDate, item.current), item.location].filter(Boolean).join(" · ");
      if (meta) lines.push(meta);
      item.bullets.forEach((bullet) => lines.push("• " + bullet));
    });
  }
  if (view.education.length) {
    lines.push("", "EDUCATION");
    view.education.forEach((item) => {
      const heading = [item.degree, item.school, formatRange(item.startDate, item.endDate)].filter(Boolean).join(" · ");
      if (heading) lines.push(heading);
      if (item.details) lines.push(item.details);
    });
  }
  if (view.skillGroups.length) {
    lines.push("", "SKILLS", ...view.skillGroups.map(formatSkillGroupLine));
  }
  if (view.projects.length) {
    lines.push("", "PROJECTS");
    view.projects.forEach((item) => {
      if (item.name) lines.push(item.name);
      if (item.description) lines.push(item.description);
      item.bullets.forEach((bullet) => lines.push("• " + bullet));
    });
  }
  if (view.certifications.length) lines.push("", "CERTIFICATIONS", ...view.certifications.map((item) => "• " + item));
  if (view.awards.length) lines.push("", "AWARDS", ...view.awards.map((item) => "• " + item));
  if (view.languages.length) lines.push("", "LANGUAGES", view.languages.join(", "));
  return lines.join("\n").trim();
}

export function documentPlainText(contentJson: Record<string, unknown>) {
  return toDocumentView(contentJson).documentText;
}
