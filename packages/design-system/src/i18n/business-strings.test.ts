import {
  BUSINESS_FIELDS,
  BUSINESS_NODES,
  BUSINESS_READ_REASONS,
  CHROMATIC_FAMILIES,
  COLOR_DECISIONS,
  CULTURE_FLAGS,
  GUIDEBOOK_HYPOTHESIS,
  GUIDEBOOK_NOT_HELD,
  GUIDEBOOK_QUESTIONS,
  INTAKE_FIELDS,
  PERSONALITY_AXES,
  PROXY_QUESTIONS,
  START_QUESTIONS,
  TYPOGRAPHY_FAMILIES,
  TYPOGRAPHY_SCRIPTS,
} from "@orivilo/intent-engine";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  belowFloorLine,
  fieldLabel,
  fromModelNote,
  intakeLabel,
  nodeTitle,
  phraseParts,
  questionText,
  readReasonLine,
  scriptsWord,
  styleWord,
} from "../examples/business-text";
import { LOCALES } from "./locale";
import { type Messages, messagesFor } from "./messages/index";

/**
 * The business screens (ORV-281, task A5, T20) look the engine's keys up in `business.*`. These
 * tests hold the catalog to the engine's own words and keys, in both languages: the six
 * `business.question.*` lines are ORV-126's proxy question copy word for word, every key the engine
 * names resolves to a string, and the catalog holds the keys of the spec's Strings section and no
 * other.
 */

/** Walks a dotted key such as `business.question.offer` down the catalog. */
function at(catalog: unknown, key: string): unknown {
  return key.split(".").reduce<unknown>((node, part) => {
    return typeof node === "object" && node !== null
      ? (node as Record<string, unknown>)[part]
      : undefined;
  }, catalog);
}

function leafKeys(tree: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === "string"
      ? [`${prefix}${key}`]
      : leafKeys(value as Record<string, unknown>, `${prefix}${key}.`),
  );
}

/**
 * Every `business.*` key of the spec's Strings section, `home.openBusiness` apart (it lives in the
 * app). The positioning keys are those of ORV-285 PR 1 and, from ORV-292, PR 2's drafted options.
 */
const SPEC_KEYS = [
  "business.list.heading",
  "business.list.new",
  "business.list.empty",
  "business.intake.heading",
  "business.intake.lede",
  "business.intake.projectName",
  "business.intake.industry",
  "business.intake.website",
  "business.intake.optional",
  "business.intake.submit",
  "business.intake.pending",
  "business.intake.offerRequired",
  "business.intake.nameRequired",
  "business.intake.tooLong",
  "business.intake.websiteInvalid",
  "business.question.offer",
  "business.question.bestCustomer",
  "business.question.problem",
  "business.question.instead",
  "business.question.only",
  "business.question.why",
  "business.node.situation",
  "business.node.businessCore",
  "business.node.audience",
  "business.node.competitiveFrame",
  "business.node.positioning",
  "business.field.industry",
  "business.field.name",
  "business.field.website",
  "business.field.offer",
  "business.field.why",
  "business.field.customers",
  "business.field.problem",
  "business.field.category",
  "business.field.alternatives",
  "business.field.value",
  "business.field.statement",
  "business.state.proposed",
  "business.state.skipped",
  "business.state.empty",
  "business.state.gate",
  "business.state.awaitingChoice",
  "business.state.agreed",
  "business.positioning.gatePassed",
  "business.positioning.writeOwn",
  "business.positioning.save",
  "business.positioning.saving",
  "business.positioning.cancel",
  "business.positioning.statementRequired",
  "business.positioning.by.own",
  "business.positioning.stale",
  "business.positioning.draft",
  "business.positioning.drafting",
  "business.positioning.option",
  "business.positioning.draftedBy",
  "business.positioning.restsOn",
  "business.positioning.pick",
  "business.positioning.edit",
  "business.positioning.by.picked",
  "business.positioning.by.edited",
  "business.positioning.needsValue",
  "business.stillToAsk",
  "business.label.yourWords",
  "business.label.aiUnavailable",
  "business.label.confidence",
  "business.reading.confidence",
  "business.industry.awaitingTaxonomy",
  "business.website.notRead",
  "business.competitors.coloursNotRead",
  "business.board.savedAt",
  "business.board.label",
  "business.board.aiRead",
  "business.signedOut",
  "business.signInLink",
  "business.notAllowed",
  "business.notConfigured",
  "business.errors.aiNotConfigured",
  "business.errors.aiFailed",
  "business.errors.aiRateLimited",
  "business.errors.aiSpendCap",
  // ORV-291 PR 1: the Brand personality node. PR 2 adds the keys of the next block, PR 3 the core idea's.
  "business.node.identityFrame",
  "business.question.person",
  "business.question.never",
  "business.field.personality",
  "business.field.person",
  "business.field.never",
  "business.axis.playful.low",
  "business.axis.playful.high",
  "business.axis.expressive.low",
  "business.axis.expressive.high",
  "business.axis.structured.low",
  "business.axis.structured.high",
  "business.axis.warm.low",
  "business.axis.warm.high",
  "business.axis.premium.low",
  "business.axis.premium.high",
  "business.identity.axisLegend",
  "business.identity.leans",
  "business.identity.between",
  "business.identity.pointName",
  "business.identity.hypothesis",
  "business.identity.describe",
  "business.identity.save",
  "business.identity.axesRequired",
  "business.state.given",
  "business.state.waiting",
  "business.marks.unchecked",
  // ORV-291 PR 2 (ORV-295): Brand architecture and Name.
  "business.node.architecture",
  "business.node.name",
  "business.question.subBrands",
  "business.field.subBrands",
  "business.field.architecture",
  "business.field.workingName",
  "business.state.derived",
  "business.state.notInVersion",
  "business.marks.restsOn",
  "business.architecture.no",
  "business.architecture.yes",
  "business.architecture.save",
  "business.architecture.choiceRequired",
  "business.architecture.single",
  "business.architecture.because",
  "business.architecture.notInVersion",
  "business.name.give",
  "business.name.save",
  "business.name.required",
  "business.name.notScreened",
  // ORV-291 PR 3 (ORV-296): the core idea.
  "business.node.coreIdea",
  // ORV-376: the node of the brand words, its card, step and path (design section 6).
  "business.node.verbal",
  "business.next.checkWords",
  "business.panel.draftFirst",
  ...[
    ...["vision", "mission", "sampleOf", "noDraft", "more", "checked", "asks", "failed"],
    ...["use", "edit", "keep", "save", "required", "hide", "aiDraft", "newDraft"],
    ...["newDraftLine", "couldNot", "notTold", "samples", "hello", "offer", "doubt", "mistake"],
    ...["sounds", "avoid", "valueN", "messageN", "valueLine", "addValue", "addMessage"],
    ...["countValues", "countMessages", "up", "drop"],
  ].map((key) => `business.verbal.${key}`),
  ...["vision", "values", "voice", "messages"].map((key) => `business.book.page.${key}`),
  ...["vision", "mission", "values", "voice", "messages"].map((key) => `business.book.ask.${key}`),
  "business.book.values.lead",
  "business.book.messages.lead",
  "business.book.drafted",
  "business.question.remember",
  "business.field.remember",
  "business.field.coreIdea",
  "business.coreIdea.save",
  "business.coreIdea.statementRequired",
  "business.coreIdea.gatePassed",
  // ORV-298 PR 1: the Colour node. PR 2 and PR 3 add the typography and logo type keys.
  "business.node.color",
  "business.state.partly",
  "business.state.needsAnswer",
  "business.label.byRule",
  "business.decision.rule",
  "business.question.lineup",
  "business.field.lineup",
  "business.field.crowded",
  "business.field.signature",
  "business.field.neutral",
  "business.field.canvas",
  "business.color.give",
  "business.color.row",
  "business.color.brandName",
  "business.color.hex",
  "business.color.add",
  "business.color.remove",
  "business.color.save",
  "business.color.lineupRequired",
  "business.color.rowIncomplete",
  "business.color.hexInvalid",
  "business.color.nameRepeated",
  "business.color.lineupMax",
  "business.color.givenByYou",
  "business.color.crowdRule",
  "business.color.noneCrowded",
  ...CHROMATIC_FAMILIES.map((family) => `business.color.family.${family}`),
  "business.color.family.ink",
  "business.color.family.paper",
  ...COLOR_DECISIONS.neutral.map((value) => `business.color.neutral.${value}`),
  ...COLOR_DECISIONS.canvas.map((value) => `business.color.canvas.${value}`),
  "business.color.because.signature",
  "business.color.because.fallback",
  "business.color.because.neutral",
  "business.color.because.canvas",
  "business.color.waitsForLineup",
  "business.color.bothCrowded",
  "business.color.needsPersonality",
  "business.color.notDecided",
  "business.color.hypothesis",
  "business.color.familyOnly",
  // ORV-298 PR 2: the Typography node.
  "business.node.typography",
  "business.question.scripts",
  "business.typography.scripts.thaiLatin",
  "business.typography.scripts.thai",
  "business.typography.scripts.latin",
  "business.field.scripts",
  "business.field.readingFace",
  "business.field.displayFace",
  "business.typography.style.looped",
  "business.typography.style.loopless",
  "business.typography.style.latinSans",
  "business.typography.licence",
  "business.typography.because.reading",
  "business.typography.because.display",
  "business.typography.because.pairing",
  "business.typography.oneChoice",
  "business.typography.noPersonalityLink",
  // ORV-298 PR 3: the Logo type node.
  "business.node.logoType",
  "business.question.appIcon",
  "business.logoType.appIcon.yes",
  "business.logoType.appIcon.no",
  "business.field.appIcon",
  "business.field.logoType",
  "business.logoType.wordmark",
  "business.logoType.symbolPlusName",
  "business.logoType.because.wordmark",
  "business.logoType.because.longName",
  "business.logoType.because.appIcon",
  "business.logoType.nameLength",
  "business.logoType.hypothesis",
  "business.logoType.crowdingNotChecked",
  "business.logoType.otherTypes",
];

/**
 * The keys ORV-302 PR 1 adds (its spec's Strings table). A list of its own, so the ORV-298 PR 3 block
 * below keeps reading its slice of `SPEC_KEYS` to the end; the catalog test holds both lists.
 */
const GUIDEBOOK_KEYS = [
  "business.board.openGuidebook",
  "business.node.logoMark",
  "business.guidebook.title",
  "business.guidebook.byRule",
  "business.guidebook.draftNote",
  "business.guidebook.backToBoard",
  "business.guidebook.section.business",
  "business.guidebook.businessNote",
  "business.guidebook.section.foundation",
  "business.guidebook.section.visual",
  "business.guidebook.section.unconfirmed",
  "business.guidebook.unconfirmed.none",
  "business.guidebook.unconfirmed.restsOnIt",
  "business.guidebook.unconfirmed.nothing",
  "business.guidebook.section.notHeld",
  ...GUIDEBOOK_NOT_HELD.flatMap((id) => [
    `business.guidebook.notHeld.${id}.title`,
    `business.guidebook.notHeld.${id}.reason`,
  ]),
];

/**
 * The key ORV-339 slice S3 takes out ("Removed in S3" of its spec): the guidebook's old line for the
 * logo mark, whose words stop being true once the node ships. ORV-302's table still lists it.
 */
const GONE_IN_S3 = "business.guidebook.notYet.logoMark";

/**
 * The copy of the logo mark screens (ORV-339 spec "Copy keys in Thai and English", the one home of
 * every key, built by slice S3): `Key | English | Thai | Rows`. Read from the spec so the catalog is
 * held to it word for word; the keys, with `business.state.picked` and
 * `business.guidebook.logoMarkOpen` among them, join the catalog's list below.
 */
/**
 * A cell of the spec's copy table writes U+00A0 as `\u00a0` and U+200B as `\u200b` (parent spec v1.8,
 * the sentence under the table; design P3 and C5 to C8); the catalog holds the characters, which the
 * message files themselves write as those escapes.
 */
const marked = (cell: string) =>
  cell
    .replaceAll(String.fromCharCode(92) + "u00a0", String.fromCharCode(0xa0))
    .replaceAll(String.fromCharCode(92) + "u200b", String.fromCharCode(0x200b));

const LOGO_ROWS = (() => {
  const spec = readFileSync(
    path.join(import.meta.dirname, "../../../../docs/specs/ORV-339/spec.md"),
    "utf8",
  );
  const start = spec.indexOf("\n## Copy keys in Thai and English");
  const table = spec.slice(start, spec.indexOf("\n## Rules and bounds"));
  return table
    .split("\n")
    .filter((line) => line.startsWith("| `"))
    .map((line) => line.slice(2, -2).split(" | "))
    .map(([key, en, th]) => ({
      key: (key ?? "").replaceAll("`", ""),
      en: marked(en ?? ""),
      th: marked(th ?? ""),
    }));
})();
const LOGO_KEYS = LOGO_ROWS.map((row) => row.key);
/** Rows of that table nothing draws since the run gives its own reasons (ORV-374): gone. */
const GONE_WITH_THE_RUN = ["aiNotConfigured", "aiRateLimited", "aiSpendCap"].map(
  (key) => `business.logoMark.errors.${key}`,
);
const LOGO_LINES = LOGO_ROWS.filter((row) => !GONE_WITH_THE_RUN.includes(row.key));

/** The words of the Colour node's palette (ORV-363 design sections 3 and 7). */
const COLOUR_CARD_KEYS = [
  "business.color.on.dark",
  "business.color.part.text",
  "business.color.part.greyShort",
  "business.color.part.lines",
  "business.color.part.background",
];

/**
 * ORV-363 design section 8, built by ORV-389: the sentences that stop being true when AI proposes
 * the colour. The specs that wrote them keep their rows; the catalog holds none of them.
 */
const GONE_WITH_THE_OFFERS = [
  "give",
  "waitsForLineup",
  "bothCrowded",
  "bothCrowdedNext",
  "notDecided",
  "familyOnly",
  "palette.signatureRolesOpen",
  "own.label",
  "own.family",
  "own.noPalette",
  "own.check.feedback",
  "own.check.text",
  "own.check.page",
  "own.ink.dark",
  "own.ink.light",
  "own.notRunNoLineup",
  "own.notRunNoCanvas",
].map((key) => `business.color.${key}`);
/** The two rows the same design rewords: its own tables hold them now (below). */
const REWORDED_BY_THE_OFFERS = ["business.color.needsPersonality", "business.color.own.give"];
const stillSpecRows = <T extends { key: string }>(rows: T[]): T[] =>
  rows.filter(
    (row) => !GONE_WITH_THE_OFFERS.includes(row.key) && !REWORDED_BY_THE_OFFERS.includes(row.key),
  );

/**
 * The keys ORV-320 (slice 2 of ORV-314) adds under `business.color`: the Copy table rows of the
 * parent spec for the palette, the checks, their failures and the thin-lineup line. A list of its
 * own; the catalog test below holds it with the others. The owner's colour, the culture caution and
 * the image keys of the same table belong to slices 3 and 4 and are not here.
 */
const PALETTE_KEYS = [
  "palette.title",
  "palette.light",
  "palette.dark",
  "palette.trace",
  "palette.curated",
  "palette.signatureRolesOpen",
  "palette.secondColour",
  "palette.group.brand",
  "palette.group.text",
  "palette.group.action",
  "palette.group.selection",
  "palette.group.surface",
  "palette.group.focus",
  "checks.title",
  "checks.E1",
  "checks.E2",
  "checks.E3",
  "checks.E4",
  "checks.E5",
  "checks.E7",
  "checks.E8",
  "checks.pass",
  "checks.fail",
  "checks.notRun",
  "checks.notRunNoSignature",
  "checks.notRunNoPair",
  "checks.gate",
  "fail.crowded",
  "fail.order",
  "fail.trace",
  "fail.open",
  "fail.openRole",
  "fail.feedback",
  "fail.pair",
  "lineupThin",
].map((key) => `business.color.${key}`);

/**
 * The keys ORV-321 (slice 3 of ORV-314) adds under `business.color`: the Copy table rows of the
 * parent spec for the owner's colour, the Thai culture caution and the both-crowded next step. The
 * image keys (slice 4) and the `lineupChange.*` keys (below) are not here.
 */
const OWN_KEYS = [
  "own.give",
  "own.field",
  "own.save",
  "own.label",
  "own.family",
  "own.noPalette",
  "own.check.crowd",
  "own.check.feedback",
  "own.check.text",
  "own.check.page",
  "own.ink.dark",
  "own.ink.light",
  "own.notRunNoLineup",
  "own.notRunNoCanvas",
  "culture.yellow",
  "culture.political",
  "culture.source",
  "bothCrowdedNext",
].map((key) => `business.color.${key}`);

/** The three keys of the change editor (`lineup-change-1`, ORV-321 PR B): its opener, its note and its save. */
const LINEUP_CHANGE_KEYS = ["lineupChange.open", "lineupChange.note", "lineupChange.save"].map(
  (key) => `business.color.${key}`,
);

/** The nine keys of the image control (ORV-338, slice 4 of ORV-314): the parent spec's "Copy" rows `image.*`. */
const IMAGE_KEYS = [
  "image.choose",
  "image.hint",
  "image.limits",
  "image.proposal",
  "image.shares",
  "image.rule",
  "image.use",
  "image.unsure",
  "image.unreadable",
].map((key) => `business.color.${key}`);

/** The keys of the next step of the board (ORV-346 PR 1): the spec's Strings table, PR column 1. */
const NEXT_KEYS = [
  "title",
  "open",
  "pickOption",
  "pickDraft",
  "byRule",
  "doneTitle",
  "done",
  "doneSkippedTitle",
  "doneSkipped",
  "stopped",
  "path",
  "rail.done",
  "rail.waiting",
  "rail.stopped",
  "rail.open",
].map((key) => `business.next.${key}`);

/** The keys of the board's three stage names (ORV-346 PR 2, ORV-355): the spec's Strings table, PR column 2. */
const STAGE_KEYS = ["told", "strategy", "identity"].map((key) => `business.board.stage.${key}`);

/** The pointer panel's label and the lead nodes' word (ORV-346 PR 2, ORV-355 rows 6 and 7): the Strings table, PR column 2. */
const POINTER_KEYS = ["business.next.inView", "business.state.fromAnswers"];

/** The label of the brand's colour in a logo's "Drawn from" (ORV-364 tech notes section 2). */
const LOGO_COLOUR_KEYS = ["business.logoMark.frame.colour"];

/** The keys of the step panel beside the board and of its large picture (ORV-367 design section 12). */
const PANEL_KEYS = [
  "label",
  "allSteps",
  "stepOf",
  "back",
  "unsavedCard",
  "unsavedRail",
  "enlarge",
].map((key) => `business.panel.${key}`);

/** The words of the brand draft on its two nodes and of changing a saved answer (ORV-373). */
const DRAFT_KEYS = [
  ...["ask", "see", "drafting", "by", "chosen", "edited"].map((key) => `business.draft.${key}`),
  "business.panel.edit",
];

/** The words of the run on the board and on its form (ORV-374; ORV-368 design section 9). */
const RUN_KEYS = [
  "business.intake.submitRun",
  "business.intake.runCost",
  "business.intake.pendingRun",
  "business.run.drafting",
  "business.run.drawing",
  "business.run.usual.positioning",
  "business.run.usual.logo",
  "business.run.note",
  "business.run.stop",
  "business.run.stopping",
  "business.run.stoppingLine",
  "business.run.kept",
  "business.run.go",
  "business.run.goRest",
  "business.run.restStopped",
  "business.run.doneTitle",
  "business.run.partTitle",
  "business.run.doneLine",
  "business.run.lineOn",
  "business.run.lineStopped",
  "business.run.offline",
  "business.run.offlineLine",
  "business.run.refused",
  "business.run.refusedLine",
  "business.run.notDrafted",
  "business.run.notDrawn",
  "business.run.failed",
  "business.run.limit",
  "business.run.budget",
  "business.run.notSetUp",
  "business.run.retry",
  "business.run.offerTitle",
  "business.run.offerPictures",
  "business.run.offerCost",
  "business.run.offer",
  "business.mark.open",
  "business.mark.openPick",
  "business.mark.openConfirm",
  "business.mark.openAnswer",
  "business.logoType.nameAlone",
  ...["playful", "expressive", "structured", "warm", "premium"].flatMap((axis) => [
    `business.identity.end.${axis}.low`,
    `business.identity.end.${axis}.high`,
  ]),
  "business.mark.rules",
  "business.mark.form",
  "business.mark.changed",
  "business.mark.notDrafted",
  "business.mark.notDrawn",
  "business.mark.waits",
  "business.mark.waitsFull",
  "business.mark.choose",
  "business.mark.check",
  "business.mark.confirm",
  "business.mark.before",
  "business.mark.draftAgain",
  "business.mark.drawAgain",
  "business.mark.look",
  "business.mark.tryAgain",
  "business.mark.tryAfter",
  "business.mark.carried",
  "business.mark.assumed",
  "business.mark.assumedColor",
  "business.mark.assumedColorOwn",
  "business.run.changedTitle",
  "business.run.changedTitleOne",
  "business.run.changedLine",
  "business.panel.draftChanged",
  "business.panel.sourceChanged",
  "business.panel.keeps",
  "business.panel.draftAgain",
  "business.panel.drawAgain",
  // ORV-374 D19 to D39 (design.md section 7), and the lines of D26 without their last clause.
  "business.panel.keep",
  "business.panel.newIdeas",
  "business.coreIdea.newIdeas",
  "business.run.notStopped",
  "business.run.notStoppedLine",
  "business.run.lineNotStopped",
  "business.run.notStoppedIdleLine",
  "business.run.lineNotStoppedIdle",
  "business.run.retryCost",
  "business.intake.lostTitle",
  "business.intake.lostLine",
  "business.intake.lostList",
  "business.intake.sendAgain",
  "business.label.aiUnavailableRun",
  "business.errors.aiNotConfiguredRun",
  "business.errors.aiFailedRun",
  "business.errors.aiRateLimitedRun",
  "business.errors.aiSpendCapRun",
  "business.next.rail.drafted",
  "business.next.rail.drafting",
  "business.next.rail.drawing",
  "business.next.rail.notDrafted",
  "business.next.rail.answered",
  ...[
    "otherBrands",
    "allBrands",
    "answers",
    "language",
    "top",
    "part",
    "tools",
    "toLight",
    "toDark",
    "book",
    "line",
    "closeSteps",
  ].map((key) => `business.frame.${key}`),
  "business.next.rail.notDrawn",
  "business.next.checkPersonality",
  "business.next.confirmName",
];

/** The mark of a drafted value under "Drawn from" (ORV-368 review R2), and the next colour (D16). */
const DRAFT_MARK_KEYS = ["business.logoMark.frame.draft", "business.logoMark.frame.nextColour"];

/** The reason of the logo type's stand-in (ORV-368 tech notes section 5, R6). */
const STAND_IN_KEYS = ["business.logoType.because.book"];

/** The Colour card with a draft and both families crowded (ORV-380 R3). */
const NODE_CARD_KEYS = ["business.color.noSignature"];

/** The rules line under an offered colour of AI (ORV-376 sign-off V6). */
const OFFERED_COLOUR_KEYS = ["business.color.byRuleRest"];

describe("business catalog", () => {
  for (const locale of LOCALES) {
    const m = messagesFor(locale);

    it(`${locale}: holds the keys of the spec's Strings section and no other`, () => {
      const keys = leafKeys({ business: m.business });
      expect([...keys].filter((key) => !OFFER_KEYS.includes(key)).sort()).toEqual(
        [
          ...SPEC_KEYS,
          ...GUIDEBOOK_KEYS,
          ...LOGO_LINES.map((row) => row.key),
          ...DRAFT_MARK_KEYS,
          ...STAND_IN_KEYS,
          ...NODE_CARD_KEYS,
          ...OFFERED_COLOUR_KEYS,
          ...COLOUR_CARD_KEYS,
          ...PALETTE_KEYS,
          ...OWN_KEYS,
          ...LINEUP_CHANGE_KEYS,
          ...IMAGE_KEYS,
          ...NEXT_KEYS,
          ...STAGE_KEYS,
          ...POINTER_KEYS,
          ...PANEL_KEYS,
          ...DRAFT_KEYS,
          ...RUN_KEYS,
          ...LOGO_COLOUR_KEYS,
          // ORV-389: the step says under the compare line that nothing was compared.
          "business.mark.notCompared",
        ]
          .filter((key) => !GONE_WITH_THE_OFFERS.includes(key) && !OFFER_KEYS.includes(key))
          .sort(),
      );
    });

    it(`${locale}: every business.question line is word for word the ORV-126 proxy question`, () => {
      const wrong = PROXY_QUESTIONS.filter((q) => at(m, q.key) !== q[locale]).map((q) => q.id);
      expect(wrong).toEqual([]);
      // The `question` group is the proxy questions, the start question and the two questions of
      // ORV-298 with no ORV-126 id (`business.question.lineup`, PR 1, `business.question.scripts`,
      // PR 2, and `business.question.appIcon`, PR 3: new copy), and nothing else.
      expect(Object.keys(m.business.question)).toHaveLength(
        PROXY_QUESTIONS.length + START_QUESTIONS.length + 3,
      );
      for (const q of START_QUESTIONS) expect(at(m, q.key), q.key).toBe(q[locale]);
    });

    it(`${locale}: every proxy question id resolves to its own catalog line`, () => {
      for (const q of PROXY_QUESTIONS) expect(questionText(m, q.id)).toBe(q[locale]);
    });

    it(`${locale}: every business field label key the engine names resolves to that line`, () => {
      expect(BUSINESS_FIELDS).toHaveLength(10);
      for (const f of BUSINESS_FIELDS) {
        const line = at(m, f.labelKey);
        expect(typeof line, f.labelKey).toBe("string");
        expect(fieldLabel(m, f.id)).toBe(line);
      }
    });

    it(`${locale}: every intake field label is the catalog line INTAKE_FIELDS names`, () => {
      expect(INTAKE_FIELDS.map((f) => f.key)).toHaveLength(8);
      for (const f of INTAKE_FIELDS) {
        const line = at(m, f.question);
        expect(typeof line, f.question).toBe("string");
        expect(intakeLabel(m, f.key)).toBe(line);
      }
    });

    it(`${locale}: the five node titles are distinct, in fill order`, () => {
      const titles = BUSINESS_NODES.map((id) => nodeTitle(m, id));
      expect(titles).toEqual([
        m.business.node.situation,
        m.business.node.businessCore,
        m.business.node.audience,
        m.business.node.competitiveFrame,
        m.business.node.positioning,
      ]);
      expect(new Set(titles).size).toBe(5);
    });

    it(`${locale}: the gate line is the one of ORV-368 design section 9`, () => {
      expect(m.business.state.gate).toBe(
        {
          th: "จุดตัดสินใจ: ขั้นหลังจากนี้ยังไม่นับว่าเสร็จจนกว่าคุณจะเห็นชอบ",
          en: "A gate: nothing after this counts as done until you agree to it.",
        }[locale],
      );
    });

    it(`${locale}: spells the {max}, {date} and {value} slots`, () => {
      expect(m.business.intake.tooLong).toContain("{max}");
      expect(m.business.board.savedAt).toContain("{date}");
      expect(m.business.reading.confidence).toContain("{value}");
    });
  }
});

/**
 * The lines of the slice 3 rows (ORV-283, rows 31 and 33): one `business.errors.*` line for each
 * reason a result has no model reading, in the order the spec gives them, and the three lines the
 * view takes from the engine's ORV-128 table, word for word in each language.
 */
describe("business readings, strings", () => {
  const LINES = {
    en: {
      "ai-not-configured":
        "AI is not set up in this environment, so only your own words are shown.",
      "ai-failed": "AI could not read your answers, so only your own words are shown.",
      "ai-rate-limited":
        "You have reached the limit for AI readings, so only your own words are shown.",
      "ai-spend-cap":
        "This workspace has used its AI budget for this month, so only your own words are shown.",
    },
    th: {
      "ai-not-configured": "สภาพแวดล้อมนี้ยังไม่ได้ตั้งค่า AI จึงแสดงเฉพาะคำของคุณเอง",
      "ai-failed": "AI อ่านคำตอบของคุณไม่สำเร็จ จึงแสดงเฉพาะคำของคุณเอง",
      "ai-rate-limited": "ใช้ AI อ่านครบจำนวนที่กำหนดแล้ว จึงแสดงเฉพาะคำของคุณเอง",
      "ai-spend-cap": "เวิร์กสเปซนี้ใช้งบ AI ของเดือนนี้ครบแล้ว จึงแสดงเฉพาะคำของคุณเอง",
    },
  } as const;

  it("the engine names four reasons, in the order of the spec", () => {
    expect([...BUSINESS_READ_REASONS]).toEqual([
      "ai-not-configured",
      "ai-failed",
      "ai-rate-limited",
      "ai-spend-cap",
    ]);
  });

  for (const locale of LOCALES) {
    const m = messagesFor(locale);

    it(`${locale}: each reason gives its own line, word for word`, () => {
      for (const reason of BUSINESS_READ_REASONS) {
        expect(readReasonLine(m, reason), reason).toBe(LINES[locale][reason]);
      }
      expect(new Set(BUSINESS_READ_REASONS.map((r) => readReasonLine(m, r))).size).toBe(4);
    });
  }

  it("the model line is the engine's, with the saved model id", () => {
    expect(fromModelNote(messagesFor("en"), "anthropic/claude-sonnet-5.5")).toBe(
      "Read by AI (anthropic/claude-sonnet-5.5). Check it before you use it.",
    );
    expect(fromModelNote(messagesFor("th"), "anthropic/claude-sonnet-5.5")).toBe(
      "AI อ่านค่านี้ (anthropic/claude-sonnet-5.5) โปรดตรวจสอบก่อนนำไปใช้",
    );
  });

  it("the AI line reads the catalog", () => {
    const m = messagesFor("en");
    const changed: Messages = {
      ...m,
      brandReport: {
        ...m.brandReport,
        engine: { ...m.brandReport.engine, "evidence.fromModel": "Changed line ({model})" },
      },
    };
    expect(fromModelNote(changed, "m/1")).toBe("Changed line (m/1)");
    expect(fromModelNote(m, "m/1")).toBe("Read by AI (m/1). Check it before you use it.");
  });

  it("a reading below the floor says why, in each language", () => {
    const reading = { quality: ["quality.fewWords"] } as Parameters<typeof belowFloorLine>[1];
    expect(belowFloorLine(messagesFor("en"), reading)).toBe(
      "Too uncertain to use: the text has fewer than 20 words",
    );
    expect(belowFloorLine(messagesFor("th"), reading)).toBe(
      "ยังไม่แน่ชัดพอจะนำไปใช้: ข้อความมีไม่ถึง 20 คำ",
    );
  });
});

/**
 * The lines of the positioning gate (ORV-285, PR 1): the keys the spec's Strings table gives in both
 * languages, word for word, and `strategy.skip`, ORV-126's own line. None holds a middot or an em dash.
 */
describe("positioning gate, strings", () => {
  const LINES = {
    en: {
      "business.field.statement": "Positioning statement",
      "business.state.awaitingChoice": "Waiting for your choice",
      "business.state.agreed": "Agreed",
      "business.positioning.gatePassed": "You agreed to this positioning.",
      "business.positioning.writeOwn": "Write my own",
      "business.positioning.save": "Agree to this positioning",
      "business.positioning.saving": "Saving your choice",
      "business.positioning.cancel": "Cancel",
      "business.positioning.statementRequired":
        "Write your positioning before you agree to it, or cancel.",
      "business.positioning.by.own": "Written by you.",
      "business.positioning.stale":
        "Your business answers changed after you agreed to this. Check it again.",
      "strategy.skip": "Skip for now",
    },
    th: {
      "business.field.statement": "ข้อความจุดยืน",
      "business.state.awaitingChoice": "รอให้คุณเลือก",
      "business.state.agreed": "เห็นชอบแล้ว",
      "business.positioning.gatePassed": "คุณเห็นชอบจุดยืนนี้แล้ว",
      "business.positioning.writeOwn": "เขียนเอง",
      "business.positioning.save": "เห็นชอบจุดยืนนี้",
      "business.positioning.saving": "กำลังบันทึกสิ่งที่คุณเลือก",
      "business.positioning.cancel": "ยกเลิก",
      "business.positioning.statementRequired": "เขียนจุดยืนของคุณก่อนกดเห็นชอบ หรือกดยกเลิก",
      "business.positioning.by.own": "คุณเขียนเอง",
      "business.positioning.stale":
        "คำตอบเรื่องธุรกิจของคุณเปลี่ยนไปหลังจากที่คุณเห็นชอบข้อนี้ โปรดตรวจสอบอีกครั้ง",
      "strategy.skip": "ข้ามไปก่อน",
    },
  } as const;

  for (const locale of LOCALES) {
    const m = messagesFor(locale);

    it(`${locale}: each line is the spec's, word for word, and ORV-126's for strategy.skip`, () => {
      for (const [key, line] of Object.entries(LINES[locale])) {
        expect(at(m, key), key).toBe(line);
      }
    });

    it(`${locale}: no positioning line has a middot or an em dash`, () => {
      const keys = [
        ...leafKeys({ positioning: m.business.positioning }, "business."),
        ...leafKeys({ strategy: m.strategy }),
      ];
      expect(keys.length).toBeGreaterThan(0);
      for (const key of keys) expect(String(at(m, key)), key).not.toMatch(/[\u00B7\u2014]/);
    });
  }
});

/**
 * The lines of the drafted options (ORV-285 PR 2, built under ORV-292, spec "Strings"): the keys the
 * spec gives in both languages, word for word, and `strategy.draftedOptions`, ORV-126's own line.
 * None holds a middot or an em dash, and the `{n}` and `{model}` slots are spelled.
 */
describe("drafted options, strings", () => {
  const LINES = {
    en: {
      "business.positioning.draft": "Draft options from my answers",
      "business.positioning.drafting": "Drafting options",
      "business.positioning.option": "Option {n}",
      "business.positioning.draftedBy": "Drafted by AI ({model}). Check it before you use it.",
      "business.positioning.restsOn": "Rests on your words:",
      "business.positioning.pick": "Use this one",
      "business.positioning.edit": "Edit this one",
      "business.positioning.by.picked": "Drafted by AI ({model}) and picked by you.",
      "business.positioning.by.edited": "Drafted by AI ({model}) and edited by you.",
      "business.positioning.needsValue":
        "AI can draft options only after you say what customers get from you alone. Write your own, or skip for now.",
      "strategy.draftedOptions":
        "Drafted by AI from your answers. Pick one, edit it, or write your own.",
    },
    th: {
      "business.positioning.draft": "ร่างตัวเลือกจากคำตอบของฉัน",
      "business.positioning.drafting": "กำลังร่างตัวเลือก",
      "business.positioning.option": "ตัวเลือกที่ {n}",
      "business.positioning.draftedBy": "AI ร่างข้อความนี้ ({model}) โปรดตรวจสอบก่อนนำไปใช้",
      "business.positioning.restsOn": "อิงจากคำของคุณ:",
      "business.positioning.pick": "ใช้ข้อนี้",
      "business.positioning.edit": "แก้ไขข้อนี้",
      "business.positioning.by.picked": "AI ({model}) ร่าง และคุณเป็นผู้เลือก",
      "business.positioning.by.edited": "AI ({model}) ร่าง และคุณเป็นผู้แก้ไข",
      "business.positioning.needsValue":
        "AI จะร่างตัวเลือกได้เมื่อคุณบอกแล้วว่าลูกค้าได้อะไรจากคุณเท่านั้น เขียนเอง หรือข้ามไปก่อน",
      "strategy.draftedOptions": "AI ร่างจากคำตอบของคุณ เลือกหนึ่งข้อ แก้ไข หรือเขียนเอง",
    },
  } as const;

  for (const locale of LOCALES) {
    const m = messagesFor(locale);

    it(`${locale}: each line is the spec's, word for word, and ORV-126's for strategy.draftedOptions`, () => {
      for (const [key, line] of Object.entries(LINES[locale])) {
        expect(at(m, key), key).toBe(line);
      }
    });

    it(`${locale}: spells the {n} and {model} slots`, () => {
      expect(m.business.positioning.option).toContain("{n}");
      for (const line of [
        m.business.positioning.draftedBy,
        m.business.positioning.by.picked,
        m.business.positioning.by.edited,
      ]) {
        expect(line).toContain("{model}");
      }
    });
  }
});

/**
 * The lines of the Brand personality node (ORV-291 PR 1, spec "Strings"): each key in both
 * languages, word for word, the five axes' two ends in the order of `PERSONALITY_AXES`, and no
 * middot or em dash in any of them. `business.question.person` and `.never` are ORV-126's copy,
 * pinned to the engine's `PROXY_QUESTIONS` by the question tests above.
 */
describe("brand personality, strings", () => {
  const LINES = {
    en: {
      "business.node.identityFrame": "Brand personality",
      "business.question.person":
        "If your brand were a person, which three words would people use to describe them?",
      "business.question.never": "How should your brand never feel?",
      "business.field.personality": "Personality",
      "business.field.person": "Three words for your brand as a person",
      "business.field.never": "How it should never feel",
      "business.axis.playful.low": "Serious",
      "business.axis.playful.high": "Playful",
      "business.axis.expressive.low": "Quiet",
      "business.axis.expressive.high": "Bold",
      "business.axis.structured.low": "Free and loose",
      "business.axis.structured.high": "Orderly and precise",
      "business.axis.warm.low": "Cool and reserved",
      "business.axis.warm.high": "Warm and friendly",
      "business.axis.premium.low": "Everyday and easy to reach",
      "business.axis.premium.high": "Premium and exclusive",
      "business.identity.axisLegend": "From {low} to {high}",
      "business.identity.leans": "Leans towards {end}",
      "business.identity.between": "In the middle",
      "business.identity.hypothesis":
        "These five scales are ORIVILO's working words for a brand's personality, not a tested method.",
      "business.identity.describe": "Describe the personality",
      "business.identity.save": "Save this personality",
      "business.identity.axesRequired": "Choose a point on each of the five scales, or cancel.",
      "business.state.given": "Given by you",
      "business.state.waiting": "Waits for {nodes}",
      "business.marks.unchecked": "Not yet checked against: {nodes}",
    },
    th: {
      "business.node.identityFrame": "บุคลิกของแบรนด์",
      "business.question.person": "ถ้าแบรนด์ของคุณเป็นคนคนหนึ่ง คนอื่นจะใช้คำสามคำใดบรรยายเขา",
      "business.question.never": "แบรนด์ของคุณไม่ควรให้ความรู้สึกแบบไหน",
      "business.field.personality": "บุคลิก",
      "business.field.person": "สามคำที่บรรยายแบรนด์ถ้าเป็นคน",
      "business.field.never": "ความรู้สึกที่แบรนด์ไม่ควรให้",
      "business.axis.playful.low": "จริงจัง",
      "business.axis.playful.high": "ขี้เล่น",
      "business.axis.expressive.low": "เรียบนิ่ง",
      "business.axis.expressive.high": "โดดเด่น",
      "business.axis.structured.low": "อิสระ ยืดหยุ่น",
      "business.axis.structured.high": "เป็นระเบียบ แม่นยำ",
      "business.axis.warm.low": "สุขุม วางตัว",
      "business.axis.warm.high": "อบอุ่น เป็นกันเอง",
      "business.axis.premium.low": "ใช้ได้ทุกวัน เข้าถึงง่าย",
      "business.axis.premium.high": "หรูหรา พิเศษเฉพาะ",
      "business.identity.axisLegend": "จาก {low} ถึง {high}",
      "business.identity.leans": "ค่อนไปทาง {end}",
      "business.identity.between": "อยู่ตรงกลาง",
      "business.identity.hypothesis":
        "สเกลทั้งห้านี้เป็นคำที่ ORIVILO ใช้อธิบายบุคลิกแบรนด์ ยังไม่ใช่วิธีที่ผ่านการทดสอบ",
      "business.identity.describe": "บอกบุคลิกของแบรนด์",
      "business.identity.save": "บันทึกบุคลิกนี้",
      "business.identity.axesRequired": "เลือกระดับให้ครบทั้งห้าสเกล หรือกดยกเลิก",
      "business.state.given": "คุณกำหนดเอง",
      "business.state.waiting": "รอ {nodes} ก่อน",
      "business.marks.unchecked": "ยังไม่ได้ตรวจทานกับ: {nodes}",
    },
  } as const;

  for (const locale of LOCALES) {
    const m = messagesFor(locale);

    it(`${locale}: each line is the spec's, word for word`, () => {
      expect(Object.keys(LINES[locale])).toHaveLength(26);
      for (const [key, line] of Object.entries(LINES[locale])) {
        expect(at(m, key), key).toBe(line);
      }
    });

    it(`${locale}: the node title is the catalog's, and the two ends of the five scales are in axis order`, () => {
      expect(nodeTitle(m, "identity-frame")).toBe(m.business.node.identityFrame);
      for (const axis of PERSONALITY_AXES) {
        expect(typeof m.business.axis[axis].low, axis).toBe("string");
        expect(typeof m.business.axis[axis].high, axis).toBe("string");
        expect(m.business.axis[axis].low).not.toBe(m.business.axis[axis].high);
      }
      expect(Object.keys(m.business.axis)).toEqual([...PERSONALITY_AXES]);
    });

    it(`${locale}: spells the {low}, {high}, {n} and {nodes} slots`, () => {
      expect(m.business.identity.axisLegend).toContain("{low}");
      expect(m.business.identity.axisLegend).toContain("{high}");
      expect(m.business.identity.leans).toContain("{end}");
      // The middle point names no end: the question above it names both already.
      expect(m.business.identity.between).not.toContain("{");
      expect(m.business.state.waiting).toContain("{nodes}");
      expect(m.business.marks.unchecked).toContain("{nodes}");
    });

    it(`${locale}: no personality line has a middot or an em dash`, () => {
      for (const key of Object.keys(LINES[locale])) {
        expect(String(at(m, key)), key).not.toMatch(/[\u00B7\u2014]/);
      }
    });
  }
});

/**
 * The lines of Brand architecture and Name (ORV-291 PR 2, ORV-295, spec "Strings"): each key in both
 * languages, word for word; the question is ORV-126's start question and `strategy.provisional` is
 * ORV-126 "Missing strategy" word for word, read from ORV-126's spec so a changed catalog line goes
 * red (T33, spec row 24); no middot or em dash in any of them.
 */
describe("brand architecture and name, strings", () => {
  const LINES = {
    en: {
      "business.node.architecture": "Brand architecture",
      "business.node.name": "Name",
      "business.question.subBrands": "Does this brand sit above or below other brands?",
      "business.field.subBrands": "Other brands above or below",
      "business.field.architecture": "Architecture",
      "business.field.workingName": "Working name",
      "business.state.derived": "Worked out by a fixed rule",
      "business.state.notInVersion": "Not in this version",
      "business.marks.restsOn": "Rests on: {nodes}",
      "business.architecture.no": "No, it stands on its own",
      "business.architecture.yes": "Yes, it sits above or below other brands",
      "business.architecture.save": "Save this answer",
      "business.architecture.choiceRequired": "Choose one answer first.",
      "business.architecture.single": "Single brand, one unit",
      "business.architecture.because":
        "Worked out from your answer: this brand does not sit above or below other brands.",
      "business.architecture.notInVersion":
        "A brand that sits above or below other brands needs a brand architecture study, which this version does not do yet.",
      "business.name.give": "Give a working name",
      "business.name.save": "Use this working name",
      "business.name.required": "Write a working name, or cancel.",
      "business.name.notScreened": "Working name, not screened for trademarks.",
      "strategy.provisional": "Provisional. This rests on a step you skipped.",
    },
    th: {
      "business.node.architecture": "โครงสร้างแบรนด์",
      "business.node.name": "ชื่อแบรนด์",
      "business.question.subBrands": "แบรนด์นี้อยู่เหนือหรืออยู่ใต้แบรนด์อื่นหรือไม่",
      "business.field.subBrands": "แบรนด์อื่นที่อยู่เหนือหรือใต้",
      "business.field.architecture": "โครงสร้าง",
      "business.field.workingName": "ชื่อใช้งาน",
      "business.state.derived": "ได้จากกฎที่กำหนดไว้",
      "business.state.notInVersion": "ยังไม่มีในเวอร์ชันนี้",
      "business.marks.restsOn": "อิงกับ: {nodes}",
      "business.architecture.no": "ไม่ใช่ แบรนด์นี้อยู่เดี่ยว ๆ",
      "business.architecture.yes": "ใช่ แบรนด์นี้อยู่เหนือหรือใต้แบรนด์อื่น",
      "business.architecture.save": "บันทึกคำตอบนี้",
      "business.architecture.choiceRequired": "เลือกหนึ่งคำตอบก่อน",
      "business.architecture.single": "แบรนด์เดียว หน่วยเดียว",
      "business.architecture.because":
        "ได้จากคำตอบของคุณ: แบรนด์นี้ไม่ได้อยู่เหนือหรือใต้แบรนด์อื่น",
      "business.architecture.notInVersion":
        "แบรนด์ที่อยู่เหนือหรือใต้แบรนด์อื่น\u200bต้องศึกษาโครงสร้างแบรนด์ ซึ่งเวอร์ชันนี้ยังไม่ได้ทำ",
      "business.name.give": "ตั้งชื่อใช้งาน",
      "business.name.save": "ใช้ชื่อนี้",
      "business.name.required": "เขียนชื่อใช้งาน หรือกดยกเลิก",
      "business.name.notScreened": "ชื่อใช้งานชั่วคราว ยังไม่ได้ตรวจสอบเครื่องหมายการค้า",
      "strategy.provisional": "ชั่วคราว เพราะอิงกับขั้นตอนที่คุณข้ามไว้",
    },
  } as const;

  const orv126 = readFileSync(
    path.join(import.meta.dirname, "../../../../docs/specs/ORV-126/spec.md"),
    "utf8",
  );
  const PROVISIONAL = /^- `strategy\.provisional`: en "([^"]*)"; th "([^"]*)"$/m;

  it("finds ORV-126's strategy.provisional line", () => {
    expect(orv126.match(PROVISIONAL)).not.toBeNull();
  });

  for (const locale of LOCALES) {
    const m = messagesFor(locale);

    it(`${locale}: each line is the spec's, word for word`, () => {
      expect(Object.keys(LINES[locale])).toHaveLength(21);
      for (const [key, line] of Object.entries(LINES[locale])) {
        expect(at(m, key), key).toBe(line);
      }
    });

    it(`${locale}: strategy.provisional is ORV-126 'Missing strategy' word for word`, () => {
      const home = orv126.match(PROVISIONAL);
      expect(m.strategy.provisional).toBe(home?.[locale === "en" ? 1 : 2]);
    });

    it(`${locale}: the question of the choice is the start question of ORV-126`, () => {
      expect(START_QUESTIONS).toHaveLength(1);
      expect(m.business.question.subBrands).toBe(START_QUESTIONS[0]?.[locale]);
    });

    it(`${locale}: the node titles are the catalog's and spell the {nodes} slot of the new mark line`, () => {
      expect(nodeTitle(m, "architecture")).toBe(m.business.node.architecture);
      expect(nodeTitle(m, "name")).toBe(m.business.node.name);
      expect(m.business.marks.restsOn).toContain("{nodes}");
    });

    it(`${locale}: no line has a middot or an em dash`, () => {
      for (const key of Object.keys(LINES[locale])) {
        expect(String(at(m, key)), key).not.toMatch(/[\u00b7\u2014]/);
      }
    });
  }
});

/**
 * ORV-298 PR 1, spec row 16 (T22): the Colour node's keys, word for word. The copy of record is the
 * spec's "Strings" table; the test reads its rows marked PR 1 and holds the catalog to them in both
 * languages, so a one-word edit of a catalog line, English or Thai, goes red. It also holds every
 * colour word to the engine's own lists (each family `auditLineup` can name, each value of
 * `neutral` and `canvas`) and every PR 1 line free of a middot and an em dash.
 */
describe("expression, colour strings", () => {
  const spec = readFileSync(
    path.join(import.meta.dirname, "../../../../docs/specs/ORV-298/spec.md"),
    "utf8",
  );
  const table = spec.slice(spec.indexOf("\n## Strings"), spec.indexOf("\n## Acceptance criteria"));
  const rows = table
    .split("\n")
    .filter((line) => line.startsWith("| `"))
    .map((line) => line.slice(2, -2).split(" | "))
    .filter((cells) => cells.length === 4 && cells[3] === "1")
    .map(([key, en, th]) => ({
      key: (key ?? "").replaceAll("`", ""),
      en: en ?? "",
      th: th ?? "",
    }));

  it("reads the fifty-three PR 1 rows of the spec's Strings table", () => {
    expect(rows).toHaveLength(53);
    expect(new Set(rows.map((row) => row.key)).size).toBe(53);
  });

  it("is the whole PR 1 set of this test file's key list", () => {
    const first = SPEC_KEYS.indexOf("business.node.color");
    const end = SPEC_KEYS.indexOf("business.node.typography");
    expect(rows.map((row) => row.key).sort()).toEqual([...SPEC_KEYS.slice(first, end)].sort());
  });

  for (const locale of LOCALES) {
    const m = messagesFor(locale);

    it(`${locale}: each PR 1 line is the spec's, word for word`, () => {
      // `givenByYou` changed in ORV-314 v2.4 (open question 11) and `business.label.byRule` in v2.5
      // (a no-break space before AI); the parent's Copy table holds their text now, in "image
      // strings" below, and ORV-298's table keeps the first wording.
      const moved = ["business.color.givenByYou", "business.label.byRule"];
      for (const row of stillSpecRows(rows).filter((r) => !moved.includes(r.key))) {
        expect(at(m, row.key), row.key).toBe(row[locale]);
      }
    });

    it(`${locale}: no PR 1 line has a middot or an em dash`, () => {
      for (const row of rows) expect(String(at(m, row.key)), row.key).not.toMatch(/[\u00b7\u2014]/);
    });

    it(`${locale}: every colour family the audit can name has a word, and the words differ`, () => {
      const families = [...CHROMATIC_FAMILIES, "ink", "paper"] as const;
      const words = families.map((family) => m.business.color.family[family]);
      expect(words.every((word) => word.trim() !== "")).toBe(true);
      expect(new Set(words).size).toBe(families.length);
      expect(Object.keys(m.business.color.family).sort()).toEqual([...families].sort());
      expect(Object.keys(m.business.color.neutral)).toEqual([...COLOR_DECISIONS.neutral]);
      expect(Object.keys(m.business.color.canvas)).toEqual([...COLOR_DECISIONS.canvas]);
    });
  }

  it("spells the slots of the reasons: points, families, the rule and the row", () => {
    for (const locale of LOCALES) {
      const { color, decision } = messagesFor(locale).business;
      expect(color.because.signature).toContain("{expressive}");
      expect(color.because.signature).toContain("{warm}");
      expect(color.because.fallback).toContain("{preferred}");
      expect(color.because.neutral).toContain("{warm}");
      expect(color.because.canvas).toContain("{premium}");
      expect(color.remove).toContain("{name}");
      expect(color.row).toContain("{n}");
      expect(decision.rule).toContain("{rule}");
    }
  });
});

/**
 * ORV-298 PR 2, spec row 26 (T31): the Typography node's keys, word for word. The copy of record is
 * the spec's "Strings" table; the test reads its rows marked PR 2 and holds the catalog to them in
 * both languages, so a one-word edit of a catalog line, English or Thai, goes red. The three family
 * and licence names are not catalog lines: they are shown as written, the same in both languages.
 */
describe("expression, typography strings", () => {
  const spec = readFileSync(
    path.join(import.meta.dirname, "../../../../docs/specs/ORV-298/spec.md"),
    "utf8",
  );
  const table = spec.slice(spec.indexOf("\n## Strings"), spec.indexOf("\n## Acceptance criteria"));
  const rows = table
    .split("\n")
    .filter((line) => line.startsWith("| `"))
    .map((line) => line.slice(2, -2).split(" | "))
    .filter((cells) => cells.length === 4 && cells[3] === "2")
    .map(([key, en, th]) => ({
      key: (key ?? "").replaceAll("`", ""),
      en: en ?? "",
      th: th ?? "",
    }));

  it("reads the seventeen PR 2 rows of the spec's Strings table", () => {
    expect(rows).toHaveLength(17);
    expect(new Set(rows.map((row) => row.key)).size).toBe(17);
  });

  it("is the whole PR 2 set of this test file's key list", () => {
    const first = SPEC_KEYS.indexOf("business.node.typography");
    const end = SPEC_KEYS.indexOf("business.node.logoType");
    expect(rows.map((row) => row.key).sort()).toEqual([...SPEC_KEYS.slice(first, end)].sort());
  });

  for (const locale of LOCALES) {
    const m = messagesFor(locale);

    it(`${locale}: each PR 2 line is the spec's, word for word`, () => {
      for (const row of rows) expect(at(m, row.key), row.key).toBe(row[locale]);
    });

    it(`${locale}: no PR 2 line has a middot or an em dash`, () => {
      for (const row of rows) expect(String(at(m, row.key)), row.key).not.toMatch(/[\u00b7\u2014]/);
    });

    it(`${locale}: the three answers and the three styles have words, and the words differ`, () => {
      const answers = TYPOGRAPHY_SCRIPTS.map((scripts) => scriptsWord(m, scripts));
      expect(answers.every((word) => word.trim() !== "")).toBe(true);
      expect(new Set(answers).size).toBe(TYPOGRAPHY_SCRIPTS.length);
      const styles = [...new Set(TYPOGRAPHY_FAMILIES.map((family) => family.style))];
      expect(Object.keys(m.business.typography.style).sort()).toEqual([...styles].sort());
      const words = styles.map((style) => styleWord(m, style));
      expect(words.every((word) => word.trim() !== "")).toBe(true);
      expect(new Set(words).size).toBe(styles.length);
    });
  }

  it("spells the {licence} slot of the licence line", () => {
    for (const locale of LOCALES) {
      expect(messagesFor(locale).business.typography.licence).toContain("{licence}");
    }
  });
});

/**
 * ORV-298 PR 3, spec row 39 (T39): the Logo type node's keys, word for word. The copy of record is
 * the spec's "Strings" table; the test reads its rows marked PR 3 and holds the catalog to them in
 * both languages, so a one-word edit of a catalog line, English or Thai, goes red. It also holds the
 * slots of the name length line to the engine's outcome (the name, its length and the bound).
 */
describe("expression, logo type strings", () => {
  const spec = readFileSync(
    path.join(import.meta.dirname, "../../../../docs/specs/ORV-298/spec.md"),
    "utf8",
  );
  const table = spec.slice(spec.indexOf("\n## Strings"), spec.indexOf("\n## Acceptance criteria"));
  const rows = table
    .split("\n")
    .filter((line) => line.startsWith("| `"))
    .map((line) => line.slice(2, -2).split(" | "))
    .filter((cells) => cells.length === 4 && cells[3] === "3")
    .map(([key, en, th]) => ({
      key: (key ?? "").replaceAll("`", ""),
      en: en ?? "",
      th: th ?? "",
    }));

  it("reads the fifteen PR 3 rows of the spec's Strings table", () => {
    expect(rows).toHaveLength(15);
    expect(new Set(rows.map((row) => row.key)).size).toBe(15);
  });

  it("is the whole PR 3 set of this test file's key list", () => {
    const first = SPEC_KEYS.indexOf("business.node.logoType");
    expect(rows.map((row) => row.key).sort()).toEqual([...SPEC_KEYS.slice(first)].sort());
  });

  for (const locale of LOCALES) {
    const m = messagesFor(locale);

    it(`${locale}: each PR 3 line is the spec's, word for word`, () => {
      for (const row of rows) expect(at(m, row.key), row.key).toBe(row[locale]);
    });

    it(`${locale}: no PR 3 line has a middot or an em dash`, () => {
      // Built from the code points, so this file holds neither character itself (the copy check).
      const banned = new RegExp(`[${String.fromCharCode(0xb7, 0x2014)}]`);
      for (const row of rows) expect(String(at(m, row.key)), row.key).not.toMatch(banned);
    });

    it(`${locale}: the node title and the field read alike, and the two answers differ`, () => {
      expect(nodeTitle(m, "logo-type")).toBe(m.business.node.logoType);
      expect(m.business.field.logoType).toBe(m.business.node.logoType);
      expect(m.business.logoType.appIcon.yes).not.toBe(m.business.logoType.appIcon.no);
    });
  }

  it("spells the {name}, {n} and {max} slots of the name length line", () => {
    for (const locale of LOCALES) {
      const line = messagesFor(locale).business.logoType.nameLength;
      expect(line).toContain("{name}");
      expect(line).toContain("{n}");
      expect(line).toContain("{max}");
    }
  });
});

/**
 * The lines of the Core idea node (ORV-291 PR 3, ORV-296, spec "Strings"): each key in both
 * languages, word for word; `business.question.remember` is ORV-126's proxy question and equals the
 * engine's `core-idea.proxy.remember` (T42, spec row 37); no middot or em dash in any of them.
 */
describe("core idea, strings", () => {
  const LINES = {
    en: {
      "business.node.coreIdea": "Core idea",
      "business.question.remember":
        "After someone meets your brand, what one thing should they remember?",
      "business.field.remember": "The one thing to remember",
      "business.field.coreIdea": "Core idea",
      "business.coreIdea.save": "Agree to this core idea",
      "business.coreIdea.statementRequired":
        "Write your core idea before you agree to it, or cancel.",
      "business.coreIdea.gatePassed": "You agreed to this core idea.",
    },
    th: {
      "business.node.coreIdea": "แนวคิดหลัก",
      "business.question.remember": "หลังจากได้รู้จักแบรนด์ของคุณ คุณอยากให้คนจำอะไรได้หนึ่งอย่าง",
      "business.field.remember": "สิ่งเดียวที่อยากให้คนจำ",
      "business.field.coreIdea": "แนวคิดหลัก",
      "business.coreIdea.save": "เห็นชอบแนวคิดหลักนี้",
      "business.coreIdea.statementRequired": "เขียนแนวคิดหลักของคุณก่อนกดเห็นชอบ หรือกดยกเลิก",
      "business.coreIdea.gatePassed": "คุณเห็นชอบแนวคิดหลักนี้แล้ว",
    },
  } as const;

  for (const locale of LOCALES) {
    const m = messagesFor(locale);

    it(`${locale}: each line is the spec's, word for word`, () => {
      expect(Object.keys(LINES[locale])).toHaveLength(7);
      for (const [key, line] of Object.entries(LINES[locale])) {
        expect(at(m, key), key).toBe(line);
      }
    });

    it(`${locale}: the question is the engine's core-idea.proxy.remember, ORV-126's copy`, () => {
      const question = PROXY_QUESTIONS.find((q) => q.id === "core-idea.proxy.remember");
      expect(question?.key).toBe("business.question.remember");
      expect(m.business.question.remember).toBe(question?.[locale]);
      expect(questionText(m, "core-idea.proxy.remember")).toBe(question?.[locale]);
    });

    it(`${locale}: the node title is the catalog's, the field and the node read alike`, () => {
      expect(nodeTitle(m, "core-idea")).toBe(m.business.node.coreIdea);
      expect(m.business.field.coreIdea).toBe(m.business.node.coreIdea);
    });

    it(`${locale}: no line has a middot or an em dash`, () => {
      for (const key of Object.keys(LINES[locale])) {
        expect(String(at(m, key)), key).not.toMatch(/[\u00b7\u2014]/);
      }
    });
  }
});

/**
 * The lines of the guidebook (ORV-302 PR 1, spec "Strings"): every PR 1 row of the spec's table in
 * both languages, word for word; `business.guidebook.section.unconfirmed` is ORV-126's copy for the
 * guidebook section `unconfirmed`; every question key the engine's closed table names (the visual
 * ones included, tech notes T13) and every hypothesis key resolve in both catalogs; no middot or em dash.
 */
describe("guidebook, strings", () => {
  const read = (spec: string) =>
    readFileSync(path.join(import.meta.dirname, `../../../../docs/specs/${spec}/spec.md`), "utf8");
  const spec = read("ORV-302");
  const table = spec.slice(spec.indexOf("\n## Strings"), spec.indexOf("\n## Acceptance criteria"));
  const specRows = table
    .split("\n")
    .filter((line) => line.startsWith("| `"))
    .map((line) => line.slice(2, -2).split(" | "))
    .filter((cells) => cells.length === 4 && cells[3] === "1")
    .map(([key, en, th]) => ({
      key: (key ?? "").replaceAll("`", ""),
      en: en ?? "",
      th: th ?? "",
    }));
  // ORV-339 slice S3 took one of these keys out; the table of ORV-302 still lists it.
  // ORV-379 decision D1 gave the book one name.
  const renamed: Record<string, { en: string; th: string }> = {
    "business.board.openGuidebook": { en: "Open the Brand Book", th: "เปิด Brand Book" },
  };
  const rows = specRows
    .filter((row) => row.key !== GONE_IN_S3)
    .map((row) => ({ ...row, ...renamed[row.key] }));
  // ORV-126 "Missing strategy": the line `- guidebook section `unconfirmed`: en "..."; th "..."`.
  const pinned = /- guidebook section `unconfirmed`: en "([^"]+)"; th "([^"]+)"/.exec(
    read("ORV-126"),
  );

  it("reads the thirty-two PR 1 rows of the spec's Strings table, one taken out in S3", () => {
    expect(specRows).toHaveLength(32);
    expect(new Set(specRows.map((row) => row.key)).size).toBe(32);
    expect(specRows.map((row) => row.key)).toContain(GONE_IN_S3);
    expect(rows).toHaveLength(31);
  });

  it("is the whole set of this test file's guidebook key list", () => {
    expect(rows.map((row) => row.key).sort()).toEqual([...GUIDEBOOK_KEYS].sort());
  });

  it("reads ORV-126's copy for the section it pins", () => {
    expect(pinned?.slice(1, 3)).toEqual(["Not yet confirmed", "ยังไม่ได้ยืนยัน"]);
  });

  for (const locale of LOCALES) {
    const m = messagesFor(locale);

    it(`${locale}: each PR 1 line is the spec's, word for word`, () => {
      for (const row of rows) expect(at(m, row.key), row.key).toBe(row[locale]);
    });

    it(`${locale}: the section title Not yet confirmed is ORV-126's copy`, () => {
      expect(m.business.guidebook.section.unconfirmed).toBe(pinned?.[locale === "en" ? 1 : 2]);
    });

    it(`${locale}: no PR 1 line has a middot or an em dash`, () => {
      // Built from the code points, so this file holds neither character itself (the copy check).
      const banned = new RegExp(`[${String.fromCharCode(0xb7, 0x2014)}]`);
      for (const row of rows) expect(String(at(m, row.key)), row.key).not.toMatch(banned);
    });

    it(`${locale}: every question key of the closed table resolves to a line`, () => {
      const keys = new Set(Object.values(GUIDEBOOK_QUESTIONS).flat());
      expect([...keys].sort()).toEqual(
        [
          "business.question.appIcon",
          "business.question.never",
          "business.question.only",
          "business.question.person",
          "business.question.remember",
          "business.question.scripts",
          "business.question.subBrands",
        ].sort(),
      );
      for (const key of keys) {
        expect(typeof at(m, key), key).toBe("string");
        expect(String(at(m, key)), key).not.toBe("");
      }
    });

    it(`${locale}: every hypothesis key resolves, and the not-held group is the closed list`, () => {
      for (const key of Object.values(GUIDEBOOK_HYPOTHESIS)) {
        expect(typeof at(m, key), key).toBe("string");
      }
      expect(Object.keys(m.business.guidebook.notHeld)).toEqual([...GUIDEBOOK_NOT_HELD]);
    });
  }
});

/**
 * The palette on the board (ORV-320, slice 2 of ORV-314; parent spec "Copy"): the copy of record is
 * the parent spec's table, `Key | Thai | English`. The test reads its rows for the palette, the
 * checks, their failures and the thin-lineup line, and holds the catalog to them word for word in
 * both languages; the rows of slices 3 and 4 (own, culture, image, bothCrowdedNext) are not read.
 * Every line is free of a middot and an em dash, and its placeholders are the table's.
 */
describe("the palette on the board, strings", () => {
  const spec = readFileSync(
    path.join(import.meta.dirname, "../../../../docs/specs/ORV-314/spec.md"),
    "utf8",
  );
  const table = spec.slice(spec.indexOf("\n## Copy"), spec.indexOf("\n## Rules and bounds"));
  const inSlice2 = (key: string) => /^(palette|checks|fail)\./.test(key) || key === "lineupThin";
  const rows = table
    .split("\n")
    .filter((line) => line.startsWith("| `"))
    .map((line) => line.slice(2, -2).split(" | "))
    .filter((cells) => cells.length === 3)
    .map(([key, th, en]) => ({
      key: `business.color.${(key ?? "").replaceAll("`", "")}`,
      th: th ?? "",
      en: en ?? "",
    }))
    .filter((row) => inSlice2(row.key.slice("business.color.".length)));

  it("reads the thirty-five slice 2 rows of the parent's Copy table", () => {
    expect(rows).toHaveLength(35);
    expect(new Set(rows.map((row) => row.key)).size).toBe(35);
  });

  it("is the whole set of this test file's palette key list", () => {
    expect(rows.map((row) => row.key).sort()).toEqual([...PALETTE_KEYS].sort());
  });

  for (const locale of LOCALES) {
    const m = messagesFor(locale);

    it(`${locale}: each line is the table's, word for word`, () => {
      for (const row of stillSpecRows(rows)) expect(at(m, row.key), row.key).toBe(row[locale]);
    });

    it(`${locale}: no line has a middot or an em dash`, () => {
      const banned = new RegExp(`[${String.fromCharCode(0xb7, 0x2014)}]`);
      for (const row of rows) expect(String(at(m, row.key)), row.key).not.toMatch(banned);
    });
  }
});

/**
 * The owner's colour, the Thai culture caution and the both-crowded step (ORV-321, slice 3 of
 * ORV-314; parent spec "Copy"): the table's rows for `own.*`, `culture.*` and `bothCrowdedNext`,
 * word for word in both languages, free of a middot and an em dash, with the table's placeholders.
 * The closed lists the engine holds (the five own checks' ids, the two not-run reasons, the two
 * culture flags, the two inks) each have their line in both catalogs and the catalog holds no
 * other, so a new member without its line fails here and in the view's stories (C4).
 */
describe("the owner's colour on the board, strings", () => {
  const spec = readFileSync(
    path.join(import.meta.dirname, "../../../../docs/specs/ORV-314/spec.md"),
    "utf8",
  );
  const table = spec.slice(spec.indexOf("\n## Copy"), spec.indexOf("\n## Rules and bounds"));
  const inSlice3 = (key: string) => /^(own|culture)\./.test(key) || key === "bothCrowdedNext";
  const rows = table
    .split("\n")
    .filter((line) => line.startsWith("| `"))
    .map((line) => line.slice(2, -2).split(" | "))
    .filter((cells) => cells.length === 3)
    .map(([key, th, en]) => ({
      key: `business.color.${(key ?? "").replaceAll("`", "")}`,
      th: th ?? "",
      en: en ?? "",
    }))
    .filter((row) => inSlice3(row.key.slice("business.color.".length)));

  it("reads the eighteen slice 3 rows of the parent's Copy table", () => {
    expect(rows).toHaveLength(18);
    expect(new Set(rows.map((row) => row.key)).size).toBe(18);
  });

  it("is the whole set of this test file's own key list", () => {
    expect(rows.map((row) => row.key).sort()).toEqual([...OWN_KEYS].sort());
  });

  for (const locale of LOCALES) {
    const m = messagesFor(locale);

    it(`${locale}: each line is the table's, word for word`, () => {
      for (const row of stillSpecRows(rows)) expect(at(m, row.key), row.key).toBe(row[locale]);
    });

    it(`${locale}: no line has a middot or an em dash`, () => {
      const banned = new RegExp(`[${String.fromCharCode(0xb7, 0x2014)}]`);
      for (const row of rows) expect(String(at(m, row.key)), row.key).not.toMatch(banned);
    });

    it(`${locale}: every culture flag has its line, and one own check's line is left`, () => {
      const { own, culture } = m.business.color;
      expect(Object.keys(own.check)).toEqual(["crowd"]);
      expect(CULTURE_FLAGS.map((flag) => flag.slice("culture.".length))).toEqual(
        Object.keys(culture).filter((key) => key !== "source"),
      );
      for (const flag of CULTURE_FLAGS) {
        expect(String(at(m.business.color, flag)).trim(), flag).not.toBe("");
      }
      expect(culture.source.trim()).not.toBe("");
    });
  }
});

/**
 * Changing the competitors' colours (ORV-321 PR B, `lineup-change-1`; parent spec "Copy"): the
 * table's three `lineupChange.*` rows, word for word in both languages, free of a middot and an em
 * dash. The Thai note is a paragraph that goes through `Phrases` (design row A20), so its parts are
 * held too: with the space after the word for "again" it is three parts, each standing alone, with
 * no count and no lead word of four Thai characters or fewer (W10).
 */
describe("changing the competitors' colours, strings", () => {
  const spec = readFileSync(
    path.join(import.meta.dirname, "../../../../docs/specs/ORV-314/spec.md"),
    "utf8",
  );
  const table = spec.slice(spec.indexOf("\n## Copy"), spec.indexOf("\n## Rules and bounds"));
  const rows = table
    .split("\n")
    .filter((line) => line.startsWith("| `lineupChange."))
    .map((line) => line.slice(2, -2).split(" | "))
    .filter((cells) => cells.length === 3)
    .map(([key, th, en]) => ({
      key: `business.color.${(key ?? "").replaceAll("`", "")}`,
      th: th ?? "",
      en: en ?? "",
    }));

  it("reads the three lineupChange rows of the parent's Copy table", () => {
    expect(rows.map((row) => row.key).sort()).toEqual([...LINEUP_CHANGE_KEYS].sort());
  });

  for (const locale of LOCALES) {
    const m = messagesFor(locale);

    it(`${locale}: each line is the table's, word for word`, () => {
      for (const row of rows) expect(at(m, row.key), row.key).toBe(row[locale]);
    });

    it(`${locale}: no line has a middot or an em dash`, () => {
      const banned = new RegExp(`[${String.fromCharCode(0xb7, 0x2014)}]`);
      for (const row of rows) expect(String(at(m, row.key)), row.key).not.toMatch(banned);
    });
  }

  it("th: the note breaks into three parts and joins back to the string (W10)", () => {
    const note = messagesFor("th").business.color.lineupChange.note;
    const parts = phraseParts(note);
    expect(parts).toEqual([
      "กฎสีจะคำนวณใหม่",
      "จากแบรนด์ที่คุณบันทึกตรงนี้",
      "และจะไม่ใช้รายการเดิมอีก",
    ]);
    expect(parts.join(" ")).toBe(note);
  });
});

/**
 * The logo mark screens' copy (ORV-339 slice S3): each row of the parent spec's table is the
 * catalog's line, word for word, in both languages; the placeholders are the table's; none holds a
 * middot or an em dash; the key S3 took out is gone from the catalog in both.
 */
describe("logo mark, strings", () => {
  it("reads the twenty-six rows of the spec's copy table, each key once", () => {
    expect(LOGO_ROWS).toHaveLength(26);
    expect(new Set(LOGO_KEYS).size).toBe(26);
    expect(LOGO_KEYS).toContain("business.logoMark.errors.pickFailed");
    expect(LOGO_KEYS).toContain("business.state.picked");
    expect(LOGO_KEYS).toContain("business.guidebook.logoMarkOpen");
  });

  it("writes every U+200B of the message files as the escape, never as the raw character, and th holds it", () => {
    const raw = String.fromCharCode(0x200b);
    const escape = String.fromCharCode(92) + "u200b";
    for (const file of ["en.ts", "th.ts"]) {
      const source = readFileSync(path.join(import.meta.dirname, "messages", file), "utf8");
      expect(source.includes(raw), `${file} holds a raw zero-width space`).toBe(false);
      expect(source.includes(escape), `${file} holds the escape`).toBe(file === "th.ts");
    }
  });

  it("th: the four cells of design C5 to C8 hold their marks, one per place, and en holds none", () => {
    const th = messagesFor("th").business.logoMark;
    const en = messagesFor("en").business.logoMark;
    const zw = String.fromCharCode(0x200b);
    const nb = String.fromCharCode(0xa0);
    const count = (text: string, mark: string) => text.split(mark).length - 1;
    expect(count(th.draftLabel, zw)).toBe(2);
    expect(count(th.imageFailed, zw)).toBe(1);
    expect(count(th.partial, nb)).toBe(1);
    for (const text of [en.draftLabel, en.imageFailed, en.partial]) {
      expect(text).not.toMatch(new RegExp(`[${zw}${nb}]`));
    }
  });

  for (const locale of LOCALES) {
    const m = messagesFor(locale);

    it(`${locale}: each line is the spec's, word for word`, () => {
      for (const row of LOGO_LINES) expect(at(m, row.key), row.key).toBe(row[locale]);
      for (const key of GONE_WITH_THE_RUN) expect(at(m, key), key).toBeUndefined();
    });

    it(`${locale}: no line has a middot or an em dash, and each placeholder is spelled`, () => {
      const banned = new RegExp(`[${String.fromCharCode(0xb7, 0x2014)}]`);
      for (const row of LOGO_LINES) expect(String(at(m, row.key)), row.key).not.toMatch(banned);
      expect(m.business.logoMark.model).toContain("{model}");
      expect(m.business.logoMark.estimate).toContain("{amount}");
      expect(m.business.logoMark.estimate).toContain("{count}");
      expect(m.business.logoMark.draft).toContain("{n}");
      expect(m.business.logoMark.alt).toContain("{n}");
      expect(m.business.logoMark.alt).toContain("{name}");
      expect(m.business.logoMark.partial).toContain("{count}");
      expect(m.business.logoMark.partial).toContain("{total}");
    });

    it(`${locale}: the key S3 took out is gone`, () => {
      expect(at(m, GONE_IN_S3)).toBeUndefined();
      expect(Object.keys(m.business.guidebook)).not.toContain("notYet");
    });
  }
});

/**
 * The image control's strings (ORV-338, slice 4 of ORV-314; parent spec "Copy" v2.5): the nine
 * `image.*` rows, the changed `givenByYou` row and the shared `business.label.byRule` row, word for
 * word in both languages, free of a middot and an em dash, with the slots of `image.limits`,
 * `image.proposal` and `image.shares`. A `\u00a0` in a cell stands for U+00A0, and the message files
 * write it as that escape (design C12): the second test of this block reads both sources for a raw
 * U+00A0 (a raw character in a string, in a template string or in a comment is the one form; the
 * escape is not). The Thai paragraphs go through `Phrases` (design row A20), so their parts are held:
 * `givenByYou` is four parts, none a count or a lead word of four Thai characters or fewer, the last
 * holding ORIVILO with the word after it (W11).
 */
describe("image strings", () => {
  const spec = readFileSync(
    path.join(import.meta.dirname, "../../../../docs/specs/ORV-314/spec.md"),
    "utf8",
  );
  const table = spec.slice(spec.indexOf("\n## Copy"), spec.indexOf("\n## Rules and bounds"));
  const noBreak = String.fromCharCode(0xa0);
  const escape = String.fromCharCode(92) + "u00a0";
  const rows = table
    .split("\n")
    .filter(
      (line) =>
        line.startsWith("| `image.") ||
        line.startsWith("| `business.color.givenByYou`") ||
        line.startsWith("| `business.label.byRule`"),
    )
    .map((line) => line.slice(2, -2).split(" | "))
    .filter((cells) => cells.length === 3)
    .map(([key, th, en]) => {
      const bare = (key ?? "").replaceAll("`", "");
      return {
        key: bare.startsWith("business.") ? bare : `business.color.${bare}`,
        th: (th ?? "").replaceAll(escape, noBreak),
        en: (en ?? "").replaceAll(escape, noBreak),
      };
    });

  it("reads the nine image rows, the givenByYou row and the byRule row of the parent's Copy table", () => {
    expect(rows.map((row) => row.key).sort()).toEqual(
      [...IMAGE_KEYS, "business.color.givenByYou", "business.label.byRule"].sort(),
    );
  });

  it("writes every U+00A0 of the message files as the escape, never as the raw character", () => {
    for (const file of ["en.ts", "th.ts"]) {
      const source = readFileSync(path.join(import.meta.dirname, "messages", file), "utf8");
      expect(source.includes(noBreak), `${file} holds a raw no-break space`).toBe(false);
      expect(source.includes(escape), `${file} holds the escape`).toBe(true);
    }
  });

  for (const locale of LOCALES) {
    const m = messagesFor(locale);

    it(`${locale}: each line is the table's, word for word`, () => {
      for (const row of rows) expect(at(m, row.key), row.key).toBe(row[locale]);
    });

    it(`${locale}: no line has a middot or an em dash, and none is empty`, () => {
      const banned = new RegExp(`[${String.fromCharCode(0xb7, 0x2014)}]`);
      for (const row of rows) {
        const line = String(at(m, row.key));
        expect(line.trim(), row.key).not.toBe("");
        expect(line, row.key).not.toMatch(banned);
      }
    });

    it(`${locale}: spells the slots of the limits, the proposal and the shares line`, () => {
      const { image } = m.business.color;
      for (const slot of ["{types}", "{size}"]) expect(image.limits).toContain(slot);
      for (const slot of ["{hex}", "{family}", "{share}"]) expect(image.proposal).toContain(slot);
      expect(image.shares).toContain("{list}");
    });
  }

  it("th: givenByYou breaks into four parts that join back to the string, ORIVILO with its next word (W11)", () => {
    const line = messagesFor("th").business.color.givenByYou;
    const parts = phraseParts(line);
    expect(parts).toHaveLength(4);
    expect(parts.join(" ")).toBe(line);
    expect(parts.at(-1)).toBe(`ORIVILO${noBreak}ไม่ได้ค้นหาสีเหล่านี้เอง`);
  });

  it("th: every Thai paragraph of the image control joins back from its parts, a lead word never last", () => {
    const { image } = messagesFor("th").business.color;
    for (const line of [
      image.hint,
      image.limits,
      image.proposal,
      image.shares,
      image.rule,
      image.unsure,
    ]) {
      const parts = phraseParts(line);
      expect(parts.join(" "), line).toBe(line);
      expect(parts.at(-1), line).not.toMatch(/^\p{Script=Thai}{1,4}$/u);
    }
  });
});

/** The keys `business.color.*` and `next.pickColour` that ORV-363's design adds (sections 7 and 14). */
const offerRows = (() => {
  const design = readFileSync(
    path.join(import.meta.dirname, "../../../../docs/specs/ORV-363/design.md"),
    "utf8",
  );
  const table = design.slice(design.indexOf("\n## 7. Words"), design.indexOf("\n## 8."));
  return table
    .split("\n")
    .filter((line) => line.startsWith("| `"))
    .map((line) =>
      line
        .slice(2, -2)
        .split("|")
        .map((cell) => cell.trim()),
    )
    .map(([key = "", th = "", en = ""]) => {
      const name = /`([^`]+)`/.exec(key)?.[1] ?? "";
      return {
        key: name.startsWith("business.")
          ? name
          : name.startsWith("color.")
            ? `business.${name}`
            : `business.color.${name}`,
        th,
        en,
      };
    });
})();
/** `part.greyShort` is the card's sheet's, which follows with the new node (ORV-380). */
const OFFER_ROWS = offerRows.filter((row) => row.key !== "business.color.part.greyShort");
/** Of those, the keys no earlier table holds. */
const OFFER_KEYS = OFFER_ROWS.map((row) => row.key).filter(
  (key) => !REWORDED_BY_THE_OFFERS.includes(key),
);

describe("three colours to choose from, strings (ORV-363 design section 7)", () => {
  it("reads every row of the design's two tables", () => {
    expect(new Set(OFFER_ROWS.map((row) => row.key)).size).toBe(OFFER_ROWS.length);
    expect(OFFER_ROWS).toHaveLength(41);
  });

  for (const locale of LOCALES) {
    it(`${locale}: each line is the design's, word for word`, () => {
      const m = messagesFor(locale);
      for (const row of OFFER_ROWS) {
        const line = String(at(m, row.key)).replaceAll(String.fromCharCode(0xa0), " ");
        expect(line, row.key).toBe(row[locale]);
        expect(line, row.key).not.toMatch(new RegExp(`[${String.fromCharCode(0xb7, 0x2014)}]`));
      }
    });
  }
});
