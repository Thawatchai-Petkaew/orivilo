/** Locale-aware formatting through `Intl`, one cached formatter per locale (spec ORV-39). */
import { DEFAULT_LOCALE, LOCALE_TAGS, type Locale } from "./locale";

const numbers = new Map<Locale, Intl.NumberFormat>();
const percents = new Map<Locale, Intl.NumberFormat>();
const collators = new Map<Locale, Intl.Collator>();
const dollars = new Map<Locale, Intl.NumberFormat>();
const clocks = new Map<Locale, Intl.DateTimeFormat>();

export function formatNumber(value: number, locale: Locale = DEFAULT_LOCALE): string {
  let f = numbers.get(locale);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE_TAGS[locale]);
    numbers.set(locale, f);
  }
  return f.format(value);
}

/** `ratio` 1 is 100%; the board's zoom shows whole percents. */
export function formatPercent(ratio: number, locale: Locale = DEFAULT_LOCALE): string {
  let f = percents.get(locale);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE_TAGS[locale], { style: "percent", maximumFractionDigits: 0 });
    percents.set(locale, f);
  }
  return f.format(ratio);
}

/** The collator a sorted list uses: numeric, accent and case insensitive, in the locale's order. */
export function collatorFor(locale: Locale = DEFAULT_LOCALE): Intl.Collator {
  let c = collators.get(locale);
  if (!c) {
    c = new Intl.Collator(LOCALE_TAGS[locale], { numeric: true, sensitivity: "base" });
    collators.set(locale, c);
  }
  return c;
}

/**
 * An amount in US dollars to two decimals in the locale's own form: `$0.13` in English, `US$0.13` in
 * Thai (ORV-339 W1). The amount is a number of dollars, never a rounded cost that is stored.
 */
export function formatUsd(dollarsAmount: number, locale: Locale = DEFAULT_LOCALE): string {
  let f = dollars.get(locale);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE_TAGS[locale], { style: "currency", currency: "USD" });
    dollars.set(locale, f);
  }
  return f.format(dollarsAmount);
}

/** The Bangkok time of day as `14:00`, for the time a limit lets the next round start. */
export function formatBangkokClock(iso: string, locale: Locale = DEFAULT_LOCALE): string {
  let f = clocks.get(locale);
  if (!f) {
    f = new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
      timeZone: "Asia/Bangkok",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    clocks.set(locale, f);
  }
  return f.format(new Date(iso));
}
