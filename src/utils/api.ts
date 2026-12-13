/**
 * Minimal fetch wrapper for the Event Ease backend.
 * All requests go to /api/v1 which Vite proxies to http://localhost:4000 in dev.
 */

const BASE = '/api/v1';

type ApiOk<T>  = { ok: true;  data: T };
type ApiErr    = { ok: false; message: string; code?: string };
type ApiResult<T> = ApiOk<T> | ApiErr;

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`${BASE}${path}`, {
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });

    // Try to parse JSON; default to empty object on failure
    const json = await res.json().catch(() => ({})) as Record<string, unknown>;

    if (res.ok) {
      return { ok: true, data: json.data as T };
    }

    const message =
      (typeof json.message === 'string' ? json.message : null) ||
      (typeof json.error   === 'string' ? json.error   : null) ||
      `Request failed (${res.status})`;

    return { ok: false, message, code: json.code as string | undefined };
  } catch {
    return { ok: false, message: 'Network error – could not reach the server.' };
  }
}

export const api = {
  post:  <T>(path: string, body?: unknown) => request<T>('POST',   path, body),
  get:   <T>(path: string)                 => request<T>('GET',    path),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH',  path, body),
  del:   <T>(path: string)                 => request<T>('DELETE', path),
};
