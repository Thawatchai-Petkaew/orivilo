"use client";

import {
  brandPaletteOf,
  checkLineupRows,
  checkOwnHex,
  type ColourOfferView,
  colourAreasOf,
  type EntryRequest,
  type FoundationNode,
  type IconColour,
  iconColourOf,
  type LineupRowProblem,
  rasterSizeOf,
  runEstimate,
  sameLineup,
} from "@orivilo/intent-engine";
import { Fragment, type RefObject, useEffect, useId, useRef, useState } from "react";
import {
  Badge,
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Field,
  IMAGE_UPLOAD_LIMITS,
  Input,
  Panel,
  Row,
  RowList,
  Skeleton,
} from "../components/index";
import { PlusIcon, TrashIcon } from "../components/icons";
import { judgeFiles } from "../components/file-upload/judge";
import { acceptOf, fileSizeText, typesText } from "../components/file-upload/limits";
import { formatNumber, formatPercent, formatUsd } from "../i18n/format";
import { type Locale, LOCALE_TAGS } from "../i18n/locale";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { fill, type Messages } from "../i18n/messages/index";
import { Notice } from "./brand-report";
import {
  canvasWord,
  checkLines,
  colorReason,
  crowdedLine,
  decisionRule,
  familyWord,
  FIELD_NOTE,
  foundationFieldLabel,
  hexFill,
  neutralWord,
  paletteGroupLabel,
  rolePathsOf,
  signatureGroups,
  traceLine,
  traceRuns,
} from "./business-text";
import { Phrases, PhraseSpans } from "./color-phrases";
import { CautionLines, ColorStepField, Offers, PartRows, Reason } from "./color-sheet";
import { ByRuleLabel, DecisionLine, DraftedLine } from "./expression-parts";
import { FailureRegion, FIELD_GRID, FIELD_WIDE, NO_PROJECT } from "./foundation-parts";
import type { FoundationControls } from "./foundation-view";

/**
 * The Colour step (ORV-363 design sections 2, 4 and 5, ORV-389): the offers as paint chips or the
 * colour's values, then the person's own colour, then the optional comparison with competitors and
 * its editor (`lineup-input-1`). For a colour the rules chose, their set stays one press away
 * (`palette-board-1`). Every name and colour of a competitor is the person's own text: a text node
 * inside `bdi`, never HTML and never a CSS value. A colour is drawn only as a data swatch, from a
 * value of the form `^#[0-9A-F]{6}$` (`colour-swatch-1`). The editor holds its rows in
 * `controls.editor`, so they stay through a refusal and the viewer closing. Which controls show
 * comes from `node.controls`, never from a state this view decides.
 */

type ColorNode = Extract<FoundationNode, { id: "color" }>;
type Roles = ColorNode["roles"];
type Mode = "light" | "dark";
const MODES = ["light", "dark"] as const;
type RowField = "name" | "hex";
type Focus =
  | { on: "opener" }
  // The change control (`lineup-change-1`): Cancel returns focus to it and scrolls it to the middle.
  | { on: "change" }
  | { on: "field"; row: number; field: RowField }
  | { on: "region" }
  // The owner's colour (`own-colour-1`): its opener, and its hex field once the editor is open.
  | { on: "giveOwn" }
  | { on: "ownInput" };

// The other views read the two from here.
export { Phrases, PhraseSpans };

/** The most brands a lineup holds (`lineupSchema`); the editor offers no row past it. */
const LINEUP_ROWS_MAX = 20;

/** Which field of which row a problem names; the first problem is the only one shown. */
function placeOf(problem: LineupRowProblem): { row: number; field: RowField } {
  switch (problem.kind) {
    case "rowIncomplete":
      return { row: problem.row, field: problem.field };
    case "hexInvalid":
      return { row: problem.row, field: "hex" };
    case "nameRepeated":
    case "tooLong":
      return { row: problem.row, field: "name" };
    // No lineup, or too many rows (the editor never offers a twenty-first): the first row's name.
    case "lineupRequired":
    case "lineupMax":
      return { row: 0, field: "name" };
  }
}

/**
 * A press of this step that can be refused: the one pressed loads, and a failure line stands under
 * it and nowhere else. An offer is named with its draft, so a later round is another press.
 */
export type ColourPress = "keep" | "own" | "ask" | "lineup" | `offer-${1 | 2 | 3}:${string}`;

/** The last press, held by a board that outlives the view; without one the view holds its own. */
export interface ColourPressHeld {
  press?: ColourPress | null | undefined;
  onPress?: ((press: ColourPress | null) => void) | undefined;
}

export const savesColour = (press: ColourPress | null) =>
  press !== null && press !== "ask" && press !== "lineup";

const chosenHex = ({ carried }: ColorNode) =>
  carried !== null && (carried.from === "picked" || carried.from === "own") ? carried.hex : null;

/**
 * Whether the person's own save stands between two views: the only thing that closes the field they
 * type in. The chosen colour is another one, or their press saved the same one again and its mark
 * cleared. Offers, the rules' colour and a mark alone are not that (ORV-389 review F1).
 */
export function ownColourSaved(was: ColorNode, now: ColorNode, pressed: boolean): boolean {
  const hex = chosenHex(now);
  if (hex === null) return false;
  if (hex !== chosenHex(was)) return true;
  return pressed && was.standing.is === "changed" && now.standing.is !== "changed";
}

/** A typed value as the check takes it: a missing # is added and small letters are fine. */
const typedHex = (text: string): string => {
  const value = text.trim().toUpperCase();
  return value === "" || value.startsWith("#") ? value : `#${value}`;
};

export function ColorView({
  node,
  controls,
  slotDraws = false,
  making = false,
}: {
  node: ColorNode;
  controls?: FoundationControls | undefined;
  /** The slot holds the AI button, or none can work now: the body draws none (ORV-374 D33). */
  slotDraws?: boolean | undefined;
  /** The colours are being made now. */
  making?: boolean | undefined;
}) {
  const m = useMessages();
  const locale = useLocale();
  const ids = useId();
  const fields = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const changeBox = useRef<HTMLDivElement>(null);
  const editorBox = useRef<HTMLDivElement>(null);
  const [problem, setProblem] = useState<LineupRowProblem | null>(null);
  const [focus, setFocus] = useState<Focus | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  // The owner's colour field shows `business.color.hexInvalid` after a save the view refused.
  const [ownProblem, setOwnProblem] = useState(false);
  const [ownPress, setOwnPress] = useState<ColourPress | null>(null);
  const held = controls as (FoundationControls & ColourPressHeld) | undefined;
  const sent = held?.onPress === undefined ? ownPress : (held.press ?? null);
  const setSent = held?.onPress ?? setOwnPress;
  const [othersOpen, setOthersOpen] = useState(false);

  const { carried, offers } = node;
  const chosen = carried !== null && (carried.from === "picked" || carried.from === "own");
  const asked = controls !== undefined && node.controls.includes("give");
  // `lineup-change-1`: with a lineup stored the control is `change` and it opens the same editor,
  // filled with the stored entries. The editor is a change editor exactly when a lineup is stored.
  const askedChange = controls !== undefined && node.controls.includes("change");
  const changing = node.lineup !== null;
  const askedOwn = controls !== undefined && node.controls.includes("own");
  const open = controls?.editor ?? null;
  const lineupOpen = open?.node === "color" && open.part === "lineup" ? open : null;
  const ownOpen = open?.node === "color" && open.part === "own" ? open : null;
  const editor = asked || askedChange ? lineupOpen : null;
  const ownEditor = askedOwn ? ownOpen : null;
  const onEditor = controls?.onEditor;
  // A lineup whose control went has no editor left to keep.
  useEffect(() => {
    if (
      !node.controls.includes("give") &&
      !node.controls.includes("change") &&
      lineupOpen !== null
    ) {
      onEditor?.(null);
    }
  }, [node.controls, lineupOpen, onEditor]);
  // A lineup saved while its editor is open (a first give, or a change) is the lineup the view is
  // now built from: the editor closes and focus goes to the scroll region's top (design D6). A save
  // equal to the stored one closes in the view, so it never reaches here.
  const lineupKey = JSON.stringify(node.lineup);
  const seenLineup = useRef(lineupKey);
  useEffect(() => {
    if (seenLineup.current === lineupKey) return;
    seenLineup.current = lineupKey;
    if (lineupOpen !== null) {
      onEditor?.(null);
      setCompareOpen(false);
      setFocus({ on: "region" });
    }
  }, [lineupKey, lineupOpen, onEditor]);
  // The person's own save landed: their field closes and focus goes to the scroll region's top.
  const seenNode = useRef(node);
  const refused = controls?.failure !== undefined;
  useEffect(() => {
    const was = seenNode.current;
    seenNode.current = node;
    const pressed = savesColour(sent) && !refused;
    if (was === node || !ownColourSaved(was, node, pressed)) return;
    if (savesColour(sent)) {
      setSent(null);
      setFocus({ on: "region" });
    }
    if (ownOpen !== null) onEditor?.(null);
  }, [node, sent, refused, ownOpen, onEditor, setSent]);

  // A refused pick among the other offers is read where they are.
  const pickRefused = refused && sent !== null && sent.startsWith("offer-");
  useEffect(() => {
    if (pickRefused) setOthersOpen(true);
  }, [pickRefused]);

  useEffect(() => {
    if (focus === null) return;
    if (focus.on === "region") {
      const region = fields.current?.closest<HTMLElement>('[role="region"]');
      region?.focus();
      if (region) region.scrollTop = 0;
      return;
    }
    if (focus.on === "change") {
      const control = changeBox.current?.querySelector<HTMLElement>('[data-choice="change"]');
      control?.focus({ preventScroll: true });
      // The thin line or the list's last brands above the control are seen with it (design D6).
      control?.scrollIntoView({ block: "center" });
      return;
    }
    if (focus.on === "opener") {
      row.current?.querySelector<HTMLElement>('[data-choice="give"]')?.focus();
      return;
    }
    if (focus.on === "giveOwn") {
      fields.current?.querySelector<HTMLElement>('[data-choice="giveOwn"]')?.focus();
      return;
    }
    if (focus.on === "ownInput") {
      fields.current?.querySelector<HTMLElement>("[data-own-editor] input")?.focus();
      return;
    }
    const item = editorBox.current
      ?.querySelectorAll<HTMLElement>("[data-rows] > li")
      .item(focus.row);
    item
      ?.querySelectorAll<HTMLElement>("input:not([type=file])")
      .item(focus.field === "name" ? 0 : 1)
      ?.focus();
  }, [focus]);

  const busy = controls?.pending != null;
  const inert = busy || undefined;

  const openEditor = () => {
    setProblem(null);
    controls?.onEditor({
      node: "color",
      part: "lineup",
      // A change opens on the stored brands in the stored order; a first give on one empty row.
      rows:
        node.lineup === null
          ? [{ key: 0, name: "", hex: "" }]
          : node.lineup.map(({ name, hex }, key) => ({ key, name, hex })),
    });
    setFocus({ on: "field", row: 0, field: "name" });
  };
  const cancel = () => {
    setProblem(null);
    setSent(null);
    controls?.onEditor(null);
    controls?.onDismiss?.();
    setCompareOpen(changing);
    setFocus({ on: changing ? "change" : "opener" });
  };

  const press = (id: ColourPress, request: EntryRequest) => {
    if (controls === undefined || busy) return;
    setSent(id);
    controls.onEnter(request);
  };
  const pressProps = (id: ColourPress) => ({
    loading: sent === id && controls?.pending === "saving" && !controls.elsewhere,
    loadingLabel: m.business.positioning.saving,
    "aria-disabled": inert,
  });
  const failureOf = (id: ColourPress) =>
    sent === id ? <FailureRegion line={controls?.failure} /> : null;

  const openOwn = () => {
    setOwnProblem(false);
    controls?.onEditor({ node: "color", part: "own", hex: "" });
    setFocus({ on: "ownInput" });
  };
  const cancelOwn = () => {
    setSent(null);
    setOwnProblem(false);
    controls?.onEditor(null);
    controls?.onDismiss?.();
    setFocus({ on: "giveOwn" });
  };
  const saveOwn = () => {
    if (ownEditor === null || controls === undefined) return;
    // The view's own check first (design B3): a wrong form shows its line and makes no call.
    const checked = checkOwnHex(typedHex(ownEditor.hex), NO_PROJECT);
    if (!checked.ok) {
      setOwnProblem(true);
      setFocus({ on: "ownInput" });
      return;
    }
    // The colour they have already, and not marked: nothing to write, as Cancel does.
    if (chosen && checked.request.payload.hex === carried.hex && node.standing.is !== "changed") {
      cancelOwn();
      return;
    }
    press("own", checked.request);
  };

  if (editor !== null && controls !== undefined) {
    const { rows } = editor;
    const rowLabel = (index: number) => fill(m.business.color.row, { n: index + 1 });
    const setRows = (next: typeof rows) =>
      controls.onEditor({ node: "color", part: "lineup", rows: next });
    const add = () => {
      setRows([...rows, { key: Math.max(...rows.map((r) => r.key)) + 1, name: "", hex: "" }]);
      setFocus({ on: "field", row: rows.length, field: "name" });
    };
    const drop = (index: number) => {
      setProblem(null);
      setRows(rows.filter((_, at) => at !== index));
      // The next row takes its place; the last row's removal goes to the one before.
      setFocus({ on: "field", row: Math.min(index, rows.length - 2), field: "name" });
    };
    const edit = (index: number, field: RowField, value: string) => {
      if (problem !== null) {
        const at = placeOf(problem);
        if (at.row === index && at.field === field) setProblem(null);
      }
      setRows(rows.map((row, at) => (at === index ? { ...row, [field]: value } : row)));
    };
    const save = () => {
      const checked = checkLineupRows(
        rows.map(({ name, hex }) => ({ name, hex })),
        NO_PROJECT,
      );
      if (!checked.ok) {
        // Only the first problem shows, in the order the design lists them, and takes focus.
        const first = checked.problems[0];
        if (first !== undefined) {
          setProblem(first);
          setFocus({ on: "field", ...placeOf(first) });
        }
        return;
      }
      // A change equal to the stored lineup writes nothing: the editor closes as Cancel does.
      if (changing && sameLineup(checked.request.payload.lineup, node.lineup)) {
        cancel();
        return;
      }
      if (!busy) setSent("lineup");
      controls.onEnter(checked.request);
    };
    const lineFor = (index: number, field: RowField): string | undefined => {
      if (problem === null) return undefined;
      const at = placeOf(problem);
      if (at.row !== index || at.field !== field) return undefined;
      switch (problem.kind) {
        case "lineupRequired":
          return m.business.color.lineupRequired;
        case "rowIncomplete":
          return m.business.color.rowIncomplete;
        case "hexInvalid":
          return m.business.color.hexInvalid;
        case "nameRepeated":
          return m.business.color.nameRepeated;
        case "tooLong":
          return fill(m.business.intake.tooLong, { max: String(problem.max) });
        case "lineupMax":
          return m.business.color.lineupMax;
      }
    };
    const question = `${ids}-question`;
    const rule = `${ids}-rule`;
    const note = `${ids}-note`;
    const imageNote = `${ids}-image`;
    // Where the rules chose the colour, a new list runs them again; else the colour stays.
    const changeNote =
      carried?.from !== "rules"
        ? m.business.color.compareNote
        : changing
          ? m.business.color.lineupChange.note
          : null;
    return (
      <div
        ref={editorBox}
        className="@container flex min-w-0 flex-col gap-6"
        data-editor="lineup"
        role="group"
        aria-labelledby={question}
        aria-describedby={changeNote === null ? rule : `${rule} ${note}`}
      >
        <div className="flex min-w-0 flex-col gap-1">
          <p id={question} className="text-label-md">
            {m.business.question.lineup}
          </p>
          <p id={rule} className={FIELD_NOTE}>
            {m.business.color.crowdRule}
          </p>
          {changeNote === null ? null : (
            // `lineup-change-1`: what the change does to the colour and to the earlier list.
            <p id={note} data-change-note className={`${FIELD_NOTE} text-pretty`}>
              <Phrases text={changeNote} />
            </p>
          )}
          {/* `image-local-1`: the privacy promise and the limits, said once for the whole editor (design C6). */}
          <p id={imageNote} data-image-hint className={`${FIELD_NOTE} text-pretty`}>
            <Phrases text={`${m.business.color.image.hint} ${imageLimitsLine(m, locale)}`} />
          </p>
        </div>
        <ol className="flex min-w-0 flex-col gap-6" data-rows>
          {rows.map((row, index) => {
            const label = `${ids}-row-${row.key}`;
            return (
              <li key={row.key}>
                <div className="flex min-w-0 flex-col gap-2" role="group" aria-labelledby={label}>
                  <div
                    className="flex min-h-10 min-w-0 items-center justify-between gap-2"
                    data-row-head
                  >
                    <p id={label} className="text-label-md">
                      {rowLabel(index)}
                    </p>
                    {rows.length < 2 ? null : (
                      <Button
                        variant="ghost"
                        size="md"
                        iconOnly
                        aria-label={fill(m.business.color.remove, {
                          name: row.name.trim() === "" ? rowLabel(index) : row.name,
                        })}
                        aria-disabled={inert}
                        onClick={() => drop(index)}
                      >
                        <TrashIcon />
                      </Button>
                    )}
                  </div>
                  <div className="grid min-w-0 grid-cols-1 items-start gap-3 @[32rem]:grid-cols-2">
                    <Field label={m.business.color.brandName} error={lineFor(index, "name")}>
                      <Input
                        size="md"
                        value={row.name}
                        autoComplete="off"
                        onChange={(event) => edit(index, "name", event.target.value)}
                      />
                    </Field>
                    <Field label={m.business.color.hex} error={lineFor(index, "hex")}>
                      <Input
                        size="md"
                        value={row.hex}
                        autoComplete="off"
                        spellCheck={false}
                        onChange={(event) => edit(index, "hex", event.target.value)}
                      />
                    </Field>
                  </div>
                  <LineupImage
                    describedBy={imageNote}
                    errorId={`${label}-image-error`}
                    inert={inert}
                    onUse={(hex) => {
                      edit(index, "hex", hex);
                      setFocus({ on: "field", row: index, field: "hex" });
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ol>
        <div className="flex min-w-0 flex-col" data-add>
          {rows.length < LINEUP_ROWS_MAX ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                iconLeading={<PlusIcon />}
                aria-disabled={inert}
                onClick={add}
              >
                {m.business.color.add}
              </Button>
            </div>
          ) : (
            <p className={FIELD_NOTE} role="status">
              {m.business.color.lineupMax}
            </p>
          )}
        </div>
        <div className="flex min-w-0 flex-col">
          <div className="flex flex-wrap items-center gap-2" data-row>
            <Button
              variant="primary"
              data-choice="save"
              loading={busy && !controls.elsewhere}
              aria-disabled={controls.elsewhere}
              loadingLabel={m.business.positioning.saving}
              onClick={save}
            >
              {changing ? m.business.color.lineupChange.save : m.business.color.save}
            </Button>
            <Button variant="secondary" data-choice="cancel" aria-disabled={inert} onClick={cancel}>
              {m.business.positioning.cancel}
            </Button>
          </div>
          {failureOf("lineup")}
        </div>
      </div>
    );
  }

  const colour = m.business.color;
  const gated = node.gated;
  const heading = `${ids}-heading`;
  const nothing = carried === null && offers === null;
  const price = runEstimate(["color"]);
  const canAsk =
    controls?.onDraft !== undefined &&
    node.controls.includes("draft") &&
    !slotDraws &&
    !making &&
    (carried === null || carried.from === "rules");
  // A new round waits beside the colour in use (spec row 13).
  const round =
    carried?.from === "picked" &&
    offers !== null &&
    node.standing.is === "changed" &&
    carried.draft?.id !== offers.draftId;
  const inUse = chosen ? carried.hex : null;
  const rest = (offers?.items ?? []).filter((offer) => offer.hex !== inUse);
  const pickable = controls !== undefined && node.controls.includes("pick");

  const footOf = (offer: ColourOfferView) => {
    if (!pickable || offers === null) return { press: null };
    const id = `offer-${offer.n}:${offers.draftId}` as const;
    // The first press of a draft with no colour yet is the step's action.
    const first = carried?.from === "draft" && offer.n === 1;
    return {
      press: (
        <Button
          variant="secondary"
          data-choice="use"
          {...(first ? { "data-next-action": "" } : {})}
          {...pressProps(id)}
          onClick={() =>
            press(id, {
              node: "color",
              kind: "own",
              payload: { hex: offer.hex, draft: { id: offers.draftId, option: offer.n } },
            })
          }
        >
          {colour.use}
        </Button>
      ),
      failure: failureOf(id),
    };
  };

  const keep =
    chosen && carried.hex !== null && node.standing.is === "changed" && askedOwn ? (
      <Button
        variant="secondary"
        data-choice="keep"
        {...pressProps("keep")}
        onClick={() => {
          const hex = carried.hex as string;
          press("keep", {
            node: "color",
            kind: "own",
            payload: carried.draft === null ? { hex } : { hex, draft: carried.draft },
          });
        }}
      >
        {colour.keep}
      </Button>
    ) : null;

  const offersGroup =
    offers === null || (chosen && !round) ? null : (
      <Panel
        role="group"
        aria-labelledby={heading}
        data-offers=""
        {...(carried?.from === "draft" ? { "data-next-subject": "" } : {})}
      >
        <p id={heading} className="text-body-sm text-pretty">
          {round ? colour.round : fill(colour.offered, { count: String(offers.items.length) })}
        </p>
        {round && carried?.hex != null ? (
          <div className="@container min-w-0">
            <RowList as="ul">
              <Row
                data-in-use=""
                // In a narrow group the action takes its own line, under the name (ORV-389 row 13).
                className="@max-[22rem]:flex-wrap! @max-[22rem]:gap-y-2 @max-[22rem]:*:nth-3:basis-full! @max-[22rem]:*:nth-3:ps-[calc(2.5rem+var(--cmp-row-column-gap))]!"
                lead={
                  <span
                    aria-hidden="true"
                    className="block size-10 rounded-check"
                    data-swatch="role"
                    style={{ backgroundColor: hexFill(carried.hex) ?? undefined }}
                  />
                }
                title={<bdi>{carried.name ?? carried.hex}</bdi>}
                meta={colour.inUse}
                end={keep}
              />
            </RowList>
          </div>
        ) : null}
        {round ? failureOf("keep") : null}
        <Offers offers={rest} firstUsedForNow={!chosen} footOf={footOf} />
      </Panel>
    );

  const values =
    carried === null ||
    carried.hex === null ||
    carried.from === "draft" ||
    // A gated palette shows no value (`palette-status-1`), whatever the node holds.
    (gated && carried.from === "rules") ||
    round ? null : (
      <Panel role="group" aria-label={colour.part.main} data-values="">
        <ColorStepField carried={carried} />
        {carried.reason === null ? null : (
          <Reason reason={carried.reason} quote={carried.quote?.text ?? null} />
        )}
        <CautionLines cautions={carried} />
        {keep === null ? null : (
          <div className="flex min-w-0 flex-col" data-keep-row="">
            <div className="flex flex-wrap items-center gap-2">{keep}</div>
            {failureOf("keep")}
          </div>
        )}
        {carried.palette === null ? null : <PartRows palette={carried.palette} />}
        <p className={`${FIELD_NOTE} text-pretty`} data-rest="">
          {carried.from === "rules"
            ? m.business.label.byRule
            : carried.palette?.greys == null
              ? colour.restWaits
              : colour.rest}
        </p>
      </Panel>
    );

  const others =
    !chosen || round || rest.length === 0 ? null : (
      <Panel data-others="">
        <Collapsible open={othersOpen} onOpenChange={setOthersOpen}>
          <CollapsibleTrigger>{colour.others}</CollapsibleTrigger>
          <div className="flex gap-2 pb-2 ps-[calc(var(--cmp-button-padding-x-md)+1px)]">
            {rest.map((offer) => (
              <span
                key={offer.hex}
                aria-hidden="true"
                className="block h-6 w-10 rounded-check"
                data-swatch="role"
                style={{ backgroundColor: hexFill(offer.hex) ?? undefined }}
              />
            ))}
          </div>
          <CollapsibleContent>
            <Offers offers={rest} firstUsedForNow={false} footOf={footOf} />
          </CollapsibleContent>
        </Collapsible>
      </Panel>
    );

  const ask =
    !canAsk || !price.ok ? null : (
      <div className="flex min-w-0 flex-col gap-2" data-ask-colours="">
        {carried === null ? null : (
          // Said before the press: the first offer takes the place of the rules' colour.
          <p className="text-body-sm text-pretty" data-takes-place="">
            <Phrases text={colour.takesPlace} />
          </p>
        )}
        <p className={`${FIELD_NOTE} text-pretty`} data-ask-note="">
          <Phrases text={fill(colour.askNote, { amount: formatUsd(price.cents / 100, locale) })} />
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="intent"
            data-choice="ask"
            loading={controls?.pending === "drafting" && !controls.elsewhere}
            loadingLabel={colour.asking}
            aria-disabled={inert}
            onClick={() => {
              if (busy) return;
              setSent("ask");
              controls?.onDraft?.();
            }}
          >
            {colour.ask}
          </Button>
        </div>
        {failureOf("ask")}
      </div>
    );

  const whole = ownEditor === null ? null : typedHex(ownEditor.hex);
  const own =
    !askedOwn || controls === undefined ? null : ownEditor !== null ? (
      <div data-own-editor className="flex min-w-0 flex-col gap-3">
        <div className="flex min-w-0 items-end gap-3">
          <Field
            className="min-w-0 flex-1"
            label={colour.own.field}
            error={ownProblem ? colour.hexInvalid : undefined}
          >
            <Input
              size="md"
              value={ownEditor.hex}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => {
                setOwnProblem(false);
                controls.onEditor({ node: "color", part: "own", hex: event.target.value });
              }}
            />
          </Field>
          {whole === null || hexFill(whole) === null ? null : (
            <span
              aria-hidden="true"
              data-own-sample=""
              data-swatch="role"
              className="block h-10 w-24 shrink-0 rounded-check"
              style={{ backgroundColor: whole }}
            />
          )}
        </div>
        <div className="flex min-w-0 flex-col">
          <div className="flex flex-wrap items-center gap-2" data-own-row>
            <Button
              variant="primary"
              data-choice="saveOwn"
              {...pressProps("own")}
              onClick={saveOwn}
            >
              {colour.own.save}
            </Button>
            <Button
              variant="secondary"
              data-choice="cancelOwn"
              aria-disabled={inert}
              onClick={cancelOwn}
            >
              {m.business.positioning.cancel}
            </Button>
          </div>
          {failureOf("own")}
        </div>
      </div>
    ) : (
      <div className="flex flex-wrap items-center gap-2" data-own-row>
        <Button
          // With no colour and no way to ask AI now, this is the one way on.
          variant={
            carried === null && offers === null && !canAsk && !making ? "primary" : "secondary"
          }
          data-choice="giveOwn"
          aria-disabled={inert}
          onClick={openOwn}
        >
          {colour.own.give}
        </Button>
      </div>
    );

  // With no colour, the greys and the background the personality gives, as values.
  const neutral = node.decisions?.neutral ?? node.drafted?.neutral ?? null;
  const canvas = node.decisions?.canvas ?? node.drafted?.canvas ?? null;
  const greys =
    !nothing || neutral === null || making ? null : (
      <Panel role="group" aria-label={colour.part.background} data-greys="">
        <PartRows
          palette={(() => {
            // The greys and the background depend on the two decisions alone.
            const { greys, background } = brandPaletteOf(
              "#000000",
              neutral.value,
              canvas?.value ?? null,
            );
            return { greys, background };
          })()}
        />
        <p className={`${FIELD_NOTE} text-pretty`}>{m.business.label.byRule}</p>
      </Panel>
    );

  return (
    <div ref={fields} className="flex min-w-0 flex-col gap-4" data-colour-body="">
      {gated ? (
        <div data-gate>
          <Notice variant="danger" text={colour.checks.gate} live="off" />
        </div>
      ) : null}
      {making && nothing ? (
        <div className="flex min-w-0 flex-col gap-3" data-making="">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} shape="block" className="h-28 w-full" />
          ))}
        </div>
      ) : null}
      {offersGroup}
      {values}
      {others}
      {nothing && node.waitingFor.includes("identity-frame") ? (
        <p className="text-body-sm text-pretty" data-needs-personality="">
          <Phrases text={colour.needsPersonality} />
        </p>
      ) : null}
      {ask}
      {own}
      {greys}
      <Comparison
        node={node}
        asked={asked}
        changeable={askedChange}
        open={compareOpen}
        onOpenChange={setCompareOpen}
        inert={inert}
        onEdit={openEditor}
        openerRef={row}
        changeRef={changeBox}
      />
      {carried?.from === "rules" ? <RulesSet node={node} /> : null}
    </div>
  );
}

/**
 * The comparison with competitors' colours (design section 5, spec row 3): optional, one closed line
 * that opens the editor with no list, and a closed panel whose face says the result with one.
 */
function Comparison({
  node,
  asked,
  changeable,
  open,
  onOpenChange,
  inert,
  onEdit,
  openerRef,
  changeRef,
}: {
  node: ColorNode;
  asked: boolean;
  changeable: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inert: true | undefined;
  onEdit: () => void;
  openerRef: RefObject<HTMLDivElement | null>;
  changeRef: RefObject<HTMLDivElement | null>;
}) {
  const m = useMessages();
  const locale = useLocale();
  const colour = m.business.color;
  const { lineup, carried, lineupThin } = node;
  if (lineup === null) {
    return (
      <div className="flex min-w-0 flex-col gap-1" data-compare="none">
        {asked ? (
          <div ref={openerRef} className="flex flex-wrap items-center gap-2" data-row>
            {/* The label is long: it wraps in a narrow column in place of running past it. */}
            <Button
              variant="ghost"
              className="h-auto! max-w-full justify-start! text-start! whitespace-normal!"
              data-choice="give"
              aria-disabled={inert}
              onClick={onEdit}
            >
              {colour.compare}
            </Button>
          </div>
        ) : null}
        <p className={`${FIELD_NOTE} ps-[calc(var(--cmp-button-padding-x-md)+1px)]`}>
          {m.business.mark.notCompared}
        </p>
      </div>
    );
  }
  const crowd = carried?.crowd;
  const face =
    crowd?.result === "fail"
      ? fill(colour.fail.crowded, {
          family: familyWord(m, crowd.family),
          entries: formatNumber(crowd.entries, locale),
        })
      : crowd?.result === "pass"
        ? colour.own.check.crowd
        : crowdedLine(m, locale, node.crowded ?? []);
  return (
    <Panel data-field="lineup" data-compare="list">
      <Collapsible open={open} onOpenChange={onOpenChange}>
        <CollapsibleTrigger>{colour.compared}</CollapsibleTrigger>
        <p
          className={`${FIELD_NOTE} pb-2 ps-[calc(var(--cmp-button-padding-x-md)+1px)] text-pretty`}
          data-compare-result=""
        >
          <Phrases text={face} />
        </p>
        <CollapsibleContent className="flex min-w-0 flex-col gap-2 pb-2">
          <RowList as="dl" density="compact" data-lineup>
            {lineup.map((entry, index) => (
              // A name is unique in a lineup, but the index is the stored order the list shows.
              <Row
                key={index}
                title={<bdi className="whitespace-pre-wrap">{entry.name}</bdi>}
                meta={<bdi>{entry.hex}</bdi>}
              />
            ))}
          </RowList>
          <p className={`${FIELD_NOTE} text-pretty`}>
            <Phrases text={colour.givenByYou} />
          </p>
          {node.crowded === null ? null : (
            <div className="flex min-w-0 flex-col gap-1" data-field="crowded">
              <h3 className={FIELD_NOTE}>{foundationFieldLabel(m, "crowded")}</h3>
              <p>{crowdedLine(m, locale, node.crowded)}</p>
            </div>
          )}
          <p className={FIELD_NOTE}>{colour.crowdRule}</p>
          {lineupThin === null ? null : (
            // `lineup-thin-1`: a short list says little.
            <p className="text-body-sm text-pretty" data-lineup-thin>
              <Phrases
                text={fill(carried?.from === "rules" ? colour.lineupThin : colour.compareThin, {
                  count: formatNumber(lineupThin.count, locale),
                })}
              />
            </p>
          )}
          {changeable ? (
            <div ref={changeRef} className="flex flex-wrap items-center gap-2" data-change="lineup">
              <Button
                variant="secondary"
                size="md"
                data-choice="change"
                aria-disabled={inert}
                onClick={onEdit}
              >
                {colour.lineupChange.open}
              </Button>
            </div>
          ) : null}
        </CollapsibleContent>
      </Collapsible>
    </Panel>
  );
}

/**
 * The rules' own set for a colour they chose (design section 5, spec row 7): the checks, each
 * decision with its reason and rule, the second colour, the roles and the labels, all closed.
 */
function RulesSet({ node }: { node: ColorNode }) {
  const m = useMessages();
  const colour = m.business.color;
  const { points, gated } = node;
  // A gated palette shows no value (`palette-status-1`), whatever the node holds.
  const roles: Roles = gated ? {} : node.roles;
  const hasRoles = Object.keys(roles).length > 0;
  // A reason quotes the scale points, so a decision with no points is not shown (never a guess).
  const decisions = points === null ? null : node.decisions;
  const signature = decisions?.signature ?? null;
  const neutral = decisions?.neutral ?? null;
  const canvas = decisions?.canvas ?? null;
  // What the stand-ins draft, field by field, where the answers give no decision.
  const drafted = {
    signature: signature === null ? (node.drafted?.signature?.value ?? null) : null,
    neutral: neutral === null ? (node.drafted?.neutral?.value ?? null) : null,
    canvas: canvas === null ? (node.drafted?.canvas?.value ?? null) : null,
  };
  const answered = node.lineup !== null;
  const byRule = [signature, neutral, canvas, ...Object.values(drafted)].some((v) => v !== null);
  const groups = signatureGroups(roles);
  const strips = (key: "neutral" | "canvas") => {
    const paths = rolePathsOf(roles, key);
    return paths.length === 0 ? undefined : <Strips roles={roles} paths={paths} />;
  };
  return (
    <div className="flex min-w-0 flex-col" data-all="">
      <Collapsible>
        <CollapsibleTrigger className="self-start">{colour.all}</CollapsibleTrigger>
        <CollapsibleContent>
          <div className={`${FIELD_GRID} pt-2`} data-fields>
            {node.checks.length > 0 && (hasRoles || gated) ? (
              <ChecksPanel checks={node.checks} />
            ) : null}
            {signature !== null ? (
              <DecisionLine
                className={FIELD_WIDE}
                field="signature"
                value={familyWord(m, signature.value)}
                reasons={[colorReason(m, node, signature.because)]}
                rule={decisionRule(m, signature.rule)}
                after={groups.length === 0 ? null : <SignatureSet roles={roles} groups={groups} />}
              />
            ) : drafted.signature !== null ? (
              <DraftedLine
                className={FIELD_WIDE}
                field="signature"
                value={familyWord(m, drafted.signature)}
                answered={answered}
                note="none"
              />
            ) : null}
            {neutral !== null ? (
              <DecisionLine
                field="neutral"
                value={neutralWord(m, neutral.value)}
                reasons={[colorReason(m, node, "neutral")]}
                rule={decisionRule(m, neutral.rule)}
                sample={strips("neutral")}
              />
            ) : drafted.neutral !== null ? (
              <DraftedLine
                field="neutral"
                value={neutralWord(m, drafted.neutral)}
                answered={answered}
                note="none"
              />
            ) : null}
            {canvas !== null ? (
              <DecisionLine
                field="canvas"
                value={canvasWord(m, canvas.value)}
                reasons={[colorReason(m, node, "canvas")]}
                rule={decisionRule(m, canvas.rule)}
                sample={strips("canvas")}
              />
            ) : drafted.canvas !== null ? (
              <DraftedLine
                field="canvas"
                value={canvasWord(m, drafted.canvas)}
                answered={answered}
                note="none"
              />
            ) : null}
            {hasRoles ? <RolesPanel roles={roles} /> : null}
            {!byRule ? null : (
              <div className={`${FIELD_WIDE} flex flex-col gap-1`} data-labels>
                <ByRuleLabel />
                {hasRoles ? (
                  <p className={`${FIELD_NOTE} text-pretty`}>
                    <Phrases text={colour.palette.curated} />
                  </p>
                ) : null}
                {signature === null && neutral === null && canvas === null ? null : (
                  <p className={FIELD_NOTE}>{colour.hypothesis}</p>
                )}
              </div>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}

// ----- the palette (ORV-320, design A3 to A19) -----

/** One image per pick for one row, the types and the size of `IMAGE_UPLOAD_LIMITS` (design C7). */
const IMAGE_LIMITS = { ...IMAGE_UPLOAD_LIMITS, maxFiles: 1 };

/** U+00A0, which `phraseParts` keeps inside one part so the browser never breaks a line there (design C12). */
const NO_BREAK_SPACE = String.fromCharCode(0xa0);

/**
 * `image.limits` filled from `IMAGE_UPLOAD_LIMITS`, never typed (design C6, ORV-227 `upload-limits-1`):
 * the types joined as a choice for the locale ("PNG, JPEG, or WebP") and the size in the catalog's own
 * megabyte form ("4 MB").
 */
function imageLimitsLine(m: Messages, locale: Locale): string {
  return fill(m.business.color.image.limits, {
    types: new Intl.ListFormat(LOCALE_TAGS[locale], { type: "disjunction" }).format(
      IMAGE_UPLOAD_LIMITS.types.map((type) => type.label),
    ),
    size: fileSizeText(IMAGE_UPLOAD_LIMITS.maxBytes, locale, m),
  });
}

/**
 * The image as a raster of at most 128 pixels on its long edge (`image-local-1`): the browser
 * decodes the file and draws it smaller, and the engine measures the pixels. Nothing is sent: no
 * request is made and the file, its bytes and its name stay in this function. A file the browser
 * cannot decode as an image rejects.
 */
async function colourOfImage(file: File): Promise<IconColour | null> {
  const bitmap = await createImageBitmap(file);
  try {
    const { width, height } = rasterSizeOf(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (context === null) throw new Error("no 2d context");
    context.drawImage(bitmap, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);
    return iconColourOf(
      colourAreasOf(new Uint8Array(data.buffer, data.byteOffset, data.byteLength)),
    );
  } finally {
    bitmap.close();
  }
}

/** What a pick of one row gave: a colour to offer, or none (`image.unsure`). */
type Measured = { colour: IconColour } | { colour: null };

/**
 * A competitor's colour from an image the person picks, in one row of the lineup editor (design
 * C7 to C11, `image-local-1`). One quiet button and a hidden file input, no drop target and no
 * `FileUpload`: nothing is uploaded, so nothing looks like an upload. The file is judged by the
 * same `judgeFiles` the upload control uses, and its refusal is this row's own error line under the
 * button. The measure runs in this browser; the proposal sits under the button in the same row, as
 * text (a measured colour is never drawn, `colour-swatch-1`) with its rule and `business.label.byRule`,
 * and the row's colour field changes only when the person presses `image.use`. The file, its areas and
 * the proposal live in this component's state, so they go with the row.
 */
function LineupImage({
  describedBy,
  errorId,
  inert,
  onUse,
}: {
  describedBy: string;
  errorId: string;
  inert: true | undefined;
  onUse: (hex: string) => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  const [measured, setMeasured] = useState<Measured | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  // A newer pick makes an older, slower measure stale: only the latest one lands.
  const latest = useRef(0);
  const { image } = m.business.color;

  const read = async (file: File) => {
    const mine = ++latest.current;
    setMeasured(null);
    setRefusal(null);
    // One file, none used: only a type or a size can refuse it (never a count).
    const [rejected] = judgeFiles([file], IMAGE_LIMITS, 0).rejected;
    if (rejected !== undefined) {
      setRefusal(
        rejected.reason === "type"
          ? fill(m.fileUpload.rejectType, { name: file.name, types: typesText(IMAGE_LIMITS) })
          : fill(m.fileUpload.rejectSize, {
              name: file.name,
              size: fileSizeText(file.size, locale, m),
              max: fileSizeText(IMAGE_LIMITS.maxBytes, locale, m),
            }),
      );
      return;
    }
    try {
      const colour = await colourOfImage(file);
      if (mine === latest.current) setMeasured({ colour });
    } catch {
      if (mine === latest.current) setRefusal(image.unreadable);
    }
  };

  const colour = measured?.colour ?? null;
  const list = new Intl.ListFormat(LOCALE_TAGS[locale], { type: "conjunction" });
  // A family word with its share is one item that never breaks, and an English word is lower case.
  const item = (family: Parameters<typeof familyWord>[1], share: number) =>
    `${familyWord(m, family).toLocaleLowerCase(LOCALE_TAGS[locale])} ${formatPercent(share, locale)}`.replaceAll(
      " ",
      NO_BREAK_SPACE,
    );
  return (
    <div data-image className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          data-choice="image"
          aria-describedby={refusal === null ? describedBy : `${describedBy} ${errorId}`}
          aria-disabled={inert}
          onClick={() => input.current?.click()}
        >
          {image.choose}
        </Button>
        <input
          ref={input}
          type="file"
          accept={acceptOf(IMAGE_LIMITS)}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            const [file] = event.target.files ?? [];
            // The same file can be picked again (ORV-227 `upload-input-1`).
            event.target.value = "";
            if (file !== undefined) void read(file);
          }}
        />
      </div>
      {refusal === null ? null : (
        <p
          id={errorId}
          data-image-error
          data-step-failure=""
          role="alert"
          className="text-body-sm text-pretty break-words text-feedback-danger-fg"
        >
          <Phrases text={refusal} />
        </p>
      )}
      {measured === null ? null : colour === null ? (
        <p data-proposal role="status" className="text-body-sm text-pretty text-text-primary">
          <Phrases text={image.unsure} />
        </p>
      ) : (
        <div data-proposal role="status" className="flex min-w-0 flex-col gap-1">
          <p className="text-body-sm text-pretty text-text-primary">
            <Phrases
              text={fill(image.proposal, {
                hex: colour.hex,
                family: familyWord(m, colour.family).toLocaleLowerCase(LOCALE_TAGS[locale]),
                share: formatPercent(colour.share, locale),
              })}
            />
          </p>
          <p className={`${FIELD_NOTE} text-pretty`}>
            <Phrases
              text={fill(image.shares, {
                list: list.format(colour.families.map((f) => item(f.family, f.share))),
              })}
            />
          </p>
          <p className={`${FIELD_NOTE} text-pretty`}>
            <Phrases text={image.rule} />
          </p>
          <p data-by-rule className={`${FIELD_NOTE} text-pretty`}>
            <Phrases text={m.business.label.byRule} />
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setMeasured(null);
                onUse(colour.hex);
              }}
            >
              {image.use}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * One swatch of a role (design A6, A17): the value as an inline `backgroundColor` when it is a hex of
 * the engine's own form, through `hexFill` whatever the node holds, with the `border.control` edge so
 * it reads as a shape on either ground. Any other value is an empty dashed frame, its text beside it.
 */
function Swatch({ value }: { value: string }) {
  const box = "h-6 w-10 shrink-0";
  const fillOf = hexFill(value);
  return fillOf === null ? (
    <span
      aria-hidden="true"
      data-swatch="none"
      className={`block ${box} rounded-check border border-dashed border-border-control`}
    />
  ) : (
    <span
      aria-hidden="true"
      data-swatch="role"
      className={`block ${box} rounded-check border border-border-control`}
      style={{ backgroundColor: fillOf }}
    />
  );
}

/**
 * One strip of a mode: a segment per role, in the order given, each filled only from its own value.
 * Exported for the board's Colour card at rest (ORV-346 design B6). That card sits the strip in a
 * `Panel` and asks for `markFilled` (row P4): a filled segment then takes the Panel's swatch edge,
 * and an empty one stays unmarked. The viewer's strips pass nothing.
 */
export function Strip({
  roles,
  paths,
  mode,
  className = "",
  markFilled = false,
}: {
  roles: Roles;
  paths: readonly string[];
  mode: Mode;
  className?: string;
  markFilled?: boolean;
}) {
  return (
    <span
      data-strip={mode}
      className={`flex h-6 min-w-0 overflow-hidden rounded-check border border-border-control ${className}`}
    >
      {paths.map((path) => {
        const fillOf = hexFill(roles[path]?.[mode] ?? "");
        return (
          <span
            key={path}
            data-segment={path}
            data-swatch={markFilled && fillOf !== null ? "role" : undefined}
            className="min-w-0 flex-1 border-s border-border-control first:border-s-0"
            style={fillOf === null ? undefined : { backgroundColor: fillOf }}
          />
        );
      })}
    </span>
  );
}

/** Greys and Background (design A4): the light strip over the dark strip, hidden from assistive technology. */
function Strips({ roles, paths }: { roles: Roles; paths: readonly string[] }) {
  const m = useMessages();
  return (
    <div
      data-strips
      aria-hidden="true"
      className="grid max-w-[24rem] grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1"
    >
      {MODES.map((mode) => (
        <Fragment key={mode}>
          <span className="text-body-sm text-text-secondary">{m.business.color.palette[mode]}</span>
          <Strip roles={roles} paths={paths} mode={mode} />
        </Fragment>
      ))}
    </div>
  );
}

/** The grid of the group strips: two columns, or 10rem, 10rem and the rest from 30rem up. */
const LEAD_GRID =
  "grid min-w-0 grid-cols-2 gap-x-3 gap-y-1 @[30rem]:grid-cols-[10rem_10rem_minmax(0,1fr)]";

/**
 * The rest of the signature set, by what it is for (design A18, A19): one sentence that says why it
 * is another colour, then a labelled pair of strips per group. The groups come from the roles' own
 * paths; the labels are the six keys of the catalog, and a segment with no key throws.
 */
function SignatureSet({
  roles,
  groups,
}: {
  roles: Roles;
  groups: ReadonlyArray<{ segment: string; paths: readonly string[] }>;
}) {
  const m = useMessages();
  return (
    <div data-signature-set className="@container flex min-w-0 flex-col gap-3 pt-3">
      <p data-second-colour className="m-0 text-body-sm text-pretty text-text-secondary">
        <Phrases text={m.business.color.palette.secondColour} />
      </p>
      <ul
        data-signature-groups
        aria-hidden="true"
        className="m-0 flex list-none flex-col gap-3 p-0 @[30rem]:gap-2"
      >
        {groups.map(({ segment, paths }) => (
          <li key={segment} data-group={segment} className={`${LEAD_GRID} items-center`}>
            <Strip roles={roles} paths={paths} mode="light" />
            <Strip roles={roles} paths={paths} mode="dark" />
            <span
              data-group-label
              className="order-first col-span-2 min-w-0 text-body-sm text-pretty text-text-primary @[30rem]:order-none @[30rem]:col-span-1"
            >
              <Phrases text={paletteGroupLabel(m, segment)} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The seven checks (design A8, A10): one framed disclosure whose closed face is the verdict, a
 * success badge when every check passed. A check that failed or did not run opens it at first look.
 * The result sits under the name at every width; only an exception gets a badge.
 */
function ChecksPanel({ checks }: { checks: ColorNode["checks"] }) {
  const m = useMessages();
  const locale = useLocale();
  const c = m.business.color.checks;
  const attention = checks.some((check) => check.result !== "pass");
  return (
    <Panel className={FIELD_WIDE} data-checks>
      {/* Keyed by the need, so a state that changes (a lineup saved) starts from its own first look. */}
      <Collapsible key={String(attention)} defaultOpen={attention}>
        <CollapsibleTrigger className="text-balance">{c.title}</CollapsibleTrigger>
        {attention ? null : (
          <div data-verdict className="flex pb-2 ps-[calc(var(--cmp-button-padding-x-md)+1px)]">
            <Badge variant="success" size="md" dot>
              {c.pass}
            </Badge>
          </div>
        )}
        <CollapsibleContent className="pb-2">
          <RowList as="ol" data-check-list>
            {checks.map((check) => (
              <CheckItem key={check.id} id={check.id} lines={checkLines(m, locale, check)} />
            ))}
          </RowList>
        </CollapsibleContent>
      </Collapsible>
    </Panel>
  );
}

/**
 * One check of a list (design A10, B2) as a row tile: its name as the title, then its result and
 * each failure line, in that order, as the meta. Shared by the palette's checks and the owner's
 * colour, so a check has one shape in both. Only an exception gets a badge, which leads the meta so
 * the words keep their order; a check that did not run says why in its secondary note.
 */
function CheckItem({
  id,
  lines,
  mode,
}: {
  id: string;
  lines: {
    name: string;
    result: "pass" | "fail" | "not-run";
    notRun: string | null;
    failures: string[];
  };
  mode?: Mode | undefined;
}) {
  const m = useMessages();
  const c = m.business.color.checks;
  return (
    <Row
      data-check={id}
      {...(mode === undefined ? {} : { "data-page-mode": mode })}
      title={
        <p data-check-name className="m-0 text-pretty">
          <Phrases text={lines.name} />
        </p>
      }
      meta={
        <div className="flex min-w-0 flex-col gap-1">
          {lines.result === "fail" ? (
            <span className="self-start">
              <Badge variant="danger" size="sm">
                {c.fail}
              </Badge>
            </span>
          ) : (
            <p className="m-0">{lines.result === "not-run" ? lines.notRun : c.pass}</p>
          )}
          {lines.failures.map((line, i) => (
            <p key={i} className="m-0">
              {line}
            </p>
          ))}
        </div>
      }
    />
  );
}

/** The row grid of the roles panel: the path over the two values below 30rem, three columns from it. */
const ROW_GRID =
  "grid min-w-0 grid-cols-2 gap-x-3 gap-y-1 @[30rem]:grid-cols-[minmax(0,1fr)_10rem_10rem] @[30rem]:items-center";

/** One value of a role in one mode: its swatch, then the hex, with the mode word read to assistive technology. */
function RoleValue({ value, mode }: { value: string; mode: Mode }) {
  const m = useMessages();
  return (
    <span data-value-mode={mode} className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      <Swatch value={value} />
      <span data-hex className="font-mono text-code-md tabular-nums text-text-primary">
        <span className="sr-only">{m.business.color.palette[mode]} </span>
        {value}
      </span>
    </span>
  );
}

/**
 * The 35 roles one press away (design A9, A13): per decision with roles, per run of one trace, the
 * trace line once, then each role with its path and its two values. A role the palette does not
 * hold has no row.
 */
function RolesPanel({ roles }: { roles: Roles }) {
  const m = useMessages();
  const palette = m.business.color.palette;
  const decisions = (["signature", "neutral", "canvas"] as const).filter(
    (key) => rolePathsOf(roles, key).length > 0,
  );
  return (
    <Panel className={FIELD_WIDE} data-roles>
      <Collapsible>
        <CollapsibleTrigger>{palette.title}</CollapsibleTrigger>
        <CollapsibleContent className="@container pb-3">
          <div className="flex min-w-0 flex-col gap-6 pt-2">
            {decisions.map((key) => (
              <section key={key} data-roles-group={key} className="flex min-w-0 flex-col gap-3">
                <h4 className="m-0 text-label-md text-text-primary">
                  {foundationFieldLabel(m, key)}
                </h4>
                {traceRuns(roles, key).map((run) => (
                  <div
                    key={run.paths.join(",")}
                    data-trace-run
                    className="flex min-w-0 flex-col gap-2"
                  >
                    <p data-trace className="m-0 text-body-sm text-text-secondary">
                      {traceLine(m, run)}
                    </p>
                    <div
                      aria-hidden="true"
                      className={`${ROW_GRID} px-[calc(var(--cmp-row-padding-inline)+1px)] text-label-sm text-text-secondary`}
                    >
                      <span className="hidden @[30rem]:block" />
                      <span>{palette.light}</span>
                      <span>{palette.dark}</span>
                    </div>
                    <RowList as="ul" density="compact">
                      {run.paths.map((path) => (
                        <Row
                          key={path}
                          data-role={path}
                          title={
                            <div className={ROW_GRID}>
                              <span className="col-span-2 min-w-0 text-label-md [overflow-wrap:anywhere] @[30rem]:col-span-1">
                                {path}
                              </span>
                              {MODES.map((mode) => (
                                <RoleValue
                                  key={mode}
                                  value={roles[path]?.[mode] ?? ""}
                                  mode={mode}
                                />
                              ))}
                            </div>
                          }
                        />
                      ))}
                    </RowList>
                  </div>
                ))}
              </section>
            ))}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </Panel>
  );
}
