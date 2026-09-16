import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Download,
  ExternalLink,
  FileText,
  Plus,
  Printer,
  Save,
  Sparkles,
  Trash2
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import {
  documentPlainText,
  parseSkillGroupsForEditor,
  type Contact,
  type Education,
  type Experience,
  type Project,
  type SkillGroup
} from "@/lib/resume-document";
import { BuilderResumePreview } from "@/components/builder-resume-preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type ResumeContent = Record<string, unknown> & {
  contact: Contact;
  summary: string;
  experience: Experience[];
  education: Education[];
  skills: SkillGroup[];
  projects: Project[];
  certifications: string[];
  awards: string[];
  languages: string[];
};

type SectionKey = "contact" | "summary" | "experience" | "education" | "skills" | "more";

const emptyContact = (): Contact => ({
  name: "",
  headline: "",
  email: "",
  phone: "",
  location: "",
  website: "",
  linkedin: "",
  github: ""
});

const emptyExperience = (): Experience => ({
  company: "",
  title: "",
  location: "",
  startDate: "",
  endDate: "",
  current: false,
  bullets: []
});

const emptyEducation = (): Education => ({
  school: "",
  degree: "",
  location: "",
  startDate: "",
  endDate: "",
  details: ""
});

const emptyProject = (): Project => ({ name: "", description: "", link: "", bullets: [] });
const emptySkillGroup = (): SkillGroup => ({ category: "", items: [] });

function stringValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function stringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function objectValue(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function normalizeContent(raw: Record<string, unknown>): ResumeContent {
  const rawContact = objectValue(raw.contact);
  const contact: Contact = {
    ...emptyContact(),
    name: stringValue(rawContact.name),
    headline: stringValue(rawContact.headline),
    email: stringValue(rawContact.email),
    phone: stringValue(rawContact.phone),
    location: stringValue(rawContact.location),
    website: stringValue(rawContact.website),
    linkedin: stringValue(rawContact.linkedin),
    github: stringValue(rawContact.github)
  };
  const experience = Array.isArray(raw.experience) ? raw.experience.map((value) => {
    const item = objectValue(value);
    return {
      ...emptyExperience(),
      company: stringValue(item.company),
      title: stringValue(item.title),
      location: stringValue(item.location),
      startDate: stringValue(item.startDate),
      endDate: stringValue(item.endDate),
      current: item.current === true,
      bullets: stringArray(item.bullets)
    };
  }) : [];
  const education = Array.isArray(raw.education) ? raw.education.map((value) => {
    const item = objectValue(value);
    return {
      ...emptyEducation(),
      school: stringValue(item.school),
      degree: stringValue(item.degree),
      location: stringValue(item.location),
      startDate: stringValue(item.startDate),
      endDate: stringValue(item.endDate),
      details: stringValue(item.details)
    };
  }) : [];
  const projects = Array.isArray(raw.projects) ? raw.projects.map((value) => {
    const item = objectValue(value);
    return {
      ...emptyProject(),
      name: stringValue(item.name),
      description: stringValue(item.description),
      link: stringValue(item.link),
      bullets: stringArray(item.bullets)
    };
  }) : [];
  return {
    ...raw,
    contact,
    summary: stringValue(raw.summary),
    experience,
    education,
    skills: parseSkillGroupsForEditor(raw.skills),
    projects,
    certifications: stringArray(raw.certifications),
    awards: stringArray(raw.awards),
    languages: stringArray(raw.languages)
  };
}

const sections: { key: SectionKey; label: string }[] = [
  { key: "contact", label: "Contact" },
  { key: "summary", label: "Summary" },
  { key: "experience", label: "Experience" },
  { key: "education", label: "Education" },
  { key: "skills", label: "Skills" },
  { key: "more", label: "More" }
];

const templates = [
  { key: "classic", label: "Classic", description: "ATS-safe, conservative type" },
  { key: "modern", label: "Modern", description: "Document accent color" },
  { key: "editorial", label: "Editorial", description: "Serif, denser headings" },
  { key: "two-column", label: "Two-column", description: "Sidebar with ATS-safe reading order" }
];

export function ResumeEditorPage() {
  const { resumeId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const resume = useQuery({ queryKey: ["resume", resumeId], queryFn: () => api.getResume(resumeId!), enabled: Boolean(resumeId) });
  const [name, setName] = useState("");
  const [templateKey, setTemplateKey] = useState("classic");
  const [content, setContent] = useState<ResumeContent>(normalizeContent({}));
  const [skillInputs, setSkillInputs] = useState<string[]>([]);
  const [activeSection, setActiveSection] = useState<SectionKey>("contact");
  const [initialized, setInitialized] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState<"PDF" | "DOCX" | null>(null);
  const [templateOpen, setTemplateOpen] = useState(false);

  useEffect(() => {
    if (!resume.data) return;
    setName(resume.data.resume.name);
    setTemplateKey(resume.data.resume.templateKey || "classic");
    const nextContent = normalizeContent(resume.data.resume.contentJson);
    setContent(nextContent);
    setSkillInputs(nextContent.skills.map((group) => group.items.join(", ")));
    setDirty(false);
    setInitialized(true);
  }, [resume.data]);

  const draft = useMemo(() => ({ name: name.trim() || "Untitled resume", templateKey, contentJson: content }), [content, name, templateKey]);
  const save = useMutation({
    mutationFn: (snapshot: typeof draft) => api.updateResume(resumeId!, snapshot),
    onSuccess: () => {
      setDirty(false);
      setError("");
      queryClient.invalidateQueries({ queryKey: ["resume", resumeId] });
      queryClient.invalidateQueries({ queryKey: ["resumes"] });
    },
    onError: (caught) => setError(caught instanceof ApiError ? caught.message : "Could not save changes.")
  });

  useEffect(() => {
    if (!initialized || !dirty) return;
    const timer = window.setTimeout(() => save.mutate(draft), 1400);
    return () => window.clearTimeout(timer);
  }, [dirty, draft, initialized, save]);

  const updateContent = (next: Partial<ResumeContent>) => {
    setContent((current) => ({ ...current, ...next }));
    setDirty(true);
  };
  const updateContact = (field: keyof Contact, value: string) => updateContent({ contact: { ...content.contact, [field]: value } });
  const updateExperience = (index: number, next: Partial<Experience>) => updateContent({ experience: content.experience.map((item, itemIndex) => itemIndex === index ? { ...item, ...next } : item) });
  const updateEducation = (index: number, next: Partial<Education>) => updateContent({ education: content.education.map((item, itemIndex) => itemIndex === index ? { ...item, ...next } : item) });
  const updateProject = (index: number, next: Partial<Project>) => updateContent({ projects: content.projects.map((item, itemIndex) => itemIndex === index ? { ...item, ...next } : item) });
  const updateSkillGroup = (index: number, next: Partial<SkillGroup>) => updateContent({ skills: content.skills.map((item, itemIndex) => itemIndex === index ? { ...item, ...next } : item) });
  const updateSkillItems = (index: number, value: string) => {
    setSkillInputs((current) => {
      const next = [...current];
      next[index] = value;
      return next;
    });
    updateSkillGroup(index, { items: value.split(",").map((item) => item.trim()).filter(Boolean) });
  };
  const exportTxt = () => {
    const blob = new Blob([documentPlainText(content) + "\n"], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = (name || "resume").toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".txt";
    link.click();
    URL.revokeObjectURL(url);
  };
  const downloadExport = async (format: "PDF" | "DOCX") => {
    setError("");
    setExporting(format);
    try {
      if (dirty) await save.mutateAsync(draft);
      const blob = await api.downloadResumeExport(resumeId!, format);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = (name || "resume").toLowerCase().replace(/[^a-z0-9]+/g, "-") + "." + format.toLowerCase();
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      window.setTimeout(() => {
        link.remove();
        URL.revokeObjectURL(url);
      }, 1000);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not export this resume.");
    } finally {
      setExporting(null);
    }
  };

  const currentTemplate = templates.find((template) => template.key === templateKey) ?? templates[0];

  if (resume.isLoading) return <p className="text-sm text-muted-foreground">Loading resume...</p>;
  if (!resume.data) return <p className="text-sm text-red-600">Resume not found.</p>;

  return (
    <div className="space-y-6">
      <div className="builder-no-print flex flex-col justify-between gap-5 xl:flex-row xl:items-end">
        <div>
          <Link to="/app/resumes" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-slate-950">
            <ArrowLeft className="h-4 w-4" /> Resume library
          </Link>
          <p className="eyebrow mt-6">Resume builder</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight">Build it section by section</h1>
            <Badge className={cn("border-amber-200 bg-amber-50 text-amber-700", !dirty && "border-teal-200 bg-teal-50 text-teal-700")}>
              {dirty ? "Unsaved changes" : "Saved"}
            </Badge>
          </div>
          <p className="mt-2 max-w-2xl text-muted-foreground">Write the evidence first. The page on the right is the document employers will see.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => downloadExport("PDF")} disabled={Boolean(exporting) || save.isPending}>
            <Printer className="h-4 w-4" /> {exporting === "PDF" ? "Exporting..." : "Save PDF"}
          </Button>
          <Button variant="outline" onClick={() => downloadExport("DOCX")} disabled={Boolean(exporting) || save.isPending}>
            <FileText className="h-4 w-4" /> {exporting === "DOCX" ? "Exporting..." : "DOCX"}
          </Button>
          <Button variant="outline" onClick={exportTxt} disabled={Boolean(exporting)}>
            <Download className="h-4 w-4" /> TXT
          </Button>
          <Button onClick={() => save.mutate(draft)} disabled={save.isPending || Boolean(exporting)}>
            <Save className="h-4 w-4" /> {save.isPending ? "Saving..." : "Save"}
          </Button>
        </div>
      </div>
      {error && <div className="builder-no-print rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,0.92fr)_minmax(460px,1.08fr)]">
        <div className="builder-no-print space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Resume name</CardTitle>
              <CardDescription>Internal library label only. It never appears on the document.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <form autoComplete="off" onSubmit={(event) => event.preventDefault()}>
                <Label htmlFor="editor-name">Resume name</Label>
                <Input
                  id="editor-name"
                  name="resume-library-label"
                  value={name}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  data-1p-ignore="true"
                  data-lpignore="true"
                  onChange={(event) => { setName(event.target.value); setDirty(true); }}
                  placeholder="Senior product engineer — 2026"
                  className="mt-2"
                />
              </form>
              <div>
                <button
                  type="button"
                  className="text-sm font-medium text-slate-700 underline-offset-4 hover:underline"
                  onClick={() => setTemplateOpen((open) => !open)}
                  aria-expanded={templateOpen}
                >
                  Change template
                </button>
                <p className="mt-1 text-xs text-muted-foreground">Currently {currentTemplate.label}. Layout changes do not change your facts.</p>
                {templateOpen && (
                  <div className="mt-3 space-y-2">
                    <select
                      id="change-template"
                      aria-label="Change template"
                      value={templateKey}
                      onChange={(event) => { setTemplateKey(event.target.value); setDirty(true); }}
                      className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                    >
                      {templates.map((template) => (
                        <option key={template.key} value={template.key}>{template.label} — {template.description}</option>
                      ))}
                    </select>
                    {templateKey !== "classic" && (
                      <p className="text-xs text-amber-800">Editorial and modern accents are for human readers. Use Classic if you need the most conservative ATS-safe layout.</p>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <nav aria-label="Resume sections" className="overflow-x-auto rounded-xl border border-slate-200 bg-white px-1">
            <ol className="flex min-w-max gap-1">
              {sections.map((section, index) => {
                const active = activeSection === section.key;
                return (
                  <li key={section.key}>
                    <button
                      type="button"
                      onClick={() => setActiveSection(section.key)}
                      className={cn(
                        "flex items-center gap-2 border-b-2 px-3 py-3 text-sm transition",
                        active
                          ? "border-teal-700 font-semibold text-slate-950"
                          : "border-transparent font-medium text-slate-500 hover:text-slate-800"
                      )}
                    >
                      <span className={cn("text-[11px] tabular-nums", active ? "text-teal-800" : "text-slate-400")}>{index + 1}</span>
                      {section.label}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <Card>
            <CardContent className="pt-6">
              {activeSection === "contact" && (
                <div className="space-y-5">
                  <SectionIntro title="Contact details" description="This name and headline are what appear on the resume. They are separate from the library name above." />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Full name" value={content.contact.name} onChange={(value) => updateContact("name", value)} />
                    <Field label="Headline" value={content.contact.headline} onChange={(value) => updateContact("headline", value)} placeholder="Full-stack engineer" />
                    <Field label="Email" value={content.contact.email} onChange={(value) => updateContact("email", value)} type="email" />
                    <Field label="Phone" value={content.contact.phone} onChange={(value) => updateContact("phone", value)} />
                    <Field label="Location" value={content.contact.location} onChange={(value) => updateContact("location", value)} placeholder="Yangon, Myanmar" />
                    <Field label="Website" value={content.contact.website} onChange={(value) => updateContact("website", value)} />
                    <Field label="LinkedIn" value={content.contact.linkedin} onChange={(value) => updateContact("linkedin", value)} />
                    <Field label="GitHub" value={content.contact.github} onChange={(value) => updateContact("github", value)} />
                  </div>
                </div>
              )}
              {activeSection === "summary" && (
                <div className="space-y-5">
                  <SectionIntro title="Professional summary" description="Aim for 2–4 lines: role, strengths, domain, and the outcomes you create." />
                  <div className="space-y-2">
                    <Label htmlFor="summary">Summary</Label>
                    <Textarea id="summary" className="min-h-44" value={content.summary} onChange={(event) => updateContent({ summary: event.target.value })} placeholder="Product-minded full-stack engineer with 6+ years building..." />
                  </div>
                </div>
              )}
              {activeSection === "experience" && (
                <div className="space-y-5">
                  <SectionIntro title="Experience" description="Show what changed because you were there. Empty fields stay off the document until you save real content." />
                  {content.experience.map((item, index) => (
                    <div className="space-y-4 rounded-2xl border border-slate-200 p-4" key={index}>
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold">Role {index + 1}</p>
                        <Button type="button" variant="ghost" size="sm" onClick={() => updateContent({ experience: content.experience.filter((_, itemIndex) => itemIndex !== index) })}>
                          <Trash2 className="h-4 w-4 text-slate-500" /> Remove
                        </Button>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field id={`job-title-${index}`} label="Job title" value={item.title} onChange={(value) => updateExperience(index, { title: value })} placeholder="Senior Software Engineer" />
                        <Field id={`company-${index}`} label="Company" value={item.company} onChange={(value) => updateExperience(index, { company: value })} />
                        <Field id={`job-location-${index}`} label="Location" value={item.location} onChange={(value) => updateExperience(index, { location: value })} />
                        <Field id={`start-date-${index}`} label="Start date" value={item.startDate} onChange={(value) => updateExperience(index, { startDate: value })} placeholder="Jan 2022" />
                        <Field id={`end-date-${index}`} label="End date" value={item.endDate} onChange={(value) => updateExperience(index, { endDate: value })} placeholder="Present" />
                      </div>
                      <label className="flex items-center gap-2 text-sm text-slate-600">
                        <input type="checkbox" checked={item.current} onChange={(event) => updateExperience(index, { current: event.target.checked, endDate: event.target.checked ? "" : item.endDate })} />
                        I currently work here
                      </label>
                      <div className="space-y-2">
                        <Label htmlFor={"experience-" + index}>Impact bullets</Label>
                        <Textarea id={"experience-" + index} className="min-h-32" value={item.bullets.join("\n")} onChange={(event) => updateExperience(index, { bullets: event.target.value.split("\n") })} placeholder="One bullet per line" />
                      </div>
                    </div>
                  ))}
                  <Button type="button" variant="outline" onClick={() => updateContent({ experience: [...content.experience, emptyExperience()] })}>
                    <Plus className="h-4 w-4" /> Add experience
                  </Button>
                </div>
              )}
              {activeSection === "education" && (
                <div className="space-y-5">
                  <SectionIntro title="Education" description="Include the study that supports the role. Keep older details concise." />
                  {content.education.map((item, index) => (
                    <div className="space-y-4 rounded-2xl border border-slate-200 p-4" key={index}>
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold">Education {index + 1}</p>
                        <Button type="button" variant="ghost" size="sm" onClick={() => updateContent({ education: content.education.filter((_, itemIndex) => itemIndex !== index) })}>
                          <Trash2 className="h-4 w-4 text-slate-500" /> Remove
                        </Button>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field id={`degree-${index}`} label="Degree or program" value={item.degree} onChange={(value) => updateEducation(index, { degree: value })} placeholder="BSc Computer Science" />
                        <Field id={`school-${index}`} label="School" value={item.school} onChange={(value) => updateEducation(index, { school: value })} />
                        <Field id={`edu-location-${index}`} label="Location" value={item.location} onChange={(value) => updateEducation(index, { location: value })} />
                        <Field id={`edu-start-${index}`} label="Start date" value={item.startDate} onChange={(value) => updateEducation(index, { startDate: value })} />
                        <Field id={`edu-end-${index}`} label="End date" value={item.endDate} onChange={(value) => updateEducation(index, { endDate: value })} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={"education-" + index}>Details</Label>
                        <Textarea id={"education-" + index} value={item.details} onChange={(event) => updateEducation(index, { details: event.target.value })} placeholder="Relevant coursework, honors, or thesis" />
                      </div>
                    </div>
                  ))}
                  <Button type="button" variant="outline" onClick={() => updateContent({ education: [...content.education, emptyEducation()] })}>
                    <Plus className="h-4 w-4" /> Add education
                  </Button>
                </div>
              )}
              {activeSection === "skills" && (
                <div className="space-y-5">
                  <SectionIntro title="Skills" description="Each category is its own labeled row on the resume. Add Languages, Frontend, or any grouping you need." />
                  {content.skills.map((group, index) => (
                    <div className="space-y-3 rounded-2xl border border-slate-200 p-4" key={index}>
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold">Category {index + 1}</p>
                        <Button type="button" variant="ghost" size="sm" onClick={() => {
                          updateContent({ skills: content.skills.filter((_, itemIndex) => itemIndex !== index) });
                          setSkillInputs((current) => current.filter((_, itemIndex) => itemIndex !== index));
                        }}>
                          <Trash2 className="h-4 w-4 text-slate-500" /> Remove
                        </Button>
                      </div>
                      <Field id={`skill-category-${index}`} label="Category label" value={group.category} onChange={(value) => updateSkillGroup(index, { category: value })} placeholder="Languages" />
                      <div className="space-y-2">
                        <Label htmlFor={`skill-items-${index}`}>Skills in this category</Label>
                        <Textarea
                          id={`skill-items-${index}`}
                          value={skillInputs[index] ?? group.items.join(", ")}
                          onChange={(event) => updateSkillItems(index, event.target.value)}
                          placeholder="JavaScript, TypeScript"
                        />
                        <p className="text-xs text-muted-foreground">Separate items with commas.</p>
                      </div>
                    </div>
                  ))}
                  <Button type="button" variant="outline" onClick={() => {
                    updateContent({ skills: [...content.skills, emptySkillGroup()] });
                    setSkillInputs((current) => [...current, ""]);
                  }}>
                    <Plus className="h-4 w-4" /> Add category
                  </Button>
                </div>
              )}
              {activeSection === "more" && (
                <div className="space-y-6">
                  <SectionIntro title="More sections" description="Add proof that does not fit neatly into your work history." />
                  <div className="space-y-4 rounded-2xl border border-slate-200 p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold">Projects</p>
                        <p className="text-xs text-muted-foreground">Useful for portfolio work, open source, and side projects.</p>
                      </div>
                      <Button type="button" size="sm" variant="outline" onClick={() => updateContent({ projects: [...content.projects, emptyProject()] })}>
                        <Plus className="h-4 w-4" /> Add
                      </Button>
                    </div>
                    {content.projects.map((item, index) => (
                      <div className="space-y-3 border-t border-slate-100 pt-4" key={index}>
                        <div className="flex justify-end">
                          <Button type="button" variant="ghost" size="sm" onClick={() => updateContent({ projects: content.projects.filter((_, itemIndex) => itemIndex !== index) })}>
                            <Trash2 className="h-4 w-4" /> Remove
                          </Button>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field id={`project-name-${index}`} label="Project name" value={item.name} onChange={(value) => updateProject(index, { name: value })} />
                          <Field id={`project-link-${index}`} label="Link" value={item.link} onChange={(value) => updateProject(index, { link: value })} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor={"project-description-" + index}>Description</Label>
                          <Textarea id={"project-description-" + index} value={item.description} onChange={(event) => updateProject(index, { description: event.target.value })} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor={"project-bullets-" + index}>Project bullets</Label>
                          <Textarea id={"project-bullets-" + index} value={item.bullets.join("\n")} onChange={(event) => updateProject(index, { bullets: event.target.value.split("\n") })} placeholder="One bullet per line" />
                        </div>
                      </div>
                    ))}
                  </div>
                  <ListEditor label="Certifications" values={content.certifications} onChange={(values) => updateContent({ certifications: values })} placeholder="AWS Certified Developer" />
                  <ListEditor label="Awards" values={content.awards} onChange={(values) => updateContent({ awards: values })} placeholder="Employee of the year — 2025" />
                  <ListEditor label="Languages" values={content.languages} onChange={(values) => updateContent({ languages: values })} placeholder="English — Professional" />
                </div>
              )}
            </CardContent>
          </Card>
        </div>
        <div className="space-y-4 xl:sticky xl:top-6">
          <div className="builder-no-print flex items-center justify-between gap-3">
            <div>
              <p className="eyebrow">Live preview</p>
              <p className="mt-1 text-sm text-muted-foreground">Document view — not app chrome.</p>
            </div>
            <Link to={"/app/check?resumeId=" + resumeId}>
              <Button variant="outline" size="sm"><Sparkles className="h-4 w-4" /> Check ATS</Button>
            </Link>
          </div>
          <div className="resume-desk">
            {!content.experience.some((item) => item.title || item.company || item.location || item.startDate || item.endDate || item.current || item.bullets.some(Boolean)) && (
              <div className="builder-no-print resume-empty-prompt"><p>Your resume preview will appear here</p><span>Start by adding your contact details, summary, or experience.</span></div>
            )}
            <BuilderResumePreview content={content} templateKey={templateKey} />
          </div>
          <Card className="builder-no-print">
            <CardContent className="flex flex-col gap-3 pt-6 text-sm sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">Ready for a job-specific pass?</p>
                <p className="mt-1 text-muted-foreground">Run dawn’s ATS analysis after you finish this version.</p>
              </div>
              <Button onClick={() => navigate("/app/check?resumeId=" + resumeId)}><ExternalLink className="h-4 w-4" /> Run analysis</Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function SectionIntro({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  placeholder,
  type = "text"
}: {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  const fieldId = id ?? label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div className="space-y-2">
      <Label htmlFor={fieldId}>{label}</Label>
      <Input id={fieldId} type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
    </div>
  );
}

function ListEditor({ label, values, onChange, placeholder }: { label: string; values: string[]; onChange: (values: string[]) => void; placeholder: string }) {
  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 p-4">
      <div>
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-xs text-muted-foreground">One item per line.</p>
      </div>
      <Textarea value={values.join("\n")} onChange={(event) => onChange(event.target.value.split("\n"))} placeholder={placeholder} />
    </div>
  );
}
