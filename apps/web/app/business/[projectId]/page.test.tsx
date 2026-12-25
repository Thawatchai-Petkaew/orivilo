import { captureLines, expectLineShape } from "@orivilo/auth/log-testing";
import { MissingEnvError } from "@orivilo/db";
import { LocaleProvider, messagesFor } from "@orivilo/design-system";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { webMessages } from "../../../i18n/messages";

// ORV-281 tech notes T22 (spec rows 5, 7, 13 and 14 at the page): one project's board page, with the
// real loader and a service that holds two workspaces. Another workspace's id, an unknown id and an
// id not in UUID form must give one 404, the same in every byte the page can show.
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
const state = vi.hoisted(() => ({
  locale: "en" as "en" | "th",
  session: null as unknown,
  throws: null as unknown,
  /** Every id the service was asked for: an id not in UUID form must never get here. */
  asked: [] as string[],
  stored: null as unknown,
  /** The stored logo round and pick `open` answers with (ORV-339). */
  logo: { newest: null, picked: null } as unknown,
}));
vi.mock("../../../i18n/locale", async () => {
  const { webMessages: all } = await import("../../../i18n/messages");
  return { getWebMessages: async () => ({ locale: state.locale, m: all[state.locale] }) };
});
// The ready board is the client wrapper `ProjectBoard`, which reads the router and imports the action.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: () => {} }),
}));
vi.mock("../positioning-actions", () => ({ choosePositioning: async () => ({ ok: true }) }));
vi.mock("../../../server/auth", () => ({
  accessDeps: () => ({}),
  auth: () => ({
    api: {
      getSession: async () => {
        if (state.throws !== null) throw state.throws;
        return state.session;
      },
    },
  }),
}));

const MINE = "11111111-1111-4111-8111-111111111111";
const THEIRS = "33333333-3333-4333-8333-333333333333";
const UNKNOWN = "99999999-9999-4999-8999-999999999999";
const SAVED = new Date("2026-11-18T03:15:00Z");
const opened = (id: string, name: string, idea: string) => ({
  project: { id, name, createdAt: SAVED },
  intakeId: `intake-of-${id}`,
  reading: null,
  intake: { version: "intake-1", idea, customers: "พนักงานออฟฟิศ" },
  savedAt: SAVED,
});
/** Workspace A holds MINE and workspace B holds THEIRS; a row of another workspace reads as not found. */
const STORE: Record<string, Record<string, ReturnType<typeof opened>>> = {
  "ws-a": { [MINE]: opened(MINE, "ร้านกาแฟคั่วเอง", "ขายกาแฟคั่วสด") },
  "ws-b": { [THEIRS]: opened(THEIRS, "Other workspace shop", "Sells shoes") },
};
vi.mock("@orivilo/auth", async (importOriginal) => {
  const real = await importOriginal<typeof import("@orivilo/auth")>();
  return {
    ...real,
    businessService: () => ({
      async open(_h: Headers, workspaceId: string, id: string) {
        state.asked.push(id);
        if (state.stored !== null) throw new real.BusinessError("invalid-stored");
        const found = STORE[workspaceId]?.[id];
        if (!found) throw new real.BusinessError("not-found");
        return { ...found, logo: state.logo };
      },
    }),
  };
});

const page = await import("./page");
const { ProjectBoard } = await import("./ProjectBoard");

let capture: ReturnType<typeof captureLines>;
beforeEach(() => {
  capture = captureLines();
  vi.stubEnv("READ_ALLOWED_EMAILS", "reader@example.com");
  state.stored = null;
  state.logo = { newest: null, picked: null };
});
afterEach(() => {
  capture.restore();
  vi.unstubAllEnvs();
});

const person = (workspace: string | null) => ({
  user: { id: "u1", email: "reader@example.com" },
  session: { activeOrganizationId: workspace },
});

async function render(
  locale: "en" | "th",
  id: string,
  session: unknown = person("ws-a"),
  throws: unknown = null,
) {
  state.locale = locale;
  state.session = session;
  state.throws = throws;
  state.asked = [];
  return renderToStaticMarkup(
    <LocaleProvider locale={locale}>
      {await page.default({ params: Promise.resolve({ projectId: id }) })}
    </LocaleProvider>,
  );
}
/** What the page throws for a 404: the one signal Next turns into the one not-found page. */
async function notFoundOf(id: string, session: unknown = person("ws-a")) {
  try {
    await render("en", id, session);
  } catch (error) {
    return error as { message: string; digest?: string };
  }
  throw new Error("the page rendered");
}
const text = (markup: string) => markup.replace(/<[^>]*>/g, "");
const written = () => capture.lines.map((line) => expectLineShape(line));

describe("the route", () => {
  // T39 (ORV-292): the draft action takes the setting of the page that calls it, and a 20 s call
  // with its two transactions needs more than the default. ORV-340: the logo round's 60 s abort and
  // its writes need 90 s (tech notes section 6.5).
  it("sets maxDuration to 90", () => {
    expect(page.maxDuration).toBe(90);
  });

  it("is dynamic", () => {
    expect(page.dynamic).toBe("force-dynamic");
  });
});

// Rows 14 and 22 at the page (slice 2): the name as the one h1, the lede, the date, then the present
// board under the lede and no stacked node views. The viewer and the node views are the design
// system's stories; here the page proves what it hands the screen and where the board sits.
describe.each(["en", "th"] as const)("/business/[projectId] in %s", (locale) => {
  it("shows the saved project: the name, the lede, the date and the board under the lede", async () => {
    const html = await render(locale, MINE);
    const m = messagesFor(locale).business;
    expect(html.match(/<h1[^>]*>/g)).toHaveLength(1);
    expect(html).toContain("ร้านกาแฟคั่วเอง");
    expect(text(html)).toContain(m.board.lede);
    expect(text(html)).toMatch(locale === "th" ? /บันทึกเมื่อ .*2569/ : /Saved .*Nov 18, 2026/);
    // The board: one present region named by the catalog, after the lede, in the one main.
    const region = html.match(/<section[^>]*class="ds-board[^"]*"[^>]*>/g) ?? [];
    expect(region).toHaveLength(1);
    expect(region[0]).toContain('data-variant="present"');
    expect(region[0]).toContain(`aria-label="${m.board.label}"`);
    // The lede goes through `Phrases` (ORV-346), so its words are split in the markup: its place is
    // the header's description element, whose text is checked above.
    const lede = html.indexOf('class="ds-page-header__description');
    expect(lede).toBeGreaterThan(-1);
    expect(lede).toBeLessThan(html.indexOf('class="ds-board'));
    expect(html).toContain("ds-board__mode");
    expect(html).toContain(messagesFor(locale).board.readOnly);
    // The stacked node views of slice 1 are gone: no view, no answer text, until a node is opened.
    expect(html).not.toContain("data-node=");
    expect(html).not.toContain("ขายกาแฟคั่วสด");
    expect(html.match(/<main[\s>]/g)).toHaveLength(1);
    expect(state.asked).toEqual([MINE]);
  });

  // ORV-285 T19: a ready board goes through the wrapper with the view and the id from the route,
  // and the page asks the service for no positioning of its own here (the stub returns none).
  it("hands the wrapper the view, the project id and the catalog's lines", async () => {
    state.locale = locale;
    state.session = person("ws-a");
    state.throws = null;
    const main = (await page.default({ params: Promise.resolve({ projectId: MINE }) })) as {
      props: { children: { type: unknown; props: Record<string, unknown> } };
    };
    const wrapper = main.props.children;
    expect(wrapper.type).toBe(ProjectBoard);
    expect(wrapper.props["projectId"]).toBe(MINE);
    expect(wrapper.props["guidebookHref"]).toBe(`/business/${MINE}/guidebook`);
    expect(wrapper.props["view"]).toMatchObject({
      projectName: "ร้านกาแฟคั่วเอง",
      positioning: { gate: "open", statement: null },
    });
    expect(wrapper.props["errors"]).toBe(webMessages[locale].saved.errors);
    expect(wrapper.props["wait"]).toBe(webMessages[locale].wait);
    expect(wrapper.props["failure"]).toBe(webMessages[locale].failure);
    // ORV-341: no round is stored, so no draft has a path.
    expect(wrapper.props["logoSources"]).toEqual({});
  });

  // ORV-341 tech notes 7.1: the paths of the newest round's drafts and of the picked one come from
  // the server; the client wrapper builds none.
  it("hands the wrapper the path of each draft shown, built on the server", async () => {
    const frame = {
      status: "ready",
      logoType: "wordmark",
      name: "ORIVILO",
      coreIdea: { skipped: true },
      signature: null,
      displayStyle: null,
      madeWithout: ["color", "typography"],
      provisionalOn: ["core-idea"],
    };
    const base = {
      modelId: "google/gemini-nano-banana-2.1",
      promptVersion: "logo-image-1",
      frame,
    };
    state.logo = {
      newest: {
        ...base,
        id: "r-2",
        createdAt: "2026-11-18T06:00:00.000Z",
        requested: 4,
        returned: 2,
        estimateMicroUsd: 134_400,
        drafts: [
          { id: "r-2-draft-0", variation: 0, mediaType: "image/png" },
          { id: "r-2-draft-2", variation: 2, mediaType: "image/png" },
        ],
      },
      picked: {
        ...base,
        draftId: "r-1-draft-3",
        roundId: "r-1",
        createdAt: "2026-11-18T05:00:00.000Z",
        variation: 3,
        mediaType: "image/png",
      },
    };
    state.locale = locale;
    state.session = person("ws-a");
    state.throws = null;
    const main = (await page.default({ params: Promise.resolve({ projectId: MINE }) })) as {
      props: { children: { props: Record<string, unknown> } };
    };
    expect(main.props.children.props["logoSources"]).toEqual({
      "r-2-draft-0": "/api/logo-drafts/r-2-draft-0",
      "r-2-draft-2": "/api/logo-drafts/r-2-draft-2",
      "r-1-draft-3": "/api/logo-drafts/r-1-draft-3",
    });
  });

  it("writes one line with the route and outcome and no name or answer", async () => {
    await render(locale, MINE);
    expect(written()).toMatchObject([{ route: "business/openProject", outcome: "ok" }]);
    const all = JSON.stringify(capture.lines.map((l) => l.args));
    for (const secret of ["ร้านกาแฟ", "ขายกาแฟ", "ws-a", MINE, "reader@example.com"]) {
      expect(all).not.toContain(secret);
    }
  });
});

// ORV-302 T18 (spec row 13): the ready board is given the address of the guidebook, built from the
// id the loader accepted; a board that is not ready shows its notice and no link.
describe("links to the guidebook", () => {
  type Child = { type: unknown; props: Record<string, unknown> };
  const childOf = async (session: unknown, throws: unknown = null) => {
    state.locale = "en";
    state.session = session;
    state.throws = throws;
    const main = (await page.default({ params: Promise.resolve({ projectId: MINE }) })) as {
      props: { children: Child };
    };
    return main.props.children;
  };

  it("hands ProjectBoard the address of this project's guidebook", async () => {
    const child = await childOf(person("ws-a"));
    expect(child.type).toBe(ProjectBoard);
    expect(child.props["guidebookHref"]).toBe(`/business/${MINE}/guidebook`);
  });

  it.each([
    ["signed out", null, null],
    [
      "not on the approved list",
      {
        user: { id: "u2", email: "stranger@example.com" },
        session: { activeOrganizationId: "ws-a" },
      },
      null,
    ],
    ["no database set up", null, new MissingEnvError("DATABASE_URL")],
  ] as const)(
    "%s: the notice's props hold no guidebook address",
    async (_name, session, throws) => {
      const child = await childOf(session, throws);
      expect(child.type).not.toBe(ProjectBoard);
      expect(child.props["access"]).not.toBe("ready");
      expect(Object.keys(child.props)).not.toContain("guidebookHref");
    },
  );
});

// Row 13: another workspace's project, an unknown id and an id not in UUID form are one 404.
describe("another workspace", () => {
  const cases: Array<[string, string]> = [
    ["a project of another workspace", THEIRS],
    ["an unknown id", UNKNOWN],
    ["an id not in UUID form", "not-an-id"],
    ["an id with markup", "<script>alert(1)</script>"],
    ["an empty-looking id", "00000000-0000-0000-0000"],
  ];

  it.each(cases)("%s gives the not-found signal, and no page", async (_name, id) => {
    const error = await notFoundOf(id);
    expect(error.digest).toBe("NEXT_HTTP_ERROR_FALLBACK;404");
  });

  it("gives the same error in every field for the three kinds of id", async () => {
    const [other, unknown, form] = [
      await notFoundOf(THEIRS),
      await notFoundOf(UNKNOWN),
      await notFoundOf("not-an-id"),
    ];
    const shape = (e: { message: string; digest?: string }) =>
      JSON.stringify([e.message, e.digest]);
    expect(shape(unknown)).toBe(shape(other));
    expect(shape(form)).toBe(shape(other));
  });

  it("asks the service only for ids in UUID form, and writes a refusal line with no id", async () => {
    await notFoundOf("not-an-id");
    expect(state.asked).toEqual([]);
    await notFoundOf(THEIRS);
    expect(state.asked).toEqual([THEIRS]);
    expect(written().map((l) => [l["route"], l["outcome"], l["reason"]])).toEqual([
      ["business/openProject", "refused", "not-found"],
      ["business/openProject", "refused", "not-found"],
    ]);
    const all = JSON.stringify(capture.lines.map((l) => l.args));
    expect(all).not.toContain(THEIRS);
    expect(all).not.toContain("not-an-id");
  });

  it("a member of the other workspace sees it, and a person with no workspace gets the 404", async () => {
    const html = await render("en", THEIRS, person("ws-b"));
    expect(html).toContain("Other workspace shop");
    expect((await notFoundOf(THEIRS, person(null))).digest).toBe("NEXT_HTTP_ERROR_FALLBACK;404");
  });

  it("an intake row that fails its own check is the same 404, and an error line", async () => {
    state.stored = { bad: true };
    const error = await notFoundOf(MINE);
    expect(error.digest).toBe("NEXT_HTTP_ERROR_FALLBACK;404");
    expect(written()).toMatchObject([{ outcome: "failed", level: "error", reason: "failed" }]);
  });
});

// ORV-287 row 5 at the page: a project whose saved reading no longer parses reaches the page as the
// service gives it (`reading: null`, `orv287-unparsed-reading-1`). It shows the board as a project
// with no reading does: no "AI did not read" line and no "Read by AI" line, and one `ok` line.
describe.each(["en", "th"] as const)("a project with no usable reading in %s", (locale) => {
  it("opens the board with no AI line, as a project with no reading does", async () => {
    const html = await render(locale, MINE);
    const m = messagesFor(locale);
    expect(html).toContain('data-variant="present"');
    expect(text(html)).not.toContain(m.business.label.aiUnavailable);
    expect(text(html)).not.toMatch(/Read by AI|AI อ่านค่านี้/);
    expect(written()).toMatchObject([
      { route: "business/openProject", outcome: "ok", level: "info" },
    ]);
  });
});

// Rows 5 and 7 for the board.
describe.each(["en", "th"] as const)("/business/[projectId] without content in %s", (locale) => {
  const m = () => messagesFor(locale).business;

  it("signed out: the sign-in line and link, no board, nothing read", async () => {
    const html = await render(locale, MINE, null);
    expect(text(html)).toContain(m().signedOut);
    expect(html).not.toContain("data-node");
    expect(state.asked).toEqual([]);
  });

  it("not on the approved list: one line, no board", async () => {
    const html = await render(locale, MINE, {
      user: { id: "u2", email: "stranger@example.com" },
      session: { activeOrganizationId: "ws-a" },
    });
    expect(text(html)).toContain(m().notAllowed);
    expect(html).not.toContain("data-node");
    expect(html).not.toContain("stranger");
    expect(state.asked).toEqual([]);
  });

  it("no database set up: the line, no board", async () => {
    const html = await render(locale, MINE, null, new MissingEnvError("DATABASE_URL"));
    expect(text(html)).toContain(m().notConfigured);
    expect(html).not.toContain("data-node");
  });

  it("lets any other error through", async () => {
    await expect(render(locale, MINE, null, new Error("boom"))).rejects.toThrow("boom");
  });
});

// ORV-361 (design section 16): a page of the Brand Book opens the step it names in `?step=`.
describe("the step named in the address", () => {
  const openStepOf = async (step: string | string[] | undefined) => {
    state.throws = null;
    state.locale = "en";
    state.session = {
      user: { id: "u1", email: "reader@example.com" },
      session: { activeOrganizationId: "ws-a" },
    };
    const main = (await page.default({
      params: Promise.resolve({ projectId: MINE }),
      searchParams: Promise.resolve(step === undefined ? {} : { step }),
    })) as { props: { children: { type: unknown; props: Record<string, unknown> } } };
    expect(main.props.children.type).toBe(ProjectBoard);
    return main.props.children.props["openStep"];
  };

  it.each(["core-idea", "positioning", "logo-mark"])(
    "opens %s, a node of the board",
    async (id) => {
      expect(await openStepOf(id)).toBe(id);
    },
  );

  it.each([
    ["no step", undefined],
    ["an unknown id", "nothing"],
    ["markup", "<script>alert(1)</script>"],
    ["a list", ["core-idea", "positioning"]],
    ["an empty text", ""],
  ])("opens nothing for %s", async (_name, step) => {
    expect(await openStepOf(step)).toBeUndefined();
  });
});
