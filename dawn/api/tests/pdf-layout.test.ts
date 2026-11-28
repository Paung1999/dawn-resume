import { describe, expect, it } from "vitest";
import { layoutPageText, renderPageInReadingOrder, type PdfTextItem } from "../src/services/resumeFile/pdfLayout";

const PAGE = { left: 0, right: 595 };

/** A text item; its width is estimated from its length unless given. */
function item(text: string, x: number, y: number, options: Partial<PdfTextItem> = {}): PdfTextItem {
  const size = options.size ?? 11;
  return { text, x, y, size, font: "Regular", width: text.length * size * 0.5, ...options };
}

const lines = (items: PdfTextItem[]) => layoutPageText(items, PAGE).split("\n");

describe("PDF reading order", () => {
  it("reads top to bottom even when the file draws the name last", () => {
    // Drawing order seen in a real upload: a heading first, the name and contact line last.
    expect(lines([
      item("PROJECTS", 35, 446, { size: 14, font: "Bold" }),
      item("Built two full-stack apps.", 42, 676),
      item("PROFILE", 35, 707, { size: 14, font: "Bold" }),
      item("jane@example.com | +95 9 777 772 336", 150, 745),
      item("Jane Doe", 150, 798, { size: 28, font: "Bold" })
    ])).toEqual(["Jane Doe", "jane@example.com | +95 9 777 772 336", "PROFILE", "Built two full-stack apps.", "PROJECTS"]);
  });

  it("keeps a label on its value's line when it sits a little lower, and joins the value's wrapped line", () => {
    expect(lines([
      item(":: PostgreSQL, Prisma ORM", 100, 526.3, { width: 134 }),
      item(":: Git, GitHub, AI coding assistants (LLM-assisted scaffolding and debugging, with manual code", 100, 504.6, { width: 450 }),
      item("review and testing)", 110.8, 482.8, { width: 100 }),
      item("Database", 42, 520.7, { size: 12, font: "Bold", width: 47 }),
      item("Tools", 42, 496.7, { size: 12, font: "Bold", width: 27 })
    ])).toEqual([
      "Database :: PostgreSQL, Prisma ORM",
      "Tools   :: Git, GitHub, AI coding assistants (LLM-assisted scaffolding and debugging, with manual code review and testing)"
    ]);
  });

  it("reads a sidebar before the main column", () => {
    const sidebar = ["CONTACT", "Bangkok, Thailand", "+66 94 257 6384", "jane@example.com", "EDUCATION", "Example University", "LANGUAGES", "English"];
    const main = ["CAREER OBJECTIVE", "Electrical engineer.", "WORK EXPERIENCE", "Service Engineer", "Burco Marine Co., Ltd", "Provided overhaul services.", "Diagnosed faults.", "Prepared reports."];
    const items = [
      ...main.map((text, index) => item(text, 240, 703 - index * 17, { size: 10 })),
      ...sidebar.map((text, index) => item(text, 30, 700 - index * 15, { size: 10 }))
    ];

    expect(lines(items)).toEqual([...sidebar, ...main]);
  });

  it("keeps right-aligned dates on their job's line", () => {
    const items = Array.from({ length: 6 }, (_, index) => [
      item(`Job ${index + 1}, Company ${index + 1}`, 40, 700 - index * 40, { font: "Bold", width: 150 }),
      item("Jan 2020 – Present", 470, 700 - index * 40, { width: 80 }),
      item(`Did task ${index + 1}.`, 52, 685 - index * 40, { width: 400 })
    ]).flat();

    const text = lines(items);
    expect(text[0]).toBe("Job 1, Company 1   Jan 2020 – Present");
    expect(text[1]).toBe("Did task 1.");
    expect(text).toHaveLength(12);
  });

  it("joins lines that wrapped at the margin and keeps separate bullets apart", () => {
    expect(lines([
      item("Implemented cart and checkout with stock checks to prevent orders for out-of-", 50, 700, { width: 495 }),
      item("stock books.", 50, 685, { width: 60 }),
      item("Added role-based access control so admins can create, edit, and delete books from the", 50, 663, { width: 490 }),
      item("dashboard.", 50, 648, { width: 50 }),
      item("Explain a work product or process you managed and the outcome supported by your records.", 50, 626, { width: 495 }),
      item("Summarize a change made in this role.", 50, 611, { width: 200 })
    ])).toEqual([
      "Implemented cart and checkout with stock checks to prevent orders for out-of-stock books.",
      "Added role-based access control so admins can create, edit, and delete books from the dashboard.",
      "Explain a work product or process you managed and the outcome supported by your records.",
      "Summarize a change made in this role."
    ]);
  });

  it("joins letters that a template spread out, and turns symbol-font bullets into •", () => {
    expect(lines([
      item("K y a w   Z a y   Y a", 18, 773, { size: 28 }),
      item(" Ensured equipment was serviced.", 30, 700)
    ])).toEqual(["Kyaw Zay Ya", "• Ensured equipment was serviced."]);
  });

  it("renders a pdf-parse page from its text items", async () => {
    const page = {
      view: [0, 0, 595, 842],
      getTextContent: async () => ({
        items: [
          { str: "SKILLS", transform: [12, 0, 0, 12, 40, 600], width: 40, fontName: "Bold" },
          { str: "Jane Doe", transform: [24, 0, 0, 24, 40, 780], width: 100, fontName: "Bold" }
        ]
      })
    };

    await expect(renderPageInReadingOrder(page)).resolves.toBe("Jane Doe\nSKILLS");
  });
});
