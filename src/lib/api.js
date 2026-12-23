const BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");
const TIMEOUT_MS = 10_000;

export const hasServer = Boolean(BASE);
export const socketUrl = `${BASE.replace(/^http/, "ws")}/ws`;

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

const MESSAGES = {
  offline: "Sem conexão com o servidor. Tente de novo.",
  "no-server": "O servidor ainda não está no ar.",
  "name-taken": "Esse apelido já tem dono.",
  "invalid-name": "Use de 2 a 16 letras ou números.",
  "too-many-requests": "Calma! Tente de novo daqui a pouco.",
  unauthorized: "Código não reconhecido.",
  "room-not-found": "Sala não encontrada. Confira o código.",
  "room-full": "Essa sala já está cheia.",
};
export const errorMessage = (error) => MESSAGES[error.code] ?? "Algo deu errado. Tente de novo.";
