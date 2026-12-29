import { z } from "zod";
import { fontKeys, legacyFontKeyMap, type FontKey } from "./font-registry";
import { builtInTemplateKeys } from "./template-registry";

export { builtInTemplateKeys } from "./template-registry";

const idSchema = z.string().trim().min(1).max(80).regex(/^[a-zA-Z0-9_-]+$/);

const text = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) => text(max).optional();
const httpUrl = z.string().trim().max(500).refine((value) => {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}, "Use a valid http:// or https:// URL.");

const linkSchema = z.object({
  label: text(80),
  url: z.string().trim().url().max(500)
}).strict();

const phoneSchema = optionalText(60).refine(
  (value) => !value || /^[+()\d\s.-]{7,60}$/.test(value),
  "Enter a valid phone number."
);

const contactSchema = z.object({
  name: text(160),
  headline: optionalText(180),
  country: optionalText(100),
  city: optionalText(100),
  postcode: optionalText(30),
  location: optionalText(160),
  phone: phoneSchema,
  email: optionalText(320).refine((value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "Enter a valid email address."),
  links: z.array(linkSchema).max(10).optional()
}).strict();

const educationEntrySchema = z.object({
  id: idSchema,
  degree: optionalText(180),
  institution: optionalText(180),
  fieldOfStudy: optionalText(180),
  location: optionalText(160),
  startDate: optionalText(40),
  endDate: optionalText(40),
  inProgress: z.boolean().optional(),
  details: optionalText(2000)
}).strict();

const experienceEntrySchema = z.object({
  id: idSchema,
  title: optionalText(180),
  employer: optionalText(180),
  location: optionalText(160),
  employmentType: optionalText(80),
  startDate: optionalText(40),
  endDate: optionalText(40),
  current: z.boolean().optional(),
  bullets: z.array(text(1200)).max(30).optional()
}).strict();

const skillGroupSchema = z.object({
  id: idSchema,
  category: text(100),
  items: z.array(text(120)).max(50)
}).strict();

const projectEntrySchema = z.object({
  id: idSchema,
  name: text(180).default(""),
  role: optionalText(180),
  url: httpUrl.optional(),
  startDate: optionalText(40),
  endDate: optionalText(40),
  technologies: z.array(text(120)).max(30).default([]),
  bullets: z.array(text(1200)).max(30).default([]),
  // Accept legacy builder JSON without rewriting it while reading old drafts.
  description: optionalText(2000)
}).strict();

const certificationEntrySchema = z.object({
  id: idSchema,
  name: text(180).default(""),
  issuer: text(180).default(""),
  issueDate: optionalText(40),
  expiryDate: optionalText(40),
  credentialId: optionalText(180),
  url: httpUrl.optional(),
  // Legacy aliases remain readable without a data migration.
  date: optionalText(40),
}).strict();

const awardEntrySchema = z.object({
  id: idSchema,
  title: text(180).default(""),
  issuer: optionalText(180),
  date: optionalText(40),
  description: optionalText(1000),
  // Legacy aliases remain readable without a data migration.
  name: optionalText(180),
  details: optionalText(1000)
}).strict();

const proficiencySchema = z.enum(["native", "fluent", "professional", "conversational", "basic"]);
function normalizeProficiency(value: string | undefined): z.infer<typeof proficiencySchema> {
  const normalized = value?.toLowerCase();
  return proficiencySchema.options.find((option) => option === normalized) ?? "basic";
}
const languageEntrySchema = z.object({ id: idSchema, language: text(120), proficiency: proficiencySchema }).strict();
const legacyLanguageEntrySchema = z.object({ id: idSchema, name: text(120), proficiency: optionalText(80) }).strict()
  .transform((entry) => ({ id: entry.id, language: entry.name, proficiency: normalizeProficiency(entry.proficiency) }));
const normalizedLanguageEntrySchema = z.union([languageEntrySchema, legacyLanguageEntrySchema]);

const customResumeEntrySchema = z.object({
  id: idSchema, title: text(180), subtitle: optionalText(180), startDate: optionalText(40), endDate: optionalText(40),
  bullets: z.array(text(1200)).max(30).default([])
}).strict();
const customSectionEntryListSchema = z.object({ id: idSchema, title: text(40).min(1), entries: z.array(customResumeEntrySchema).max(50) }).strict()
  .transform((section) => ({
    id: section.id,
    title: section.title,
    entries: section.entries.map((entry) => ({
      id: entry.id, title: entry.title, subtitle: entry.subtitle, startDate: entry.startDate, endDate: entry.endDate, bullets: entry.bullets
    }))
  }));
const legacyCustomSectionSchema = z.object({ id: idSchema, title: text(40).min(1), items: z.array(text(1200)).max(50) }).strict()
  .transform((section) => ({
    id: section.id,
    title: section.title,
    entries: section.items.map((item, index) => ({
      id: `${section.id.slice(0, 62)}-legacy-${index + 1}`, title: item, subtitle: undefined, startDate: undefined, endDate: undefined, bullets: [] as string[]
    }))
  }));
const customSectionSchema = z.union([customSectionEntryListSchema, legacyCustomSectionSchema]);

// Keep in sync with MAX_CUSTOM_SECTIONS in web/src/components/builder-languages-custom-sections.tsx.
const maxCustomSections = 6;

export const resumeContentSchema = z.object({
  contact: contactSchema,
  summary: optionalText(3000),
  education: z.array(educationEntrySchema).max(30),
  experience: z.array(experienceEntrySchema).max(50),
  skills: z.array(skillGroupSchema).max(30),
  projects: z.array(projectEntrySchema).max(30).default([]),
  certifications: z.array(certificationEntrySchema).max(30).default([]),
  awards: z.array(awardEntrySchema).max(30).default([]),
  languages: z.array(normalizedLanguageEntrySchema).max(30).default([]),
  customSections: z.array(customSectionSchema).max(maxCustomSections).default([])
}).strict();

export const resumeContentPatchSchema = resumeContentSchema.deepPartial();

export const accentPresetKeys = ["slate", "teal", "navy", "burgundy", "forest"] as const;
export const typographyKeys = fontKeys;
export const densityKeys = ["compact", "comfortable", "airy"] as const;
export const spellcheckLanguageKeys = ["en-US", "en-GB"] as const;
export const sectionKeys = [
  "summary",
  "experience",
  "education",
  "skills",
  "projects",
  "certifications",
  "awards",
  "languages"
] as const;
const sectionOrderEntrySchema = z.union([z.enum(sectionKeys), z.literal("customSections"), z.string().regex(/^custom:[a-zA-Z0-9_-]+$/)]);

const colorSchema = z.union([
  z.enum(accentPresetKeys),
  z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a supported accent preset or a six-digit hex color.")
]);

export const resumeLayoutSchema = z.object({
  templateKey: z.enum(builtInTemplateKeys),
  accentColor: colorSchema,
  typographyKey: z.enum(fontKeys),
  boldBody: z.boolean().default(false),
  // Whether photo templates show the resume's profile photo. Lets the user hide it without deleting it.
  showPhoto: z.boolean().default(true),
  densityKey: z.enum(densityKeys),
  sectionSpacing: z.number().min(8).max(28),
  paragraphSpacing: z.number().min(0).max(10),
  lineSpacing: z.number().min(1.1).max(1.8),
  pageMargin: z.object({
    top: z.number().min(10).max(30),
    bottom: z.number().min(10).max(30),
    left: z.number().min(10).max(30),
    right: z.number().min(10).max(30)
  }).default({ top: 18, bottom: 18, left: 16, right: 16 }),
  spellcheckLanguage: z.enum(spellcheckLanguageKeys),
  ignoredSpellcheckRules: z.array(z.string().trim().min(1).max(200)).max(200),
  spellcheckDictionaryWords: z.array(z.string().trim().min(1).max(120)).max(500),
  sectionOrder: z.array(sectionOrderEntrySchema).min(1).max(sectionKeys.length + maxCustomSections + 1).refine(
    (value) => new Set(value).size === value.length,
    "Section order cannot contain duplicates."
  ),
  atsSafe: z.boolean(),
  // The example resume this one was started from. The Builder uses it to show writing hints, which are never stored.
  exampleKey: z.string().regex(/^[a-z0-9-]{1,40}$/).optional()
}).strict();

export const resumeLayoutPatchSchema = resumeLayoutSchema.deepPartial();

export const blankResumeContent = {
  contact: { name: "" },
  summary: "",
  education: [],
  experience: [],
  skills: [],
  projects: [],
  certifications: [],
  awards: [],
  languages: [],
  customSections: []
} as const;

export const defaultResumeLayout = {
  templateKey: "classic",
  accentColor: "navy",
  typographyKey: "inter",
  boldBody: false,
  showPhoto: true,
  densityKey: "comfortable",
  sectionSpacing: 16,
  paragraphSpacing: 4,
  lineSpacing: 1.35,
  pageMargin: { top: 18, bottom: 18, left: 16, right: 16 },
  spellcheckLanguage: "en-US",
  ignoredSpellcheckRules: [],
  spellcheckDictionaryWords: [],
  sectionOrder: ["summary", "experience", "education", "skills", "projects", "certifications", "awards", "languages"],
  atsSafe: true
} as const;

export type ResumeContent = z.infer<typeof resumeContentSchema>;
export type ResumeContentPatch = z.infer<typeof resumeContentPatchSchema>;
export type ResumeLayout = z.infer<typeof resumeLayoutSchema>;
export type ResumeLayoutPatch = z.infer<typeof resumeLayoutPatchSchema>;

function assertUniqueIds(entries: Array<{ id: string }>, field: string) {
  if (new Set(entries.map((entry) => entry.id)).size !== entries.length) {
    throw new z.ZodError([{
      code: z.ZodIssueCode.custom,
      path: [field],
      message: `${field} contains duplicate IDs.`
    }]);
  }
}

export function normalizeResumeContent(input: unknown): ResumeContent {
  const parsed = resumeContentSchema.parse(input);
  assertUniqueIds(parsed.education, "education");
  assertUniqueIds(parsed.experience, "experience");
  assertUniqueIds(parsed.skills, "skills");
  assertUniqueIds(parsed.projects, "projects");
  assertUniqueIds(parsed.certifications, "certifications");
  assertUniqueIds(parsed.awards, "awards");
  assertUniqueIds(parsed.languages, "languages");
  assertUniqueIds(parsed.customSections, "customSections");
  parsed.customSections.forEach((section) => assertUniqueIds(section.entries, `customSections.${section.id}.entries`));

  return {
    ...parsed,
    summary: parsed.summary ?? "",
    projects: parsed.projects,
    certifications: parsed.certifications,
    awards: parsed.awards,
    languages: parsed.languages,
    customSections: parsed.customSections
  };
}

export function mergeResumeContent(current: ResumeContent, patch: ResumeContentPatch) {
  return normalizeResumeContent({
    ...current,
    ...patch,
    contact: patch.contact ? { ...current.contact, ...patch.contact } : current.contact
  });
}

const legacySpacingValues = {
  tight: { sectionSpacing: 10, paragraphSpacing: 2, lineSpacing: 1.2 },
  standard: { sectionSpacing: 16, paragraphSpacing: 4, lineSpacing: 1.35 },
  generous: { sectionSpacing: 24, paragraphSpacing: 7, lineSpacing: 1.6 }
} as const;

type LegacySpacingKey = keyof typeof legacySpacingValues;

function isLegacySpacingKey(value: unknown): value is LegacySpacingKey {
  return typeof value === "string" && value in legacySpacingValues;
}

function normalizeLegacyLayout(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input;

  const raw = input as Record<string, unknown>;
  const normalized = { ...raw };
  const sectionSpacing = isLegacySpacingKey(raw.spacingKey) ? legacySpacingValues[raw.spacingKey].sectionSpacing : undefined;
  const paragraphSpacing = isLegacySpacingKey(raw.paragraphSpacingKey) ? legacySpacingValues[raw.paragraphSpacingKey].paragraphSpacing : undefined;
  const lineSpacing = isLegacySpacingKey(raw.lineSpacingKey) ? legacySpacingValues[raw.lineSpacingKey].lineSpacing : undefined;

  if (normalized.sectionSpacing === undefined && sectionSpacing !== undefined) normalized.sectionSpacing = sectionSpacing;
  if (normalized.paragraphSpacing === undefined && paragraphSpacing !== undefined) normalized.paragraphSpacing = paragraphSpacing;
  if (normalized.lineSpacing === undefined && lineSpacing !== undefined) normalized.lineSpacing = lineSpacing;

  delete normalized.spacingKey;
  delete normalized.paragraphSpacingKey;
  delete normalized.lineSpacingKey;
  return normalized;
}

function normalizeLegacyTypography(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input;

  const raw = input as Record<string, unknown>;
  const normalized = { ...raw };
  if (typeof raw.typographyKey === "string" && raw.typographyKey in legacyFontKeyMap) {
    normalized.typographyKey = legacyFontKeyMap[raw.typographyKey as keyof typeof legacyFontKeyMap];
  }
  return normalized;
}

export function normalizeResumeLayout(input: unknown) {
  const patch = resumeLayoutPatchSchema.parse(normalizeLegacyTypography(normalizeLegacyLayout(input ?? {})));
  return resumeLayoutSchema.parse({ ...defaultResumeLayout, ...patch });
}

export function mergeResumeLayout(current: ResumeLayout, patch: ResumeLayoutPatch) {
  return resumeLayoutSchema.parse({ ...current, ...resumeLayoutPatchSchema.parse(normalizeLegacyTypography(normalizeLegacyLayout(patch))) });
}
