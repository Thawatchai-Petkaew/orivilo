import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Denied } from "@orivilo/auth";
import { MissingEnvError } from "@orivilo/db";
import { fill, LocaleProvider, messagesFor } from "@orivilo/design-system";
import { describe, expect, it, vi } from "vitest";
import { webMessages } from "../../i18n/messages";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
const state = vi.hoisted(() => ({
  locale: "en" as "en" | "th",
  session: null as unknown,
  denied: null as unknown,
  workspace: "",
}));
vi.mock("../../i18n/locale", async () => {
  const { webMessages: all } = await import("../../i18n/messages");
  return { getWebMessages: async () => ({ locale: state.locale, m: all[state.locale] }) };
});
vi.mock("../../server/auth", () => ({
  auth: () => ({ api: { getSession: async () => state.session } }),
  accessDeps: () => ({}),
}));
vi.mock("@orivilo/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@orivilo/auth")>()),
  withWorkspace: async () => {
    if (state.denied !== null) throw state.denied;
    return state.workspace;
  },
}));
vi.mock("./actions", () => ({ signInWithGoogle: async () => null, signOut: async () => {} }));
// The language switch is the real one; only the server action it posts to is replaced.
vi.mock("../../i18n/actions", () => ({ setLocale: async () => {} }));
const form = vi.hoisted(() => ({ labels: undefined as unknown }));
// The real form renders inside the marker, so the notice a failed sign-in shows is in the markup.
vi.mock("./SignInForm", async (importOriginal) => {
  const { SignInForm: Real } = await importOriginal<typeof import("./SignInForm")>();
  return {
    SignInForm: (props: ComponentProps<typeof Real>) => {
      form.labels = props.labels;
      return (
        <>
          <span data-testid="sign-in-form" />
          <Real {...props} />
        </>
      );
    },
  };
});

const { default: AccountPage, generateMetadata } = await import("./page");
// The page renders inside the shell's locale provider, as `layout.tsx` does.
const page = async (query: Record<string, string | string[] | undefined> = {}) => (
  <LocaleProvider locale={state.locale}>
    {await AccountPage({ searchParams: Promise.resolve(query) })}
  </LocaleProvider>
);

/** The start tags from the document's root down to the first tag carrying `attribute`, inclusive. */
function ancestorsOf(html: string, attribute: string): string[] {
  const voids = new Set(["br", "hr", "img", "input", "meta", "link"]);
  const stack: { name: string; tag: string }[] = [];
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>/g)) {
    const [tag, close, name = "", , self] = m;
    if (close) {
      stack.pop();
      continue;
    }
    if (tag.includes(attribute)) return [...stack.map((e) => e.tag), tag];
    if (!self && !voids.has(name)) stack.push({ name, tag });
  }
  return [];
}

/** The element that carries `attribute`, from its start tag to its matching end tag. */
function elementOf(html: string, attribute: string): string {
  const tags = [...html.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>/g)];
  const start = tags.findIndex((m) => !m[1] && m[0].includes(attribute));
  const first = tags[start];
  if (!first) return "";
  let depth = 0;
  for (const m of tags.slice(start)) {
    if (m[2] !== first[2] || m[4]) continue;
    depth += m[1] ? -1 : 1;
    if (depth === 0) return html.slice(first.index, m.index + m[0].length);
  }
  return "";
}

// ORV-112 design D2a, moved off `main` (ORV-347 `signin-refusal-1`): the card is anchored by its
// top, so a line grows it downward. Neither the card's container nor an ancestor up to the screen's
// root centres it, and `main` is not a centring column either.
describe("/account signed out", () => {
  it("anchors the card by its top: no justify-center from the card's container up to the screen's root", async () => {
    const html = renderToStaticMarkup(await page());
    const chain = ancestorsOf(html, "data-signin-card");
    const screenAt = chain.findIndex((tag) => tag.includes("data-account-screen"));
    expect(screenAt, "the screen's root is above the card").toBeGreaterThan(-1);
    const upToScreen = chain.slice(screenAt);
    expect(upToScreen.length).toBeGreaterThan(2);
    for (const tag of upToScreen) {
      expect(tag).not.toContain("justify-center");
      expect(tag).not.toContain("items-center");
    }
    const main = /<main class="([^"]*)"/.exec(html)?.[1] ?? "";
    expect(main.split(" ")).not.toContain("justify-center");
  });

  // ORV-123 row 5 (design R1): the failure line comes from `account.failed`, not `saved.errors.failed`.
  it("gives the sign-in form its own failure line", async () => {
    renderToStaticMarkup(await page());
    expect(form.labels).toEqual({
      account: messagesFor("en").account,
      wait: webMessages.en.wait,
      failure: webMessages.en.failure,
    });
  });
});

// ORV-159 row 14 (orv159-account): any Denied from the workspace helper shows the sign-in view.
describe("/account with a Denied workspace", () => {
  it.each(
    (["en", "th"] as const).flatMap((locale) =>
      [new Denied(404, "not-a-member"), new Denied(403, "no-workspace")].map(
        (denied) => [locale, denied] as const,
      ),
    ),
  )("a denied workspace shows the sign-in view in %s (%j)", async (locale, denied) => {
    state.locale = locale;
    state.session = {
      user: { email: "ana@example.com" },
      session: { activeOrganizationId: "ws-other" },
    };
    state.denied = denied;
    form.labels = undefined;
    const m = webMessages[locale];
    const html = renderToStaticMarkup(await page());
    const account = messagesFor(locale).account;
    expect(/<h1[^>]*>(.*?)<\/h1>/.exec(html)?.[1]).toBe(account.signInHeading);
    expect(form.labels).toEqual({ account, wait: m.wait, failure: m.failure });
    expect(html).not.toContain("ana@example.com");
  });
});

// ORV-195 rows 15 and 16 (markup), as ORV-347 moves them: the first image in main is the mark or
// the lockup named "ORIVILO" and it comes above the heading. Signed in and not configured keep the
// stacked lockup at height 80 (the account example's shell view); the signed-out card holds the
// mark at height 32 (`signin-screen-1`), the lockup being left to the shell. The look and the dark
// mode come from the browser scan and the stories.
describe.each([
  { view: "signed-out", row: 15, locale: "th" as const },
  { view: "signed-in", row: 16, locale: "en" as const },
  { view: "not-configured", row: 16, locale: "en" as const },
])("the /account lockup, row $row, $view, $locale", ({ view, locale }) => {
  async function markup(): Promise<string> {
    state.locale = locale;
    state.session = null;
    state.denied = null;
    if (view === "signed-in") {
      state.session = {
        user: { email: "ana@example.com" },
        session: { activeOrganizationId: "ws-1" },
      };
      state.workspace = "Ana Studio";
    }
    if (view === "not-configured") {
      state.denied = new MissingEnvError("DATABASE_URL");
      state.session = {
        user: { email: "ana@example.com" },
        session: { activeOrganizationId: "ws-1" },
      };
    }
    return renderToStaticMarkup(await page());
  }
  const mainOf = (html: string) => /<main[^>]*>(.*)<\/main>/s.exec(html)?.[1] ?? "";

  it("puts the mark or the stacked Logo first in main, an image named ORIVILO", async () => {
    const html = await markup();
    const m = messagesFor(locale).account;
    if (view === "signed-in") expect(html).toContain("Ana Studio");
    if (view === "not-configured") expect(html).toContain(m.notConfigured);
    const svg = /<svg[^>]*>/.exec(mainOf(html))?.[0] ?? "";
    expect(svg).toContain(view === "signed-out" ? 'data-kind="mark"' : 'data-kind="stacked"');
    expect(svg).toContain(view === "signed-out" ? 'height="32"' : 'height="80"');
    expect(svg).toContain('role="img"');
    expect(svg).toContain('aria-label="ORIVILO"');
    expect(svg).not.toContain("aria-hidden");
  });

  it("places the lockup above the heading", async () => {
    const html = await markup();
    const main = mainOf(html);
    expect(main.indexOf("<svg")).toBeGreaterThan(-1);
    expect(main.indexOf("<svg")).toBeLessThan(main.indexOf("<h1"));
    const account = messagesFor(locale).account;
    expect(/<h1[^>]*>(.*?)<\/h1>/.exec(html)?.[1]).toBe(
      view === "signed-out" ? account.signInHeading : account.heading,
    );
  });

  // The sign-in form is the one marker the page renders around the example: present when signed
  // out, with the heading inside the screen it draws; absent in the other two views.
  it(
    view === "signed-out"
      ? "renders the sign-in form once, around the screen that holds the heading"
      : "renders no sign-in form",
    async () => {
      const html = await markup();
      const at = html.indexOf('data-testid="sign-in-form"');
      if (view !== "signed-out") {
        expect(at).toBe(-1);
        expect(html).not.toContain("data-signin-card");
        return;
      }
      expect(at).toBeGreaterThan(-1);
      expect(at).toBeLessThan(html.indexOf("<h1"));
      expect(html.split('data-testid="sign-in-form"')).toHaveLength(2);
    },
  );
});

// ORV-286 rows 4 to 9 and 11 (signin-failure-1, signin-message-1).
const SIGN_IN_CODES = [
  "state_not_found",
  "invalid_callback_request",
  "state_mismatch",
  "state_invalid",
  "internal_server_error",
  "no_code",
  "oauth_provider_not_found",
  "issuer_missing",
  "issuer_mismatch",
  "invalid_code",
  "nonce_binding_missing",
  "unable_to_get_user_info",
  "no_callback_url",
  "email_not_found",
  "email_not_verified",
  "unable_to_link_account",
  "email_does_not_match",
  "account_already_linked_to_different_user",
  "provider_mismatch",
  "payload_expired",
  "user_creation_failed",
  "access_denied",
  "UNKNOWN",
  "foo_bar",
];
const signedOut = (locale: "en" | "th") => {
  state.locale = locale;
  state.session = null;
  state.denied = null;
};
const textOf = (html: string) => html.replace(/<[^>]*>/g, "").replaceAll("&quot;", '"');
const occurs = (haystack: string, needle: string) => haystack.split(needle).length - 1;
const statusRegion = (html: string) =>
  /<div role="status"[^>]*>(.*?)<\/div>/s.exec(html)?.[1] ?? "";

describe("failed sign-in message", () => {
  it.each(SIGN_IN_CODES)("shows the badge and the message once for ?error=%s", async (code) => {
    signedOut("en");
    const html = renderToStaticMarkup(await page({ error: code }));
    const region = textOf(statusRegion(html));
    expect(occurs(region, "Not done")).toBe(1);
    expect(occurs(region, messagesFor("en").account.callbackFailed)).toBe(1);
    expect(occurs(textOf(html), messagesFor("en").account.callbackFailed)).toBe(1);
  });

  it("is the same line for every code in the table", async () => {
    signedOut("en");
    const lines = new Set<string>();
    for (const code of SIGN_IN_CODES) {
      lines.add(textOf(statusRegion(renderToStaticMarkup(await page({ error: code })))));
    }
    expect(lines.size).toBe(1);
  });
});

describe("failed sign-in message, Thai", () => {
  it.each(["state_mismatch", "access_denied"])(
    "shows the Thai badge and line for ?error=%s",
    async (code) => {
      signedOut("th");
      const region = textOf(statusRegion(renderToStaticMarkup(await page({ error: code }))));
      expect(occurs(region, "ทำไม่สำเร็จ")).toBe(1);
      expect(occurs(region, messagesFor("th").account.callbackFailed)).toBe(1);
    },
  );
});

describe("never echoes the address", () => {
  it.each<[string, Record<string, string | string[] | undefined>]>([
    ["markup in the value", { error: "<img src=x>" }],
    [
      "a description beside UNKNOWN",
      { error: "UNKNOWN", error_description: "Access blocked by provider" },
    ],
    ["two error values", { error: ["state_mismatch", "access_denied"] }],
  ])("gives the same message for %s and none of its text", async (_name, query) => {
    signedOut("en");
    const html = renderToStaticMarkup(await page(query));
    expect(occurs(textOf(statusRegion(html)), messagesFor("en").account.callbackFailed)).toBe(1);
    for (const echoed of ["<img", "img src", "UNKNOWN", "Access blocked", ...SIGN_IN_CODES]) {
      expect(html, echoed).not.toContain(echoed);
    }
  });
});

describe("no error, no message", () => {
  it.each<[string, Record<string, string | string[] | undefined>]>([
    ["no query", {}],
    ["an empty value", { error: "" }],
    ["an empty list", { error: [] }],
    ["other parameters", { code: "1", state: "s" }],
  ])("shows the sign-in form without a notice for %s", async (_name, query) => {
    signedOut("en");
    const html = renderToStaticMarkup(await page(query));
    expect(html).toContain('data-testid="sign-in-form"');
    expect(html).not.toContain(messagesFor("en").account.callbackFailed.slice(0, 20));
    expect(/<div role="status"[^>]*><\/div>/.test(html)).toBe(true);
  });
});

describe("signed in shows no failure", () => {
  it.each([{}, { error: "state_mismatch" }])("shows the signed-in view for %j", async (query) => {
    state.locale = "en";
    state.denied = null;
    state.session = {
      user: { email: "ana@example.com" },
      session: { activeOrganizationId: "ws-1" },
    };
    state.workspace = "Ana Studio";
    const html = renderToStaticMarkup(await page(query));
    expect(textOf(html)).toContain("Signed in as ana@example.com");
    expect(html).toContain("Ana Studio");
    expect(html).toContain(messagesFor("en").account.signOut);
    expect(html).not.toContain('data-testid="sign-in-form"');
    expect(textOf(html)).not.toContain("did not finish");
    expect(html).not.toContain("Not done");
  });
});

describe("not configured ignores error", () => {
  it("shows only the not-configured line for ?error=state_mismatch", async () => {
    state.locale = "en";
    state.denied = new MissingEnvError("DATABASE_URL");
    state.session = {
      user: { email: "ana@example.com" },
      session: { activeOrganizationId: "ws-1" },
    };
    const html = renderToStaticMarkup(await page({ error: "state_mismatch" }));
    expect(html).toContain(messagesFor("en").account.notConfigured);
    expect(html).not.toContain("data-signin-stage");
    expect(html).not.toContain("data-stage-caption");
    expect(textOf(html)).not.toContain("did not finish");
    expect(html).not.toContain("Not done");
    expect(html).not.toContain('data-testid="sign-in-form"');
  });
});

describe("no log", () => {
  it("writes no console line while the failed sign-in page renders", async () => {
    signedOut("en");
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => {}),
    );
    try {
      renderToStaticMarkup(
        await page({ error: "state_mismatch", error_description: "Access blocked by provider" }),
      );
      for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  });
});

// ORV-347 row 1 (`signin-screen-1`): the card, in order, and nothing else; row 2: no header, no
// navigation, only the language switch outside the card; row 11: the screen is its own dark boundary.
describe.each(["th", "en"] as const)(
  "/account signed out, the card and the screen, %s",
  (locale) => {
    const render = async () => {
      signedOut(locale);
      return renderToStaticMarkup(await page());
    };
    const account = messagesFor(locale).account;

    it("holds one h1 on account.signInHeading and the card's parts in order and nothing else", async () => {
      const html = await render();
      expect(html.match(/<h1[ >]/g)).toHaveLength(1);
      expect(/<h1[^>]*>(.*?)<\/h1>/.exec(html)?.[1]).toBe(account.signInHeading);
      const card = elementOf(html, "data-signin-card");
      const parts = elementOf(card, "data-signin-parts");
      const at = (needle: string) => parts.indexOf(needle);
      expect(at("<svg")).toBeGreaterThan(-1);
      expect(at("<svg")).toBeLessThan(at("<h1"));
      expect(at("<h1")).toBeLessThan(at('lang="en"'));
      expect(at('lang="en"')).toBeLessThan(at("<form"));
      expect(/<p [^>]*lang="en"[^>]*>(.*?)<\/p>/.exec(parts)?.[1]).toBe(account.brandLine);
      expect(parts).toContain(account.signInWithGoogle);
      // The card's words: the heading, the brand line and the button's label, nothing else.
      expect(textOf(card)).toBe(
        [account.signInHeading, account.brandLine, account.signInWithGoogle].join(""),
      );
    });

    it("has one button besides the language switch, one empty status region, and none of the old copy", async () => {
      const html = await render();
      const main = /<main[^>]*>(.*)<\/main>/s.exec(html)?.[1] ?? "";
      const withoutSwitch = main.replace(/<form[^>]*aria-label="[^"]*"[^>]*>.*?<\/form>/s, "");
      expect(withoutSwitch.match(/<button[ >]/g)).toHaveLength(1);
      expect(html.match(/role="status"/g)).toHaveLength(1);
      expect(/<div role="status"[^>]*><\/div>/.test(html)).toBe(true);
      // The app's old signed-out copy (the `signedOut` sentence, the old button and heading) is gone.
      const old = {
        th: ["ลงชื่อเข้าใช้ด้วยบัญชี Google แล้วระบบจะสร้างเวิร์กสเปซ", "ลงชื่อเข้าใช้ด้วย Google"],
        en: ["Sign in with your Google account", "Sign in with Google", "Account and workspace"],
      }[locale];
      for (const text of old) expect(textOf(html), text).not.toContain(text);
    });

    // ORV-350 rows 7 and 8: the stage mounts on the client only, so the server markup holds the card
    // and its button, the stage root named by `account.stageAlt` with no piece in it, then the caption.
    it("holds the button, the empty stage root named by account.stageAlt after it, and the caption", async () => {
      const html = await render();
      const stage = elementOf(html, "data-signin-stage");
      expect(stage).toMatch(/^<div [^>]*role="img"/);
      expect(stage).toContain(`aria-label="${account.stageAlt}"`);
      expect(stage).toMatch(/><\/div>$/);
      expect(stage).not.toContain("data-stage-pieces");
      expect(html).not.toContain("<img");
      const caption = elementOf(html, "data-stage-caption");
      expect(textOf(caption)).toBe(account.stageCaption);
      const at = (needle: string) => html.indexOf(needle);
      expect(at("<button")).toBeGreaterThan(-1);
      expect(at("<button")).toBeLessThan(at("data-signin-stage"));
      expect(at("data-signin-stage")).toBeLessThan(at("data-stage-caption"));
      expect(html.split("data-signin-stage")).toHaveLength(2);
    });

    // ORV-351 rows 12 and 13: the signed-out view's backdrop is the stage variant, the ground the glass
    // rules read, and it is the only backdrop on the page.
    it("draws the stage backdrop around the card and the stage, once", async () => {
      const html = await render();
      const backdrops = html.match(/<div [^>]*class="[^"]*\bds-backdrop\b[^"]*"[^>]*>/g) ?? [];
      expect(backdrops).toHaveLength(1);
      expect(backdrops[0]).toContain('data-variant="stage"');
      const at = (needle: string) => html.indexOf(needle);
      expect(at("ds-backdrop")).toBeLessThan(at("data-signin-card"));
      expect(at("ds-backdrop")).toBeLessThan(at("data-signin-stage"));
    });

    it("is its own dark boundary and holds no header, no nav and no link to the shell's routes", async () => {
      const html = await render();
      const m = webMessages[locale].app;
      expect(html).toMatch(/<div data-mode="dark" data-design-profile="neutral">/);
      expect(html).not.toContain("<header");
      expect(html).not.toContain("<nav");
      for (const href of ["/", "/directions", "/account"])
        expect(html, href).not.toContain(`href="${href}"`);
      // Outside the card only the language switch, named by the app's own label.
      expect(html).toMatch(new RegExp(`<form[^>]*aria-label="${m.languageSwitch}"[^>]*>`));
      expect(html.match(/<form[ >]/g)).toHaveLength(2);
    });
  },
);

// ORV-347 rows 19 to 22 and 24: the views that keep the shell draw its header themselves and open no
// boundary of their own; the example gives the lines and the way on.
describe.each(["th", "en"] as const)("/account in the shell views, %s", (locale) => {
  const account = messagesFor(locale).account;
  const shell = (workspace: string) => {
    state.locale = locale;
    state.denied = null;
    state.session = {
      user: { email: "ana@example.com" },
      session: { activeOrganizationId: "ws-1" },
    };
    state.workspace = workspace;
  };

  it("signed in: the header, the lines, the way on to /business and the sign-out button, no card and no stage", async () => {
    shell("Ana Studio");
    const html = renderToStaticMarkup(await page({ error: "state_mismatch" }));
    expect(html).toContain(`<nav aria-label="${webMessages[locale].app.nav}"`);
    expect(html).not.toContain("data-mode=");
    expect(textOf(html)).toContain(fill(account.signedInAs, { email: "ana@example.com" }));
    expect(textOf(html)).toContain(fill(account.workspace, { name: "Ana Studio" }));
    expect(html).toMatch(
      new RegExp(`<a [^>]*href="/business"[^>]*>(<[^>]*>)*${account.openBusinesses}`),
    );
    expect(html).toContain(account.signOut);
    expect(html).not.toContain("data-signin-card");
    expect(html).not.toContain("data-signin-stage");
    expect(html).not.toContain('data-variant="stage"');
    expect(html).not.toContain('role="status"');
    expect(html).not.toContain(account.problem);
  });

  it("signed in with no workspace name: the unnamed line, never the workspace line with nothing after it", async () => {
    shell("");
    const html = renderToStaticMarkup(await page());
    expect(textOf(html)).toContain(account.workspaceUnnamed);
    expect(textOf(html)).not.toContain(fill(account.workspace, { name: "" }).trim());
  });

  it("not configured: the header, the line, no button, no card", async () => {
    shell("Ana Studio");
    state.denied = new MissingEnvError("DATABASE_URL");
    const html = renderToStaticMarkup(await page({ error: "state_mismatch" }));
    expect(html).toContain(`<nav aria-label="${webMessages[locale].app.nav}"`);
    expect(html).toContain(account.notConfigured);
    expect(html).not.toContain("data-signin-card");
    expect(html).not.toContain('data-testid="sign-in-form"');
    expect(html).not.toContain(account.signInWithGoogle);
    expect(html).not.toContain("data-signin-stage");
    expect(html).not.toContain("data-stage-caption");
  });
});

// ORV-347 row 25: the page title is the design system's `account.title`, in the user's language.
describe("the page title", () => {
  it.each(["th", "en"] as const)(
    "is account.title of the design system catalog in %s",
    async (locale) => {
      state.locale = locale;
      expect(await generateMetadata()).toEqual({ title: messagesFor(locale).account.title });
    },
  );
});
