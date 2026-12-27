// Hold raw Bearer tokens strictly in JS memory (never localStorage/sessionStorage)
let memoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export class ApiError extends Error {
  status: number;
  guardrail_code?: string;
  alternatives?: unknown[];

  constructor(
    message: string,
    status: number,
    guardrailCode?: string,
    alternatives?: unknown[]
  ) {
    super(message);
    this.status = status;
    this.guardrail_code = guardrailCode;
    this.alternatives = alternatives;
  }
}

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (memoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  if (typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = { error: text || `Request failed (${res.status})` };
  }

  if (!res.ok) {
    throw new ApiError(
      String(json.error ?? `Request failed (${res.status})`),
      res.status,
      typeof json.guardrail_code === 'string' ? json.guardrail_code : undefined,
      Array.isArray(json.alternatives) ? json.alternatives : undefined
    );
  }

  return json as T;
}
