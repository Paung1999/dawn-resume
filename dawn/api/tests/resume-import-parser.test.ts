import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseResumeForBuilder } from "../src/modules/resumeImport/parser";
import { resumeContentSchema } from "../src/modules/resumeBuilder/schema";

const sampleResume = readFileSync(join(__dirname, "fixtures", "sample-resume.txt"), "utf8");

const accountantResume = `Mya Thandar
Senior Accountant
+95 9 123 456 789 | mya.thandar@example.com | Yangon, Myanmar
linkedin.com/in/mya-thandar

PROFESSIONAL SUMMARY
Chartered accountant with 7 years of experience in month-end close,
audit preparation and IFRS reporting.

WORK EXPERIENCE
Senior Accountant
Golden Lotus Trading Co., Ltd. | Yangon
Jan 2021 – Present
• Reconciled 40 bank accounts each month with zero errors.
• Reduced month-end close from 8 to 5 days by automating
  journal templates in Excel.
Accountant | Acme Ltd | 03/2017 - 12/2020
• Prepared monthly payroll for 250 employees.
• Responsible for accounts payable and vendor reconciliations.

EDUCATION
Bachelor of Commerce in Accounting
Yangon University of Economics, 2016
GPA: 3.8
ACCA Qualification — Association of Chartered Certified Accountants
2017 - 2019

SKILLS
Accounting: IFRS, GAAP, Accounts Payable, Bank Reconciliation
Software: Excel, QuickBooks, Xero
Strong communication

CERTIFICATIONS
Certified Public Accountant — AICPA (2021)

LANGUAGES
Burmese (Native), English (Fluent), Japanese`;

describe("uploaded resume import parser", () => {
  it("reads contact details from the lines above the first heading", () => {
    const { contact } = parseResumeForBuilder(accountantResume).content;

    expect(contact).toEqual({
      name: "Mya Thandar",
      headline: "Senior Accountant",
      location: "Yangon, Myanmar",
      phone: "+95 9 123 456 789",
      email: "mya.thandar@example.com",
      links: [{ label: "LinkedIn", url: "https://linkedin.com/in/mya-thandar" }]
    });
  });

  it("splits experience into separate jobs with dates and bullets", () => {
    const { experience } = parseResumeForBuilder(accountantResume).content;

    expect(experience).toHaveLength(2);
    expect(experience[0]).toMatchObject({
      title: "Senior Accountant",
      employer: "Golden Lotus Trading Co., Ltd.",
      location: "Yangon",
      startDate: "Jan 2021",
      current: true
    });
    expect(experience[0].endDate).toBeUndefined();
    expect(experience[1]).toMatchObject({ title: "Accountant", employer: "Acme Ltd", startDate: "03/2017", endDate: "12/2020" });
  });

  it("joins bullet lines that a PDF wrapped onto the next line", () => {
    const { experience } = parseResumeForBuilder(accountantResume).content;

    expect(experience[0].bullets).toEqual([
      "Reconciled 40 bank accounts each month with zero errors.",
      "Reduced month-end close from 8 to 5 days by automating journal templates in Excel."
    ]);
  });

  it("reads degrees, schools, fields of study, and details", () => {
    const { education } = parseResumeForBuilder(accountantResume).content;

    expect(education).toHaveLength(2);
    expect(education[0]).toMatchObject({
      degree: "Bachelor of Commerce",
      fieldOfStudy: "Accounting",
      institution: "Yangon University of Economics",
      endDate: "2016",
      details: "GPA: 3.8"
    });
    expect(education[1]).toMatchObject({
      degree: "ACCA Qualification",
      institution: "Association of Chartered Certified Accountants",
      startDate: "2017",
      endDate: "2019"
    });
  });

  it("keeps labelled skill groups and puts the rest in one group", () => {
    const { skills } = parseResumeForBuilder(accountantResume).content;

    expect(skills.map((group) => [group.category, group.items])).toEqual([
      ["Accounting", ["IFRS", "GAAP", "Accounts Payable", "Bank Reconciliation"]],
      ["Software", ["Excel", "QuickBooks", "Xero"]],
      ["Other skills", ["Strong communication"]]
    ]);
  });

  it("reads certifications and language levels, and warns about guessed levels", () => {
    const result = parseResumeForBuilder(accountantResume);

    expect(result.content.certifications).toEqual([
      { id: "cert-1", name: "Certified Public Accountant", issuer: "AICPA", issueDate: "2021" }
    ]);
    expect(result.content.languages.map((entry) => [entry.language, entry.proficiency])).toEqual([
      ["Burmese", "native"], ["English", "fluent"], ["Japanese", "basic"]
    ]);
    expect(result.warnings.join(" ")).toContain("set to Basic");
  });

  it("reads the sample resume", () => {
    const { content } = parseResumeForBuilder(sampleResume);

    expect(content.contact).toMatchObject({ name: "Dawn Demo User", email: "demo@dawn.local", location: "Remote" });
    expect(content.summary).toBe("Product-minded engineer building reliable TypeScript and React systems.");
    expect(content.experience[0]).toMatchObject({ title: "Senior Product Engineer", employer: "Northstar Labs" });
    expect(content.experience[0].bullets).toHaveLength(2);
    expect(content.education[0]).toMatchObject({ degree: "B.S.", fieldOfStudy: "Computer Science", institution: "Example University" });
    expect(content.skills[0].items).toContain("Node.js");
  });

  it("does not turn words like Node.js in a headline into links", () => {
    const { contact } = parseResumeForBuilder("Jane Doe\nTypeScript and Node.js developer\njane@example.com\n\nSKILLS\nTypeScript").content;

    expect(contact.headline).toBe("TypeScript and Node.js developer");
    expect(contact.links).toBeUndefined();
  });

  it("lists text it cannot place instead of dropping it", () => {
    const result = parseResumeForBuilder("Jane Doe\njane@example.com\nI did accounting at a firm for years.\nI like spreadsheets.");

    expect(result.content.contact).toMatchObject({ name: "Jane Doe", email: "jane@example.com" });
    expect(result.unplaced).toEqual(["I did accounting at a firm for years.", "I like spreadsheets."]);
    expect(result.warnings.join(" ")).toContain("did not find section headings");
  });

  it("shortens text that is longer than the Builder allows and says so", () => {
    const longBullet = "Reconciled accounts ".repeat(80).trim() + ".";
    const result = parseResumeForBuilder(`Jane Doe\n\nEXPERIENCE\nAccountant | Acme Ltd | 2019 - 2021\n• ${longBullet}`);

    expect(result.content.experience[0].bullets?.[0].length).toBeLessThanOrEqual(1200);
    expect(result.warnings.join(" ")).toContain("shortened");
  });

  it("always returns content the Builder accepts", () => {
    for (const text of [sampleResume, accountantResume, "x", "EXPERIENCE\n• orphan bullet"]) {
      expect(() => resumeContentSchema.parse(parseResumeForBuilder(text).content)).not.toThrow();
    }
  });
});
