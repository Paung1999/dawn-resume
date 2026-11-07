import type { ResumeContent } from "./schema";

type PreviewItem = {
  id: string;
  title?: string;
  subtitle?: string;
  meta?: string;
  bullets?: string[];
  technologies?: string[];
  details?: string;
};

export type PreviewSection = {
  key: string;
  title: string;
  items: PreviewItem[];
};

function clean(value: string | undefined) {
  const normalized = value?.trim();
  return normalized || undefined;
}

function hasAny(...values: Array<string | undefined>) {
  return values.some((value) => Boolean(clean(value)));
}

function joinParts(parts: Array<string | undefined>, separator = " · ") {
  return parts.map(clean).filter((part): part is string => Boolean(part)).join(separator) || undefined;
}

function populatedBullets(bullets: string[] | undefined) {
  return (bullets ?? []).map((bullet) => bullet.trim()).filter(Boolean);
}

export function buildPreviewSections(content: ResumeContent, order?: string[]): PreviewSection[] {
  const sections: PreviewSection[] = [];
  const summary = clean(content.summary);

  if (summary) {
    sections.push({ key: "summary", title: "Summary", items: [{ id: "summary", details: summary }] });
  }

  const experience = content.experience
    .map((entry) => ({
      id: entry.id,
      title: clean(entry.title),
      subtitle: joinParts([entry.employer, entry.location, entry.employmentType]),
      meta: joinParts([entry.startDate, entry.current ? "Present" : entry.endDate], " – "),
      bullets: populatedBullets(entry.bullets)
    }))
    .filter((entry) => hasAny(entry.title, entry.subtitle, entry.meta) || (entry.bullets?.length ?? 0) > 0);
  if (experience.length) sections.push({ key: "experience", title: "Experience", items: experience });

  const education = content.education
    .map((entry) => ({
      id: entry.id,
      title: clean(entry.degree),
      subtitle: joinParts([entry.institution, entry.fieldOfStudy, entry.location]),
      meta: joinParts([entry.startDate, entry.inProgress ? "Present" : entry.endDate], " – "),
      details: clean(entry.details)
    }))
    .filter((entry) => hasAny(entry.title, entry.subtitle, entry.meta, entry.details));
  if (education.length) sections.push({ key: "education", title: "Education", items: education });

  const skills = content.skills
    .map((group) => ({
      id: group.id,
      title: clean(group.category),
      details: group.items.map((item) => item.trim()).filter(Boolean).join(", ") || undefined
    }))
    .filter((group) => Boolean(group.details));
  if (skills.length) sections.push({ key: "skills", title: "Skills", items: skills });

  const projects = (content.projects ?? [])
    .map((entry) => ({
      id: entry.id,
      title: clean(entry.name),
      subtitle: clean(entry.role),
      meta: joinParts([joinParts([entry.startDate, entry.endDate], " – "), entry.url]),
      details: clean(entry.description),
      technologies: (entry.technologies ?? []).map((item) => item.trim()).filter(Boolean),
      bullets: populatedBullets(entry.bullets)
    }))
    .filter((entry) => hasAny(entry.title, entry.subtitle, entry.meta, entry.details) || Boolean(entry.technologies.length) || Boolean(entry.bullets.length));
  if (projects.length) sections.push({ key: "projects", title: "Projects", items: projects });

  const certifications = (content.certifications ?? [])
    .map((entry) => ({
      id: entry.id,
      title: clean(entry.name),
      subtitle: clean(entry.issuer),
      meta: joinParts([entry.issueDate ?? entry.date, entry.expiryDate ? `Expires ${entry.expiryDate}` : undefined, entry.credentialId ? `ID ${entry.credentialId}` : undefined, entry.url])
    }))
    .filter((entry) => hasAny(entry.title, entry.subtitle, entry.meta));
  if (certifications.length) sections.push({ key: "certifications", title: "Certifications", items: certifications });

  const awards = (content.awards ?? [])
    .map((entry) => ({
      id: entry.id,
      title: clean(entry.title || entry.name),
      subtitle: clean(entry.issuer),
      meta: clean(entry.date),
      details: clean(entry.description || entry.details)
    }))
    .filter((entry) => hasAny(entry.title, entry.subtitle, entry.meta, entry.details));
  if (awards.length) sections.push({ key: "awards", title: "Awards", items: awards });

  const languageLine = (content.languages ?? []).filter((entry) => clean(entry.language))
    .map((entry) => `${entry.language} (${entry.proficiency[0]!.toUpperCase()}${entry.proficiency.slice(1)})`).join(" · ");
  if (languageLine) sections.push({ key: "languages", title: "Languages", items: [{ id: "languages-line", details: languageLine }] });

  const customSections = (content.customSections ?? [])
    .map((section) => ({
      key: `custom:${section.id}`,
      title: section.title,
      items: section.entries.map((entry) => ({
        id: entry.id,
        title: clean(entry.title),
        subtitle: clean(entry.subtitle),
        meta: joinParts([entry.startDate, entry.endDate], " – "),
        bullets: populatedBullets(entry.bullets)
      })).filter((entry) => hasAny(entry.title, entry.subtitle, entry.meta) || Boolean(entry.bullets?.length))
    }))
    .filter((section) => section.items.length);
  sections.push(...customSections);

  if (!order?.length) return sections;

  const sectionsByKey = new Map(sections.map((section) => [section.key, section]));
  sectionsByKey.delete("customSections");
  return [
    ...order.map((key) => sectionsByKey.get(key)).filter((section): section is PreviewSection => Boolean(section)),
    ...sections.filter((section) => !order.includes(section.key))
  ];
}

export function renderResumePlainText(content: ResumeContent) {
  const lines: string[] = [];
  const contact = [
    clean(content.contact.name),
    clean(content.contact.headline),
    joinParts([
      joinParts([content.contact.country, content.contact.city, content.contact.postcode]),
      content.contact.location,
      content.contact.phone,
      content.contact.email
    ]),
    content.contact.links?.map((link) => `${link.label}: ${link.url}`).join(" · ")
  ].filter((line): line is string => Boolean(line));
  lines.push(...contact);

  for (const section of buildPreviewSections(content)) {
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
