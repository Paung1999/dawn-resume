import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlignLeft,
  ArrowLeft,
  BriefcaseBusiness,
  Check,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Layers3,
  Plus,
  Printer,
  Save,
  Sparkles,
  Trash2,
  UserRound,
  Wrench
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Contact = {
  name: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
  github: string;
};

type Experience = {
  company: string;
  title: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  bullets: string[];
};

type Education = {
  school: string;
  degree: string;
  location: string;
  startDate: string;
  endDate: string;
  details: string;
};

type Project = {
  name: string;
  description: string;
  link: string;
  bullets: string[];
};

type ResumeContent = Record<string, unknown> & {
  contact: Contact;
  summary: string;
  experience: Experience[];
  education: Education[];
  skills: string[];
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
    skills: stringArray(raw.skills),
    projects,
    certifications: stringArray(raw.certifications),
    awards: stringArray(raw.awards),
    languages: stringArray(raw.languages)
  };
}

function formatRange(start: string, end: string, current = false) {
  const values = [start.trim(), current ? "Present" : end.trim()].filter(Boolean);
  return values.join(" – ");
}

function plainTextFromContent(name: string, content: ResumeContent) {
  const lines: string[] = [content.contact.name || name];
  if (content.contact.headline) lines.push(content.contact.headline);
  const contactLine = [content.contact.email, content.contact.phone, content.contact.location].filter(Boolean).join(" · ");
  if (contactLine) lines.push(contactLine);
  if (content.summary) lines.push("", "SUMMARY", content.summary);
  if (content.experience.length) {
    lines.push("", "EXPERIENCE");
    content.experience.forEach((item) => {
      lines.push((item.title + (item.company ? ", " + item.company : "")).trim());
      const range = formatRange(item.startDate, item.endDate, item.current);
      if (range || item.location) lines.push([range, item.location].filter(Boolean).join(" · "));
      item.bullets.forEach((bullet) => lines.push("• " + bullet));
    });
  }
  if (content.education.length) {
    lines.push("", "EDUCATION");
    content.education.forEach((item) => lines.push([item.degree, item.school, formatRange(item.startDate, item.endDate)].filter(Boolean).join(" · ")));
  }
  if (content.skills.length) lines.push("", "SKILLS", content.skills.join(", "));
  if (content.projects.length) {
    lines.push("", "PROJECTS");
    content.projects.forEach((item) => {
      lines.push(item.name);
      if (item.description) lines.push(item.description);
      item.bullets.forEach((bullet) => lines.push("• " + bullet));
    });
  }
  if (content.certifications.length) lines.push("", "CERTIFICATIONS", ...content.certifications.map((item) => "• " + item));
  if (content.awards.length) lines.push("", "AWARDS", ...content.awards.map((item) => "• " + item));
  if (content.languages.length) lines.push("", "LANGUAGES", content.languages.join(", "));
  return lines.join("\n").trim() + "\n";
}

function PreviewSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className="mt-5"><h2 className="mb-2 border-b border-slate-200 pb-1 text-xs font-bold uppercase tracking-[0.18em] text-teal-700">{title}</h2>{children}</section>;
}

function ResumePreview({ name, content, templateKey }: { name: string; content: ResumeContent; templateKey: string }) {
  const displayName = content.contact.name || name || "Your name";
  const accentClass = templateKey === "modern" ? "border-t-8 border-teal-500" : templateKey === "editorial" ? "border-t-2 border-slate-900" : "border-t-4 border-slate-900";
  return (
    <article id="resume-preview" className={cn("resume-paper mx-auto min-h-[900px] w-full max-w-[760px] bg-white px-8 py-9 text-[13px] leading-5 text-slate-800 shadow-xl sm:px-12", templateKey === "editorial" ? "font-serif" : "font-sans", accentClass)}>
      <header className={cn("border-b border-slate-200 pb-5", templateKey === "modern" && "border-teal-100")}>
        <h2 className="text-3xl font-bold tracking-tight text-slate-950">{displayName}</h2>
        {content.contact.headline && <p className="mt-1 text-base font-medium text-teal-700">{content.contact.headline}</p>}
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">{[content.contact.email, content.contact.phone, content.contact.location, content.contact.website, content.contact.linkedin, content.contact.github].filter(Boolean).map((item) => <span key={item}>{item}</span>)}</div>
      </header>
      {content.summary && <PreviewSection title="Profile"><p>{content.summary}</p></PreviewSection>}
      {content.experience.length > 0 && <PreviewSection title="Experience"><div className="space-y-4">{content.experience.map((item, index) => <div key={item.company + item.title + index}><div className="flex flex-col justify-between gap-1 sm:flex-row sm:gap-4"><div><h3 className="font-semibold text-slate-950">{item.title || "Role title"}</h3><p className="font-medium text-slate-600">{item.company || "Company"}{item.location ? " · " + item.location : ""}</p></div><span className="text-xs text-slate-500">{formatRange(item.startDate, item.endDate, item.current)}</span></div>{item.bullets.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5">{item.bullets.filter(Boolean).map((bullet, bulletIndex) => <li key={bullet + bulletIndex}>{bullet}</li>)}</ul>}</div>)}</div></PreviewSection>}
      {content.education.length > 0 && <PreviewSection title="Education"><div className="space-y-3">{content.education.map((item, index) => <div key={item.school + item.degree + index} className="flex flex-col justify-between gap-1 sm:flex-row sm:gap-4"><div><h3 className="font-semibold text-slate-950">{item.degree || "Degree"}</h3><p>{item.school || "School"}{item.location ? " · " + item.location : ""}</p>{item.details && <p className="mt-1 text-slate-600">{item.details}</p>}</div><span className="text-xs text-slate-500">{formatRange(item.startDate, item.endDate)}</span></div>)}</div></PreviewSection>}
      {content.skills.length > 0 && <PreviewSection title="Skills"><div className="flex flex-wrap gap-x-2 gap-y-1">{content.skills.map((skill) => <span key={skill} className="after:pl-2 after:text-teal-600 after:content-['·'] last:after:content-none">{skill}</span>)}</div></PreviewSection>}
      {content.projects.length > 0 && <PreviewSection title="Projects"><div className="space-y-3">{content.projects.map((project, index) => <div key={project.name + index}><h3 className="font-semibold text-slate-950">{project.name || "Project name"}{project.link && <span className="ml-2 text-xs font-normal text-teal-700">{project.link}</span>}</h3>{project.description && <p>{project.description}</p>}{project.bullets.length > 0 && <ul className="mt-1 list-disc space-y-1 pl-5">{project.bullets.filter(Boolean).map((bullet, bulletIndex) => <li key={bullet + bulletIndex}>{bullet}</li>)}</ul>}</div>)}</div></PreviewSection>}
      {content.certifications.length > 0 && <PreviewSection title="Certifications"><ul className="list-disc space-y-1 pl-5">{content.certifications.map((item) => <li key={item}>{item}</li>)}</ul></PreviewSection>}
      {content.awards.length > 0 && <PreviewSection title="Awards"><ul className="list-disc space-y-1 pl-5">{content.awards.map((item) => <li key={item}>{item}</li>)}</ul></PreviewSection>}
      {content.languages.length > 0 && <PreviewSection title="Languages"><p>{content.languages.join(" · ")}</p></PreviewSection>}
    </article>
  );
}

const sections: { key: SectionKey; label: string; description: string; icon: typeof UserRound }[] = [
  { key: "contact", label: "Contact", description: "How employers reach you", icon: UserRound },
  { key: "summary", label: "Summary", description: "Your positioning statement", icon: AlignLeft },
  { key: "experience", label: "Experience", description: "Impact and responsibilities", icon: BriefcaseBusiness },
  { key: "education", label: "Education", description: "Degrees and study", icon: GraduationCap },
  { key: "skills", label: "Skills", description: "Keywords worth surfacing", icon: Wrench },
  { key: "more", label: "More sections", description: "Projects and credentials", icon: Layers3 }
];

const templates = [
  { key: "classic", label: "Classic", description: "Clean and ATS-safe" },
  { key: "modern", label: "Modern", description: "A calm teal accent" },
  { key: "editorial", label: "Editorial", description: "Confident serif details" }
];

export function ResumeEditorPage() {
  const { resumeId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const resume = useQuery({ queryKey: ["resume", resumeId], queryFn: () => api.getResume(resumeId!), enabled: Boolean(resumeId) });
  const [name, setName] = useState("");
  const [templateKey, setTemplateKey] = useState("classic");
  const [content, setContent] = useState<ResumeContent>(normalizeContent({}));
  const [activeSection, setActiveSection] = useState<SectionKey>("contact");
  const [initialized, setInitialized] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState<"PDF" | "DOCX" | null>(null);

  useEffect(() => {
    if (!resume.data) return;
    setName(resume.data.resume.name);
    setTemplateKey(resume.data.resume.templateKey || "classic");
    setContent(normalizeContent(resume.data.resume.contentJson));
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
  const exportTxt = () => {
    const blob = new Blob([plainTextFromContent(name, content)], { type: "text/plain;charset=utf-8" });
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
      link.click();
      URL.revokeObjectURL(url);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not export this resume.");
    } finally {
      setExporting(null);
    }
  };

  if (resume.isLoading) return <p className="text-sm text-muted-foreground">Loading resume...</p>;
  if (!resume.data) return <p className="text-sm text-red-600">Resume not found.</p>;

  return (
    <div className="space-y-6">
      <div className="builder-no-print flex flex-col justify-between gap-5 xl:flex-row xl:items-end">
        <div><Link to="/app/resumes" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-slate-950"><ArrowLeft className="h-4 w-4" /> Resume library</Link><p className="eyebrow mt-6">Resume builder</p><div className="mt-2 flex flex-wrap items-center gap-3"><h1 className="text-3xl font-semibold tracking-tight">Build it section by section</h1><Badge className={cn("border-amber-200 bg-amber-50 text-amber-700", !dirty && "border-teal-200 bg-teal-50 text-teal-700")}>{dirty ? "Unsaved changes" : "Saved"}</Badge></div><p className="mt-2 max-w-2xl text-muted-foreground">Write the evidence first. dawn keeps the layout readable, modern, and ready to tailor for each role.</p></div>
        <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => downloadExport("PDF")} disabled={Boolean(exporting) || save.isPending}><Printer className="h-4 w-4" /> {exporting === "PDF" ? "Exporting..." : "Save PDF"}</Button><Button variant="outline" onClick={() => downloadExport("DOCX")} disabled={Boolean(exporting) || save.isPending}><FileText className="h-4 w-4" /> {exporting === "DOCX" ? "Exporting..." : "DOCX"}</Button><Button variant="outline" onClick={exportTxt} disabled={Boolean(exporting)}><Download className="h-4 w-4" /> TXT</Button><Button onClick={() => save.mutate(draft)} disabled={save.isPending || Boolean(exporting)}><Save className="h-4 w-4" /> {save.isPending ? "Saving..." : "Save"}</Button></div>
      </div>
      {error && <div className="builder-no-print rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,0.92fr)_minmax(460px,1.08fr)]">
        <div className="builder-no-print space-y-4">
          <Card><CardHeader><CardTitle>Resume identity</CardTitle><CardDescription>This private label helps you find the right version later.</CardDescription></CardHeader><CardContent className="space-y-4"><div className="space-y-2"><Label htmlFor="editor-name">Resume name</Label><Input id="editor-name" value={name} onChange={(event) => { setName(event.target.value); setDirty(true); }} placeholder="Senior product engineer — 2026" /></div><div className="space-y-2"><Label>Template</Label><div className="grid gap-2 sm:grid-cols-3">{templates.map((template) => <button type="button" key={template.key} onClick={() => { setTemplateKey(template.key); setDirty(true); }} className={cn("rounded-xl border p-3 text-left transition hover:border-teal-300", templateKey === template.key ? "border-teal-500 bg-teal-50 ring-1 ring-teal-500" : "border-slate-200 bg-white")}><div className="flex items-center justify-between gap-2 text-sm font-medium">{template.label}{templateKey === template.key && <Check className="h-4 w-4 text-teal-700" />}</div><p className="mt-1 text-xs text-muted-foreground">{template.description}</p></button>)}</div></div></CardContent></Card>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">{sections.map((section) => { const Icon = section.icon; return <button type="button" key={section.key} onClick={() => setActiveSection(section.key)} className={cn("flex items-center gap-3 rounded-xl border p-3 text-left transition", activeSection === section.key ? "border-teal-400 bg-teal-50" : "border-transparent bg-white hover:border-slate-200")}><span className={cn("flex h-9 w-9 items-center justify-center rounded-lg", activeSection === section.key ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-600")}><Icon className="h-4 w-4" /></span><span><span className="block text-sm font-medium">{section.label}</span><span className="block text-xs text-muted-foreground">{section.description}</span></span></button>; })}</div>
          <Card><CardContent className="pt-6">
            {activeSection === "contact" && <div className="space-y-5"><SectionIntro title="Contact details" description="Make the first scan effortless. Keep links short and professional." /><div className="grid gap-4 sm:grid-cols-2"><Field label="Full name" value={content.contact.name} onChange={(value) => updateContact("name", value)} /><Field label="Headline" value={content.contact.headline} onChange={(value) => updateContact("headline", value)} placeholder="Full-stack engineer" /><Field label="Email" value={content.contact.email} onChange={(value) => updateContact("email", value)} type="email" /><Field label="Phone" value={content.contact.phone} onChange={(value) => updateContact("phone", value)} /><Field label="Location" value={content.contact.location} onChange={(value) => updateContact("location", value)} placeholder="Yangon, Myanmar" /><Field label="Website" value={content.contact.website} onChange={(value) => updateContact("website", value)} /><Field label="LinkedIn" value={content.contact.linkedin} onChange={(value) => updateContact("linkedin", value)} /><Field label="GitHub" value={content.contact.github} onChange={(value) => updateContact("github", value)} /></div></div>}
            {activeSection === "summary" && <div className="space-y-5"><SectionIntro title="Professional summary" description="Aim for 2–4 lines: role, strengths, domain, and the outcomes you create." /><div className="space-y-2"><Label htmlFor="summary">Summary</Label><Textarea id="summary" className="min-h-44" value={content.summary} onChange={(event) => updateContent({ summary: event.target.value })} placeholder="Product-minded full-stack engineer with 6+ years building..." /><p className="text-xs text-muted-foreground">Avoid generic adjectives. Use the language your target roles actually use.</p></div></div>}
            {activeSection === "experience" && <div className="space-y-5"><SectionIntro title="Experience" description="Show what changed because you were there. One strong bullet beats three vague ones." />{content.experience.map((item, index) => <div className="space-y-4 rounded-2xl border border-slate-200 p-4" key={index}><div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold">Role {index + 1}</p><Button type="button" variant="ghost" size="sm" onClick={() => updateContent({ experience: content.experience.filter((_, itemIndex) => itemIndex !== index) })}><Trash2 className="h-4 w-4 text-slate-500" /> Remove</Button></div><div className="grid gap-4 sm:grid-cols-2"><Field label="Job title" value={item.title} onChange={(value) => updateExperience(index, { title: value })} placeholder="Senior Software Engineer" /><Field label="Company" value={item.company} onChange={(value) => updateExperience(index, { company: value })} /><Field label="Location" value={item.location} onChange={(value) => updateExperience(index, { location: value })} /><Field label="Start date" value={item.startDate} onChange={(value) => updateExperience(index, { startDate: value })} placeholder="Jan 2022" /><Field label="End date" value={item.endDate} onChange={(value) => updateExperience(index, { endDate: value })} placeholder="Present" /></div><label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={item.current} onChange={(event) => updateExperience(index, { current: event.target.checked, endDate: event.target.checked ? "" : item.endDate })} /> I currently work here</label><div className="space-y-2"><Label htmlFor={"experience-" + index}>Impact bullets</Label><Textarea id={"experience-" + index} className="min-h-32" value={item.bullets.join("\n")} onChange={(event) => updateExperience(index, { bullets: event.target.value.split("\n") })} placeholder="One bullet per line" /><p className="text-xs text-muted-foreground">One bullet per line. Start with an action verb and add scope or results.</p></div></div>)}<Button type="button" variant="outline" onClick={() => updateContent({ experience: [...content.experience, emptyExperience()] })}><Plus className="h-4 w-4" /> Add experience</Button></div>}
            {activeSection === "education" && <div className="space-y-5"><SectionIntro title="Education" description="Include the study that supports the role. Keep older details concise." />{content.education.map((item, index) => <div className="space-y-4 rounded-2xl border border-slate-200 p-4" key={index}><div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold">Education {index + 1}</p><Button type="button" variant="ghost" size="sm" onClick={() => updateContent({ education: content.education.filter((_, itemIndex) => itemIndex !== index) })}><Trash2 className="h-4 w-4 text-slate-500" /> Remove</Button></div><div className="grid gap-4 sm:grid-cols-2"><Field label="Degree or program" value={item.degree} onChange={(value) => updateEducation(index, { degree: value })} placeholder="BSc Computer Science" /><Field label="School" value={item.school} onChange={(value) => updateEducation(index, { school: value })} /><Field label="Location" value={item.location} onChange={(value) => updateEducation(index, { location: value })} /><Field label="Start date" value={item.startDate} onChange={(value) => updateEducation(index, { startDate: value })} /><Field label="End date" value={item.endDate} onChange={(value) => updateEducation(index, { endDate: value })} /></div><div className="space-y-2"><Label htmlFor={"education-" + index}>Details</Label><Textarea id={"education-" + index} value={item.details} onChange={(event) => updateEducation(index, { details: event.target.value })} placeholder="Relevant coursework, honors, or thesis" /></div></div>)}<Button type="button" variant="outline" onClick={() => updateContent({ education: [...content.education, emptyEducation()] })}><Plus className="h-4 w-4" /> Add education</Button></div>}
            {activeSection === "skills" && <div className="space-y-5"><SectionIntro title="Skills" description="Add the terms that should be easy for both a recruiter and an ATS to find." /><div className="space-y-2"><Label htmlFor="skills">Skills</Label><Textarea id="skills" className="min-h-36" value={content.skills.join(", ")} onChange={(event) => updateContent({ skills: event.target.value.split(",").map((item) => item.trim()).filter(Boolean) })} placeholder="React, TypeScript, Node.js, PostgreSQL" /><p className="text-xs text-muted-foreground">Separate skills with commas. Tailor this list to each job later.</p></div><div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600"><p className="font-medium text-slate-900">Builder tip</p><p className="mt-1">Pair a tool with evidence in Experience or Projects. A keyword is stronger when the resume proves it.</p></div></div>}
            {activeSection === "more" && <div className="space-y-6"><SectionIntro title="More sections" description="Add proof that does not fit neatly into your work history." /><div className="space-y-4 rounded-2xl border border-slate-200 p-4"><div className="flex items-center justify-between"><div><p className="text-sm font-semibold">Projects</p><p className="text-xs text-muted-foreground">Useful for portfolio work, open source, and side projects.</p></div><Button type="button" size="sm" variant="outline" onClick={() => updateContent({ projects: [...content.projects, emptyProject()] })}><Plus className="h-4 w-4" /> Add</Button></div>{content.projects.map((item, index) => <div className="space-y-3 border-t border-slate-100 pt-4" key={index}><div className="flex justify-end"><Button type="button" variant="ghost" size="sm" onClick={() => updateContent({ projects: content.projects.filter((_, itemIndex) => itemIndex !== index) })}><Trash2 className="h-4 w-4" /> Remove</Button></div><div className="grid gap-4 sm:grid-cols-2"><Field label="Project name" value={item.name} onChange={(value) => updateProject(index, { name: value })} /><Field label="Link" value={item.link} onChange={(value) => updateProject(index, { link: value })} /></div><div className="space-y-2"><Label htmlFor={"project-description-" + index}>Description</Label><Textarea id={"project-description-" + index} value={item.description} onChange={(event) => updateProject(index, { description: event.target.value })} /></div><div className="space-y-2"><Label htmlFor={"project-bullets-" + index}>Project bullets</Label><Textarea id={"project-bullets-" + index} value={item.bullets.join("\n")} onChange={(event) => updateProject(index, { bullets: event.target.value.split("\n") })} placeholder="One bullet per line" /></div></div>)}</div><ListEditor label="Certifications" values={content.certifications} onChange={(values) => updateContent({ certifications: values })} placeholder="AWS Certified Developer" /><ListEditor label="Awards" values={content.awards} onChange={(values) => updateContent({ awards: values })} placeholder="Employee of the year — 2025" /><ListEditor label="Languages" values={content.languages} onChange={(values) => updateContent({ languages: values })} placeholder="English — Professional" /></div>}
          </CardContent></Card>
        </div>
        <div className="space-y-4 xl:sticky xl:top-6"><div className="builder-no-print flex items-center justify-between gap-3"><div><p className="eyebrow">Live preview</p><p className="mt-1 text-sm text-muted-foreground">This is the page employers will read.</p></div><Link to={"/app/check?resumeId=" + resumeId}><Button variant="outline" size="sm"><Sparkles className="h-4 w-4" /> Check ATS</Button></Link></div><div className="overflow-hidden rounded-2xl bg-slate-200/70 p-3 sm:p-5"><ResumePreview name={name} content={content} templateKey={templateKey} /></div><Card className="builder-no-print"><CardContent className="flex flex-col gap-3 pt-6 text-sm sm:flex-row sm:items-center sm:justify-between"><div><p className="font-medium">Ready for a job-specific pass?</p><p className="mt-1 text-muted-foreground">Run dawn’s ATS analysis after you finish this version.</p></div><Button onClick={() => navigate("/app/check?resumeId=" + resumeId)}><ExternalLink className="h-4 w-4" /> Run analysis</Button></CardContent></Card></div>
      </div>
    </div>
  );
}

function SectionIntro({ title, description }: { title: string; description: string }) {
  return <div><h2 className="text-xl font-semibold tracking-tight">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{description}</p></div>;
}

function Field({ label, value, onChange, placeholder, type = "text" }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; type?: string }) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return <div className="space-y-2"><Label htmlFor={id}>{label}</Label><Input id={id} type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} /></div>;
}

function ListEditor({ label, values, onChange, placeholder }: { label: string; values: string[]; onChange: (values: string[]) => void; placeholder: string }) {
  return <div className="space-y-3 rounded-2xl border border-slate-200 p-4"><div><p className="text-sm font-semibold">{label}</p><p className="text-xs text-muted-foreground">One item per line.</p></div><Textarea value={values.join("\n")} onChange={(event) => onChange(event.target.value.split("\n"))} placeholder={placeholder} /></div>;
}
