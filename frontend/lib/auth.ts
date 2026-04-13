import type { AuthPayload } from "@/lib/types";

const AUTH_KEY = "parttrade_auth";

export function setAuth(payload: AuthPayload): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(AUTH_KEY, JSON.stringify(payload));
}

export function getAuth(): AuthPayload | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(AUTH_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthPayload;
  } catch {
    return null;
  }
}

export function clearAuth(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(AUTH_KEY);
}

export function accessToken(): string | null {
  const auth = getAuth();
  return auth?.tokens.access_token ?? null;
}
