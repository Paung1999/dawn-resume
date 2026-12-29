import type {
  CoverLetter,
  CoverLetterDraft,
  CoverLetterSender,
  ApplicationEvent,
  ApplicationUpdate,
  UserPreferences,
  BuilderImportPreview,
  TailorSuggestions,
  Analysis,
  AuthResponse,
  JobDescription,
  Resume,
  ResumeFile,
  ResumePreview,
  ResumeCheck,
  ResumeCheckStatusResponse,
  ResumeSummary,
  User,
  BuilderContent,
  BuilderLayout,
  BuilderPreview,
  BuilderResume,
  BuilderSkillSuggestions,
  BuilderSpellcheckResponse,
  BuilderResumeIssue,
  BuilderSummarySuggestions,
  BuilderExperienceSuggestions,
  BuilderVersion,
  BuilderResumeHealth
} from "./types";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
const ACCESS_KEY = "dawn.accessToken";
const REFRESH_KEY = "dawn.refreshToken";
let refreshPromise: Promise<boolean> | null = null;
let accessTokenInMemory: string | null = null;

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

function getAccessToken() {
  return accessTokenInMemory;
}

function setAccessToken(accessToken: string) {
  accessTokenInMemory = accessToken;
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

export function clearTokens() {
  accessTokenInMemory = null;
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

async function getCsrfToken(): Promise<string> {
  const response = await fetch(API_URL + "/v1/auth/csrf", { credentials: "include" });
  const data = await response.json() as { csrfToken?: string; error?: { code?: string; message?: string } };
  if (!response.ok || !data.csrfToken) {
    throw new ApiError(
      response.status,
      data.error?.code || "CSRF_TOKEN_FAILED",
      data.error?.message || "A security token could not be obtained."
    );
  }
  return data.csrfToken;
}

function refreshAccessToken(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;

  const legacyRefreshToken = localStorage.getItem(REFRESH_KEY);

  const inFlight = (async () => {
    const sendRefresh = async (refreshToken?: string) => {
      const csrfToken = await getCsrfToken();
      return fetch(API_URL + "/v1/auth/refresh", {
        method: "POST",
        credentials: "include",
        headers: {
          "content-type": "application/json",
          "x-auth-transport": "cookie",
          "x-csrf-token": csrfToken
        },
        body: JSON.stringify(refreshToken ? { refreshToken } : {})
      });
    };

    let response = await sendRefresh();
    if (!response.ok && response.status === 401 && legacyRefreshToken) {
      response = await sendRefresh(legacyRefreshToken);
    }
    if (!response.ok) {
      clearTokens();
      return false;
    }

    const data = await response.json() as { accessToken: string };
    setAccessToken(data.accessToken);
    return true;
  })();

  refreshPromise = inFlight;
  const resetRefreshPromise = () => {
    if (refreshPromise === inFlight) refreshPromise = null;
  };
  void inFlight.then(resetRefreshPromise, resetRefreshPromise);

  return inFlight;
}

const SESSION_ENDPOINT = /^\/v1\/auth\/(login|register|refresh|logout|csrf)\b/;

async function request<T>(
  path: string,
  options: RequestInit = {},
  retry = true
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  const token = getAccessToken();
  if (token) headers.set("authorization", "Bearer " + token);

  const response = await fetch(API_URL + path, { ...options, credentials: "include", headers });
  // Refresh an expired session and retry once, except for the sign-in and session endpoints themselves.
  if (response.status === 401 && retry && !SESSION_ENDPOINT.test(path)) {
    if (await refreshAccessToken()) return request<T>(path, options, false);
  }

  const text = await response.text();
  let data: { error?: { code?: string; message?: string } } | undefined;
  try {
    data = text ? JSON.parse(text) as { error?: { code?: string; message?: string } } : undefined;
  } catch {
    data = undefined;
  }
  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.error?.code || "REQUEST_FAILED",
      data?.error?.message || "The request could not be completed."
    );
  }

  return (data as T) ?? (undefined as T);
}

async function requestBlob(path: string, options: RequestInit = {}, retry = true): Promise<Blob> {
  const headers = new Headers(options.headers);
  const token = getAccessToken();
  if (token) headers.set("authorization", "Bearer " + token);

  const response = await fetch(API_URL + path, { ...options, credentials: "include", headers });
  // Refresh an expired session and retry once, except for the sign-in and session endpoints themselves.
  if (response.status === 401 && retry && !SESSION_ENDPOINT.test(path)) {
    if (await refreshAccessToken()) return requestBlob(path, options, false);
  }

  if (!response.ok) {
    const text = await response.text();
    let data: { error?: { code?: string; message?: string } } | undefined;
    try {
      data = text ? JSON.parse(text) as { error?: { code?: string; message?: string } } : undefined;
    } catch {
      data = undefined;
    }
    throw new ApiError(
      response.status,
      data?.error?.code || "REQUEST_FAILED",
      data?.error?.message || "The download could not be completed."
    );
  }

  return response.blob();
}

export const api = {
  async login(email: string, password: string) {
    const data = await request<AuthResponse>("/v1/auth/login", {
      method: "POST",
      headers: { "x-auth-transport": "cookie" },
      body: JSON.stringify({ email, password })
    });
    setAccessToken(data.accessToken);
    return data.user;
  },

  async register(name: string, email: string, password: string) {
    const data = await request<AuthResponse>("/v1/auth/register", {
      method: "POST",
      headers: { "x-auth-transport": "cookie" },
      body: JSON.stringify({ name, email, password })
    });
    setAccessToken(data.accessToken);
    return data.user;
  },

  async logout() {
    try {
      const csrfToken = await getCsrfToken();
      const refreshToken = localStorage.getItem(REFRESH_KEY);
      await request<void>("/v1/auth/logout", {
        method: "POST",
        headers: {
          "x-auth-transport": "cookie",
          "x-csrf-token": csrfToken
        },
        body: JSON.stringify(refreshToken ? { refreshToken } : {})
      }, false);
    } finally {
      clearTokens();
    }
  },

  restoreSession: async () => {
    if (!(await refreshAccessToken())) return null;
    return request<{ user: User }>("/v1/auth/me").then((data) => data.user);
  },

  me: () => request<{ user: User }>("/v1/auth/me").then((data) => data.user),

  updateAccount: (input: { name?: string; preferences?: Partial<Record<keyof UserPreferences, string>> }) =>
    request<{ user: User }>("/v1/auth/me", { method: "PATCH", body: JSON.stringify(input) }).then((data) => data.user),

  changePassword: (input: { currentPassword: string; newPassword: string }) =>
    request<void>("/v1/auth/password", { method: "POST", body: JSON.stringify(input) }),

  requestPasswordReset: (email: string) =>
    request<unknown>("/v1/auth/password/forgot", { method: "POST", body: JSON.stringify({ email }) }),

  resetPassword: (input: { token: string; newPassword: string }) =>
    request<void>("/v1/auth/password/reset", { method: "POST", body: JSON.stringify(input) }),

  deleteAccount: async (input: { password: string; confirmation: string }) => {
    await request<void>("/v1/auth/me", { method: "DELETE", body: JSON.stringify(input) });
    clearTokens();
  },

  listResumes: () => request<{ data: ResumeSummary[] }>("/v1/resume-sources").then((data) => data.data),

  listBuilderResumes: () => request<{ data: ResumeSummary[] }>("/v1/resumes").then((data) => data.data),

  createBuilderResume: (input: { name: string; content?: Partial<BuilderContent>; layout?: Partial<BuilderLayout>; importedFromResumeId?: string; tailoredFromAnalysisId?: string }) =>
    request<{ resume: BuilderResume }>("/v1/resumes", {
      method: "POST",
      body: JSON.stringify(input)
    }).then((data) => data.resume),

  getBuilderResume: (id: string) =>
    request<{ resume: BuilderResume }>("/v1/resumes/" + id).then((data) => data.resume),

  updateBuilderResume: (id: string, input: { name?: string; content?: Partial<BuilderContent>; layout?: Partial<BuilderLayout>; expectedUpdatedAt?: string }) =>
    request<{ resume: BuilderResume }>("/v1/resumes/" + id, {
      method: "PATCH",
      body: JSON.stringify(input)
    }).then((data) => data.resume),

  getBuilderResumeHealth: (id: string) =>
    request<BuilderResumeHealth>("/v1/resumes/" + id + "/health"),

  checkBuilderResumeHealth: (id: string) =>
    request<BuilderResumeHealth>("/v1/resumes/" + id + "/health/review", { method: "POST" }),

  getBuilderPreview: (id: string) =>
    request<BuilderPreview>("/v1/resumes/" + id + "/preview"),

  exportBuilderPdf: (id: string) =>
    requestBlob("/v1/resumes/" + id + "/export/pdf", { method: "POST" }),

  getBuilderPrintData: async (id: string, token: string) => {
    const response = await fetch(`${API_URL}/v1/resumes/${encodeURIComponent(id)}/print-data?token=${encodeURIComponent(token)}`, {
      headers: { accept: "application/json" },
      cache: "no-store"
    });
    if (!response.ok) throw new Error("This print link is invalid or has expired.");
    return await response.json() as { content: BuilderContent; layout: BuilderLayout; photo?: string | null };
  },

  /** The resume's profile photo, or null when it has none (the API answers 204). */
  getBuilderPhoto: (id: string) =>
    requestBlob("/v1/resumes/" + id + "/photo").then((blob) => blob.size > 0 ? blob : null),

  uploadBuilderPhoto: (id: string, photo: Blob) => {
    const formData = new FormData();
    formData.append("photo", photo, "photo.jpg");
    return request<{ photo: { updatedAt: string; sizeBytes: number } }>("/v1/resumes/" + id + "/photo", { method: "PUT", body: formData })
      .then((data) => data.photo);
  },

  deleteBuilderPhoto: (id: string) =>
    request<void>("/v1/resumes/" + id + "/photo", { method: "DELETE" }),

  listBuilderVersions: (id: string) =>
    request<{ data: BuilderVersion[] }>("/v1/resumes/" + id + "/versions").then((data) => data.data),

  createBuilderVersion: (id: string, label?: string) =>
    request<{ version: BuilderVersion }>("/v1/resumes/" + id + "/versions", {
      method: "POST",
      body: JSON.stringify(label ? { label } : {})
    }).then((data) => data.version),

  getBuilderSkillSuggestions: (id: string, input: { targetRole?: string; industry?: string } = {}) =>
    request<BuilderSkillSuggestions>("/v1/resumes/" + id + "/ai/skill-suggestions", {
      method: "POST",
      body: JSON.stringify(input)
    }),

  getBuilderSummarySuggestions: (id: string, input: { targetRole?: string; industry?: string } = {}) =>
    request<BuilderSummarySuggestions>("/v1/resumes/" + id + "/ai/summary-suggestions", {
      method: "POST",
      body: JSON.stringify(input)
    }),

  getBuilderExperienceSuggestions: (id: string, input: { jobTitle?: string; employer?: string; employmentType?: string; current?: boolean; bullets?: string[] } = {}) =>
    request<BuilderExperienceSuggestions>("/v1/resumes/" + id + "/ai/experience-suggestions", {
      method: "POST",
      body: JSON.stringify(input)
    }),

  checkBuilderSpelling: (id: string, input: { language: "en-US" | "en-GB"; fields: Array<{ id: string; text: string }> }) =>
    request<BuilderSpellcheckResponse>("/v1/resumes/" + id + "/spellcheck", {
      method: "POST",
      body: JSON.stringify(input)
    }),

  validateBuilderResume: (id: string, content: BuilderContent) =>
    request<{ issues: BuilderResumeIssue[] }>("/v1/resumes/" + id + "/validate", {
      method: "POST",
      body: JSON.stringify({ content })
    }),

  uploadResume: async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    const data = await request<{ resume: Resume; file: ResumeFile }>("/v1/resume-sources/uploads", {
      method: "POST",
      body: formData
    });
    return data;
  },

  getResumePreview: (id: string) =>
    request<ResumePreview>("/v1/resume-sources/" + id + "/preview"),

  previewBuilderImport: (id: string) =>
    request<BuilderImportPreview>("/v1/resume-sources/" + id + "/builder-import/preview", { method: "POST" }),

  getResumeSourceFile: (id: string) =>
    requestBlob("/v1/resume-sources/" + id + "/source-file"),

  getResumeDocxPreview: (id: string) =>
    request<{ format: "DOCX"; html: string; warnings: string[] }>("/v1/resume-sources/" + id + "/source-preview"),

  listJobs: () => request<{ data: JobDescription[] }>("/v1/jobs").then((data) => data.data),

  createJob: (input: { title: string; company?: string; sourceText: string }) =>
    request<{ job: JobDescription }>("/v1/jobs", {
      method: "POST",
      body: JSON.stringify(input)
  }).then((data) => data.job),

  deleteJob: (id: string) =>
    request<void>("/v1/jobs/" + id, { method: "DELETE" }),

  getCoverLetter: (jobId: string) =>
    request<{ letter: CoverLetter | null; job: { id: string; title: string; company?: string | null }; suggestedResumeId: string | null }>("/v1/cover-letters/" + jobId),

  getCoverLetterSender: (jobId: string, resumeId: string) =>
    request<{ sender: CoverLetterSender }>(`/v1/cover-letters/${jobId}/sender?resumeId=${encodeURIComponent(resumeId)}`).then((data) => data.sender),

  draftCoverLetter: (jobId: string, resumeId: string) =>
    request<CoverLetterDraft>("/v1/cover-letters/" + jobId + "/draft", { method: "POST", body: JSON.stringify({ resumeId }) }),

  saveCoverLetter: (jobId: string, input: { body: string; resumeId?: string | null }) =>
    request<{ letter: CoverLetter }>("/v1/cover-letters/" + jobId, { method: "PUT", body: JSON.stringify(input) }).then((data) => data.letter),

  deleteCoverLetter: (jobId: string) =>
    request<void>("/v1/cover-letters/" + jobId, { method: "DELETE" }),

  exportCoverLetterPdf: (jobId: string) =>
    requestBlob("/v1/cover-letters/" + jobId + "/export/pdf", { method: "POST" }),

  getCoverLetterPrintData: async (jobId: string, token: string) => {
    const response = await fetch(`${API_URL}/v1/cover-letters/${encodeURIComponent(jobId)}/print-data?token=${encodeURIComponent(token)}`, {
      headers: { accept: "application/json" },
      cache: "no-store"
    });
    if (!response.ok) throw new Error("This print link is invalid or has expired.");
    return await response.json() as { body: string; date: string; job: { title: string; company?: string | null }; sender: CoverLetterSender };
  },

  getJob: (id: string) =>
    request<{ job: JobDescription; events: ApplicationEvent[] }>("/v1/jobs/" + id),

  updateApplication: (id: string, input: ApplicationUpdate) =>
    request<{ job: JobDescription }>("/v1/jobs/" + id + "/application", {
      method: "PATCH",
      body: JSON.stringify(input)
    }).then((data) => data.job),

  deleteBuilderResume: (id: string) =>
    request<void>("/v1/resumes/" + id, { method: "DELETE" }),

  extractJob: (id: string) =>
    request<{ job: JobDescription }>("/v1/jobs/" + id + "/extract", { method: "POST" }).then((data) => data.job),

  listAnalyses: (filters: { jobDescriptionId?: string; resumeId?: string } = {}) => {
    const query = new URLSearchParams(Object.entries(filters).filter((entry): entry is [string, string] => Boolean(entry[1])));
    return request<{ data: Analysis[] }>("/v1/analyses" + (query.size ? `?${query}` : "")).then((data) => data.data);
  },

  getTailorSuggestions: (analysisId: string) =>
    request<TailorSuggestions>("/v1/analyses/" + analysisId + "/tailor/suggestions", { method: "POST" }),

  getAnalysis: (id: string) =>
    request<{ analysis: Analysis }>("/v1/analyses/" + id).then((data) => data.analysis),

  createAnalysis: (resumeId: string, jobDescriptionId: string) =>
    request<{ analysis: Analysis }>("/v1/analyses", {
      method: "POST",
      body: JSON.stringify({ resumeId, jobDescriptionId })
    }).then((data) => data.analysis),

  listResumeChecks: () => request<{ data: ResumeCheck[] }>("/v1/resume-checks").then((data) => data.data),

  getResumeCheck: (id: string) =>
    request<{ resumeCheck: ResumeCheck }>("/v1/resume-checks/" + id).then((data) => data.resumeCheck),

  getResumeCheckStatus: (id: string) =>
    request<ResumeCheckStatusResponse>("/v1/resume-checks/" + id + "/status"),

  createResumeCheck: (resumeId: string, resumeVersionId?: string) =>
    request<{ resumeCheck: ResumeCheck }>("/v1/resume-checks", {
      method: "POST",
      body: JSON.stringify({ resumeId, ...(resumeVersionId ? { resumeVersionId } : {}) })
    }).then((data) => data.resumeCheck),

  retryResumeCheck: (id: string) =>
    request<{ resumeCheckId: string; status: ResumeCheck["status"] }>("/v1/resume-checks/" + id + "/retry", { method: "POST" }),

  cancelResumeCheck: (id: string) =>
    request<{ resumeCheckId: string; status: ResumeCheck["status"] }>("/v1/resume-checks/" + id + "/cancel", { method: "POST" })
};
