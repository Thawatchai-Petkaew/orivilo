/**
 * The one JSON line of a picture prompt that holds a person's words (`logo-image-2` and
 * `mood-image-1`). `JSON.stringify` leaves U+2028, U+2029 and U+0085 raw, and a reader may break a
 * line at each, so those three are written as their backslash-u escapes too. Pure.
 */
export function dataLineOf(value: Record<string, unknown>): string {
  return JSON.stringify(value).replace(
    /[\u2028\u2029\u0085]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}
