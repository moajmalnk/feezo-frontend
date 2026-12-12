import { createContext, useContext } from "react";

import type { ApiLoginResponse } from "@/lib/api/auth";
import type { LoginResult, Session } from "@/lib/auth";

// Types only. Runtime context lives here so marketing pages can call useAuth
// without downloading the login client.

export type AuthState = {
  session: Session | null;
  hydrated: boolean;
  login: (identifier: string, password: string) => Promise<LoginResult>;
  loginWithGoogle: (credential: string) => Promise<LoginResult>;
  acceptLoginResponse: (data: ApiLoginResponse) => LoginResult;
  logout: (scope?: "device" | "everywhere" | "local") => void;
  updateSession: (
    patch: Partial<
      Pick<
        Session,
        | "displayName"
        | "tenantName"
        | "permissions"
        | "staffId"
        | "tier"
        | "planName"
        | "planFlags"
        | "branchIds"
      >
    >,
  ) => void;
};

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return ctx;
}
