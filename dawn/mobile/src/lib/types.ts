/**
 * API types the mobile app uses. They mirror web/src/lib/types.ts. Web's file also pulls in its template registry
 * (which imports web-only components), so mobile cannot import it directly yet; add types here as screens need them.
 */
export type UserPreferences = {
  targetRole: string | null;
  experienceLevel: string | null;
  industry: string | null;
};

export type User = {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
  /** Career preferences from Settings; included by /v1/auth/me. */
  preferences?: UserPreferences;
};

/** What register, login, and refresh return to a client using the token transport. */
export type TokenSession = {
  user?: User;
  accessToken: string;
  refreshToken: string;
};
