import { t } from "../i18n/index.js";

const BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");
const TIMEOUT_MS = 10_000;

export const hasServer = Boolean(BASE);
export const socketUrl = `${BASE.replace(/^http/, "ws")}/ws`;

export const CONTACT_EMAIL = "formosom2d@gmail.com";
export const PRIVACY_URL = "https://dougbr.github.io/alte/privacy.html";

export class ApiError extends Error {
  constructor(code, status) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

export async function call(method, path, { token, body } = {}) {
  if (!hasServer) throw new ApiError("no-server");
  let response;
  try {
    response = await fetch(BASE + path, {
      method,
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { "Content-Type": "application/json" }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ApiError("offline");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(data.error ?? "internal", response.status);
  return data;
}

const MESSAGES = [
  "offline", "no-server", "name-taken", "invalid-name", "offensive-name", "too-many-requests", "unauthorized", "room-not-found", "room-full",
];
export const errorMessage = (error) => t(`error.${MESSAGES.includes(error.code) ? error.code : "other"}`);
