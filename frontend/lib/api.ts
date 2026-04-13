import { accessToken, clearAuth, getAuth, setAuth } from "@/lib/auth";
import type { AuthPayload } from "@/lib/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type Method = "GET" | "POST" | "PATCH" | "DELETE";

type ApiOptions = {
  method?: Method;
  body?: BodyInit | null;
  json?: unknown;
  auth?: boolean;
  headers?: Record<string, string>;
};

async function refreshToken(): Promise<string | null> {
  const auth = getAuth();
  if (!auth?.tokens.refresh_token) return null;

  const response = await fetch(`${API_URL}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: auth.tokens.refresh_token })
  });

  if (!response.ok) {
    clearAuth();
    return null;
  }

  const tokens = (await response.json()) as AuthPayload["tokens"];
  setAuth({ ...auth, tokens });
  return tokens.access_token;
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = {
    ...(options.headers || {})
  };

  let body = options.body;
  if (options.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.json);
  }

  if (options.auth) {
    const token = accessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response = await fetch(`${API_URL}${path}`, { method, headers, body });

  if (response.status === 401 && options.auth) {
    const newToken = await refreshToken();
    if (newToken) {
      headers.Authorization = `Bearer ${newToken}`;
      response = await fetch(`${API_URL}${path}`, { method, headers, body });
    }
  }

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `HTTP ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function authLogin(phone: string, password: string): Promise<AuthPayload> {
  return api<AuthPayload>("/auth/login", {
    method: "POST",
    json: { phone, password }
  });
}

export async function authRegister(payload: Record<string, unknown>): Promise<AuthPayload> {
  return api<AuthPayload>("/auth/register", {
    method: "POST",
    json: payload
  });
}
