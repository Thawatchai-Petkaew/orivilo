"use client";

import {
  checkLineupRows,
  checkOwnHex,
  colourAreasOf,
  type CultureFlag,
  type FoundationNode,
  type IconColour,
  iconColourOf,
  type LineupRowProblem,
  type OwnColour,
  rasterSizeOf,
  sameLineup,
} from "@orivilo/intent-engine";
import { Fragment, useEffect, useId, useRef, useState } from "react";
import {
  Alert,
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
} from "../components/index";
import { PlusIcon, TrashIcon } from "../components/icons";
import { judgeFiles } from "../components/file-upload/judge";
import { acceptOf, fileSizeText, typesText } from "../components/file-upload/limits";
import { formatNumber, formatPercent } from "../i18n/format";
import { type Locale, LOCALE_TAGS } from "../i18n/locale";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { fill, type Messages } from "../i18n/messages/index";
import { Notice } from "./brand-report";
import {
  canvasWord,
  checkLines,
  colorReason,
  crowdedLine,
  cultureLine,
  decisionRule,
  familyWord,
  FIELD_NOTE,
  foundationFieldLabel,
  hexFill,
  neutralWord,
  ownCheckLines,
  paletteGroupLabel,
  phraseParts,
  rolePathsOf,
  rolesOpenCount,
  signatureGroups,
  signatureOpenLine,
  traceLine,
  traceRuns,
} from "./business-text";
import { ByRuleLabel, DecisionLine, DraftedLine } from "./expression-parts";
import { FailureRegion, FIELD_GRID, FIELD_WIDE, NO_PROJECT } from "./foundation-parts";
import type { FoundationControls } from "./foundation-view";

/**
 * The Colour view and its lineup editor (ORV-298 design section 5, `color-node-1`, `lineup-input-1`).
 * Three decisions worked out by fixed rules (the signature family, the greys and the background),
 * each with its reason and its rule id, then the competitors' main colours the person gave and the
 * colour families that are crowded among them. Every name and every colour is the person's own text:
 * a text node inside `bdi`, never HTML, never a link, and never a CSS value, so nothing is drawn from
 * it. The editor holds its rows in `controls.editor`, so they stay through a refusal, a rate-limited
 * answer and the viewer closing. Which controls show comes from `node.controls`, never from a state
 * this view decides.
 *
 * The palette (ORV-320, `palette-board-1`): each decision with roles shows its colours at first
 * look, the checks sit in one framed disclosure whose closed face is the verdict, and the 35 roles
 * sit in another. A value is drawn only from the node's roles, as a data swatch or a strip segment
 * with an inline `backgroundColor` and only for a value of the form `^#[0-9A-F]{6}$`
 * (`colour-swatch-1`); a competitor's name or colour, which the person typed, is never drawn.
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

export function ColorView({
  node,
  controls,
}: {
  node: ColorNode;
  controls?: FoundationControls | undefined;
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
  const [hadLineup, setHadLineup] = useState(node.lineup !== null);
  const [hadOwn, setHadOwn] = useState(node.own !== null);
  // The owner's colour field shows `business.color.hexInvalid` after a save the view refused.
  const [ownProblem, setOwnProblem] = useState(false);

  // The lineup landed: focus goes to the view's scroll region, scrolled to its top, so the new
  // state line (a polite status) is read first. No heading takes focus (design 4.4).
  if (node.lineup !== null && !hadLineup) {
    setHadLineup(true);
    setFocus({ on: "region" });
  }

  // The own colour landed: focus goes to the scroll region too, where the new block reads on.
  if (node.own !== null && !hadOwn) {
    setHadOwn(true);
    setFocus({ on: "region" });
  }

  const asked = controls !== undefined && node.controls.includes("give");
  // `lineup-change-1`: with a lineup stored the control is `change` and it opens the same editor,
  // filled with the stored entries. The editor is a change editor exactly when a lineup is stored.
  const askedChange = controls !== undefined && node.controls.includes("change");
  const changing = node.lineup !== null;
  const askedOwn = controls !== undefined && node.controls.includes("giveOwn");
  const open = controls?.editor ?? null;
  const lineupOpen = open?.node === "color" && open.part === "lineup" ? open : null;
  const ownOpen = open?.node === "color" && open.part === "own" ? open : null;
  const editor = asked || askedChange ? lineupOpen : null;
  const ownEditor = askedOwn ? ownOpen : null;
  const onEditor = controls?.onEditor;
  // A saved own colour has no editor left to keep, and nor has a lineup whose control went.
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
      setFocus({ on: "region" });
    }
  }, [lineupKey, lineupOpen, onEditor]);
  useEffect(() => {
    if (!node.controls.includes("giveOwn") && ownOpen !== null) onEditor?.(null);
  }, [node.controls, ownOpen, onEditor]);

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
    controls?.onEditor(null);
    controls?.onDismiss?.();
    setFocus({ on: changing ? "change" : "opener" });
  };

  const openOwn = () => {
    setOwnProblem(false);
    controls?.onEditor({ node: "color", part: "own", hex: "" });
    setFocus({ on: "ownInput" });
  };
  const cancelOwn = () => {
    setOwnProblem(false);
    controls?.onEditor(null);
    controls?.onDismiss?.();
    setFocus({ on: "giveOwn" });
  };
  const saveOwn = () => {
    if (ownEditor === null || controls === undefined) return;
    // The view's own check first (design B3): a wrong form shows its line and makes no call.
    const checked = checkOwnHex(ownEditor.hex, NO_PROJECT);
    if (!checked.ok) {
      setOwnProblem(true);
      setFocus({ on: "ownInput" });
      return;
    }
    controls.onEnter(checked.request);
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
    return (
      <div
        ref={editorBox}
        className="@container flex min-w-0 flex-col gap-6"
        data-editor="lineup"
        role="group"
        aria-labelledby={question}
        aria-describedby={changing ? `${rule} ${note}` : rule}
      >
        <div className="flex min-w-0 flex-col gap-1">
          <p id={question} className="text-label-md">
            {m.business.question.lineup}
          </p>
          <p id={rule} className={FIELD_NOTE}>
            {m.business.color.crowdRule}
          </p>
          {changing ? (
            // `lineup-change-1`: what the change does to the rules and to the earlier list.
            <p id={note} data-change-note className={`${FIELD_NOTE} text-pretty`}>
              <Phrases text={m.business.color.lineupChange.note} />
            </p>
          ) : null}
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
          <FailureRegion line={controls.failure} />
        </div>
      </div>
    );
  }

  const { decisions, points, gated } = node;
  // A gated palette shows no value (`palette-status-1`), whatever the node holds.
  const roles: Roles = gated ? {} : node.roles;
  const hasRoles = Object.keys(roles).length > 0;
  const colour = m.business.color;
  const empty = <p className={FIELD_NOTE}>{m.business.state.empty}</p>;
  const heading = (field: "signature" | "neutral" | "canvas" | "lineup" | "crowded") => (
    <h3 className={FIELD_NOTE}>{foundationFieldLabel(m, field)}</h3>
  );
  // A reason quotes the scale points, so a decision with no points is not shown (never a guess).
  const signature = points === null ? null : (decisions?.signature ?? null);
  const neutral = points === null ? null : (decisions?.neutral ?? null);
  const canvas = points === null ? null : (decisions?.canvas ?? null);
  // What the stand-ins draft, field by field, where the answers give no decision.
  const draft = node.drafted;
  const drafted = {
    signature: signature === null ? (draft?.signature?.value ?? null) : null,
    neutral: neutral === null ? (draft?.neutral?.value ?? null) : null,
    canvas: canvas === null ? (draft?.canvas?.value ?? null) : null,
  };
  const answered = node.lineup !== null;
  // Set for now, said once, under the first drafted box: Colour has no question (design 7).
  const firstDrafted = (["signature", "neutral", "canvas"] as const).find(
    (f) => drafted[f] !== null,
  );
  // Points are quoted from a given personality only: then the line does not ask to check it.
  const colourNote = node.points === null ? ("colour" as const) : ("colourOwn" as const);
  const noteOf = (field: keyof typeof drafted) =>
    answered ? undefined : field === firstDrafted ? colourNote : ("none" as const);
  const byRule = [signature, neutral, canvas, ...Object.values(drafted)].some((v) => v !== null);
  const openLine = signatureOpenLine(m, node.signatureOpen);
  // The roles that follow the signature colour stay open until the lineup is given.
  const rolesOpen =
    node.signatureOpen?.why === "waitsForLineup" && hasRoles ? (
      <p className={`${FIELD_NOTE} text-pretty`} data-roles-open>
        <Phrases
          text={fill(colour.palette.signatureRolesOpen, {
            count: formatNumber(rolesOpenCount(roles), locale),
          })}
        />
      </p>
    ) : null;
  const bothCrowded = node.signatureOpen?.why === "bothCrowded";

  // The owner's colour (design B1, B3): stored, its block; not stored, the control that gives it
  // (the next step in the both-crowded state, so primary there and secondary elsewhere), or its
  // field once opened. Both sit in the signature field, under the rules' whole answer.
  const ownPart =
    node.own !== null ? (
      <OwnBlock own={node.own} />
    ) : controls === undefined || !askedOwn ? null : ownEditor !== null ? (
      <div data-own-editor className="flex min-w-0 flex-col gap-3 pt-3">
        <Field label={colour.own.field} error={ownProblem ? colour.hexInvalid : undefined}>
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
        <div className="flex min-w-0 flex-col">
          <div className="flex flex-wrap items-center gap-2" data-own-row>
            <Button
              variant="primary"
              data-choice="saveOwn"
              loading={busy && !controls.elsewhere}
              aria-disabled={controls.elsewhere}
              loadingLabel={m.business.positioning.saving}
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
          <FailureRegion line={controls.failure} />
        </div>
      </div>
    ) : (
      <div className="flex flex-wrap items-center gap-2 pt-2" data-own-row>
        <Button
          variant={bothCrowded ? "primary" : "secondary"}
          data-choice="giveOwn"
          aria-disabled={inert}
          onClick={openOwn}
        >
          {colour.own.give}
        </Button>
      </div>
    );

  // The change control (design D3): secondary, never the step a state offers; it opens an editor, so no icon.
  const changeControl = (
    <Button
      variant="secondary"
      size="md"
      data-choice="change"
      aria-disabled={inert}
      onClick={openEditor}
    >
      {colour.lineupChange.open}
    </Button>
  );

  const groups = signatureGroups(roles);
  const strips = (key: "neutral" | "canvas") => {
    const paths = rolePathsOf(roles, key);
    return paths.length === 0 ? undefined : <Strips roles={roles} paths={paths} />;
  };

  return (
    <>
      {node.lineupThin === null ? null : (
        // `lineup-thin-1`, design A2: under the state line, the way a mark line sits. The head is the
        // frame's (`foundation-view.tsx`); this line follows it at the head's own gap (the frame's
        // gap-6 less 1rem is its gap-2) so it reads as the head's last line.
        <p className="-mt-4 text-body-sm text-pretty" data-lineup-thin>
          <Phrases
            text={fill(colour.lineupThin, { count: formatNumber(node.lineupThin.count, locale) })}
          />
        </p>
      )}
      {node.lineupThin === null || !askedChange ? null : (
        // Design D2 (a): the warning leads to its remedy, 12 px under it (the frame's gap less -mt-3).
        <div ref={changeBox} className="-mt-3 flex flex-wrap items-center gap-2" data-change="thin">
          {changeControl}
        </div>
      )}
      <div ref={fields} className={FIELD_GRID} data-fields>
        {gated ? (
          <div className={FIELD_WIDE} data-gate>
            <Notice variant="danger" text={colour.checks.gate} live="off" />
          </div>
        ) : null}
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
            sample={
              roles["brand.signature"] === undefined ? undefined : <SignatureLead roles={roles} />
            }
            after={
              <>
                {groups.length === 0 ? null : <SignatureSet roles={roles} groups={groups} />}
                {ownPart}
              </>
            }
          >
            {/* color-culture-1 on the rules' signature, after the reasons (design B5); none today. */}
            <Cautions flags={node.signatureCulture} />
          </DecisionLine>
        ) : drafted.signature !== null ? (
          <DraftedLine
            className={FIELD_WIDE}
            field="signature"
            value={familyWord(m, drafted.signature)}
            answered={answered}
            note={noteOf("signature")}
          >
            {rolesOpen}
            {ownPart}
          </DraftedLine>
        ) : (
          <Panel className={FIELD_WIDE} data-field="signature">
            {heading("signature")}
            {node.carried?.from === "draft" ? (
              // The offered colour the card shows stands here too (ORV-374 D5), as AI's, never as
              // the rules'.
              <>
                <div className="flex min-w-0 flex-wrap items-center gap-2" data-offered>
                  {node.carried.hex === null ? null : (
                    <>
                      <Swatch value={node.carried.hex} size="role" />
                      <span className="font-mono text-code-md tabular-nums text-text-primary">
                        {node.carried.hex}
                      </span>
                    </>
                  )}
                  <p className="text-body-md">{familyWord(m, node.carried.family)}</p>
                </div>
                <p className={FIELD_NOTE}>{m.business.draft.by}</p>
              </>
            ) : openLine !== null ? (
              <p className={FIELD_NOTE}>{openLine}</p>
            ) : (node.own === null && node.offers === null) ||
              (ownPart === null && rolesOpen === null) ? (
              // A brand with a colour of its own or with offers has no rules' signature, and that is
              // no empty field (ORV-363) where one of them shows under the heading.
              empty
            ) : null}
            {bothCrowded && node.own === null ? (
              // `crowded-path-1`: the next step is the control that gives an own colour, so it goes
              // once one is stored (designer's sign-off of PR 264, S2).
              <p className={`${FIELD_NOTE} text-pretty`} data-both-crowded-next>
                <Phrases text={colour.bothCrowdedNext} />
              </p>
            ) : null}
            {rolesOpen}
            {ownPart}
          </Panel>
        )}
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
            note={noteOf("neutral")}
          />
        ) : (
          <Panel data-field="neutral">
            {heading("neutral")}
            {empty}
          </Panel>
        )}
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
            note={noteOf("canvas")}
          />
        ) : (
          <Panel data-field="canvas">
            {heading("canvas")}
            {empty}
          </Panel>
        )}
        {hasRoles ? <RolesPanel roles={roles} /> : null}
        {!byRule ? null : (
          // `business.color.familyOnly` is the guidebook's line; with values on the board it is not shown.
          <div className={`${FIELD_WIDE} flex flex-col gap-1`} data-labels>
            {/* An offered colour above is AI's: the line then names what the rules did make. */}
            {signature === null && node.carried?.from === "draft" ? (
              <p className={FIELD_NOTE}>{colour.byRuleRest}</p>
            ) : (
              <ByRuleLabel />
            )}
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
        <Panel className={FIELD_WIDE} data-field="lineup">
          {heading("lineup")}
          {node.lineup === null ? (
            empty
          ) : (
            <>
              <RowList as="dl" density="compact" data-lineup>
                {node.lineup.map((entry, index) => (
                  // A name is unique in a lineup, but the index is the stored order the list shows.
                  <Row
                    key={index}
                    title={<bdi className="whitespace-pre-wrap">{entry.name}</bdi>}
                    meta={<bdi>{entry.hex}</bdi>}
                  />
                ))}
              </RowList>
              <p className={`${FIELD_NOTE} text-pretty`}>
                <Phrases text={m.business.color.givenByYou} />
              </p>
              {askedChange && node.lineupThin === null ? (
                // Design D2 (b): at the end of the list it changes.
                <div
                  ref={changeBox}
                  className="flex flex-wrap items-center gap-2 pt-1"
                  data-change="lineup"
                >
                  {changeControl}
                </div>
              ) : null}
            </>
          )}
        </Panel>
        {node.crowded === null ? null : (
          <Panel data-field="crowded">
            {heading("crowded")}
            <p>{crowdedLine(m, locale, node.crowded)}</p>
            <p className={FIELD_NOTE}>{m.business.color.crowdRule}</p>
          </Panel>
        )}
      </div>
      {asked ? (
        <div className="flex min-w-0 flex-col">
          <div ref={row} className="flex flex-wrap items-center gap-2" data-row>
            <Button
              variant="primary"
              data-choice="give"
              data-next-action=""
              aria-disabled={inert}
              onClick={openEditor}
            >
              {m.business.color.give}
            </Button>
          </div>
          <FailureRegion line={ownEditor === null ? controls.failure : undefined} />
        </div>
      ) : null}
    </>
  );
}

// ----- the palette (ORV-320, design A3 to A19) -----

/**
 * A Thai line breaks between phrases first (design A15, A20): the string splits into the parts
 * `phraseParts` gives (a ratio, a count with its unit and the word before it, a short Thai lead
 * word with the part after it) and each part is an inline block no wider than the line, so a part
 * wider than the line still wraps inside itself. The text is unchanged: the parts are joined with
 * the same single spaces. A part that holds U+200B (ORV-339 design P3 b) is split there into
 * adjacent inline blocks with the character kept between them, so the line breaks at that one
 * place with no visible space and the text content is still the string.
 */
export function Phrases({ text }: { text: string }) {
  return (
    <>
      {phraseParts(text).map((part, i) => (
        <Fragment key={i}>
          {i === 0 ? null : " "}
          <PhraseSpans part={part} />
        </Fragment>
      ))}
    </>
  );
}

/** One part of `Phrases`: an inline block, or adjacent inline blocks split at each U+200B it holds. */
export function PhraseSpans({ part }: { part: string }) {
  return (
    <>
      {part.split(ZERO_WIDTH_SPACE).map((piece, i) => (
        <Fragment key={i}>
          {i === 0 ? null : ZERO_WIDTH_SPACE}
          <span className="inline-block max-w-full">{piece}</span>
        </Fragment>
      ))}
    </>
  );
}

/** U+200B, the zero-width space a catalog string writes as its escape in the message files where one phrase may break (design P3 b). */
const ZERO_WIDTH_SPACE = String.fromCharCode(0x200b);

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
 * One swatch (design A6, A17, B2): the value as an inline `backgroundColor` when it is a hex of the
 * engine's own form, which holds for the owner's colour too (`own`, the lead tile's size), through
 * `hexFill` whatever the node holds; with the `border.control` edge so it reads as a shape on either ground. Any
 * other value is an empty dashed frame, and its text sits beside it.
 */
function Swatch({ value, size }: { value: string; size: "role" | "lead" | "own" }) {
  const box = size === "role" ? "h-6 w-10 shrink-0" : "h-16 w-full";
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
      data-swatch={size}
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

/** The grid the lead tiles and the group strips share: two columns, or 10rem, 10rem and the rest from 30rem up. */
const LEAD_GRID =
  "grid min-w-0 grid-cols-2 gap-x-3 gap-y-1 @[30rem]:grid-cols-[10rem_10rem_minmax(0,1fr)]";

/**
 * The signature colour first and largest (design A17): light and dark, each a tile with its mode word
 * and its hex as text. Mode word and hex take two lines at every width, so both cells have one height.
 */
function SignatureLead({ roles }: { roles: Roles }) {
  const m = useMessages();
  const signature = roles["brand.signature"];
  if (signature === undefined) return null;
  return (
    <div className="@container min-w-0">
      <div data-signature-lead className={LEAD_GRID}>
        {MODES.map((mode) => (
          <div key={mode} className="flex min-w-0 flex-col gap-1">
            <Swatch value={signature[mode]} size="lead" />
            <p className="m-0 text-body-sm text-text-secondary">{m.business.color.palette[mode]}</p>
            <p className="m-0 font-mono text-code-md tabular-nums text-text-primary">
              {signature[mode]}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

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
      <Swatch value={value} size="role" />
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

// ----- the owner's colour and the Thai culture caution (ORV-321, design B1 to B6) -----

/**
 * The Thai culture cautions of one colour (`color-culture-1`, design B5): one warning Alert per flag,
 * in the engine's order, its title the flag's line and its description the source, each through
 * `Phrases` so a Thai line breaks between phrases, never inside the word of respect for the
 * monarchy and never between a year and its noun (design B7). A caution to weigh: nothing is
 * disabled or hidden because of it, so the colour and its checks stay.
 */
function Cautions({ flags }: { flags: readonly CultureFlag[] }) {
  const m = useMessages();
  if (flags.length === 0) return null;
  return (
    <div data-culture className="flex flex-col gap-2 pt-2">
      {flags.map((flag) => (
        <Alert
          key={flag}
          variant="warning"
          live="off"
          className="text-pretty"
          title={<Phrases text={cultureLine(m, flag)} />}
          description={<Phrases text={m.business.color.culture.source} />}
        />
      ))}
    </div>
  );
}

/**
 * The owner's colour (`own-colour-1`, design B1, B2): under a divider in the signature field, so the
 * rules' answer above stays as it is. The person's own choice, said so first, then its colour as a
 * data swatch beside its hex as text (`colour-swatch-1`, `hexFill` the second guard), its family, the
 * cautions, that no palette is built from it, and its four checks (five lines: the page check runs
 * once per mode). A failed check shows its badge and keeps the colour.
 */
function OwnBlock({ own }: { own: OwnColour }) {
  const m = useMessages();
  const locale = useLocale();
  const colour = m.business.color;
  return (
    <div data-own className="mt-4 flex min-w-0 flex-col gap-1">
      <p className="m-0 text-label-md text-pretty text-text-primary">
        <Phrases text={colour.own.label} />
      </p>
      <div className="@container min-w-0 py-1">
        <div
          data-own-sample
          className="grid min-w-0 grid-cols-2 items-center gap-x-3 @[30rem]:grid-cols-[10rem_minmax(0,1fr)]"
        >
          <Swatch value={own.hex} size="own" />
          <p data-own-hex className="m-0 font-mono text-code-md tabular-nums text-text-primary">
            {own.hex}
          </p>
        </div>
      </div>
      <p className={FIELD_NOTE}>{fill(colour.own.family, { family: familyWord(m, own.family) })}</p>
      <Cautions flags={own.culture} />
      <p className={`${FIELD_NOTE} pt-2 text-pretty`}>
        <Phrases text={colour.own.noPalette} />
      </p>
      <RowList as="ol" data-check-list>
        {own.checks.map((check) => (
          <CheckItem
            key={check.id === "page" ? `page-${check.mode}` : check.id}
            id={check.id}
            lines={ownCheckLines(m, locale, check)}
            mode={check.id === "page" ? check.mode : undefined}
          />
        ))}
      </RowList>
    </div>
  );
}
