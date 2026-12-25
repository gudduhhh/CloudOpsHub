/** Helpers for validateSearch: read raw URL params and drop the empty ones. */
export function strParam(search: Record<string, unknown>, key: string): string | undefined {
  const value = search[key];
  if (typeof value === "number") return String(value);
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export function numParam(search: Record<string, unknown>, key: string): number | undefined {
  const value = Number(search[key]);
  return Number.isInteger(value) && value > 0 ? value : undefined;
}

type Compact<T> = { [K in keyof T]?: Exclude<T[K], undefined> };

/** Removes undefined and empty values so they never reach the URL. */
export function compact<T extends Record<string, unknown>>(input: T): Compact<T> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined && value !== "") out[key] = value;
  }
  return out as Compact<T>;
}
