export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** Throws ApiError when the server refused, TypeError when there is no signal. */
export async function api<T = unknown>(method: string, url: string, body?: unknown): Promise<T> {
  const raw = body instanceof Blob;
  const response = await fetch(url, {
    method,
    headers: { 'content-type': raw ? 'image/jpeg' : 'application/json', accept: 'application/json' },
    body: raw ? body : body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    throw new ApiError(problem?.message ?? 'Nekaj se je polilo.', response.status);
  }
  return response.json();
}

export const message_of = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Ni signala. Poskusi znova.';
