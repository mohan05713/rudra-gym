// Same-origin by default: production nginx proxies /api/ to the backend and
// the Vite dev server proxies it too (see vite.config.ts). Same-origin keeps
// the backend's httpOnly auth cookie working (SameSite=Lax) and avoids CORS.
// Set VITE_API_BASE_URL only for a split deployment, e.g. https://api.example.com/api
const rawBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
const API_BASE = (rawBase && rawBase.length > 0 ? rawBase : '/api').replace(/\/+$/, '');

// Legacy: older builds stored the JWT in localStorage, where any XSS could
// steal it. Auth is now cookie-only (httpOnly `rudra_token` set by the
// backend on login/register, sent via credentials: 'include'), so purge any
// token left behind by an old build.
try {
  localStorage.removeItem('rudra_gym_auth_token');
} catch {
  // Storage unavailable (private mode etc.) — nothing to purge.
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Fired when the backend rejects the session (401) so AuthContext can clear the user. */
export const AUTH_EXPIRED_EVENT = 'rudra:auth-expired';

const DEFAULT_TIMEOUT_MS = 30_000;

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const isFormData = options.body instanceof FormData;

  const headers: Record<string, string> = {
    ...(options.body != null && !isFormData ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers as Record<string, string> | undefined),
  };

  // Timeout unless the caller supplied its own signal.
  const controller = options.signal ? null : new AbortController();
  const timer = controller
    ? window.setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS)
    : undefined;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: 'include',
      signal: options.signal ?? controller?.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError' && !options.signal) {
      throw new ApiError(0, 'The request timed out. Please check your connection and try again.');
    }
    throw new ApiError(
      0,
      'Cannot connect to the server. Please check your internet connection and try again.',
    );
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
  }

  const text = await response.text();
  let json: unknown = {};
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = {};
    }
  }

  if (!response.ok) {
    const errObj = json as {
      error?: string;
      message?: string;
      details?: Array<{ path?: string; message?: string }>;
    };
    // Surface the first field-level validation message when the backend sends one.
    const detail = errObj.details?.find((d) => d.message)?.message;
    const message =
      (detail && errObj.error === 'Validation failed.' ? detail : undefined) ||
      errObj.error ||
      errObj.message ||
      `Request failed (${response.status})`;
    if (response.status === 401 && !path.startsWith('/auth/')) {
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    throw new ApiError(response.status, message);
  }

  return json as T;
}
