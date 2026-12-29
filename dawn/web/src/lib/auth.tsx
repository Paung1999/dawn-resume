import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, clearTokens } from "./api";
import type { User } from "./types";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  /** The person chose to sign out, so the next sign-in starts fresh instead of reopening their last page. */
  signedOut: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Replaces the signed-in user after a profile change so the new name shows everywhere. */
  updateUser: (user: User) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);

  useEffect(() => {
    api.restoreSession()
      .then((restoredUser) => {
        if (restoredUser) setUser(restoredUser);
      })
      .catch(() => clearTokens())
      .finally(() => setLoading(false));
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    signedOut,
    async login(email, password) {
      setUser(await api.login(email, password));
      setSignedOut(false);
    },
    async register(name, email, password) {
      setUser(await api.register(name, email, password));
      setSignedOut(false);
    },
    async logout() {
      try {
        await api.logout();
      } finally {
        setSignedOut(true);
        setUser(null);
      }
    },
    updateUser(nextUser) {
      setUser(nextUser);
    }
  }), [user, loading, signedOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}

