import { File as LocalFile } from "expo-file-system";
import { api } from "./api";
import { uploadMimeType } from "./format";
import type {
  Analysis,
  ApplicationEvent,
  ApplicationUpdate,
  JobDescription,
  ResumeCheck,
  ResumeFile,
  ResumeSummary,
  User,
  UserPreferences
} from "./types";

/** A file the user picked to upload. On the web build it is a browser File; on a phone, a local file URI. */
export type PickedFile = { name: string; uri: string; file?: File };

/** The dawn endpoints the mobile app uses, with the same names and shapes as web/src/lib/api.ts. */
export const dawnApi = {
  updateAccount: (input: { name?: string; preferences?: Partial<Record<keyof UserPreferences, string>> }) =>
    api.request<{ user: User }>("/v1/auth/me", { method: "PATCH", body: input }).then((data) => data.user),

  /** Uploaded resumes (the API's resume sources). */
  listResumes: () => api.request<{ data: ResumeSummary[] }>("/v1/resume-sources").then((data) => data.data),

  /** Resumes built in dawn. */
  listBuilderResumes: () => api.request<{ data: ResumeSummary[] }>("/v1/resumes").then((data) => data.data),

  uploadResume: (picked: PickedFile) => {
    const form = new FormData();
    if (picked.file) {
      form.append("file", picked.file, picked.name);
    } else {
      // Expo's fetch sends any part that has a name, a type, and bytes(). The picker's local copy has a random name,
      // so the part carries the name the user knows. React Native's older { uri, name, type } shape is rejected.
      const local = new LocalFile(picked.uri);
      form.append("file", { name: picked.name, type: uploadMimeType(picked.name), bytes: () => local.bytes() } as unknown as Blob);
    }
    return api.request<{ resume: ResumeSummary; file: ResumeFile }>("/v1/resume-sources/uploads", { method: "POST", body: form });
  },

  listJobs: () => api.request<{ data: JobDescription[] }>("/v1/jobs").then((data) => data.data),

  getJob: (id: string) => api.request<{ job: JobDescription; events: ApplicationEvent[] }>(`/v1/jobs/${encodeURIComponent(id)}`),

  createJob: (input: { title: string; company?: string; sourceText: string }) =>
    api.request<{ job: JobDescription }>("/v1/jobs", { method: "POST", body: input }).then((data) => data.job),

  updateApplication: (id: string, input: ApplicationUpdate) =>
    api.request<{ job: JobDescription }>(`/v1/jobs/${encodeURIComponent(id)}/application`, { method: "PATCH", body: input })
      .then((data) => data.job),

  deleteJob: (id: string) => api.request<void>(`/v1/jobs/${encodeURIComponent(id)}`, { method: "DELETE" }),

  listAnalyses: () => api.request<{ data: Analysis[] }>("/v1/analyses").then((data) => data.data),

  getAnalysis: (id: string) =>
    api.request<{ analysis: Analysis }>(`/v1/analyses/${encodeURIComponent(id)}`).then((data) => data.analysis),

  createAnalysis: (resumeId: string, jobDescriptionId: string) =>
    api.request<{ analysis: Analysis }>("/v1/analyses", { method: "POST", body: { resumeId, jobDescriptionId } })
      .then((data) => data.analysis),

  listResumeChecks: () => api.request<{ data: ResumeCheck[] }>("/v1/resume-checks").then((data) => data.data),

  getResumeCheck: (id: string) =>
    api.request<{ resumeCheck: ResumeCheck }>(`/v1/resume-checks/${encodeURIComponent(id)}`).then((data) => data.resumeCheck),

  createResumeCheck: (resumeId: string) =>
    api.request<{ resumeCheck: ResumeCheck }>("/v1/resume-checks", { method: "POST", body: { resumeId } })
      .then((data) => data.resumeCheck),

  retryResumeCheck: (id: string) =>
    api.request<{ resumeCheckId: string }>(`/v1/resume-checks/${encodeURIComponent(id)}/retry`, { method: "POST" }),

  cancelResumeCheck: (id: string) =>
    api.request<{ resumeCheckId: string }>(`/v1/resume-checks/${encodeURIComponent(id)}/cancel`, { method: "POST" })
};

/** Shared query keys, matching the web app's. */
export const queryKeys = {
  jobs: ["jobs"] as const,
  job: (id: string) => ["job", id] as const,
  resumes: ["resumes"] as const,
  builderResumes: ["builder-resumes"] as const,
  analyses: ["analyses"] as const,
  analysis: (id: string) => ["analysis", id] as const,
  resumeChecks: ["resume-checks"] as const,
  resumeCheck: (id: string) => ["resume-check", id] as const
};
