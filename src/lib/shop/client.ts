// Browser side: calls this site's /shop/api routes (never the backend
// directly), with the header those routes require.
export class ShopError extends Error {
  constructor(
    message: string,
    public status: number,
    public data: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export async function shopFetch<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/shop/api/${path}`, {
      method: init.method ?? 'GET',
      headers: { 'x-dwom-shop': '1', ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    throw new ShopError('You seem to be offline. Check your connection and try again.', 0);
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const msg = typeof data.message === 'string' ? data.message : Array.isArray(data.message) ? String(data.message[0]) : 'Something went wrong. Please try again.';
    throw new ShopError(msg, res.status, data);
  }
  return data as T;
}
