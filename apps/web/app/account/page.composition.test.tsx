import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { Denied } from "@orivilo/auth";
import { MissingEnvError } from "@orivilo/db";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";

/**
 * ORV-347 row 27 (tech notes 16): the account page composes the design system's `AccountScreen` and
 * writes nothing of the screen itself. The example is replaced here by one marker, so what is left
 * in `main` is what the page wrote:
 *
 * 1. `main` holds only the marker, in each of the three views;
 * 2. no source file of this folder holds `data-signin-card`, `data-signin-stage` or a `ds-` class;
 * 3. no source file of this folder holds a UI string: a JSX text, a string or template literal as a
 *    JSX child, or a string given to `aria-label`, `title`, `alt` or `placeholder`. Red samples of
 *    each form run below.
 */
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
const state = vi.hoisted(() => ({
  session: null as unknown,
  denied: null as unknown,
  /** The `view` the page gave the example last. */
  view: undefined as unknown,
}));
const actions = vi.hoisted(() => ({
  signInWithGoogle: async () => null,
  signOut: async () => {},
}));
vi.mock("../../i18n/locale", async () => {
  const { webMessages } = await import("../../i18n/messages");
  return { getWebMessages: async () => ({ locale: "en", m: webMessages.en }) };
});
vi.mock("../../i18n/LocaleSwitch", () => ({ LocaleSwitch: () => null }));
vi.mock("../ShellHeader", () => ({ ShellHeader: () => <header data-testid="shell-header" /> }));
vi.mock("../../server/auth", () => ({
  auth: () => ({ api: { getSession: async () => state.session } }),
  accessDeps: () => ({}),
}));
vi.mock("@orivilo/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@orivilo/auth")>()),
  withWorkspace: async () => {
    if (state.denied !== null) throw state.denied;
    return "Ana Studio";
  },
}));
vi.mock("./actions", () => actions);
vi.mock("@orivilo/design-system/examples", () => ({
  AccountScreen: ({ view }: { view: unknown }) => {
    state.view = view;
    return <span data-testid="account-screen" />;
  },
}));

const { default: AccountPage } = await import("./page");
const render = async () =>
  renderToStaticMarkup(await AccountPage({ searchParams: Promise.resolve({}) }));
const mainOf = (html: string) => /<main[^>]*>(.*)<\/main>/s.exec(html)?.[1];
const MARKER = '<span data-testid="account-screen"></span>';

describe("the page composes the example and nothing else", () => {
  it.each([
    ["signed out", null, null],
    [
      "not configured",
      { user: { email: "ana@example.com" }, session: { activeOrganizationId: "ws-1" } },
      new MissingEnvError("DATABASE_URL"),
    ],
    [
      "a Denied workspace",
      { user: { email: "ana@example.com" }, session: { activeOrganizationId: "ws-1" } },
      new Denied(404, "not-a-member"),
    ],
    [
      "signed in",
      { user: { email: "ana@example.com" }, session: { activeOrganizationId: "ws-1" } },
      null,
    ],
  ])("main holds only the example's marker: %s", async (_view, session, denied) => {
    state.session = session;
    state.denied = denied;
    const html = await render();
    expect(mainOf(html)).toBe(MARKER);
    expect(html.split("<main")).toHaveLength(2);
  });

  it("hands the example the signed-in view with the way on to /business and the sign-out action", async () => {
    state.session = {
      user: { email: "ana@example.com" },
      session: { activeOrganizationId: "ws-1" },
    };
    state.denied = null;
    await render();
    expect(state.view).toStrictEqual({
      kind: "signed-in",
      email: "ana@example.com",
      workspace: "Ana Studio",
      businessesHref: "/business",
      signOut: actions.signOut,
    });
  });

  it("hands the example the not-configured view, and the signed-out view with the form's own action", async () => {
    state.session = {
      user: { email: "ana@example.com" },
      session: { activeOrganizationId: "ws-1" },
    };
    state.denied = new MissingEnvError("DATABASE_URL");
    await render();
    expect(state.view).toStrictEqual({ kind: "not-configured" });
    state.session = null;
    state.denied = null;
    await render();
    expect(state.view).toMatchObject({ kind: "signed-out", pending: false, refusal: null });
    expect(typeof (state.view as { signIn: unknown }).signIn).toBe("function");
  });

  it("draws the shell header beside main in the views that keep the shell, and none when signed out", async () => {
    state.session = {
      user: { email: "ana@example.com" },
      session: { activeOrganizationId: "ws-1" },
    };
    state.denied = null;
    expect(await render()).toMatch(/^<header data-testid="shell-header"><\/header><main>/);
    state.session = null;
    expect(await render()).toMatch(/^<main>/);
  });
});

// ----- the source of the folder -----

const here = import.meta.dirname;
const sources = readdirSync(here)
  .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
  .map((file) => ({ file, text: readFileSync(path.join(here, file), "utf8") }));

describe("no card, stage or recipe class is written in apps/web/app/account", () => {
  it("scans the page, the form, the actions and the sign-in line", () => {
    expect(sources.map((s) => s.file).sort()).toEqual([
      "SignInForm.tsx",
      "actions.ts",
      "page.tsx",
      "sign-in-line.ts",
    ]);
  });

  it.each(sources)(
    "$file holds no data-signin-card, no data-signin-stage and no ds- class",
    ({ text }) => {
      expect(text).not.toContain("data-signin-card");
      expect(text).not.toContain("data-signin-stage");
      expect(text).not.toMatch(/["'`\s]ds-[a-z]/);
    },
  );
});

/** The UI-string forms found in a source: each entry names the form. */
function literalsIn(source: string): string[] {
  const sf = ts.createSourceFile("x.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const letters = /[\p{L}\p{N}]/u;
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node) && letters.test(node.text)) found.push("jsx text");
    if (ts.isJsxExpression(node) && ts.isJsxElement(node.parent)) {
      const e = node.expression;
      if (e && ts.isStringLiteralLike(e) && letters.test(e.text)) found.push("string child");
      if (e && ts.isTemplateExpression(e)) found.push("template child");
    }
    if (
      ts.isJsxAttribute(node) &&
      ["aria-label", "title", "alt", "placeholder"].includes(node.name.getText(sf))
    ) {
      const v = node.initializer;
      if (v && ts.isStringLiteral(v) && letters.test(v.text)) found.push("string attribute");
      if (
        v &&
        ts.isJsxExpression(v) &&
        v.expression &&
        ts.isStringLiteralLike(v.expression) &&
        letters.test(v.expression.text)
      )
        found.push("braced string attribute");
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

describe("no UI string is written in apps/web/app/account", () => {
  it.each(sources)("$file holds no JSX text, string child or labelled string", ({ text }) => {
    expect(literalsIn(text)).toEqual([]);
  });

  // One red sample for each form the guard blocks.
  it.each([
    ["jsx text", "const a = <p>Sign in</p>;"],
    ["string child", 'const a = <p>{"Sign in"}</p>;'],
    ["template child", "const a = <p>{`Sign ${x}`}</p>;"],
    ["string attribute", 'const a = <a aria-label="Sign in" />;'],
    ["string attribute", 'const a = <a title="Sign in" />;'],
    ["string attribute", 'const a = <img alt="Sign in" />;'],
    ["string attribute", 'const a = <input placeholder="Sign in" />;'],
    ["braced string attribute", 'const a = <a aria-label={"Sign in"} />;'],
  ])("is red for the form %s", (form, sample) => {
    expect(literalsIn(sample)).toContain(form);
  });

  it("is green for a catalog value, a space and a data attribute", () => {
    expect(literalsIn('const a = <p data-x="a b" lang="en">{m.title}{" "}</p>;')).toEqual([]);
  });
});
