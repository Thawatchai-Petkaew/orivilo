import { LocaleProvider, messagesFor } from "@orivilo/design-system";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { webMessages } from "../../i18n/messages";
import type { SignInState } from "./actions";
import { SignInForm } from "./SignInForm";

// A refused action state: React's `useActionState` has no server-side way to run the action, so
// the hook is given the state the form would hold after a refusal.
const refused = vi.hoisted(() => ({
  state: null as SignInState,
  pending: false,
  /** The dispatcher `useActionState` hands back; the form must give it to the screen as `signIn`. */
  dispatch: () => {},
  /** The `view` the form gave the screen last. */
  view: undefined as unknown,
}));
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  return {
    ...react,
    useActionState: () => [refused.state, refused.dispatch, refused.pending] as const,
  };
});

// The screen is the real one; the spy only records the view the form hands it.
vi.mock("@orivilo/design-system/examples", async (importOriginal) => {
  const real = await importOriginal<typeof import("@orivilo/design-system/examples")>();
  return {
    ...real,
    AccountScreen: (props: Parameters<typeof real.AccountScreen>[0]) => {
      refused.view = props.view;
      return real.AccountScreen(props);
    },
  };
});

// The form renders the design system's `AccountScreen` (ORV-347), so the page's own words come from
// its catalog; the wait and the failure lines stay the app's.
const localeOf = (m: typeof webMessages.en) => (m === webMessages.th ? "th" : "en");
const labels = (m: typeof webMessages.en) => ({
  account: messagesFor(localeOf(m)).account,
  wait: m.wait,
  failure: m.failure,
});
const render = (m: typeof webMessages.en, state: SignInState, callbackFailed = false) => {
  refused.state = state;
  return renderToStaticMarkup(
    <LocaleProvider locale={localeOf(m)}>
      <SignInForm action={async () => null} labels={labels(m)} callbackFailed={callbackFailed} />
    </LocaleProvider>,
  );
};
const statusOf = (html: string) => /<div role="status"[^>]*>(.*?)<\/div>/s.exec(html)?.[1] ?? "";
const text = (markup: string) => markup.replace(/<[^>]*>/g, "");
const occurrences = (haystack: string, needle: string) => haystack.split(needle).length - 1;

// ORV-122 row 11 and design D2: the word and the line inside role="status", the button enabled.
describe("SignInForm", () => {
  it.each([
    [
      "en",
      webMessages.en,
      "Not done",
      "Too many sign-in attempts from this network. Try again in 3 minutes.",
    ],
    [
      "th",
      webMessages.th,
      "ทำไม่สำเร็จ",
      "มีการเข้าสู่ระบบจากเครือข่ายนี้ถี่เกินไป ลองใหม่ได้ในอีก 3 นาที",
    ],
  ] as const)("shows the word and the wait line in %s, button enabled", (_l, m, word, line) => {
    const html = render(m, {
      error: "rate-limited",
      code: "RATE_LIMITED",
      requestId: "r1",
      retryAfter: 180,
      retryable: true,
    });
    const status = statusOf(html);
    expect(text(status)).toContain(word);
    const paragraph = /<p [^>]*>(.*?)<\/p>/.exec(status);
    expect(paragraph?.[0]).toContain("text-pretty");
    expect(text(paragraph?.[1] ?? "")).toBe(line);
    const button = /<button[^>]*>/.exec(html)?.[0] ?? "";
    expect(button).not.toContain("disabled");
    expect(button).not.toContain("aria-busy");
  });

  // ORV-123 row 5, design R1: the badge word once, then the line that does not repeat it.
  it.each([
    ["en", webMessages.en, "Not done", "You cannot sign in right now. Try again."],
    ["th", webMessages.th, "ทำไม่สำเร็จ", "ตอนนี้ยังเข้าสู่ระบบไม่ได้ ลองใหม่อีกครั้ง"],
  ] as const)("shows the failure word once, then the line, in %s", (l, m, word, line) => {
    const html = render(m, {
      error: "failed",
      code: "SERVICE_UNAVAILABLE",
      requestId: "r1",
      retryable: true,
    });
    const status = statusOf(html);
    expect(text(status)).toContain(word);
    expect(occurrences(text(status), word)).toBe(1);
    const paragraph = /<p [^>]*>(.*?)<\/p>/.exec(status);
    expect(text(paragraph?.[1] ?? "")).toBe(line);
    expect(paragraph?.[1]).not.toContain("<span");
    if (l === "th") expect(occurrences(text(status), "ทำไม่สำเร็จ")).toBe(1);
    const button = /<button[^>]*>/.exec(html)?.[0] ?? "";
    expect(button).not.toContain("disabled");
    expect(button).not.toContain("aria-busy");
  });

  // ORV-123 row 6, design R2: the retry sentence is its own inline-block box inside the paragraph.
  it.each([
    [
      "th",
      webMessages.th,
      "ลองใหม่ได้ในอีก 7 นาที",
      "มีการเข้าสู่ระบบจากเครือข่ายนี้ถี่เกินไป ลองใหม่ได้ในอีก 7 นาที",
    ],
    [
      "en",
      webMessages.en,
      "Try again in 7 minutes.",
      "Too many sign-in attempts from this network. Try again in 7 minutes.",
    ],
  ] as const)("keeps the wait phrase together in %s", (_l, m, retry, full) => {
    const status = statusOf(
      render(m, {
        error: "rate-limited",
        code: "RATE_LIMITED",
        requestId: "r1",
        retryAfter: 420,
        retryable: true,
      }),
    );
    const paragraph = /<p [^>]*data-signin-line[^>]*>(.*?)<\/p>/.exec(status)?.[1] ?? "";
    const spans = [...paragraph.matchAll(/<span class="inline-block max-w-full">(.*?)<\/span>/g)];
    expect(spans).toHaveLength(1);
    expect(spans[0]?.[1]).toBe(retry);
    expect(text(paragraph)).toBe(full);
    // The reason, one plain space, then the span.
    expect(paragraph.endsWith(` <span class="inline-block max-w-full">${retry}</span>`)).toBe(true);
  });

  // ORV-144 row 15 (person half): the reference line is a second paragraph in the same live region,
  // for INTERNAL_ERROR only.
  it.each([
    ["en", webMessages.en, "You cannot sign in right now. Try again.", "Reference: req-77"],
    ["th", webMessages.th, "ตอนนี้ยังเข้าสู่ระบบไม่ได้ ลองใหม่อีกครั้ง", "รหัสอ้างอิง: req-77"],
  ] as const)("shows the reference line after the failure line in %s", (_l, m, line, reference) => {
    const status = statusOf(
      render(m, { error: "failed", code: "INTERNAL_ERROR", requestId: "req-77", retryable: false }),
    );
    const paragraphs = [...status.matchAll(/<p [^>]*>(.*?)<\/p>/g)].map((p) => text(p[1] ?? ""));
    expect(paragraphs).toEqual([line, reference]);
  });

  it.each([
    ["SERVICE_UNAVAILABLE", "failed"],
    ["RATE_LIMITED", "rate-limited"],
  ] as const)("shows no reference line for %s", (code, error) => {
    const state: SignInState =
      error === "failed"
        ? { error, code: "SERVICE_UNAVAILABLE", requestId: "req-77", retryable: true }
        : { error, code: "RATE_LIMITED", requestId: "req-77", retryAfter: 60, retryable: true };
    expect(code).toBe(state?.code);
    const status = statusOf(render(webMessages.en, state));
    expect(text(status)).not.toContain("Reference");
    expect(text(status)).not.toContain("req-77");
    expect(occurrences(status, "<p ")).toBe(1);
  });

  it("keeps the status region mounted and empty before any refusal", () => {
    const html = render(webMessages.en, null);
    expect(/<div role="status"[^>]*><\/div>/.test(html)).toBe(true);
  });
});

// ORV-286 rows 4, 5 and 10 (signin-message-1): the notice before any press, and its replacement.
describe("SignInForm after a failed sign-in", () => {
  it.each([
    ["en", webMessages.en, "Not done"],
    ["th", webMessages.th, "ทำไม่สำเร็จ"],
  ] as const)("shows the badge and the callback line once in %s", (_l, m, word) => {
    const status = statusOf(render(m, null, true));
    expect(occurrences(text(status), word)).toBe(1);
    // The message names the button in straight quotes, which the markup writes as `&quot;`.
    expect(
      occurrences(
        text(status).replaceAll("&quot;", '"'),
        messagesFor(localeOf(m)).account.callbackFailed,
      ),
    ).toBe(1);
    expect(occurrences(status, "<p ")).toBe(1);
  });

  it("shows no notice when the sign-in did not fail", () => {
    expect(/<div role="status"[^>]*><\/div>/.test(render(webMessages.en, null, false))).toBe(true);
  });

  it("action line replaces the callback notice", () => {
    const status = statusOf(
      render(
        webMessages.en,
        {
          error: "rate-limited",
          code: "RATE_LIMITED",
          requestId: "r1",
          retryAfter: 180,
          retryable: true,
        },
        true,
      ),
    );
    expect(text(status)).toContain("Too many sign-in attempts from this network.");
    expect(text(status)).toContain("Try again in 3 minutes.");
    expect(text(status)).not.toContain(messagesFor("en").account.callbackFailed);
    expect(occurrences(status, "<p ")).toBe(1);
    expect(occurrences(text(status), "Not done")).toBe(1);
  });
});

// ORV-347: the form hands the screen the action's dispatcher, the pending flag and the line.
describe("SignInForm hands the screen its view", () => {
  it("gives the dispatcher as the screen's signIn and the pending flag as it is", () => {
    refused.pending = true;
    render(webMessages.en, null);
    expect(refused.view).toMatchObject({ kind: "signed-out", pending: true, refusal: null });
    expect((refused.view as { signIn: unknown }).signIn).toBe(refused.dispatch);
    refused.pending = false;
    render(webMessages.en, null);
    expect(refused.view).toMatchObject({ pending: false });
  });

  it("shows the loading state on the button while pending", () => {
    refused.pending = true;
    const html = render(webMessages.th, null);
    refused.pending = false;
    expect(/<button[^>]*>/.exec(html)?.[0]).toContain('aria-busy="true"');
    expect(html).toContain(messagesFor("th").account.signingIn);
  });
});
