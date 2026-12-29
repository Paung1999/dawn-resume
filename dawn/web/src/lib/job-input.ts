import { api, ApiError } from "@/lib/api";

type JobInput = Parameters<typeof api.createJob>[0];
export type JobField = "title" | "company" | "text";

/** The server turned a job down because of one field. The message says what to do about it. */
export class JobFieldError extends ApiError {
  constructor(public field: JobField, message: string) {
    super(400, "VALIDATION_ERROR", message);
  }
}

/** Mirrors the limits in the API, which only answers "The request is invalid." */
function fieldError({ title, company, sourceText }: JobInput) {
  if (!title.trim()) return new JobFieldError("title", "Enter the role title.");
  if (title.trim().length > 160) return new JobFieldError("title", "Shorten the role title to 160 characters or fewer.");
  if ((company ?? "").trim().length > 160) return new JobFieldError("company", "Shorten the company name to 160 characters or fewer.");
  if (sourceText.trim().length < 30) return new JobFieldError("text", "Paste at least 30 characters of the job description.");
  if (sourceText.trim().length > 100_000) return new JobFieldError("text", "Shorten the job description to 100,000 characters or fewer.");
}

/** Saves a job. When a field is the problem, the error names it. */
export async function createJob(input: JobInput) {
  try {
    return await api.createJob(input);
  } catch (error) {
    throw (error instanceof ApiError && error.code === "VALIDATION_ERROR" && fieldError(input)) || error;
  }
}

/** The field a failed save is about, if it is about one. */
export const wrongJobField = (error: unknown) => error instanceof JobFieldError ? error.field : undefined;
