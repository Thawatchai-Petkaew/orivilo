"use client";

import {
  BUSINESS_FIELDS,
  type BusinessFieldId,
  type BusinessFieldReading,
  type BusinessNote,
  type BusinessView,
  checkChoice,
  type ChoiceRequest,
  POSITIONING_STATEMENT_MAX,
  type PositioningView,
} from "@orivilo/intent-engine";
import { useEffect, useId, useRef, useState } from "react";
import {
  Badge,
  Button,
  Card,
  EvidenceList,
  EvidenceSpan,
  Field,
  Panel,
  Row,
  RowList,
  SectionHeader,
  Textarea,
} from "../components/index";
import { formatNumber } from "../i18n/format";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { fill, type Messages } from "../i18n/messages/index";
import { Phrases } from "./color-view";
import { Notice } from "./brand-report";
import {
  belowFloorLine,
  briefItem,
  FIELD_NOTE,
  fieldLabel,
  fromModelNote,
  nodeStateLine,
  nodeTitle,
  questionText,
  readingQuotes,
} from "./business-text";
import { editorDone, FIELD_GRID, FIELD_WIDE, focusArrived, RestsOn } from "./foundation-parts";

export type { ChoiceRequest };

/**
 * One business node as a reading surface (ORV-281 design section 5, row D1): its state as a line
 * of text under the heading, each field with the person's words and the label that says how they
 * got here, what AI read under them, and the questions still to ask. A reading (slice 3) is a
 * proposal: it says it came from a model with the saved model id, that it is not confirmed, and
 * its confidence, and a reading below the floor says so before its value. With a result that has no
 * reading the view says AI did not read, and shows the person's words alone. Every value from a
 * person or a model is a text node inside `bdi`, `whitespace-pre-wrap` so a line break stays, never
 * HTML and never a link (spec rows 16 and 33). No badge: a state and a reading are lines of text.
 *
 * The Positioning view also holds the statement section of the gate (ORV-285, `positioning-gate-1`):
 * the agreed or stale statement as text, and the controls to write one's own or skip.
 */
export type BusinessNodeData = BusinessView["nodes"][number];

/**
 * The editor's text and what it edits: `option` null is the person's own words, a number is that
 * option of the draft `draftId`, or of the set on screen without one. Held by the board, so it stays
 * while the viewer closes and opens.
 */
export type PositioningEditor = {
  option: 1 | 2 | 3 | null;
  text: string;
  draftId?: string | undefined;
  /** It edits the statement in use, not an option's tile. */
  saved?: boolean | undefined;
  /** The saved answer when the text was sent, and that it was: `editorDone` reads both. */
  from?: string | undefined;
  sent?: boolean | undefined;
} | null;

/** The saved positioning as text to compare, so an editor knows when its own save has landed. */
export const positioningAnswerOf = ({ statement }: PositioningView): string | null =>
  statement === null ? null : JSON.stringify([statement.text, statement.label]);

/** What the caller gives the section so a person can decide (`positioning-choice-1`). */
export interface PositioningControls {
  /** A request is running: its button shows `loading`, every other button is inert. */
  pending: "saving" | "drafting" | null;
  /** The request is not this section's: every button is inert and none shows `loading`. */
  elsewhere?: boolean | undefined;
  /** AI is making the options: only the Draft button waits, loading (ORV-374 D27). */
  making?: boolean | undefined;
  /**
   * What the server found wrong with the statement, shown on the field. Pass a new value for each
   * refusal and leave it out otherwise; a new value moves focus to the field.
   */
  problem?: "required" | "too-long" | null | undefined;
  /** A line already resolved by the caller (signed out, rate limited, failed), kept under the controls. */
  failure?: string | undefined;
  /** Asks for drafted options. Absent, no Draft button is drawn. */
  onDraft?: (() => void) | undefined;
  /** Called with a choice the screen has checked; the caller checks again and calls the action. */
  onChoose: (choice: ChoiceRequest) => void;
  /**
   * The person left without deciding (Cancel, or the viewer closing): drop the last outcome, so no
   * failure line outlives the editor it came from.
   */
  onDismiss?: (() => void) | undefined;
  editor: PositioningEditor;
  onEditor: (next: PositioningEditor) => void;
  /**
   * The drafted option the last choice named, held by the board, so a failure stays in that
   * option's tile after the step was left.
   */
  chosen?: 1 | 2 | 3 | null | undefined;
  onChosen?: ((option: 1 | 2 | 3 | null) => void) | undefined;
}

export interface BusinessNodeViewProps {
  /** False where a slot above the view says how the node stands (the board's step, ORV-374). */
  stateLine?: boolean | undefined;
  node: BusinessNodeData;
  /** Slice 1 draws the node's own level 2 heading; a surface that titles the node itself passes false. */
  heading?: boolean | undefined;
  /** What the saved record says about AI; only `rule-based` adds a line. `none` is slice 1 and 2. */
  reading?: BusinessView["reading"] | undefined;
  /** A run drafts on this board, so more than the person's own words is shown (ORV-374 D26). */
  drafted?: boolean | undefined;
  /** The view's positioning gate. Only the `positioning` node uses it; with none, that node has no section. */
  positioning?: PositioningView | undefined;
  /** The controls of the section. Absent, the section shows a statement and no control, and with no statement it is not drawn. */
  controls?: PositioningControls | undefined;
}

/** `audience`, `competitive-frame` and `positioning` show a field with no answer as skipped, the rest as empty. */
const SKIPPABLE: readonly BusinessNodeData["id"][] = [
  "audience",
  "competitive-frame",
  "positioning",
];

/** The field each note of `honest-business-1` sits under. */
const NOTE_AT: Record<BusinessNote, BusinessFieldId> = {
  "business.industry.awaitingTaxonomy": "situation.industry",
  "business.website.notRead": "situation.website",
  "business.competitors.coloursNotRead": "competitive-frame.alternatives",
};

function noteText(m: Messages, note: BusinessNote): string {
  switch (note) {
    case "business.industry.awaitingTaxonomy":
      return m.business.industry.awaitingTaxonomy;
    case "business.website.notRead":
      return m.business.website.notRead;
    case "business.competitors.coloursNotRead":
      return m.business.competitors.coloursNotRead;
  }
}

/**
 * Fields no answer can fill: only a reading can (`business-fields-1`, source `reading`). With no
 * reading in slice 1 they are never a skip by the person, so they read as nothing given yet.
 */
const READING_ONLY: readonly BusinessFieldId[] = BUSINESS_FIELDS.filter(
  (f) => f.source === "reading",
).map((f) => f.id);

function Readings({ readings }: { readings: BusinessFieldReading[] }) {
  const m = useMessages();
  const locale = useLocale();
  return (
    <ul className="flex flex-col gap-4">
      {readings.map((r) => (
        <li key={r.item.id} className="flex min-w-0 flex-col gap-1" data-reading={r.item.id}>
          {r.belowFloor ? <p className="text-body-sm">{belowFloorLine(m, r)}</p> : null}
          <EvidenceSpan item={briefItem(r.item)}>
            <bdi>{r.value}</bdi>
          </EvidenceSpan>
          <p className={FIELD_NOTE}>{fromModelNote(m, r.modelId)}</p>
          <p className={FIELD_NOTE}>{m.business.state.proposed}</p>
          <p className={FIELD_NOTE}>
            {fill(m.business.reading.confidence, { value: formatNumber(r.confidence, locale) })}
          </p>
          {r.spans.length > 1 ? <EvidenceList items={readingQuotes(r)} /> : null}
        </li>
      ))}
    </ul>
  );
}

/** The check of `positioning-choice-1` needs a project id to parse; the screen does not know it. */
const NO_PROJECT = "00000000-0000-4000-8000-000000000000";

/** What is wrong with a statement the person typed, by the engine's own check; null when nothing. */
function problemOf(text: string): "required" | "too-long" | null {
  const checked = checkChoice({ kind: "written", projectId: NO_PROJECT, statement: text });
  if (checked.ok) return null;
  return checked.problems.some((p) => p.path === "statement" && p.kind === "too-long")
    ? "too-long"
    : "required";
}

type FocusTarget =
  | { target: "field" }
  | { target: "opener"; option: 1 | 2 | 3 | null }
  | { target: "heading" }
  | { target: "arrived" };

/** What was pressed while a request runs: the one button that shows `loading`. */
type Pressed = "save" | "skip" | `pick:${1 | 2 | 3}`;

/**
 * The statement section of the Positioning view (ORV-285 design sections 3 and 5): the heading, the
 * agreed or stale statement as text with who wrote it, the drafted options in one well, and the
 * controls of `positioning-gate-1`. "Draft options" asks for them; "Use this one" and "Edit this
 * one" decide on one; "Write my own" opens an editor that holds its text in the board; "Agree"
 * checks it and calls `onChoose`; "Skip" calls it with a skip; "Cancel" closes the editor, keeps
 * nothing and drops the last failure. Focus follows each action: the field when an editor opens or
 * the check fails, the opener after a cancel or a skip, the heading after the gate passes or the
 * options arrive. Every statement, option and quote is a text node in `bdi`, never HTML, and a
 * drafted line says AI drafted it only because the view holds a stored draft (`positioning-honest-1`).
 */
function PositioningSection({
  gate,
  controls,
}: {
  gate: PositioningView;
  controls: PositioningControls | undefined;
}) {
  const m = useMessages();
  const ids = useId();
  const root = useRef<HTMLDivElement>(null);
  // The statement's heading; with no statement box, the line over the drafts.
  const heading = useRef<HTMLHeadingElement & HTMLParagraphElement>(null);
  const [pressed, setPressed] = useState<Pressed | null>(null);
  const [shown, setShown] = useState<"required" | "too-long" | null>(controls?.problem ?? null);
  const [seen, setSeen] = useState(controls?.problem);
  const [focus, setFocus] = useState<FocusTarget | null>(null);
  const passed = gate.gate === "given" || gate.gate === "confirmed";
  const answer = positioningAnswerOf(gate);
  const [wasAnswer, setWasAnswer] = useState(answer);
  const [wasSkipped, setWasSkipped] = useState(gate.skipped);
  const options = gate.options;
  const [hadOptions, setHadOptions] = useState(options !== null);

  // A new refusal from the caller replaces what is shown and asks for focus on the field.
  if (controls?.problem !== seen) {
    setSeen(controls?.problem);
    setShown(controls?.problem ?? null);
    if (controls?.problem) setFocus({ target: "field" });
  }
  // The decision landed: another statement is in use (focus the heading) or the person skipped
  // (focus the opener).
  if (answer !== wasAnswer) {
    setWasAnswer(answer);
    if (passed) setFocus({ target: "heading" });
  }
  if (gate.skipped !== wasSkipped) {
    setWasSkipped(gate.skipped);
    if (gate.skipped) setFocus({ target: "opener", option: null });
  }
  // The options arrived after a draft request: focus the heading, as the Draft button is gone.
  if ((options !== null) !== hadOptions) {
    setHadOptions(options !== null);
    if (options !== null && answer === null && controls?.editor == null)
      setFocus({ target: "arrived" });
  }

  useEffect(() => {
    if (focus === null) return;
    const section = root.current;
    if (focus.target === "arrived") {
      focusArrived(heading.current);
    } else if (focus.target === "heading") {
      heading.current?.focus();
    } else if (focus.target === "field") {
      const field = section?.querySelector<HTMLTextAreaElement>("textarea");
      field?.focus();
      // An option editor opens with the caret after its text, where the person goes on typing.
      field?.setSelectionRange(field.value.length, field.value.length);
    } else {
      const opener =
        focus.option === null
          ? '[data-choice="writeOwn"], [data-choice="change"]'
          : `[data-choice="edit"][data-option="${focus.option}"]`;
      section?.querySelector<HTMLElement>(opener)?.focus();
    }
  }, [focus]);

  // An editor whose save landed is no editor.
  const refused = controls?.failure !== undefined || controls?.problem != null;
  const landed = controls?.editor != null && editorDone(controls.editor, answer, refused);
  const onEditor = controls?.onEditor;
  useEffect(() => {
    if (landed) onEditor?.(null);
  }, [landed, onEditor]);

  const statement = gate.statement;
  const busy = controls?.pending != null;
  const drafting = controls?.pending === "drafting";
  // A save of this section runs: a brand draft that runs elsewhere spins nothing here.
  const saving = controls?.pending === "saving" && !controls.elsewhere;
  const items = options?.items ?? [];
  const editor = controls?.editor ?? null;
  // The tile that holds the editor. The text of an option the view no longer holds, as after a new
  // set, stands under the drafts, and is still sent as an edit of the draft it came from.
  const editing =
    editor !== null &&
    !editor.saved &&
    items.some((i) => i.n === editor.option) &&
    (editor.draftId ?? options?.draftId) === options?.draftId
      ? editor.option
      : null;
  const fieldError =
    shown === "required"
      ? m.business.positioning.statementRequired
      : shown === "too-long"
        ? fill(m.business.intake.tooLong, { max: String(POSITIONING_STATEMENT_MAX) })
        : undefined;

  const choose = (choice: ChoiceRequest) => {
    if (controls === undefined || busy) return;
    const named =
      "option" in choice && choice.draftId === options?.draftId && !editor?.saved
        ? choice.option
        : undefined;
    controls.onChosen?.(items.find((i) => i.n === named)?.n ?? null);
    controls.onChoose(choice);
  };
  const agree = () => {
    if (editor === null || busy) return;
    // The same words again would be a second row of nothing, unless they are out of date: then
    // saving them says that they still hold (`keep-1`).
    const same = statement !== null && editor.text.trim() === statement.text;
    if (same && !gate.stale) {
      cancel();
      return;
    }
    const problem = problemOf(editor.text);
    setShown(problem);
    if (problem !== null) {
      setFocus({ target: "field" });
      return;
    }
    setPressed("save");
    const draftId = editor.draftId ?? options?.draftId;
    choose(
      editor.option === null || draftId === undefined
        ? { kind: "written", statement: editor.text }
        : { kind: "edited", draftId, option: editor.option, statement: editor.text },
    );
    onEditor?.({ ...editor, from: answer ?? undefined, sent: true });
  };
  const openEditor = (option: 1 | 2 | 3 | null) => {
    if (busy) return;
    setShown(null);
    controls?.onEditor({
      option,
      text: items.find((i) => i.n === option)?.statement ?? "",
      ...(option === null ? {} : { draftId: options?.draftId }),
    });
    setFocus({ target: "field" });
  };
  const openSaved = () => {
    if (busy || statement === null) return;
    setShown(null);
    controls?.onDismiss?.();
    controls?.onEditor({ option: null, ...statement.from, text: statement.text, saved: true });
    setFocus({ target: "field" });
  };
  const cancel = () => {
    if (busy) return;
    setShown(null);
    controls?.onEditor(null);
    controls?.onDismiss?.();
    setFocus({ target: "opener", option: editing });
  };
  const skip = () => {
    if (busy) return;
    setPressed("skip");
    choose({ kind: "skipped" });
  };
  const pick = (option: 1 | 2 | 3) => {
    if (busy || options === null) return;
    setPressed(`pick:${option}`);
    choose({ kind: "picked", draftId: options.draftId, option });
  };
  const draft = () => {
    if (busy) return;
    controls?.onDraft?.();
  };
  const inert = busy || undefined;
  // A failed pick or agree of a drafted option is said in its tile; any other, under the controls.
  const failedOption =
    controls?.failure === undefined ? undefined : items.find((i) => i.n === controls.chosen)?.n;

  const offers = (control: PositioningView["controls"][number]) => gate.controls.includes(control);
  // While the options are made, the pressed button stays and loads (ORV-374 D36).
  const making =
    controls?.making === true &&
    controls.onDraft !== undefined &&
    options === null &&
    statement === null;
  const drafts = making || (offers("draft") && controls?.onDraft !== undefined);
  const answered = statement !== null;
  // `primary` only where no engine action and no option is offered (design section 5, "One primary").
  const ownVariant = drafts || options !== null ? "secondary" : "primary";
  const by =
    statement === null || statement.label === "business.positioning.stale"
      ? null
      : statement.label === "business.positioning.by.own"
        ? m.business.positioning.by.own
        : statement.modelId === null
          ? null
          : fill(
              statement.label === "business.positioning.by.picked"
                ? m.business.positioning.by.picked
                : m.business.positioning.by.edited,
              { model: statement.modelId },
            );

  const writeOwnButton = (
    <Button
      variant={ownVariant}
      data-choice="writeOwn"
      data-next-action={!drafts && !offers("pick") ? "" : undefined}
      aria-disabled={inert}
      onClick={() => openEditor(null)}
    >
      {m.business.positioning.writeOwn}
    </Button>
  );
  // The way to other words over an answer: the statement in use, opened to be changed.
  const changeButton = (
    <Button variant="secondary" data-choice="change" aria-disabled={inert} onClick={openSaved}>
      {m.business.panel.edit}
    </Button>
  );
  const skipButton = (
    <Button
      variant="ghost"
      data-choice="skip"
      aria-disabled={inert}
      loading={saving && pressed === "skip"}
      loadingLabel={m.business.positioning.saving}
      onClick={skip}
    >
      {m.strategy.skip}
    </Button>
  );
  const agreeAndCancel = (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="primary"
        data-choice="save"
        aria-disabled={inert}
        loading={saving && pressed === "save"}
        loadingLabel={m.business.positioning.saving}
        onClick={agree}
      >
        {m.business.positioning.save}
      </Button>
      <Button variant="secondary" data-choice="cancel" aria-disabled={inert} onClick={cancel}>
        {m.business.positioning.cancel}
      </Button>
    </div>
  );

  // An agreed statement is the view's one plane; a stale one, or none, is a field like the others.
  const agreed = statement !== null && statement.label !== "business.positioning.stale";
  const note = agreed ? "text-body-sm" : FIELD_NOTE;
  // The drafts come first: no box for a statement there is none of (ORV-368 design section 7).
  const bare = statement === null && options !== null && !gate.needsValue;
  const statementLines = (
    <>
      <h3 ref={heading} tabIndex={-1} className={agreed ? "text-label-md" : FIELD_NOTE}>
        {m.business.field.statement}
      </h3>
      {statement?.label === "business.positioning.stale" ? (
        <p className="text-body-sm">{m.business.positioning.stale}</p>
      ) : null}
      {statement === null ? null : (
        <p className={agreed ? "whitespace-pre-wrap text-heading-md" : "whitespace-pre-wrap"}>
          <bdi>{statement.text}</bdi>
        </p>
      )}
      {by === null ? null : <p className={note}>{by}</p>}
      {gate.needsValue ? <p className={note}>{m.business.positioning.needsValue}</p> : null}
    </>
  );

  const controlsBlock =
    controls === undefined || (gate.controls.length === 0 && !making) ? null : (
      <div className="flex min-w-0 flex-col">
        {editing !== null ? null : editor === null ? (
          drafts ? (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="intent"
                  data-choice="draft"
                  data-next-action=""
                  aria-disabled={inert}
                  loading={drafting || making}
                  loadingLabel={m.business.positioning.drafting}
                  onClick={draft}
                >
                  {m.business.positioning.draft}
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {answered && offers("edit") ? changeButton : null}
                {offers("writeOwn") ? writeOwnButton : null}
                {offers("skip") ? skipButton : null}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {answered && offers("edit") ? changeButton : null}
              {offers("writeOwn") ? writeOwnButton : null}
              {offers("skip") ? skipButton : null}
            </div>
          )
        ) : (
          <div className="flex min-w-0 flex-col gap-3">
            <Field
              label={editor.saved ? m.business.field.statement : m.business.positioning.writeOwn}
              error={fieldError}
            >
              <Textarea
                size="md"
                rows={3}
                maxRows={8}
                value={editor.text}
                onChange={(event) => {
                  setShown(null);
                  controls.onEditor({ ...editor, text: event.target.value, sent: false });
                }}
              />
            </Field>
            {agreeAndCancel}
          </div>
        )}
        <div role="alert">
          {controls.failure === undefined || failedOption !== undefined ? null : (
            <div className="mt-3" data-step-failure="">
              <Notice variant="danger" text={controls.failure} live="off" />
            </div>
          )}
        </div>
      </div>
    );

  // The section stays one field of the grid (`data-field`), holding the statement's plane or panel,
  // the drafted options and the controls; an emphasis card holds text only, so the controls sit beside it.
  return (
    <div
      ref={root}
      className={`${FIELD_WIDE} flex min-w-0 flex-col gap-3`}
      data-field="positioning.statement"
    >
      {agreed ? (
        <Card variant="emphasis">{statementLines}</Card>
      ) : bare ? null : (
        <Panel>{statementLines}</Panel>
      )}
      {answered ? controlsBlock : null}
      {options === null ? null : (
        <Panel role="group" aria-labelledby={`${ids}-intro`} data-drafted-options="">
          <p
            id={`${ids}-intro`}
            ref={bare ? heading : undefined}
            tabIndex={bare ? -1 : undefined}
            className={FIELD_NOTE}
          >
            {m.strategy.draftedOptions}
          </p>
          <RowList as="ul">
            {items.map((item) => {
              const name = fill(m.business.positioning.option, { n: String(item.n) });
              const open = editing === item.n;
              return (
                <Row
                  key={item.n}
                  data-option={item.n}
                  title={
                    <div className="flex min-w-0 flex-col gap-1" data-next-subject="">
                      {open && editor !== null ? (
                        <Field label={name} error={fieldError}>
                          <Textarea
                            size="md"
                            rows={3}
                            maxRows={8}
                            value={editor.text}
                            onChange={(event) => {
                              setShown(null);
                              controls?.onEditor({
                                ...editor,
                                text: event.target.value,
                                sent: false,
                              });
                            }}
                          />
                        </Field>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 id={`${ids}-name-${item.n}`} className="text-label-md">
                              {name}
                            </h4>
                            {gate.standing.is === "draft" && item.n === items[0]?.n ? (
                              <Badge size="sm">{m.business.mark.carried}</Badge>
                            ) : null}
                          </div>
                          <p className="whitespace-pre-wrap text-body-md" data-option-statement="">
                            <bdi>{item.statement}</bdi>
                          </p>
                        </>
                      )}
                      <p className={FIELD_NOTE}>
                        {fill(m.business.positioning.draftedBy, { model: options.modelId })}
                      </p>
                      <RestsOn quotes={item.quotes} />
                      {open ? (
                        <div className="mt-3">{agreeAndCancel}</div>
                      ) : controls !== undefined && editing === null && offers("pick") ? (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {gate.inUse === item.n ? (
                            <Badge size="sm" data-in-use="">
                              {m.business.panel.inUse}
                            </Badge>
                          ) : (
                            <Button
                              id={`${ids}-pick-${item.n}`}
                              variant="secondary"
                              data-choice="pick"
                              data-option={item.n}
                              data-next-action={
                                !answered && item.n === items[0]?.n ? "" : undefined
                              }
                              aria-labelledby={`${ids}-pick-${item.n} ${ids}-name-${item.n}`}
                              aria-disabled={inert}
                              loading={saving && pressed === `pick:${item.n}`}
                              loadingLabel={m.business.positioning.saving}
                              onClick={() => pick(item.n)}
                            >
                              {m.business.positioning.pick}
                            </Button>
                          )}
                          {offers("edit") ? (
                            <Button
                              id={`${ids}-edit-${item.n}`}
                              variant="ghost"
                              data-choice="edit"
                              data-option={item.n}
                              aria-labelledby={`${ids}-edit-${item.n} ${ids}-name-${item.n}`}
                              aria-disabled={inert}
                              onClick={() => openEditor(item.n)}
                            >
                              {m.business.positioning.edit}
                            </Button>
                          ) : null}
                        </div>
                      ) : null}
                      {/* Mounted with the tile and empty, so the line is spoken once. */}
                      {controls === undefined ? null : (
                        <div role="alert">
                          {failedOption !== item.n || controls.failure === undefined ? null : (
                            <p
                              className="mt-2 text-body-sm text-pretty break-words text-feedback-danger-fg"
                              data-step-failure=""
                            >
                              <Phrases text={controls.failure} />
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  }
                />
              );
            })}
          </RowList>
        </Panel>
      )}
      {answered ? null : controlsBlock}
    </div>
  );
}

export function BusinessNodeView({
  node,
  heading = true,
  reading,
  positioning,
  controls,
  stateLine = true,
  drafted = false,
}: BusinessNodeViewProps) {
  const m = useMessages();
  const read = node.fields.some((f) => f.readings.length > 0);
  const fallback = SKIPPABLE.includes(node.id) ? m.business.state.skipped : m.business.state.empty;
  /** A reading-only field is a skip only when the whole node is skipped. */
  const emptyOf = (field: BusinessFieldId): string =>
    READING_ONLY.includes(field) && node.state !== "skipped" ? m.business.state.empty : fallback;
  return (
    <div className="@container min-w-0" data-node={node.id}>
      {/* One column; at 960 and over (the viewer at 1440) the state and fields take the first
          column and the questions still to ask the second, top aligned with the state (design 5).
          The state sits 8 under the heading and 24 above the first field (row D1). */}
      <div className="flex flex-col gap-2 @min-[960px]:grid @min-[960px]:grid-cols-[minmax(0,42rem)_minmax(0,20rem)] @min-[960px]:items-start @min-[960px]:gap-x-12">
        {heading ? (
          <div className="@min-[960px]:col-span-full">
            <SectionHeader
              level={2}
              title={nodeTitle(m, node.id)}
              description={
                node.gatePassed
                  ? m.business.positioning.gatePassed
                  : node.gate
                    ? m.business.state.gate
                    : undefined
              }
            />
          </div>
        ) : null}
        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex flex-col gap-2">
            {stateLine ? (
              <p
                className={FIELD_NOTE}
                data-node-state={node.state}
                role={node.id === "positioning" ? "status" : undefined}
              >
                {nodeStateLine(m, node.id, node.state)}
              </p>
            ) : null}
            {reading?.status === "rule-based" ? (
              <p className={FIELD_NOTE} data-ai-line={reading.reason}>
                {drafted ? m.business.label.aiUnavailableRun : m.business.label.aiUnavailable}
              </p>
            ) : null}
          </div>
          <div className={FIELD_GRID} data-fields>
            {node.fields.map((f) => {
              const notes = node.notes.filter((note) => NOTE_AT[note] === f.field);
              return (
                <Panel
                  key={f.field}
                  className={f.readings.length === 0 ? undefined : FIELD_WIDE}
                  data-field={f.field}
                >
                  <h3 className={FIELD_NOTE}>{fieldLabel(m, f.field)}</h3>
                  {f.answer === null ? (
                    f.readings.length === 0 ? (
                      <p className={FIELD_NOTE}>{emptyOf(f.field)}</p>
                    ) : null
                  ) : (
                    <>
                      <p className="whitespace-pre-wrap">
                        <bdi>{f.answer.text}</bdi>
                      </p>
                      <p className={FIELD_NOTE}>{m.business.label.yourWords}</p>
                    </>
                  )}
                  {/* A note belongs to the field, so it comes before the readings (row D7). */}
                  {notes.map((note) => (
                    <p key={note} className={FIELD_NOTE}>
                      {noteText(m, note)}
                    </p>
                  ))}
                  {f.readings.length === 0 ? null : <Readings readings={f.readings} />}
                </Panel>
              );
            })}
            {node.id === "positioning" &&
            positioning !== undefined &&
            (positioning.statement !== null || controls !== undefined) ? (
              <PositioningSection gate={positioning} controls={controls} />
            ) : null}
          </div>
          {read ? <p className={FIELD_NOTE}>{m.business.label.confidence}</p> : null}
        </div>
        {node.stillToAsk.length === 0 ? null : (
          <div className="mt-4 flex min-w-0 flex-col gap-2 @min-[960px]:mt-0">
            <h3 className="text-label-md">{m.business.stillToAsk}</h3>
            <ul className="flex flex-col gap-2">
              {node.stillToAsk.map((id) => (
                <li key={id}>{questionText(m, id)}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
