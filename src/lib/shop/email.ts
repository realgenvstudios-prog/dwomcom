/** A trimmed, lower-cased email, or null if it isn't one. Same rule as the app and the backend. */
export function validEmail(input: unknown): string | null {
  const e = String(input ?? '').trim().toLowerCase();
  return e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null;
}
