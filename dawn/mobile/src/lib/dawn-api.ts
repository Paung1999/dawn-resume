import { File as LocalFile } from "expo-file-system";
import { Platform } from "react-native";
import { api } from "./api";
import { uploadMimeType } from "./format";
import type {
  Analysis,
  ApplicationEvent,
  ApplicationUpdate,
  BuilderContent,
  BuilderResume,
  BuilderVersion,
  JobDescription,
  ResumeCheck,
  ResumeFile,
  ResumePreview,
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

  /** What dawn read from an uploaded resume. */
  getResumePreview: (id: string) => api.request<ResumePreview>(`/v1/resume-sources/${encodeURIComponent(id)}/preview`),

  getBuilderResume: (id: string) =>
    api.request<{ resume: BuilderResume }>(`/v1/resumes/${encodeURIComponent(id)}`).then((data) => data.resume),

  /**
   * Saves only the given sections; the API keeps the rest. With `expectedUpdatedAt`, the API refuses (409) when the
   * resume was changed somewhere else since then.
   */
  updateBuilderResume: (id: string, input: { name?: string; content?: Partial<BuilderContent>; expectedUpdatedAt?: string }) =>
    api.request<{ resume: BuilderResume }>(`/v1/resumes/${encodeURIComponent(id)}`, { method: "PATCH", body: input }).then((data) => data.resume),

  deleteBuilderResume: (id: string) => api.request<void>(`/v1/resumes/${encodeURIComponent(id)}`, { method: "DELETE" }),

  listBuilderVersions: (id: string) =>
    api.request<{ data: BuilderVersion[] }>(`/v1/resumes/${encodeURIComponent(id)}/versions`)
      // The API also sends every version's full content, which the phone doesn't show and shouldn't store.
      .then((data) => data.data.map(({ id: versionId, versionNumber, label, createdAt }) => ({ id: versionId, versionNumber, label, createdAt }))),

  createBuilderVersion: (id: string, label?: string) =>
    api.request<{ version: BuilderVersion }>(`/v1/resumes/${encodeURIComponent(id)}/versions`, { method: "POST", body: label ? { label } : {} })
      .then((data) => data.version),

  /** The web page that shows the resume exactly as its PDF. The address works for two minutes. */
  getResumePrintUrl: (id: string) =>
    api.request<{ url: string }>(`/v1/resumes/${encodeURIComponent(id)}/print-token`, { method: "POST" }).then((data) => data.url),

  exportResumePdf: async (id: string) => (await api.requestBytes(`/v1/resumes/${encodeURIComponent(id)}/export/pdf`, { method: "POST" }))!,

  /** The profile photo as a JPEG, or null when the resume has none. */
  getResumePhoto: (id: string) => api.requestBytes(`/v1/resumes/${encodeURIComponent(id)}/photo`),

  uploadResumePhoto: (id: string, jpeg: Uint8Array) => {
    const form = new FormData();
    form.append("photo", jpegPart(jpeg));
    return api.request<{ photo: { updatedAt: string } }>(`/v1/resumes/${encodeURIComponent(id)}/photo`, { method: "PUT", body: form });
  },

  deleteResumePhoto: (id: string) => api.request<void>(`/v1/resumes/${encodeURIComponent(id)}/photo`, { method: "DELETE" }),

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

function jpegPart(jpeg: Uint8Array): Blob {
  if (Platform.OS === "web") return new File([jpeg as BlobPart], "photo.jpg", { type: "image/jpeg" });
  return { name: "photo.jpg", type: "image/jpeg", bytes: async () => jpeg } as unknown as Blob;
}

/** Shared query keys, matching the web app's. */
export const queryKeys = {
  jobs: ["jobs"] as const,
  job: (id: string) => ["job", id] as const,
  resumes: ["resumes"] as const,
  builderResumes: ["builder-resumes"] as const,
  builderResume: (id: string) => ["builder-resume", id] as const,
  builderVersions: (id: string) => ["builder-resume-versions", id] as const,
  resumePhoto: (id: string) => ["builder-resume-photo", id] as const,
  resumePreview: (id: string) => ["resume-preview", id] as const,
  analyses: ["analyses"] as const,
  analysis: (id: string) => ["analysis", id] as const,
  resumeChecks: ["resume-checks"] as const,
  resumeCheck: (id: string) => ["resume-check", id] as const
};
