import { createElement, type ReactElement } from "react";
import { Button } from "../components/index";
import { fixtures } from "../components/fixtures";
import { useLocale } from "../i18n/LocaleProvider";
import { LOCALE_NAMES, LOCALES, pick, type Localized } from "../i18n/locale";

/**
 * Fixture data for the account screen's stories (ORV-347 `account-example-1`). Every value is made
 * by hand: nobody signed in, nothing reaches Google, and the wait and the reference id were never
 * produced by the server. The email addresses are on `example.com` forms.
 */
export const FIXTURE_EMAIL = "ana@example.com";
export const FIXTURE_WORKSPACE = "Ana Studio";

/** Row 23's long address, which must wrap inside the 360 px screen. */
export const LONG_EMAIL = "a.very.long.address.for.wrapping@example-workspaces.example.com";
/** A long Thai name with no spaces, as every component story uses (`src/components/fixtures.ts`). */
export const LONG_THAI_NAME = fixtures.longThai;

/** The filled wait of row 16, 300 seconds as `formatWait` gives it (spec W2). */
export const FILLED_WAIT: Localized = { en: "5 minutes", th: "5 นาที" };
/** The filled reference line of row 18 (`failure.reference` with the fixture request id). */
export const FILLED_REFERENCE: Localized = {
  en: "Reference: req-7f3a",
  th: "รหัสอ้างอิง: req-7f3a",
};

/**
 * The calls the fixture sign-in action has had. A play resets it before it presses; the stories of
 * one file run one after another, so a count belongs to the story that reads it.
 */
export const signInCalls = { count: 0 };

/**
 * A fixture sign-in action: it counts its calls, runs `then` (a story moves to its pending state
 * there) and never reaches Google.
 */
export const fixtureSignIn = (then?: () => void) => (): void => {
  signInCalls.count += 1;
  then?.();
};

/** The fixture's own name for the switch: story-only copy, not a catalog key. */
const SWITCH_NAME: Localized = { en: "Language", th: "ภาษา" };

/**
 * A fixture language switch of two ghost buttons labelled from `LOCALE_NAMES`, the current one
 * disabled and pressed, as the app's `LocaleSwitch` draws it. It switches nothing.
 */
export function FixtureLanguageSwitch(): ReactElement {
  const current = useLocale();
  return createElement(
    "div",
    { role: "group", "aria-label": pick(SWITCH_NAME, current), className: "flex gap-1" },
    LOCALES.map((locale) =>
      createElement(Button, {
        key: locale,
        variant: "ghost",
        size: "sm",
        lang: locale,
        disabled: locale === current,
        "aria-pressed": locale === current,
        children: LOCALE_NAMES[locale],
      }),
    ),
  );
}
