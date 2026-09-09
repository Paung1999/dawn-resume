import PDFDocument from "pdfkit";
import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun
} from "docx";

export type ResumeExportInput = {
  name: string;
  templateKey: string;
  contentJson: Record<string, unknown>;
};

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

type NormalizedResume = {
  name: string;
  templateKey: string;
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

function formatRange(start: string, end: string, current = false) {
  return [start, current ? "Present" : end].filter(Boolean).join(" – ");
}

function normalize(input: ResumeExportInput): NormalizedResume {
  const raw = input.contentJson;
  const rawContact = objectValue(raw.contact);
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
  const experience = Array.isArray(raw.experience) ? raw.experience.map((value) => {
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
  }) : [];
  const education = Array.isArray(raw.education) ? raw.education.map((value) => {
    const item = objectValue(value);
    return {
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
      name: stringValue(item.name),
      description: stringValue(item.description),
      link: stringValue(item.link),
      bullets: stringArray(item.bullets)
    };
  }) : [];
  return {
    name: input.name.trim() || "Resume",
    templateKey: input.templateKey,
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

function contactLine(resume: NormalizedResume) {
  return [
    resume.contact.email,
    resume.contact.phone,
    resume.contact.location,
    resume.contact.website,
    resume.contact.linkedin,
    resume.contact.github
  ].filter(Boolean).join("  ·  ");
}

function addPdfSectionHeading(doc: PDFKit.PDFDocument, title: string) {
  doc.moveDown(0.7);
  doc.font("Helvetica-Bold").fontSize(10).fillColor("#0f766e").text(title.toUpperCase());
  doc.moveDown(0.15);
  doc.font("Helvetica").fontSize(10).fillColor("#1e293b");
}

function addPdfBullet(doc: PDFKit.PDFDocument, text: string) {
  doc.font("Helvetica").fontSize(10).fillColor("#1e293b").text("- " + text, { indent: 10, paragraphGap: 2 });
}

export function renderPdf(input: ResumeExportInput): Promise<Buffer> {
  const resume = normalize(input);
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 52, info: { Title: resume.name, Author: "dawn" } });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.font("Helvetica-Bold").fontSize(25).fillColor("#0f172a").text(resume.contact.name || resume.name);
    if (resume.contact.headline) doc.moveDown(0.15).font("Helvetica").fontSize(12).fillColor("#0f766e").text(resume.contact.headline);
    const details = contactLine(resume);
    if (details) doc.moveDown(0.35).fontSize(9).fillColor("#64748b").text(details);
    doc.moveDown(0.45).strokeColor("#cbd5e1").moveTo(52, doc.y).lineTo(543, doc.y).stroke();

    if (resume.summary) {
      addPdfSectionHeading(doc, "Profile");
      doc.text(resume.summary, { lineGap: 2 });
    }
    if (resume.experience.length) {
      addPdfSectionHeading(doc, "Experience");
      resume.experience.forEach((item) => {
        doc.font("Helvetica-Bold").fontSize(10.5).fillColor("#0f172a").text(item.title || "Role title");
        doc.font("Helvetica").fontSize(10).fillColor("#475569").text([item.company, item.location].filter(Boolean).join("  · "));
        const range = formatRange(item.startDate, item.endDate, item.current);
        if (range) doc.fontSize(9).fillColor("#64748b").text(range);
        item.bullets.forEach((bullet) => addPdfBullet(doc, bullet));
        doc.moveDown(0.25);
      });
    }
    if (resume.education.length) {
      addPdfSectionHeading(doc, "Education");
      resume.education.forEach((item) => {
        doc.font("Helvetica-Bold").fontSize(10.5).fillColor("#0f172a").text(item.degree || "Degree");
        doc.font("Helvetica").fontSize(10).fillColor("#475569").text([item.school, item.location].filter(Boolean).join("  · "));
        const range = formatRange(item.startDate, item.endDate);
        if (range) doc.fontSize(9).fillColor("#64748b").text(range);
        if (item.details) doc.font("Helvetica").fontSize(10).fillColor("#1e293b").text(item.details);
        doc.moveDown(0.2);
      });
    }
    if (resume.skills.length) {
      addPdfSectionHeading(doc, "Skills");
      doc.text(resume.skills.join("  · "));
    }
    if (resume.projects.length) {
      addPdfSectionHeading(doc, "Projects");
      resume.projects.forEach((item) => {
        doc.font("Helvetica-Bold").fontSize(10.5).fillColor("#0f172a").text(item.name || "Project");
        if (item.link) doc.font("Helvetica").fontSize(9).fillColor("#0f766e").text(item.link);
        if (item.description) doc.font("Helvetica").fontSize(10).fillColor("#1e293b").text(item.description);
        item.bullets.forEach((bullet) => addPdfBullet(doc, bullet));
        doc.moveDown(0.2);
      });
    }
    for (const section of [
      ["Certifications", resume.certifications],
      ["Awards", resume.awards],
      ["Languages", resume.languages]
    ] as const) {
      if (!section[1].length) continue;
      addPdfSectionHeading(doc, section[0]);
      section[1].forEach((item) => addPdfBullet(doc, item));
    }
    doc.end();
  });
}

function docxSection(title: string, children: Paragraph[]) {
  return [new Paragraph({ text: title, heading: HeadingLevel.HEADING_1 }), ...children];
}

function docxBullet(text: string) {
  return new Paragraph({ text, bullet: { level: 0 } });
}

export async function renderDocx(input: ResumeExportInput): Promise<Buffer> {
  const resume = normalize(input);
  const children: Paragraph[] = [
    new Paragraph({ text: resume.contact.name || resume.name, heading: HeadingLevel.TITLE })
  ];
  if (resume.contact.headline) children.push(new Paragraph({ children: [new TextRun({ text: resume.contact.headline, bold: true, color: "0F766E" })] }));
  const details = contactLine(resume);
  if (details) children.push(new Paragraph({ text: details }));
  if (resume.summary) children.push(...docxSection("Profile", [new Paragraph({ text: resume.summary })]));
  if (resume.experience.length) {
    const paragraphs: Paragraph[] = [];
    resume.experience.forEach((item) => {
      paragraphs.push(new Paragraph({ children: [new TextRun({ text: item.title || "Role title", bold: true }), new TextRun({ text: item.company ? "  ·  " + item.company : "" })] }));
      const range = formatRange(item.startDate, item.endDate, item.current);
      if (range || item.location) paragraphs.push(new Paragraph({ text: [range, item.location].filter(Boolean).join("  ·  ") }));
      item.bullets.forEach((bullet) => paragraphs.push(docxBullet(bullet)));
    });
    children.push(...docxSection("Experience", paragraphs));
  }
  if (resume.education.length) {
    const paragraphs: Paragraph[] = [];
    resume.education.forEach((item) => {
      paragraphs.push(new Paragraph({ children: [new TextRun({ text: item.degree || "Degree", bold: true }), new TextRun({ text: item.school ? "  ·  " + item.school : "" })] }));
      const range = formatRange(item.startDate, item.endDate);
      if (range || item.location) paragraphs.push(new Paragraph({ text: [range, item.location].filter(Boolean).join("  ·  ") }));
      if (item.details) paragraphs.push(new Paragraph({ text: item.details }));
    });
    children.push(...docxSection("Education", paragraphs));
  }
  if (resume.skills.length) children.push(...docxSection("Skills", [new Paragraph({ text: resume.skills.join(", ") })]));
  if (resume.projects.length) {
    const paragraphs: Paragraph[] = [];
    resume.projects.forEach((item) => {
      paragraphs.push(new Paragraph({ children: [new TextRun({ text: item.name || "Project", bold: true }), new TextRun({ text: item.link ? "  " + item.link : "" })] }));
      if (item.description) paragraphs.push(new Paragraph({ text: item.description }));
      item.bullets.forEach((bullet) => paragraphs.push(docxBullet(bullet)));
    });
    children.push(...docxSection("Projects", paragraphs));
  }
  for (const section of [
    ["Certifications", resume.certifications],
    ["Awards", resume.awards],
    ["Languages", resume.languages]
  ] as const) {
    if (section[1].length) children.push(...docxSection(section[0], section[1].map((item) => docxBullet(item))));
  }
  return Packer.toBuffer(new Document({ sections: [{ children }] }));
}
