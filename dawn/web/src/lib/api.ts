import type {
  Analysis,
  AuthResponse,
  JobDescription,
  Resume,
  ResumeFile,
  ResumePreview,
  ResumeCheck,
  ResumeCheckStatusResponse,
  ResumeSummary,
  ResumeVersion,
  User
} from "./types";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
const ACCESS_KEY = "dawn.accessToken";
const REFRESH_KEY = "dawn.refreshToken";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

function getAccessToken() {
  return localStorage.getItem(ACCESS_KEY);
}

function setTokens(accessToken: string, refreshToken?: string) {
  localStorage.setItem(ACCESS_KEY, accessToken);
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

async function refreshAccessToken() {
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  if (!refreshToken) return false;

  const response = await fetch(API_URL + "/v1/auth/refresh", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ refreshToken })
  });
  if (!response.ok) {
    clearTokens();
    return false;
  }

  const data = await response.json() as { accessToken: string; refreshToken: string };
  setTokens(data.accessToken, data.refreshToken);
  return true;
}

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

  const response = await fetch(API_URL + path, { ...options, headers });
  if (response.status === 401 && retry && !path.startsWith("/v1/auth/")) {
    if (await refreshAccessToken()) return request<T>(path, options, false);
  }

  const text = await response.text();
  const data = text ? JSON.parse(text) as { error?: { code?: string; message?: string } } : undefined;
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

  const response = await fetch(API_URL + path, { ...options, headers });
  if (response.status === 401 && retry && !path.startsWith("/v1/auth/")) {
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
      body: JSON.stringify({ email, password })
    });
    setTokens(data.accessToken, data.refreshToken);
    return data.user;
  },

  async register(name: string, email: string, password: string) {
    const data = await request<AuthResponse>("/v1/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password })
    });
    setTokens(data.accessToken, data.refreshToken);
    return data.user;
  },

  async logout() {
    const refreshToken = localStorage.getItem(REFRESH_KEY);
    try {
      if (refreshToken) {
        await request<void>("/v1/auth/logout", {
          method: "POST",
          body: JSON.stringify({ refreshToken })
        }, false);
      }
    } finally {
      clearTokens();
    }
  },

  me: () => request<{ user: User }>("/v1/auth/me").then((data) => data.user),

  listResumes: () => request<{ data: ResumeSummary[] }>("/v1/resumes").then((data) => data.data),

  uploadResume: async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    const data = await request<{ resume: Resume; file: ResumeFile }>("/v1/resumes/uploads", {
      method: "POST",
      body: formData
    });
    return data;
  },

  getResume: (id: string) => request<{ resume: Resume; versions: ResumeVersion[] }>("/v1/resumes/" + id),

  downloadResumeExport: async (id: string, format: "PDF" | "DOCX") => {
    const data = await request<{ filename: string; contentType: string; data: string }>("/v1/resumes/" + id + "/export-data", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ format })
    });
    const binary = atob(data.data);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return new Blob([bytes], { type: data.contentType });
  },

  getResumePreview: (id: string) =>
    request<ResumePreview>("/v1/resumes/" + id + "/preview"),

  getResumeSourceFile: (id: string) =>
    requestBlob("/v1/resumes/" + id + "/source-file"),

  getResumeDocxPreview: (id: string) =>
    request<{ format: "DOCX"; html: string; warnings: string[] }>("/v1/resumes/" + id + "/source-preview"),

  convertResumeToBuilder: (id: string, name?: string) =>
    request<{ sourceResumeId: string; resume: Resume }>("/v1/resumes/" + id + "/convert-to-builder", {
      method: "POST",
      body: JSON.stringify(name ? { name } : {})
    }).then((data) => data.resume),

  createResume: (input: {
    name: string;
    templateKey: string;
    contentJson: Record<string, unknown>;
  }) => request<{ resume: Resume }>("/v1/resumes", {
    method: "POST",
    body: JSON.stringify(input)
  }).then((data) => data.resume),

  updateResume: (id: string, input: {
    name?: string;
    templateKey?: string;
    contentJson?: Record<string, unknown>;
  }) => request<{ resume: Resume }>("/v1/resumes/" + id, {
    method: "PATCH",
    body: JSON.stringify(input)
  }).then((data) => data.resume),

  deleteResume: (id: string) =>
    request<void>("/v1/resumes/" + id, { method: "DELETE" }),

  listJobs: () => request<{ data: JobDescription[] }>("/v1/jobs").then((data) => data.data),

  createJob: (input: { title: string; company?: string; sourceText: string }) =>
    request<{ job: JobDescription }>("/v1/jobs", {
      method: "POST",
      body: JSON.stringify(input)
  }).then((data) => data.job),

  deleteJob: (id: string) =>
    request<void>("/v1/jobs/" + id, { method: "DELETE" }),

  extractJob: (id: string) =>
    request<{ job: JobDescription }>("/v1/jobs/" + id + "/extract", { method: "POST" }).then((data) => data.job),

  listAnalyses: () => request<{ data: Analysis[] }>("/v1/analyses").then((data) => data.data),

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
