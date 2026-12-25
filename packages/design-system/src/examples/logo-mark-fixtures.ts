import {
  type BusinessView,
  logoFrameOf,
  type LogoDraftVariation,
  type LogoFrameReady,
  type SavedBusiness,
  type StoredEntry,
  type StoredLogoPick,
  type StoredLogoRound,
} from "@orivilo/intent-engine";
import { foundationProject, SAVED_AT } from "./business-fixtures";
import { doneEntries, foundationOf, visualOf } from "./guidebook-fixtures";
import {
  answeredEntry,
  coreIdeaSkippedEntry,
  FIXTURE_NAME,
  HOSTILE_NAME,
  logoTypeEntry,
  scriptsEntry,
  skippedEntry,
} from "./foundation-fixtures";

/**
 * Fixture data for the logo mark stories (ORV-339 spec rows 19 to 29, fixtures (a) to (f) of row 1).
 * Every project and every round here is made by hand to show a state: nobody gave these answers, no
 * model drew these drafts and nothing was saved. The four draft images are small SVG pictures that
 * say FIXTURE in them, on a white, a black, a white and a near-black ground (gray.800), so the edge
 * of design I3 is proven by the fixture itself. They are data, never model output.
 */

type Locale = "th" | "en";

/** The model id a stored fixture round names: the pinned id, as a string; no model was called. */
export const LOGO_MODEL = "google/gemini-nano-banana-2.1";

/** The projects of row 1 that the screens use: fixtures (a), (b), (c), (d), (f) and a hostile name. */
export type LogoProject = "ready" | "one-colour" | "skipped" | "waiting-type" | "waiting-idea";

const entriesOf = (locale: Locale, project: LogoProject): StoredEntry[] => {
  switch (project) {
    case "ready":
      return doneEntries(locale);
    // `DONE` without `LINEUP` and with the personality skipped: no colour is decided and none is
    // carried from a personality (ORV-368 `colour-carry-1`), so the frame is one colour.
    case "one-colour":
      return [
        skippedEntry,
        ...foundationOf(locale).slice(1),
        scriptsEntry("thai-latin"),
        logoTypeEntry(false),
      ];
    // `DONE` with the core idea skipped.
    case "skipped":
      return [...foundationOf(locale).slice(0, 3), coreIdeaSkippedEntry, ...visualOf()];
    // `DONE` without `LOGO_TYPE`, with sub-brands answered yes: a missing logo type alone no longer
    // waits, because a stand-in draws it (ORV-368 `draft-values-1`).
    case "waiting-type":
      return doneEntries(locale)
        .slice(0, -1)
        .map((e) => (e.node === "architecture" ? answeredEntry(true) : e));
    // `DONE` without `IDEA`.
    case "waiting-idea":
      return [...foundationOf(locale).slice(0, 3), ...visualOf()];
  }
};

/** The project's view, with the stored logo rounds a story names. */
export const logoView = (
  locale: Locale,
  project: LogoProject,
  logo?: SavedBusiness["logo"],
): BusinessView => foundationProject(locale, "agreed", entriesOf(locale, project), logo);

/** The ready frame of a project; throws while it waits, so a story names a project that is ready. */
export const readyFrameOf = (locale: Locale, project: LogoProject): LogoFrameReady => {
  const frame = logoFrameOf(logoView(locale, project));
  if (frame.status !== "ready") throw new Error(`fixture ${project} is waiting`);
  return frame;
};

/** A stored round of a frame: the first `returned` drafts of the four, by variation. */
export const roundOf = (
  frame: LogoFrameReady,
  returned: 0 | 1 | 2 | 3 | 4 = 4,
  id = "round-1",
): StoredLogoRound => ({
  id,
  createdAt: SAVED_AT,
  modelId: LOGO_MODEL,
  promptVersion: "logo-image-2",
  frame,
  requested: 4,
  returned,
  estimateMicroUsd: 134_400,
  drafts: ([0, 1, 2, 3] as const).slice(0, returned).map((variation) => ({
    id: `${id}-draft-${variation}`,
    variation,
    mediaType: "image/png" as const,
  })),
});

/** The pick of one draft of a stored round (draft 2 by default). */
export const pickOf = (
  round: StoredLogoRound,
  variation: LogoDraftVariation = 1,
): StoredLogoPick => {
  const draft = round.drafts.find((d) => d.variation === variation);
  if (draft === undefined) throw new Error("the fixture round holds no such draft");
  return {
    draftId: draft.id,
    roundId: round.id,
    createdAt: SAVED_AT,
    variation,
    mediaType: draft.mediaType,
    modelId: round.modelId,
    promptVersion: round.promptVersion,
    frame: round.frame,
    against: null,
  };
};

/** A project with a round of `returned` drafts and no pick (rows 22, 23). */
export const roundView = (
  locale: Locale,
  project: LogoProject,
  returned: 0 | 1 | 2 | 3 | 4 = 4,
): BusinessView =>
  logoView(locale, project, {
    newest: roundOf(readyFrameOf(locale, project), returned),
    picked: null,
  });

/** A project with a round of four and draft `variation` picked (row 25). */
export const pickedView = (
  locale: Locale,
  project: LogoProject,
  variation: LogoDraftVariation = 1,
): BusinessView => {
  const round = roundOf(readyFrameOf(locale, project));
  return logoView(locale, project, { newest: round, picked: pickOf(round, variation) });
};

/**
 * A one-colour round, then colour decided on the board (row 25, second fixture): the round's frame
 * is `one-colour`'s, the project is `ready`'s.
 */
export const pickedAfterColourView = (
  locale: Locale,
  variation: LogoDraftVariation = 1,
): BusinessView => {
  const round = roundOf(readyFrameOf(locale, "one-colour"));
  return logoView(locale, "ready", { newest: round, picked: pickOf(round, variation) });
};

/** A one-colour round with no pick, on a project where colour is decided since (row 25, second fixture). */
export const roundAfterColourView = (locale: Locale): BusinessView =>
  logoView(locale, "ready", { newest: roundOf(readyFrameOf(locale, "one-colour")), picked: null });

/**
 * A pick from an older round than the newest (design D8): round 1 was drawn from `one-colour`'s
 * frame and picked; round 2 was drawn after colour was decided, and holds four other drafts.
 */
export const pickedOlderRoundView = (locale: Locale): BusinessView => {
  const older = roundOf(readyFrameOf(locale, "one-colour"), 4, "round-1");
  const newest = roundOf(readyFrameOf(locale, "ready"), 4, "round-2");
  return logoView(locale, "ready", { newest, picked: pickOf(older, 1) });
};

/** A pick on a project whose core idea was skipped, so the pick rests on a skipped step (row 26). */
export const pickedSkippedView = (locale: Locale): BusinessView => {
  const round = roundOf(readyFrameOf(locale, "skipped"));
  return logoView(locale, "skipped", { newest: round, picked: pickOf(round, 1) });
};

/** A round whose frame name is markup, which must show as literal text (row 29). */
export const hostileRoundView = (locale: Locale, picked: boolean): BusinessView => {
  const frame: LogoFrameReady = { ...readyFrameOf(locale, "ready"), name: HOSTILE_NAME };
  const round = roundOf(frame);
  return logoView(locale, "ready", {
    newest: round,
    picked: picked ? pickOf(round, 1) : null,
  });
};

// ----- the fixture images -----

const GROUNDS = ["#FFFFFF", "#000000", "#FFFFFF", "#1E1D26"] as const;
const INKS = ["#000000", "#FFFFFF", "#000000", "#FFFFFF"] as const;

/**
 * A square fixture picture as a data URL: a ground, a disc and the words "FIXTURE n, not drawn by an
 * AI". The four grounds are a white, a black, a white and the near-black of the dark card (gray.800).
 */
export const fixtureImage = (variation: number): string => {
  const ground = GROUNDS[variation % 4] as string;
  const ink = INKS[variation % 4] as string;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">` +
    `<rect width="1024" height="1024" fill="${ground}"/>` +
    `<circle cx="512" cy="420" r="260" fill="${ink}"/>` +
    `<text x="512" y="860" font-size="72" text-anchor="middle" fill="${ink}" font-family="sans-serif">FIXTURE ${variation + 1}</text>` +
    `<text x="512" y="940" font-size="44" text-anchor="middle" fill="${ink}" font-family="sans-serif">not drawn by an AI</text>` +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

/** The image path of each draft of a view's logo, by draft id: what the server gives the view. */
export const sourcesOf = (view: BusinessView): Record<string, string> => {
  const node = view.foundation.find((n) => n.id === "logo-mark");
  if (node === undefined || node.id !== "logo-mark") return {};
  const entries: Array<[string, string]> = [];
  for (const d of node.round?.drafts ?? []) entries.push([d.id, fixtureImage(d.variation)]);
  if (node.pick !== null) entries.push([node.pick.draftId, fixtureImage(node.pick.variation)]);
  return Object.fromEntries(entries);
};

/** The name the fixture projects carry, for the plays that read the alt text. */
export const LOGO_NAME = FIXTURE_NAME;

/**
 * The view with its stored round drawn black on white, as a round from before the colour rules was,
 * while the frame of now keeps its drafted colour (ORV-374 D16).
 */
export const blackRoundOf = (view: BusinessView): BusinessView => ({
  ...view,
  foundation: view.foundation.map((node) => {
    if (node.id !== "logo-mark" || node.round === null) return node;
    const frame = { ...node.round.frame };
    delete frame.colour;
    const left = (frame.drafts ?? []).filter((id) => id !== "color");
    delete frame.drafts;
    return {
      ...node,
      round: {
        ...node.round,
        frame: {
          ...frame,
          signature: null,
          madeWithout: ["color"],
          ...(left.length > 0 ? { drafts: left } : {}),
        },
      },
    };
  }),
});
