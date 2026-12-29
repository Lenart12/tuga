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
    throw new ApiError(problem?.message ?? 'Napaka. Poskusi znova.', response.status);
  }
  return response.json();
}

/** Like api, but for big files: reports the share that is already sent. */
export function upload(url: string, body: Blob, on_progress: (share: number) => void): Promise<{ processing: boolean }> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', url);
    request.setRequestHeader('content-type', 'application/octet-stream');
    request.setRequestHeader('accept', 'application/json');
    request.responseType = 'json';
    request.upload.onprogress = (event) => on_progress(event.loaded / event.total);
    request.onerror = () => reject(new TypeError('Ni signala.'));
    request.onload = () =>
      request.status < 300 ? resolve(request.response) : reject(new ApiError(request.response?.message ?? 'Napaka. Poskusi znova.', request.status));
    request.send(body);
  });
}

export const message_of = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Ni signala. Poskusi znova.';
