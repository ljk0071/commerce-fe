import "server-only";
import { api, bearer, call } from "./client";
import type { components } from "./schema";
import type { User } from "./types";

type AuthResponse = components["schemas"]["AuthResponse"];

export function login(body: components["schemas"]["LoginRequest"]): Promise<AuthResponse> {
  return call(api.POST("/api/v1/auth/login", { body }));
}

export function signup(body: components["schemas"]["SignupRequest"]): Promise<AuthResponse> {
  return call(api.POST("/api/v1/auth/signup", { body }));
}

export function getMe(token: string): Promise<User> {
  return call(api.GET("/api/v1/me", { headers: bearer(token) }));
}
