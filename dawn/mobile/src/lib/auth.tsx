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
  /** Shows account changes saved in Settings, such as a new name. */
  updateUser(user: User): void;
  /** Permanently deletes the account, then signs out. */
  deleteAccount(input: { password: string; confirmation: string }): Promise<void>;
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
    updateUser(user) {
      setState((current) => current.status === "signedIn" ? { status: "signedIn", user } : current);
    },
    async deleteAccount(input) {
      await api.deleteAccount(input);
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

/** The signed-in user. Screens under (app) only render while signed in. */
export function useUser(): User | null {
  const { state } = useAuth();
  return state.status === "signedIn" ? state.user : null;
}
