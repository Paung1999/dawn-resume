import { expect, test, type APIRequestContext } from "@playwright/test";

const apiUrl = (process.env.E2E_API_URL ?? "http://127.0.0.1:4000").replace(/\/$/, "");
const email = process.env.E2E_EMAIL ?? "demo@dawn.local";
const password = process.env.E2E_PASSWORD ?? "DemoPass123!";

type SampleKind = "empty" | "dense" | "multi-page";

function sampleContent(kind: SampleKind) {
  const empty = {
    contact: { name: "Jordan Lee", headline: "Product Designer", email: "jordan.lee@example.test", phone: "+1 555 010 2020" },
    summary: "",
    experience: [] as Array<{ id: string; title: string; employer: string; startDate: string; endDate: string; bullets: string[] }>,
    education: [] as Array<{ id: string; degree: string; institution: string; endDate: string }>,
    skills: [] as Array<{ id: string; category: string; items: string[] }>,
    projects: [] as Array<{ id: string; name: string; description: string }>,
    certifications: [] as Array<{ id: string; name: string; issuer: string }>,
    awards: [] as Array<{ id: string; name: string; issuer: string }>,
    languages: [] as Array<{ id: string; name: string; proficiency: string }>,
    customSections: [] as Array<{ id: string; title: string; items: string[] }>
  };
  if (kind === "empty") return empty;

  const roles = kind === "dense" ? 7 : 25;
  const bulletCount = kind === "dense" ? 3 : 4;
  const bullet = "Improved a cross-team workflow by documenting decisions, coordinating handoffs, and resolving recurring delivery issues with clear follow-up.";
  return {
    ...empty,
    summary: "Product and operations leader focused on clear processes, reliable delivery, and measurable improvements across multidisciplinary teams.",
    experience: Array.from({ length: roles }, (_, index) => ({
      id: `${kind}-role-${index + 1}`,
      title: `Product Operations Manager ${index + 1}`,
      employer: `Example Organization ${index + 1}`,
      startDate: "2020",
      endDate: "2024",
      bullets: Array.from({ length: bulletCount }, (_unused, bulletIndex) => `${bullet} ${bulletIndex + 1}`)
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
    languages: [{ id: `${kind}-language-1`, name: "English", proficiency: "Native" }]
  };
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
  for (const id of createdResumeIds.splice(0)) await api.delete(`/v1/resumes/${id}`, { headers: authHeaders() });
});

test.afterAll(async () => { await api?.dispose(); });

for (const kind of ["empty", "dense", "multi-page"] as const) {
  test(`scores the ${kind} builder resume through Resume Checker signals`, async () => {
    const created = await api.post("/v1/resumes", {
      headers: authHeaders(),
      data: { name: `Health fixture ${kind}`, content: sampleContent(kind) }
    });
    expect(created.ok()).toBeTruthy();
    const { resume } = await created.json() as { resume: { id: string } };
    createdResumeIds.push(resume.id);

    const response = await api.get(`/v1/resumes/${resume.id}/health`, { headers: authHeaders() });
    expect(response.ok()).toBeTruthy();
    const health = await response.json() as { overallScore: number; grade: string; reviewState: string; aiReviewUnavailable: boolean };
    expect(health.overallScore).toBeGreaterThanOrEqual(0);
    expect(health.overallScore).toBeLessThanOrEqual(100);
    expect(health.reviewState).toBe("not-checked");
    expect(health.aiReviewUnavailable).toBe(false);
    console.log(`builder health ${kind}: ${health.overallScore}/100 (${health.grade})`);
  });
}

test("caches the explicit AI review and marks it stale after content changes", async () => {
  const created = await api.post("/v1/resumes", {
    headers: authHeaders(),
    data: { name: "Health cache fixture", content: sampleContent("empty") }
  });
  expect(created.ok()).toBeTruthy();
  const { resume } = await created.json() as { resume: { id: string } };
  createdResumeIds.push(resume.id);

  const firstReviewResponse = await api.post(`/v1/resumes/${resume.id}/health/review`, { headers: authHeaders() });
  expect(firstReviewResponse.ok()).toBeTruthy();
  const firstReview = await firstReviewResponse.json() as { reviewState: string; cached: boolean; contentHash: string };
  expect(firstReview.reviewState).toBe("current");
  expect(firstReview.cached).toBe(false);

  const cacheHitResponse = await api.post(`/v1/resumes/${resume.id}/health/review`, { headers: authHeaders() });
  expect(cacheHitResponse.ok()).toBeTruthy();
  const cacheHit = await cacheHitResponse.json() as { reviewState: string; cached: boolean; contentHash: string };
  expect(cacheHit.reviewState).toBe("current");
  expect(cacheHit.cached).toBe(true);
  expect(cacheHit.contentHash).toBe(firstReview.contentHash);

  const update = await api.patch(`/v1/resumes/${resume.id}`, {
    headers: authHeaders(),
    data: { content: { summary: "Product designer focused on accessible systems and reliable delivery." } }
  });
  expect(update.ok()).toBeTruthy();
  const staleResponse = await api.get(`/v1/resumes/${resume.id}/health`, { headers: authHeaders() });
  expect(staleResponse.ok()).toBeTruthy();
  const stale = await staleResponse.json() as { reviewState: string; contentHash: string };
  expect(stale.reviewState).toBe("stale");
  expect(stale.contentHash).not.toBe(firstReview.contentHash);
});
