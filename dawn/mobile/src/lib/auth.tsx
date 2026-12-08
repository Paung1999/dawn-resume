import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, ApiError } from "./api";
import type { User } from "./types";

export type AuthState =
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "signedIn"; user: User }
  /** A saved session exists but the API could not be reached, so we can't tell yet whether it is still valid. */
  | { status: "unreachable"; message: string };

type AuthContextValue = {
  state: AuthState;
  signIn(email: string, password: string): Promise<void>;
  register(name: string, email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Tries again to restore the saved session after it could not be reached. */
  retry(): void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>({ status: "loading" });

  const restore = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const user = await api.restoreSession();
      setState(user ? { status: "signedIn", user } : { status: "signedOut" });
    } catch (error) {
      setState({
        status: "unreachable",
        message: error instanceof ApiError ? error.message : "dawn couldn't restore your session."
      });
    }
  }, []);

  useEffect(() => {
    void restore();
  }, [restore]);

  useEffect(() => api.onSignedOut(() => {
    queryClient.clear();
    setState({ status: "signedOut" });
  }), [queryClient]);

  const value = useMemo<AuthContextValue>(() => ({
    state,
    async signIn(email, password) {
      const user = await api.signIn(email, password);
      setState({ status: "signedIn", user });
    },
    async register(name, email, password) {
      const user = await api.register(name, email, password);
      setState({ status: "signedIn", user });
    },
    async signOut() {
      await api.signOut();
      queryClient.clear();
      setState({ status: "signedOut" });
    },
    retry() {
      void restore();
    }
  }), [queryClient, restore, state]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}
