import {
  type BusinessView,
  logoFrameOf,
  type LogoFrameReady,
  type StoredEntry,
} from "@orivilo/intent-engine";
import type { Locale } from "../i18n/locale";
import { foundationProject, POSITIONING_VIEWS } from "./business-fixtures";
import { changeNotDecided, STAND_IN } from "./expression-fixtures";
import {
  answeredEntry,
  CORE_IDEA_TEXT,
  coreIdeaEntry,
  FIXTURE_NAME,
  givenEntry,
  lineupEntry,
  logoTypeEntry,
  nameEntry,
  PERSONALITY_ANSWERS,
  scriptsEntry,
  skippedEntry,
} from "./foundation-fixtures";
import { foundationOf } from "./guidebook-fixtures";
import {
  logoView,
  pickedSkippedView,
  pickedView,
  pickOf,
  readyFrameOf,
  roundOf,
  roundView,
} from "./logo-mark-fixtures";

/**
 * One fixture view per state of the next-step walk (ORV-346 spec `next-action-1`, `path-end-1`):
 * N1 to N14, D1, D2, X1 and X2. Every project is made by hand to show a state: nobody gave these
 * answers and nothing was saved. Each view goes through the engine's `toBusinessView`, built from
 * the fixture builders of the foundation, expression and logo mark stories, so a story shows what
 * the screen gets from a saved project. X2 is the one labelled fixture: no stored project makes the
 * colour rules give no result, so its Colour node is the node of `changeNotDecided` (the colour
 * stories' own labelled fixture) put on the settled project of D1.
 */

export const NEXT_STATE_IDS = [
  "N1",
  "N2",
  "N3",
  "N4",
  "N5",
  "N6",
  "N7",
  "N8",
  "N9",
  "N10",
  "N11",
  "N12",
  "N13",
  "N14",
  "D1",
  "D2",
  "X1",
  "X2",
] as const;

export type NextFixtureId = (typeof NEXT_STATE_IDS)[number];

const personality = (locale: Locale): StoredEntry => givenEntry(PERSONALITY_ANSWERS[locale]);
const idea = (locale: Locale): StoredEntry =>
  coreIdeaEntry(CORE_IDEA_TEXT[locale].statement, CORE_IDEA_TEXT[locale].remember);

/** The entries of the steps before Logo type, all settled: personality, architecture "no", name, core idea. */
const upToCoreIdea = (locale: Locale): StoredEntry[] => [
  personality(locale),
  answeredEntry(false),
  nameEntry(FIXTURE_NAME),
  idea(locale),
];

/** The ready frame of a project with these entries and no round, as the logo service reads it. */
const readyFrame = (locale: Locale, entries: StoredEntry[]): LogoFrameReady => {
  const frame = logoFrameOf(foundationProject(locale, "agreed", entries));
  if (frame.status !== "ready") throw new Error("fixture: the logo frame is not ready");
  return frame;
};

/** Every node settled but Colour, whose lineup is stored and whose rules gave no result (X2). */
const colourNotDecided = (locale: Locale): BusinessView => {
  const color = changeNotDecided(locale).foundation.find((n) => n.id === "color");
  if (color === undefined) throw new Error("fixture: no colour node");
  const settled = pickedView(locale, "ready");
  return {
    ...settled,
    foundation: settled.foundation.map((n) => (n.id === "color" ? color : n)),
  };
};

/** Typography is the only step left: everything else settled, the logo picked, no scripts answer (N14). */
const typographyLeft = (locale: Locale): BusinessView => {
  const entries = [...upToCoreIdea(locale), lineupEntry(STAND_IN), logoTypeEntry(false)];
  const round = roundOf(readyFrame(locale, entries));
  return foundationProject(locale, "agreed", entries, {
    newest: round,
    picked: pickOf(round, 1),
  });
};

/**
 * Colour is the only step left: the logo was picked on a one-colour round, the personality is given
 * and there is no lineup yet (N13).
 */
const colourLeft = (locale: Locale): BusinessView => {
  const round = roundOf(readyFrameOf(locale, "one-colour"));
  const entries = [...foundationOf(locale), scriptsEntry("thai-latin"), logoTypeEntry(false)];
  return foundationProject(locale, "agreed", entries, { newest: round, picked: pickOf(round, 1) });
};

/**
 * Personality skipped, every step before Colour settled and the logo picked, no lineup: Colour asks
 * for the personality, which no press on Colour can give (N12).
 */
const personalitySkipped = (locale: Locale): BusinessView => {
  const entries = [
    skippedEntry,
    answeredEntry(false),
    nameEntry(FIXTURE_NAME),
    idea(locale),
    logoTypeEntry(false),
    scriptsEntry("thai-latin"),
  ];
  const round = roundOf(readyFrame(locale, entries));
  return foundationProject(locale, "agreed", entries, {
    newest: round,
    picked: pickOf(round, 1),
  });
};

const VIEWS: Record<NextFixtureId, (locale: Locale) => BusinessView> = {
  // Value answer given, no draft stored: Draft, Write my own and Skip.
  N1: (l) => foundationProject(l, "open"),
  // No value answer: the gate is open and the card reads "Skipped for now".
  N2: (l) => POSITIONING_VIEWS[l].valueEmpty,
  // A draft of the newest intake stored, no choice.
  N3: (l) => POSITIONING_VIEWS[l].drafted,
  // Positioning agreed, nothing else stored.
  N4: (l) => foundationProject(l, "agreed"),
  N5: (l) => foundationProject(l, "agreed", [personality(l)]),
  N6: (l) => foundationProject(l, "agreed", [personality(l), answeredEntry(false)]),
  N7: (l) =>
    foundationProject(l, "agreed", [personality(l), answeredEntry(false), nameEntry(FIXTURE_NAME)]),
  N8: (l) => foundationProject(l, "agreed", upToCoreIdea(l)),
  // Every answer given, no round drawn: the frame is ready.
  N9: (l) => logoView(l, "ready"),
  N10: (l) => roundView(l, "ready", 4),
  // A round came back with no draft.
  N11: (l) => roundView(l, "ready", 0),
  N12: personalitySkipped,
  N13: colourLeft,
  N14: typographyLeft,
  D1: (l) => pickedView(l, "ready"),
  D2: pickedSkippedView,
  // Brand architecture answered "yes", everything else that can be answered settled.
  X1: (l) =>
    foundationProject(l, "agreed", [
      personality(l),
      answeredEntry(true),
      nameEntry(FIXTURE_NAME),
      idea(l),
      lineupEntry(STAND_IN),
      scriptsEntry("thai-latin"),
    ]),
  X2: colourNotDecided,
};

/** The fixture view of a state, in a locale. */
export const nextStepView = (id: NextFixtureId, locale: Locale): BusinessView => VIEWS[id](locale);
