/**
 * `website-line-1` (ORV-371 design section 5): the website the person gave, as people write it on a
 * thing. No `https://` and no `www.`, Thai letters as Thai, with its path when that has 20 letters
 * or fewer, else the host alone. On a platform the host alone names the platform and not the shop,
 * so there the line goes. Pure; nothing is fetched.
 */
import { websiteOf } from "./intake";

/** The path, its first slash included, at most this long. */
export const WEBSITE_PATH_MAX = 20;

const PLATFORMS = [
  /(^|\.)(facebook|instagram|tiktok|shopee|lazada)\.(com(\.\w\w)?|co\.\w\w)$/,
  /(^|\.)(line\.me|lin\.ee|linktr\.ee|fb\.com)$/,
];

/** RFC 3492: one label of a host after `xn--`. The parser keeps a Thai host in this form. */
function punycodeOf(label: string): string {
  const cut = label.lastIndexOf("-");
  const out = [...label.slice(0, Math.max(0, cut))].map((c) => c.codePointAt(0) as number);
  let code = 128;
  let bias = 72;
  let index = 0;
  for (let read = cut + 1; read < label.length;) {
    const before = index;
    for (let weight = 1, k = 36; ; k += 36) {
      const c = label.charCodeAt(read++);
      const digit = c >= 48 && c <= 57 ? c - 22 : c - 97;
      // A label the parser accepted has no other letter; a cut one stands as it is.
      if (!(digit >= 0 && digit < 36)) return `xn--${label}`;
      index += digit * weight;
      const t = Math.min(26, Math.max(1, k - bias));
      if (digit < t) break;
      weight *= 36 - t;
    }
    const length = out.length + 1;
    let delta = Math.floor((index - before) / (before === 0 ? 700 : 2));
    delta += Math.floor(delta / length);
    let k = 0;
    for (; delta > 455; k += 36) delta = Math.floor(delta / 35);
    bias = k + Math.floor((36 * delta) / (delta + 38));
    code += Math.floor(index / length);
    index %= length;
    out.splice(index++, 0, code);
  }
  return String.fromCodePoint(...out);
}

const readable = (path: string): string => {
  try {
    return decodeURI(path);
  } catch {
    // A path that is not UTF-8 stands as the parser keeps it.
    return path;
  }
};

export function websiteLineOf(website: string | null): string | null {
  if (website === null) return null;
  const site = websiteOf(website);
  if (!site.ok || site.href === null) return null;
  const url = new URL(site.href);
  const host = url.hostname.replace(/^www\./, "");
  const path = readable(url.pathname).replace(/\/$/, "");
  const long = [...path].length > WEBSITE_PATH_MAX;
  if (PLATFORMS.some((platform) => platform.test(host)) && (path === "" || long)) return null;
  const named = host
    .split(".")
    .map((label) => (label.startsWith("xn--") ? punycodeOf(label.slice(4)) : label))
    .join(".");
  return long ? named : `${named}${path}`;
}
