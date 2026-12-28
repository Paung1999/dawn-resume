import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import pdfParse from "pdf-parse";

// Same host name as the web app uses, or the browser would not send it the sign-in cookie.
const apiUrl = (process.env.E2E_API_URL ?? "http://localhost:4000").replace(/\/$/, "");
const email = process.env.E2E_EMAIL ?? "demo@dawn.local";
const password = process.env.E2E_PASSWORD ?? "DemoPass123!";

type BuilderContentInput = {
  contact: { name: string; headline?: string; email?: string };
  summary?: string;
  experience: Array<{ id: string; title?: string; employer?: string; startDate?: string; endDate?: string; bullets?: string[] }>;
  education: Array<{ id: string; degree?: string; institution?: string; endDate?: string }>;
  skills: Array<{ id: string; category: string; items: string[] }>;
  projects: Array<{ id: string; name?: string; role?: string; url?: string; startDate?: string; endDate?: string; technologies?: string[]; bullets?: string[]; description?: string }>;
  certifications: Array<{ id: string; name?: string; issuer?: string; issueDate?: string; expiryDate?: string; credentialId?: string; url?: string }>;
  awards: Array<{ id: string; title?: string; issuer?: string; date?: string; description?: string; name?: string }>;
  languages: Array<{ id: string; name: string; proficiency?: string }>;
  customSections: Array<{ id: string; title: string; items: string[] }>;
};

function sampleContent(kind: "empty" | "dense" | "multi-page", withExperienceDates = false): BuilderContentInput {
  const empty: BuilderContentInput = {
    contact: { name: "Jordan Lee", headline: "Product Designer", email: "jordan.lee@example.test" },
    summary: "", experience: [], education: [], skills: [], projects: [],
    certifications: [], awards: [], languages: [], customSections: []
  };
  if (kind === "empty") return empty;

  const numberOfRoles = kind === "dense" ? 7 : 25;
  const bulletsPerRole = kind === "dense" ? 3 : 4;
  const bullet = "Improved a cross-team workflow by documenting decisions, coordinating handoffs, and resolving recurring delivery issues with clear follow-up.";
  return {
    ...empty,
    summary: "Product and operations leader focused on clear processes, reliable delivery, and measurable improvements across multidisciplinary teams.",
    experience: Array.from({ length: numberOfRoles }, (_, index) => ({
      id: `${kind}-role-${index + 1}`,
      title: index === 0 ? "Senior Product Operations Manager" : `Product Operations Manager ${index + 1}`,
      employer: `Example Organization ${index + 1}`,
      ...(withExperienceDates ? { startDate: "2020", endDate: "2024" } : {}),
      bullets: Array.from({ length: bulletsPerRole }, (_unused, bulletIndex) => `${bullet} ${bulletIndex + 1}`)
    })),
    education: [
      { id: `${kind}-education-1`, degree: "M.S. Information Systems", institution: "North Coast University", endDate: "2018" },
      { id: `${kind}-education-2`, degree: "B.A. Communications", institution: "Central College", endDate: "2015" }
    ],
    skills: [
      { id: `${kind}-skills-1`, category: "Operations", items: ["Program management", "Process design", "Risk management", "Change management"] },
      { id: `${kind}-skills-2`, category: "Tools", items: ["Excel", "Jira", "Figma", "SQL"] }
    ],
    projects: [{ id: `${kind}-project-1`, name: "Workflow modernization", description: "Standardized intake and reporting for cross-functional initiatives." }],
    certifications: [{ id: `${kind}-cert-1`, name: "Project Management Professional", issuer: "PMI" }],
    awards: [],
    languages: [{ id: `${kind}-language-1`, name: "English", proficiency: "Native" }],
    customSections: []
  };
}

function pdfPageCount(pdf: Buffer) {
  return [...pdf.toString("latin1").matchAll(/\/Type\s*\/Page\b/g)].length;
}

/** How far page two's text starts from the page's top and left edges, in PDF points. */
async function pdfPageTwoOffsets(pdf: Buffer) {
  let offsets: { top: number; left: number } | undefined;
  await pdfParse(pdf, {
    pagerender: async (pageData) => {
      if (pageData.pageIndex === 1) {
        const text = await pageData.getTextContent();
        const positions = text.items
          .filter((item: { str?: string; transform?: number[] }) => item.str?.trim() && item.transform)
          .map((item: { transform: number[] }) => ({ x: item.transform[4], y: item.transform[5] }));
        if (positions.length) {
          offsets = {
            top: pageData.view[3] - Math.max(...positions.map((position) => position.y)),
            left: Math.min(...positions.map((position) => position.x)) - pageData.view[0]
          };
        }
      }
      return "";
    }
  });
  return offsets;
}

let api: APIRequestContext;
let accessToken: string;
const createdResumeIds: string[] = [];
const authHeaders = () => ({ authorization: `Bearer ${accessToken}` });

test.beforeAll(async ({ playwright }) => {
  api = await playwright.request.newContext({ baseURL: apiUrl });
  const login = await api.post("/v1/auth/login", { data: { email, password } });
  expect(login.ok(), `Test account ${email} must exist and be active`).toBeTruthy();
  accessToken = (await login.json()).accessToken as string;
});

test.afterEach(async () => {
  for (const id of createdResumeIds.splice(0)) {
    await api.delete(`/v1/resumes/${id}`, { headers: authHeaders() });
  }
});

test.afterAll(async () => { await api?.dispose(); });

const samples: Array<{ name: "empty" | "dense" | "multi-page"; pageCount: number }> = [
  { name: "empty", pageCount: 1 },
  { name: "dense", pageCount: 2 },
  { name: "multi-page", pageCount: 6 }
];

// Page counts for the empty, dense, and multi-page samples at the default (Normal, 10.5 pt) font size.
const templateCases = [
  { key: "classic", label: "Classic (legacy)", pages: [1, 2, 7] },
  { key: "ledger_finance", label: "Ledger", pages: [1, 2, 7] },
  { key: "modern_left_date", label: "Modern", pages: [1, 2, 7] },
  { key: "compact_onepage", label: "Compact", pages: [1, 2, 6] }
] as const;

for (const template of templateCases) {
  for (const [sampleIndex, sample] of samples.entries()) {
    const expectedPages = template.pages[sampleIndex];
    test(`exports ${template.label} ${sample.name} resume to ${expectedPages} A4 page(s)`, async ({ page }) => {
    const create = await api.post("/v1/resumes", {
      headers: authHeaders(),
      data: { name: `PDF fixture ${template.key} ${sample.name}`, content: sampleContent(sample.name, true), layout: { templateKey: template.key } }
    });
    expect(create.ok()).toBeTruthy();
    const { resume } = await create.json() as { resume: { id: string } };
    createdResumeIds.push(resume.id);

    const exported = await api.post(`/v1/resumes/${resume.id}/export/pdf`, { headers: authHeaders() });
    expect(exported.ok()).toBeTruthy();
    expect(exported.headers()["content-type"]).toContain("application/pdf");
    const pdfBuffer = Buffer.from(await exported.body());
    expect(pdfBuffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(pdfPageCount(pdfBuffer)).toBe(expectedPages);

    const tokenResponse = await api.post(`/v1/resumes/${resume.id}/print-token`, { headers: authHeaders() });
    expect(tokenResponse.ok()).toBeTruthy();
    const { token } = await tokenResponse.json() as { token: string };
    const tokenlessData = await api.get(`/v1/resumes/${resume.id}/print-data`);
    expect(tokenlessData.status()).toBe(401);
    const mismatchedData = await api.get(`/v1/resumes/not-the-same-resume/print-data?token=${encodeURIComponent(token)}`);
    expect(mismatchedData.status()).toBe(401);
    const printUrl = `/print/resume/${resume.id}?token=${encodeURIComponent(token)}`;
    await page.goto(printUrl, { waitUntil: "networkidle" });
    const paper = page.locator(".builder-paper");
    await expect(paper).toBeVisible();
      await expect(paper).toHaveScreenshot(`${template.key}-${sample.name}.png`, {
      animations: "disabled",
      caret: "hide",
      scale: "css"
    });
    });
  }
}

/** A small JPEG drawn in the test browser: the same kind of square JPEG the Builder uploads. */
async function drawTestPhoto(page: Page) {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#c7d2fe";
    context.fillRect(0, 0, 256, 256);
    context.fillStyle = "#1e3a8a";
    context.beginPath();
    context.ellipse(128, 262, 100, 90, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#f2c9a0";
    context.beginPath();
    context.arc(128, 108, 50, 0, Math.PI * 2);
    context.fill();
    return canvas.toDataURL("image/jpeg", 0.85);
  });
  return Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
}

function pdfImageCount(pdf: Buffer) {
  return [...pdf.toString("latin1").matchAll(/\/Subtype\s*\/Image\b/g)].length;
}

const photoTemplateCases = [
  { key: "sidebar", label: "Sidebar", showsPhoto: true },
  { key: "bold_header", label: "Bold Header", showsPhoto: true },
  { key: "portrait", label: "Portrait", showsPhoto: true },
  { key: "horizon", label: "Horizon", showsPhoto: true },
  { key: "studio", label: "Studio", showsPhoto: true },
  { key: "clarity", label: "Clarity", showsPhoto: false },
  { key: "spotlight", label: "Spotlight", showsPhoto: false },
  { key: "harbor", label: "Harbor", showsPhoto: true },
  { key: "scholar", label: "Scholar", showsPhoto: false },
  { key: "engineer", label: "Engineer", showsPhoto: false },
  { key: "marker", label: "Marker", showsPhoto: false },
  { key: "broadsheet", label: "Broadsheet", showsPhoto: false },
  { key: "salon", label: "Salon", showsPhoto: true },
  { key: "frame", label: "Frame", showsPhoto: true }
] as const;

for (const template of photoTemplateCases) {
  test(`exports ${template.label} with a profile photo ${template.showsPhoto ? "in the PDF" : "left out"}`, async ({ page }) => {
    const create = await api.post("/v1/resumes", {
      headers: authHeaders(),
      data: { name: `PDF photo fixture ${template.key}`, content: sampleContent("dense", true), layout: { templateKey: template.key } }
    });
    expect(create.ok()).toBeTruthy();
    const { resume } = await create.json() as { resume: { id: string } };
    createdResumeIds.push(resume.id);

    const upload = await api.put(`/v1/resumes/${resume.id}/photo`, {
      headers: authHeaders(),
      multipart: { photo: { name: "photo.jpg", mimeType: "image/jpeg", buffer: await drawTestPhoto(page) } }
    });
    expect(upload.ok()).toBeTruthy();

    const exported = await api.post(`/v1/resumes/${resume.id}/export/pdf`, { headers: authHeaders() });
    expect(exported.ok()).toBeTruthy();
    const pdfBuffer = Buffer.from(await exported.body());
    expect(pdfBuffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(pdfImageCount(pdfBuffer)).toBe(template.showsPhoto ? 1 : 0);

    const tokenResponse = await api.post(`/v1/resumes/${resume.id}/print-token`, { headers: authHeaders() });
    const { token } = await tokenResponse.json() as { token: string };
    await page.goto(`/print/resume/${resume.id}?token=${encodeURIComponent(token)}`, { waitUntil: "networkidle" });
    const paper = page.locator(".builder-paper");
    await expect(paper).toBeVisible();
    await expect(paper.locator("img.resume-photo")).toHaveCount(template.showsPhoto ? 1 : 0);
    await expect(paper).toHaveScreenshot(`${template.key}-photo.png`, { animations: "disabled", caret: "hide", scale: "css" });
  });
}

test("margin sliders update PDF margins and the preview guide matches exported page counts", async ({ page }) => {
  const createResume = async (name: string, kind: "empty" | "dense" | "multi-page") => {
    const response = await api.post("/v1/resumes", {
      headers: authHeaders(),
      data: { name, content: sampleContent(kind, true), layout: { templateKey: "classic" } }
    });
    expect(response.ok()).toBeTruthy();
    const { resume } = await response.json() as { resume: { id: string } };
    createdResumeIds.push(resume.id);
    return resume.id;
  };

  await page.setViewportSize({ width: 1500, height: 1200 });
  // Sign the browser in the way the web app does: the API sets its refresh cookie, and the app restores the session
  // from it. (The app no longer reads an access token from localStorage.) page.request shares the page's cookies.
  const browserLogin = await page.request.post(`${apiUrl}/v1/auth/login`, { headers: { "x-auth-transport": "cookie" }, data: { email, password } });
  expect(browserLogin.ok(), "browser sign-in").toBeTruthy();

  const marginResumeId = await createResume("PDF margin control fixture", "multi-page");
  await page.goto(`/app/resumes/${marginResumeId}/build/finalize`, { waitUntil: "networkidle" });
  await page.getByText("Margins and spacing").click();

  const topBottomSlider = page.getByRole("slider", { name: "Top and bottom margins" });
  const leftRightSlider = page.getByRole("slider", { name: "Side margins" });
  const setSliderValue = async (slider: typeof topBottomSlider, target: number) => {
    const current = Number(await slider.getAttribute("aria-valuenow"));
    await slider.focus();
    const key = target < current ? "ArrowLeft" : "ArrowRight";
    for (let step = 0; step < Math.abs(target - current); step += 1) await slider.press(key);
    await expect(slider).toHaveAttribute("aria-valuenow", String(target));
  };
  const savedMargins = async () => {
    const response = await api.get(`/v1/resumes/${marginResumeId}`, { headers: authHeaders() });
    const { resume } = await response.json() as { resume: { layout: { pageMargin: { top: number; bottom: number; left: number; right: number } } } };
    return resume.layout.pageMargin;
  };
  const exportMarginResume = async () => {
    const response = await api.post(`/v1/resumes/${marginResumeId}/export/pdf`, { headers: authHeaders() });
    expect(response.ok()).toBeTruthy();
    return Buffer.from(await response.body());
  };

  await setSliderValue(topBottomSlider, 12);
  await setSliderValue(leftRightSlider, 12);
  await expect.poll(savedMargins).toMatchObject({ top: 12, bottom: 12, left: 12, right: 12 });
  const twelveMmPdf = await exportMarginResume();
  const twelveMmPageCount = pdfPageCount(twelveMmPdf);
  const twelveMmPageTwo = await pdfPageTwoOffsets(twelveMmPdf);

  await setSliderValue(topBottomSlider, 24);
  await setSliderValue(leftRightSlider, 24);
  await expect.poll(savedMargins).toMatchObject({ top: 24, bottom: 24, left: 24, right: 24 });
  const twentyFourMmPdf = await exportMarginResume();
  const twentyFourMmPageCount = pdfPageCount(twentyFourMmPdf);
  const twentyFourMmPageTwo = await pdfPageTwoOffsets(twentyFourMmPdf);

  // Both margins move the text by exactly the 12 mm difference. Whether that adds a page depends on how full the
  // last page was, so the page count is only checked not to drop.
  const twelveMmInPoints = 24 * 72 / 25.4 - 12 * 72 / 25.4;
  expect(twelveMmPageTwo).toBeDefined();
  expect(twentyFourMmPageTwo).toBeDefined();
  expect(twentyFourMmPageTwo!.top - twelveMmPageTwo!.top).toBeCloseTo(twelveMmInPoints, 0);
  expect(twentyFourMmPageTwo!.left - twelveMmPageTwo!.left).toBeCloseTo(twelveMmInPoints, 0);
  expect(twentyFourMmPageCount).toBeGreaterThanOrEqual(twelveMmPageCount);

  for (const kind of ["empty", "dense", "multi-page"] as const) {
    const resumeId = await createResume(`PDF guide fixture ${kind}`, kind);
    await page.goto(`/app/resumes/${resumeId}/build/finalize`, { waitUntil: "networkidle" });
    const guide = page.locator("#resume-preview [data-preview-page-count]");
    await expect(guide).toBeVisible();
    await expect.poll(async () => Number(await guide.getAttribute("data-preview-page-count"))).toBeGreaterThan(0);
    const previewCount = Number(await guide.getAttribute("data-preview-page-count"));
    const response = await api.post(`/v1/resumes/${resumeId}/export/pdf`, { headers: authHeaders() });
    expect(response.ok()).toBeTruthy();
    expect(previewCount, `${kind} preview guide page count`).toBe(pdfPageCount(Buffer.from(await response.body())));
  }
});

