import PDFDocument from "pdfkit";
import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun
} from "docx";
import { formatRange, formatSkillGroupLine, toDocumentView } from "./documentModel";

export type ResumeExportInput = {
  name: string;
  templateKey: string;
  contentJson: Record<string, unknown>;
};

function addPdfSectionHeading(doc: PDFKit.PDFDocument, title: string) {
  if (doc.y > doc.page.height - 120) doc.addPage();
  doc.moveDown(0.9);
  doc.font("Helvetica-Bold").fontSize(11).fillColor("#0f766e").text(title.toUpperCase(), { characterSpacing: 0.35 });
  doc.moveDown(0.3);
  doc.font("Helvetica").fontSize(10.5).fillColor("#1e293b");
}

function addPdfBullet(doc: PDFKit.PDFDocument, text: string) {
  doc.font("Helvetica").fontSize(10.5).fillColor("#1e293b").text("- " + text, { indent: 12, paragraphGap: 4, lineGap: 2 });
}

function renderClassicPdf(input: ResumeExportInput): Promise<Buffer> {
  const view = toDocumentView(input.contentJson);
  const pdfTitle = view.headerName || "Resume";
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 52, info: { Title: pdfTitle, Author: "dawn" } });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    if (view.headerName) {
      doc.font("Times-Bold").fontSize(22).fillColor("#111111").text(view.headerName);
    }
    if (view.headerHeadline) {
      doc.moveDown(0.15).font("Times-Roman").fontSize(12).fillColor("#333333").text(view.headerHeadline);
    }
    if (view.contactLine) {
      doc.moveDown(0.35).font("Helvetica").fontSize(9).fillColor("#64748b").text(view.contactLine);
    }
    if (view.headerName || view.headerHeadline || view.contactLine) {
      doc.moveDown(0.45).strokeColor("#cbd5e1").moveTo(52, doc.y).lineTo(543, doc.y).stroke();
    }

    if (view.summary) {
      addPdfSectionHeading(doc, "Profile");
      doc.font("Times-Roman").fontSize(11).text(view.summary, { lineGap: 2 });
    }
    if (view.experience.length) {
      addPdfSectionHeading(doc, "Experience");
      view.experience.forEach((item) => {
        if (item.title) doc.font("Helvetica-Bold").fontSize(11).fillColor("#0f172a").text(item.title, { lineGap: 1 });
        const companyLine = [item.company, item.location].filter(Boolean).join("  · ");
        if (companyLine) doc.font("Helvetica").fontSize(10.5).fillColor("#475569").text(companyLine, { lineGap: 1 });
        const range = formatRange(item.startDate, item.endDate, item.current);
        if (range) doc.fontSize(9.5).fillColor("#64748b").text(range, { lineGap: 1 });
        item.bullets.forEach((bullet) => addPdfBullet(doc, bullet));
        doc.moveDown(0.55);
      });
    }
    if (view.education.length) {
      addPdfSectionHeading(doc, "Education");
      view.education.forEach((item) => {
        if (item.degree) doc.font("Helvetica-Bold").fontSize(11).fillColor("#0f172a").text(item.degree, { lineGap: 1 });
        const schoolLine = [item.school, item.location].filter(Boolean).join("  · ");
        if (schoolLine) doc.font("Helvetica").fontSize(10.5).fillColor("#475569").text(schoolLine, { lineGap: 1 });
        const range = formatRange(item.startDate, item.endDate);
        if (range) doc.fontSize(9.5).fillColor("#64748b").text(range, { lineGap: 1 });
        if (item.details) doc.font("Helvetica").fontSize(10.5).fillColor("#1e293b").text(item.details, { lineGap: 2 });
        doc.moveDown(0.45);
      });
    }
    if (view.skillGroups.length) {
      addPdfSectionHeading(doc, "Skills");
      view.skillGroups.forEach((group) => {
        doc.font("Helvetica").fontSize(10.5).fillColor("#1e293b").text(formatSkillGroupLine(group), { paragraphGap: 5, lineGap: 1 });
      });
    }
    if (view.projects.length) {
      addPdfSectionHeading(doc, "Projects");
      view.projects.forEach((item) => {
        if (item.name) doc.font("Helvetica-Bold").fontSize(11).fillColor("#0f172a").text(item.name, { lineGap: 1 });
        if (item.link) doc.font("Helvetica").fontSize(9.5).fillColor("#334155").text(item.link, { lineGap: 1 });
        if (item.description) doc.font("Helvetica").fontSize(10.5).fillColor("#1e293b").text(item.description, { lineGap: 2 });
        item.bullets.forEach((bullet) => addPdfBullet(doc, bullet));
        doc.moveDown(0.45);
      });
    }
    for (const section of [
      ["Certifications", view.certifications],
      ["Awards", view.awards],
      ["Languages", view.languages]
    ] as const) {
      if (!section[1].length) continue;
      addPdfSectionHeading(doc, section[0]);
      if (section[0] === "Languages") {
        doc.font("Helvetica").fontSize(10.5).fillColor("#1e293b").text(section[1].join("  · "), { lineGap: 2 });
      } else {
        section[1].forEach((item) => addPdfBullet(doc, item));
      }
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

async function renderClassicDocx(input: ResumeExportInput): Promise<Buffer> {
  const view = toDocumentView(input.contentJson);
  const children: Paragraph[] = [];
  if (view.headerName) children.push(new Paragraph({ text: view.headerName, heading: HeadingLevel.TITLE }));
  if (view.headerHeadline) {
    children.push(new Paragraph({ children: [new TextRun({ text: view.headerHeadline, bold: true })] }));
  }
  if (view.contactLine) children.push(new Paragraph({ text: view.contactLine }));
  if (view.summary) children.push(...docxSection("Profile", [new Paragraph({ text: view.summary })]));
  if (view.experience.length) {
    const paragraphs: Paragraph[] = [];
    view.experience.forEach((item) => {
      const heading: TextRun[] = [];
      if (item.title) heading.push(new TextRun({ text: item.title, bold: true }));
      if (item.company) heading.push(new TextRun({ text: (item.title ? "  ·  " : "") + item.company }));
      if (heading.length) paragraphs.push(new Paragraph({ children: heading }));
      const range = formatRange(item.startDate, item.endDate, item.current);
      if (range || item.location) paragraphs.push(new Paragraph({ text: [range, item.location].filter(Boolean).join("  ·  ") }));
      item.bullets.forEach((bullet) => paragraphs.push(docxBullet(bullet)));
    });
    children.push(...docxSection("Experience", paragraphs));
  }
  if (view.education.length) {
    const paragraphs: Paragraph[] = [];
    view.education.forEach((item) => {
      const heading: TextRun[] = [];
      if (item.degree) heading.push(new TextRun({ text: item.degree, bold: true }));
      if (item.school) heading.push(new TextRun({ text: (item.degree ? "  ·  " : "") + item.school }));
      if (heading.length) paragraphs.push(new Paragraph({ children: heading }));
      const range = formatRange(item.startDate, item.endDate);
      if (range || item.location) paragraphs.push(new Paragraph({ text: [range, item.location].filter(Boolean).join("  ·  ") }));
      if (item.details) paragraphs.push(new Paragraph({ text: item.details }));
    });
    children.push(...docxSection("Education", paragraphs));
  }
  if (view.skillGroups.length) {
    children.push(...docxSection("Skills", view.skillGroups.map((group) => new Paragraph({ text: formatSkillGroupLine(group) }))));
  }
  if (view.projects.length) {
    const paragraphs: Paragraph[] = [];
    view.projects.forEach((item) => {
      if (item.name) paragraphs.push(new Paragraph({ children: [new TextRun({ text: item.name, bold: true })] }));
      if (item.link) paragraphs.push(new Paragraph({ text: item.link }));
      if (item.description) paragraphs.push(new Paragraph({ text: item.description }));
      item.bullets.forEach((bullet) => paragraphs.push(docxBullet(bullet)));
    });
    children.push(...docxSection("Projects", paragraphs));
  }
  for (const section of [
    ["Certifications", view.certifications],
    ["Awards", view.awards],
    ["Languages", view.languages]
  ] as const) {
    if (section[1].length) children.push(...docxSection(section[0], section[1].map((item) => docxBullet(item))));
  }
  if (!children.length) children.push(new Paragraph({ text: "" }));
  return Packer.toBuffer(new Document({ sections: [{ children }] }));
}

type PdfColumn = { x: number; y: number; width: number };

function drawColumnText(
  doc: PDFKit.PDFDocument,
  column: PdfColumn,
  text: string,
  font: string,
  fontSize: number,
  color: string,
  gap = 4
) {
  if (!text) return;
  doc.font(font).fontSize(fontSize).fillColor(color);
  const height = doc.heightOfString(text, { width: column.width, lineGap: 2 });
  if (column.y + height > doc.page.height - 48) {
    doc.addPage();
    column.y = 52;
  }
  doc.text(text, column.x, column.y, { width: column.width, lineGap: 2 });
  column.y += height + gap;
}

function drawColumnHeading(doc: PDFKit.PDFDocument, column: PdfColumn, title: string) {
  column.y += 10;
  drawColumnText(doc, column, title.toUpperCase(), "Helvetica-Bold", 9.5, "#0f766e", 6);
}

function renderTwoColumnPdf(input: ResumeExportInput): Promise<Buffer> {
  const view = toDocumentView(input.contentJson);
  const pdfTitle = view.headerName || "Resume";
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 52, info: { Title: pdfTitle, Author: "dawn" } });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    if (view.headerName) doc.font("Times-Bold").fontSize(22).fillColor("#111111").text(view.headerName);
    if (view.headerHeadline) doc.moveDown(0.15).font("Times-Roman").fontSize(12).fillColor("#334155").text(view.headerHeadline);
    if (view.contactLine) doc.moveDown(0.35).font("Helvetica").fontSize(8.5).fillColor("#64748b").text(view.contactLine);
    if (view.headerName || view.headerHeadline || view.contactLine) {
      doc.moveDown(0.45).strokeColor("#cbd5e1").moveTo(52, doc.y).lineTo(543, doc.y).stroke();
    }

    const sidebarWidth = 136;
    const columnGap = 20;
    const top = doc.y + 12;
    const sidebar: PdfColumn = { x: 52, y: top, width: sidebarWidth };
    const main: PdfColumn = { x: 52 + sidebarWidth + columnGap, y: top, width: 491 - sidebarWidth - columnGap };

    // Keep the main column's content first in the PDF content stream as well as in the live DOM.
    if (view.summary) {
      drawColumnHeading(doc, main, "Profile");
      drawColumnText(doc, main, view.summary, "Times-Roman", 10, "#1e293b", 4);
    }
    if (view.experience.length) {
      drawColumnHeading(doc, main, "Experience");
      view.experience.forEach((item) => {
        if (item.title) drawColumnText(doc, main, item.title, "Helvetica-Bold", 10, "#0f172a", 2);
        const companyLine = [item.company, item.location].filter(Boolean).join("  ·  ");
        if (companyLine) drawColumnText(doc, main, companyLine, "Helvetica", 9.5, "#475569", 2);
        const range = formatRange(item.startDate, item.endDate, item.current);
        if (range) drawColumnText(doc, main, range, "Helvetica", 8.8, "#64748b", 2);
        item.bullets.forEach((bullet) => drawColumnText(doc, main, "- " + bullet, "Helvetica", 9.5, "#1e293b", 2.5));
        main.y += 5;
      });
    }
    if (view.education.length) {
      drawColumnHeading(doc, main, "Education");
      view.education.forEach((item) => {
        if (item.degree) drawColumnText(doc, main, item.degree, "Helvetica-Bold", 10, "#0f172a", 2);
        const schoolLine = [item.school, item.location].filter(Boolean).join("  ·  ");
        if (schoolLine) drawColumnText(doc, main, schoolLine, "Helvetica", 9.5, "#475569", 2);
        const range = formatRange(item.startDate, item.endDate);
        if (range) drawColumnText(doc, main, range, "Helvetica", 8.8, "#64748b", 2);
        if (item.details) drawColumnText(doc, main, item.details, "Helvetica", 9.5, "#1e293b", 3);
        main.y += 5;
      });
    }
    if (view.projects.length) {
      drawColumnHeading(doc, main, "Projects");
      view.projects.forEach((item) => {
        if (item.name) drawColumnText(doc, main, item.name, "Helvetica-Bold", 10, "#0f172a", 2);
        if (item.link) drawColumnText(doc, main, item.link, "Helvetica", 8.8, "#0f766e", 2);
        if (item.description) drawColumnText(doc, main, item.description, "Helvetica", 9.5, "#1e293b", 2);
        item.bullets.forEach((bullet) => drawColumnText(doc, main, "- " + bullet, "Helvetica", 9.5, "#1e293b", 2.5));
        main.y += 5;
      });
    }

    if (view.skillGroups.length) {
      drawColumnHeading(doc, sidebar, "Skills");
      view.skillGroups.forEach((group) => drawColumnText(doc, sidebar, formatSkillGroupLine(group), "Helvetica", 9.2, "#1e293b", 3));
    }
    if (view.certifications.length) {
      drawColumnHeading(doc, sidebar, "Certifications");
      view.certifications.forEach((item) => drawColumnText(doc, sidebar, "- " + item, "Helvetica", 9.2, "#1e293b", 2.5));
    }
    if (view.languages.length) {
      drawColumnHeading(doc, sidebar, "Languages");
      drawColumnText(doc, sidebar, view.languages.join("  ·  "), "Helvetica", 9.2, "#1e293b", 3);
    }
    if (view.awards.length) {
      drawColumnHeading(doc, sidebar, "Awards");
      view.awards.forEach((item) => drawColumnText(doc, sidebar, "- " + item, "Helvetica", 9.2, "#1e293b", 2.5));
    }
    doc.end();
  });
}

async function renderTwoColumnDocx(input: ResumeExportInput): Promise<Buffer> {
  const view = toDocumentView(input.contentJson);
  const children: Paragraph[] = [];
  if (view.headerName) children.push(new Paragraph({ text: view.headerName, heading: HeadingLevel.TITLE }));
  if (view.headerHeadline) children.push(new Paragraph({ children: [new TextRun({ text: view.headerHeadline, bold: true })] }));
  if (view.contactLine) children.push(new Paragraph({ text: view.contactLine }));
  if (view.summary) children.push(...docxSection("Profile", [new Paragraph({ text: view.summary })]));
  if (view.experience.length) {
    const paragraphs: Paragraph[] = [];
    view.experience.forEach((item) => {
      const heading: TextRun[] = [];
      if (item.title) heading.push(new TextRun({ text: item.title, bold: true }));
      if (item.company) heading.push(new TextRun({ text: (item.title ? "  ·  " : "") + item.company }));
      if (heading.length) paragraphs.push(new Paragraph({ children: heading }));
      const range = formatRange(item.startDate, item.endDate, item.current);
      if (range || item.location) paragraphs.push(new Paragraph({ text: [range, item.location].filter(Boolean).join("  ·  ") }));
      item.bullets.forEach((bullet) => paragraphs.push(docxBullet(bullet)));
    });
    children.push(...docxSection("Experience", paragraphs));
  }
  if (view.education.length) {
    const paragraphs: Paragraph[] = [];
    view.education.forEach((item) => {
      const heading: TextRun[] = [];
      if (item.degree) heading.push(new TextRun({ text: item.degree, bold: true }));
      if (item.school) heading.push(new TextRun({ text: (item.degree ? "  ·  " : "") + item.school }));
      if (heading.length) paragraphs.push(new Paragraph({ children: heading }));
      const range = formatRange(item.startDate, item.endDate);
      if (range || item.location) paragraphs.push(new Paragraph({ text: [range, item.location].filter(Boolean).join("  ·  ") }));
      if (item.details) paragraphs.push(new Paragraph({ text: item.details }));
    });
    children.push(...docxSection("Education", paragraphs));
  }
  if (view.projects.length) {
    const paragraphs: Paragraph[] = [];
    view.projects.forEach((item) => {
      if (item.name) paragraphs.push(new Paragraph({ children: [new TextRun({ text: item.name, bold: true })] }));
      if (item.link) paragraphs.push(new Paragraph({ text: item.link }));
      if (item.description) paragraphs.push(new Paragraph({ text: item.description }));
      item.bullets.forEach((bullet) => paragraphs.push(docxBullet(bullet)));
    });
    children.push(...docxSection("Projects", paragraphs));
  }
  if (view.skillGroups.length) children.push(...docxSection("Skills", view.skillGroups.map((group) => new Paragraph({ text: formatSkillGroupLine(group) }))));
  if (view.certifications.length) children.push(...docxSection("Certifications", view.certifications.map((item) => docxBullet(item))));
  if (view.languages.length) children.push(...docxSection("Languages", view.languages.map((item) => docxBullet(item))));
  if (view.awards.length) children.push(...docxSection("Awards", view.awards.map((item) => docxBullet(item))));
  if (!children.length) children.push(new Paragraph({ text: "" }));
  return Packer.toBuffer(new Document({ sections: [{ children }] }));
}

type ResumeExportTemplate = {
  pdf: (input: ResumeExportInput) => Promise<Buffer>;
  docx: (input: ResumeExportInput) => Promise<Buffer>;
};

export const resumeExportTemplateRegistry: Record<string, ResumeExportTemplate> = {
  classic: { pdf: renderClassicPdf, docx: renderClassicDocx },
  modern: { pdf: renderClassicPdf, docx: renderClassicDocx },
  editorial: { pdf: renderClassicPdf, docx: renderClassicDocx },
  "two-column": { pdf: renderTwoColumnPdf, docx: renderTwoColumnDocx }
};

function exportTemplateFor(templateKey: string) {
  return resumeExportTemplateRegistry[templateKey] ?? resumeExportTemplateRegistry.classic;
}

export function renderPdf(input: ResumeExportInput) {
  return exportTemplateFor(input.templateKey).pdf(input);
}

export function renderDocx(input: ResumeExportInput) {
  return exportTemplateFor(input.templateKey).docx(input);
}
