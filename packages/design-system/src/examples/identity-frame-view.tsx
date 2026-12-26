"use client";

import {
  ANSWER_MAX_CHARS,
  type AxisPoint,
  type AxisValue,
  axisValueOf,
  checkEntry,
  type EntryProblem,
  type EntryRequest,
  type FoundationNode,
  PERSONALITY_AXES,
  type PersonalityAxis,
} from "@orivilo/intent-engine";
import { useEffect, useId, useRef, useState } from "react";
import { Button, Field, Panel, RadioGroup, RadioGroupItem, Textarea } from "../components/index";
import { useMessages } from "../i18n/LocaleProvider";
import { fill, type Messages } from "../i18n/messages/index";
import { axisPointName, axisWords, draftedLine, FIELD_NOTE } from "./business-text";
import {
  AnswerField,
  editorDone,
  FailureRegion,
  FIELD_GRID,
  FIELD_WIDE,
  focusArrived,
  NO_PROJECT,
  PAIR_GRID,
  savedAnswerOf,
  untabbed,
} from "./foundation-parts";
import type { FoundationControls, FoundationEditor } from "./foundation-view";
import { revealSubject } from "./step-panel";

/**
 * The Brand personality view and its editor (ORV-291 design section 6, `identity-frame-1`). Two
 * optional answers in the person's own words, then five scales of five points, each named by its two
 * ends. Each scale of the editor is one row, the low word under its start and the high word under its
 * end. No point is chosen when the editor opens: a point is a value only when the person chose it.
 * A point reads as words from the scale's two ends (`axis-words-1`), in the given view, the radios'
 * names and under each scale of the editor, never as a level number or a drawn scale. Save checks on the client first (`checkEntry`), so an unchosen scale and an answer past its
 * bound make no call; Cancel saves nothing and returns focus to the control that opened the editor.
 * ORV-362, ORV-373: a brand draft fills the editor, labelled, and nothing is saved until the person
 * presses; a saved answer is changed with "Edit", which opens the same fields filled with it.
 */

type IdentityNode = Extract<FoundationNode, { id: "identity-frame" }>;

const POINTS = [1, 2, 3, 4, 5] as const;
const TEXT_PATHS = { person: "payload.person", never: "payload.never" } as const;
const axisPath = (axis: PersonalityAxis) => `payload.axes.${axis}`;

type Editor = Extract<NonNullable<FoundationEditor>, { node: "identity-frame" }>;
/** The control that opens an editor, by its `data-choice`, in the order a cancel looks for one. */
type Opener = "change" | "editDraft" | "describe";

type Focus =
  | { target: "person" | "heading" | "arrived" }
  | { target: "opener"; choice: Opener }
  | { target: "failing"; paths: string[] };

/** The editor a brand draft fills: its three words as one answer, the feeling and the five points. */
const draftEditorOf = (draft: NonNullable<IdentityNode["draft"]>): Editor => ({
  node: "identity-frame",
  person: draft.words.join(", "),
  never: draft.never,
  axes: Object.fromEntries(draft.points.map((p) => [p.axis, p.point])),
  draft: draft.id,
});

/** Whether a save would change nothing: the trimmed answers and the five points of the saved one. */
const unchanged = (node: IdentityNode, editor: Editor) =>
  node.axes !== null &&
  editor.person.trim() === (node.person ?? "") &&
  editor.never.trim() === (node.never ?? "") &&
  node.axes.every(({ axis, point }) => editor.axes[axis] === point);

/** The control a refusal names first, in the order the editor lists them: the answers, then the scales. */
function firstFailing(editor: HTMLElement | null, paths: readonly string[]) {
  if (paths.includes(TEXT_PATHS.person)) return editor?.querySelectorAll("textarea")[0];
  if (paths.includes(TEXT_PATHS.never)) return editor?.querySelectorAll("textarea")[1];
  const axis = PERSONALITY_AXES.find((a) => paths.includes(axisPath(a)));
  // A scale's first radio takes focus; focus alone never checks it.
  return axis === undefined
    ? undefined
    : editor?.querySelector<HTMLElement>(`[data-scale="${axis}"] [role="radio"]`);
}

const legendOf = (m: Messages, axis: PersonalityAxis) =>
  fill(m.business.identity.axisLegend, {
    low: m.business.axis[axis].low,
    high: m.business.axis[axis].high,
  });

/**
 * The legend as its two phrases (design R3-I.4, the owner's Thai line rule): "From {low}" and
 * "to {high}", cut from the catalog template at the last space before the word that leads `{high}`.
 * A phrase never wraps inside itself, so a label breaks only between them. Joined by one space, the
 * label's text is the string `legendOf` gives. `data-phrases` marks the element for the words
 * reader of `node-views.test.ts`; it is no class, style or ARIA.
 */
function legendPhrasesOf(m: Messages, axis: PersonalityAxis) {
  const template = m.business.identity.axisLegend;
  const lead = template.slice(0, template.indexOf("{high}")).trimEnd();
  const cut = lead.lastIndexOf(" ");
  const params = { low: m.business.axis[axis].low, high: m.business.axis[axis].high };
  return [fill(template.slice(0, cut), params), fill(template.slice(cut + 1), params)] as const;
}

function LegendPhrases({ m, axis }: { m: Messages; axis: PersonalityAxis }) {
  const [from, to] = legendPhrasesOf(m, axis);
  return (
    <span data-phrases>
      <span className="inline-block max-w-full">{from}</span>{" "}
      <span className="inline-block max-w-full">{to}</span>
    </span>
  );
}

export function IdentityFrameView({
  node,
  controls,
  marked = false,
}: {
  node: IdentityNode;
  controls?: FoundationControls | undefined;
  /** A slot above already says how the node stands. */
  marked?: boolean | undefined;
}) {
  const m = useMessages();
  const heading = useRef<HTMLHeadingElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const labelId = useId();
  const editorBox = useRef<HTMLDivElement>(null);
  const [pressed, setPressed] = useState<"save" | "skip" | null>(null);
  const [shown, setShown] = useState<EntryProblem[]>(controls?.problems ?? []);
  const [seen, setSeen] = useState(controls?.problems);
  const [focus, setFocus] = useState<Focus | null>(null);
  const answer = savedAnswerOf(node);
  const [wasAnswer, setWasAnswer] = useState(answer);
  const [hadDraft, setHadDraft] = useState(node.draft !== null);
  // The person cancelled the filled fields: they stay away until asked for again.
  const [dismissed, setDismissed] = useState(false);
  const [wasSkipped, setWasSkipped] = useState(node.state === "skipped");

  // A new refusal from the caller replaces what is shown and asks for focus on the first field it names.
  if (controls?.problems !== seen) {
    setSeen(controls?.problems);
    setShown(controls?.problems ?? []);
    if (controls?.problems?.length) {
      setFocus({ target: "failing", paths: controls.problems.map((p) => p.path) });
    }
  }
  // The decision landed: a saved personality (focus the Personality heading) or a skip (focus the opener).
  if (answer !== wasAnswer) {
    setWasAnswer(answer);
    if (answer !== null) setFocus({ target: "heading" });
  }
  if (node.state === "skipped" && !wasSkipped) {
    setWasSkipped(true);
    setFocus({ target: "opener", choice: "describe" });
  }
  // A draft arrived: the Draft button is gone, so focus goes to the first field it filled, unless the
  // person's own editor is open: then the draft waits behind "See the AI draft".
  if ((node.draft !== null) !== hadDraft) {
    setHadDraft(node.draft !== null);
    setDismissed(false);
    if (node.draft !== null && answer === null && controls?.editor?.node !== "identity-frame")
      setFocus({ target: "arrived" });
  }

  useEffect(() => {
    if (focus === null) return;
    const target = () => {
      switch (focus.target) {
        case "person":
        case "arrived":
          return editorBox.current?.querySelector<HTMLElement>("textarea");
        case "opener":
          return row.current?.querySelector<HTMLElement>(`[data-choice="${focus.choice}"]`);
        case "heading":
          return heading.current;
        case "failing":
          return firstFailing(editorBox.current, focus.paths);
      }
    };
    if (focus.target === "arrived") focusArrived(target());
    else target()?.focus();
    // The person's own form is read from its top, so its first question stands above the field.
    const region = editorBox.current?.closest<HTMLElement>('[role="region"]');
    if (focus.target === "person" && region && editorBox.current)
      revealSubject(region, editorBox.current);
  }, [focus]);

  const held =
    controls?.editor?.node === "identity-frame" &&
    !editorDone(controls.editor, answer, controls.failure !== undefined)
      ? controls.editor
      : null;
  // A stored draft fills the fields until the person types, saves or cancels; it is in no state
  // before that, so it is not "text not saved".
  const proposed =
    held === null &&
    !dismissed &&
    answer === null &&
    node.draft !== null &&
    controls !== undefined &&
    node.controls.includes("edit")
      ? draftEditorOf(node.draft)
      : null;
  const editor = held ?? proposed;
  // An editor whose save landed has nothing left to do.
  const stale = controls?.editor?.node === "identity-frame" && held === null;
  const onEditor = controls?.onEditor;
  useEffect(() => {
    if (stale) onEditor?.(null);
  }, [stale, onEditor]);

  const busy = controls?.pending != null;
  const inert = busy || undefined;
  const fallback = node.state === "skipped" ? m.business.state.skipped : m.business.state.empty;
  const tooLong = fill(m.business.intake.tooLong, { max: String(ANSWER_MAX_CHARS) });
  const problemAt = (path: string) => shown.some((p) => p.path === path);
  const without = (path: string) => setShown((now) => now.filter((p) => p.path !== path));

  const open = (next: Editor) => {
    if (busy) return;
    setShown([]);
    setDismissed(false);
    // What was said about the press before is over: the form opens at its first question.
    controls?.onDismiss?.();
    controls?.onEditor(next);
    setFocus({ target: "person" });
  };
  const openEditor = () => open({ node: "identity-frame", person: "", never: "", axes: {} });
  const openSaved = () =>
    open({
      node: "identity-frame",
      person: node.person ?? "",
      never: node.never ?? "",
      axes: Object.fromEntries((node.axes ?? []).map((a) => [a.axis, a.point])),
      from: answer ?? undefined,
    });
  const close = (choice: Opener) => {
    setShown([]);
    controls?.onEditor(null);
    controls?.onDismiss?.();
    setFocus({ target: "opener", choice });
  };
  const cancel = () => {
    if (busy) return;
    setDismissed(true);
    close(answer !== null ? "change" : editor?.draft ? "editDraft" : "describe");
  };
  const draft = () => {
    if (!busy) controls?.onDraft?.();
  };
  const skip = () => {
    if (busy || controls === undefined) return;
    setPressed("skip");
    controls.onEnter({ node: "identity-frame", kind: "skipped", payload: {} });
  };
  const save = () => {
    if (editor === null || controls === undefined || busy) return;
    // The same answer saved again would be a second row of nothing, unless it is out of date: then
    // saving it says "still right" (D29).
    const same = unchanged(node, editor);
    if (same && node.standing.is !== "changed") {
      close("change");
      return;
    }
    // One check for both halves: a scale with no point, and an answer past its bound.
    const checked = checkEntry({
      projectId: NO_PROJECT,
      node: "identity-frame",
      kind: "given",
      payload: {
        axes: Object.fromEntries(
          PERSONALITY_AXES.flatMap((axis) => {
            const point = editor.axes[axis];
            return point === undefined ? [] : [[axis, axisValueOf(point)]];
          }),
        ),
        person: editor.person,
        never: editor.never,
      },
    });
    if (!checked.ok) {
      setShown(checked.problems);
      setFocus({ target: "failing", paths: checked.problems.map((p) => p.path) });
      return;
    }
    // The check passed, so every scale has a point.
    const axes = Object.fromEntries(
      PERSONALITY_AXES.map((axis) => [axis, axisValueOf(editor.axes[axis] as AxisPoint)]),
    ) as Record<PersonalityAxis, AxisValue>;
    const request: EntryRequest = {
      node: "identity-frame",
      kind: "given",
      payload: {
        axes,
        ...(editor.person.trim() === "" ? {} : { person: editor.person }),
        ...(editor.never.trim() === "" ? {} : { never: editor.never }),
        ...(editor.draft === undefined ? {} : { draft: { id: editor.draft } }),
      },
    };
    setPressed("save");
    // The same words give the same saved answer, so the editor closes with the press: nothing typed
    // can be lost, and a refusal is said under the controls.
    if (same) {
      controls.onEditor(null);
      setFocus({ target: "opener", choice: "change" });
    } else controls.onEditor({ ...editor, from: answer ?? undefined, sent: true });
    controls.onEnter(request);
  };

  // Never "your words" under what AI drafted: a draft says so before a choice and after one.
  const chosen = draftedLine(m, node.by?.label);
  // A save runs, asked from this step: a draft, or a save from another one, spins nothing here.
  const saving = controls?.pending === "saving" && !controls.elsewhere;

  if (editor !== null && controls !== undefined) {
    // On the board the slot above already says an AI wrote the draft.
    const label =
      answer !== null ? chosen : editor.draft && !marked ? m.business.draft.by : undefined;
    const textField = (key: "person" | "never") => (
      <Field
        label={key === "person" ? m.business.question.person : m.business.question.never}
        error={problemAt(TEXT_PATHS[key]) ? tooLong : undefined}
      >
        <Textarea
          size="md"
          rows={3}
          maxRows={8}
          value={editor[key]}
          onChange={(event) => {
            without(TEXT_PATHS[key]);
            controls.onEditor({ ...editor, [key]: untabbed(event.target.value), sent: false });
          }}
        />
      </Field>
    );
    return (
      <div
        ref={editorBox}
        className="flex min-w-0 flex-col gap-6"
        data-editor
        data-next-subject={editor.draft ? "" : undefined}
        // The filled fields are named by who wrote them: by the line here, else as the slot says it.
        role={label === undefined && !editor.draft ? undefined : "group"}
        aria-labelledby={label === undefined ? undefined : labelId}
        aria-label={label === undefined && editor.draft ? m.business.draft.by : undefined}
      >
        {label === undefined ? null : (
          <p id={labelId} className={FIELD_NOTE} data-drafted-by="">
            {label}
          </p>
        )}
        {textField("person")}
        {textField("never")}
        <div className="flex min-w-0 flex-col gap-6" data-scales>
          <p className={FIELD_NOTE} data-hypothesis>
            {m.business.identity.hypothesis}
          </p>
          {PERSONALITY_AXES.map((axis) => {
            const point = editor.axes[axis];
            return (
              // Balanced lines, so a label's required mark never stands alone on one.
              <div key={axis} className="min-w-0 text-balance" data-scale={axis}>
                <Field
                  group
                  required
                  label={legendOf(m, axis)}
                  error={problemAt(axisPath(axis)) ? m.business.identity.axesRequired : undefined}
                >
                  {/* Controlled from the first render, with no point: never `defaultValue`, never a preset. */}
                  <RadioGroup
                    size="md"
                    orientation="horizontal"
                    className="w-full justify-between"
                    value={point === undefined ? "" : String(point)}
                    onValueChange={(value) => {
                      without(axisPath(axis));
                      controls.onEditor({
                        ...editor,
                        axes: { ...editor.axes, [axis]: Number(value) as AxisPoint },
                        sent: false,
                      });
                    }}
                  >
                    {POINTS.map((n) => (
                      <RadioGroupItem
                        key={n}
                        value={String(n)}
                        // The digit is what shows; the radio's name starts with it, then the words.
                        label={
                          <span className="relative">
                            <span aria-hidden="true">{n}</span>
                            <span className="sr-only">{axisPointName(m, axis, n)}</span>
                          </span>
                        }
                      />
                    ))}
                  </RadioGroup>
                  {/* The question above names both ends, so a screen reader skips these. */}
                  <div
                    aria-hidden="true"
                    className="flex justify-between gap-3 text-body-sm text-text-secondary"
                    data-ends
                  >
                    <span className="min-w-0">{m.business.axis[axis].low}</span>
                    <span className="min-w-0 text-end">{m.business.axis[axis].high}</span>
                  </div>
                  {/* The chosen point in words; its line is held while empty, so nothing moves,
                      but not under an error, which stands next to its own scale. The checked
                      radio's name already says it. */}
                  {problemAt(axisPath(axis)) ? null : (
                    <p aria-hidden="true" className="text-body-sm" data-axis-words>
                      {point === undefined ? "\u00a0" : axisWords(m, axis, point)}
                    </p>
                  )}
                </Field>
              </div>
            );
          })}
        </div>
        <div className="flex min-w-0 flex-col">
          <div className="flex flex-wrap items-center gap-2" data-row>
            <Button
              variant="primary"
              data-choice="save"
              aria-disabled={inert}
              loading={saving && pressed === "save"}
              loadingLabel={m.business.positioning.saving}
              onClick={save}
            >
              {m.business.identity.save}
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

  const offers = (control: IdentityNode["controls"][number]) => node.controls.includes(control);
  const drafts = offers("draft") && controls?.onDraft !== undefined;
  const filled = offers("edit") && answer === null && node.draft !== null;
  // While the draft is made, the pressed button stays and loads (D36).
  const making =
    controls?.making === true &&
    controls.onDraft !== undefined &&
    answer === null &&
    node.draft === null;
  const describeButton = (
    <Button
      variant={drafts || making || filled ? "secondary" : "primary"}
      data-choice="describe"
      data-next-action={drafts || making || filled ? undefined : ""}
      aria-disabled={inert}
      onClick={openEditor}
    >
      {m.business.identity.describe}
    </Button>
  );

  return (
    <>
      <div className={FIELD_GRID} data-fields>
        <AnswerField
          field="person"
          title={m.business.field.person}
          text={node.person}
          fallback={fallback}
          m={m}
          by={chosen}
        />
        <AnswerField
          field="never"
          title={m.business.field.never}
          text={node.never}
          fallback={fallback}
          m={m}
          by={chosen}
        />
        <Panel className={FIELD_WIDE} data-field="personality">
          <h3 ref={heading} tabIndex={-1} className={FIELD_NOTE}>
            {m.business.field.personality}
          </h3>
          {node.axes === null ? (
            <p className={FIELD_NOTE}>{fallback}</p>
          ) : (
            <>
              {chosen === undefined ? null : (
                <p className={FIELD_NOTE} data-drafted-by="">
                  {chosen}
                </p>
              )}
              <p className={FIELD_NOTE} data-hypothesis>
                {m.business.identity.hypothesis}
              </p>
              <dl className={PAIR_GRID}>
                {node.axes.map(({ axis, point }) => (
                  <div key={axis} className="flex min-w-0 flex-col gap-1">
                    <dt className={FIELD_NOTE}>
                      <LegendPhrases m={m} axis={axis} />
                    </dt>
                    <dd className="text-heading-sm">{axisWords(m, axis, point)}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </Panel>
      </div>
      {controls === undefined || (node.controls.length === 0 && !making) ? null : (
        <div className="flex min-w-0 flex-col">
          <div ref={row} className="flex min-w-0 flex-col gap-2">
            {drafts || making ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="primary"
                  data-choice="draft"
                  data-next-action=""
                  aria-disabled={inert}
                  loading={making || (controls.pending === "drafting" && !controls.elsewhere)}
                  loadingLabel={m.business.draft.drafting}
                  onClick={draft}
                >
                  {m.business.draft.ask}
                </Button>
              </div>
            ) : null}
            <div className="flex flex-wrap items-center gap-2" data-row>
              {answer !== null && offers("edit") ? (
                <Button
                  variant="secondary"
                  data-choice="change"
                  aria-disabled={inert}
                  onClick={openSaved}
                >
                  {m.business.panel.edit}
                </Button>
              ) : null}
              {filled && node.draft !== null ? (
                <Button
                  variant="primary"
                  data-choice="editDraft"
                  data-next-action=""
                  aria-disabled={inert}
                  onClick={() => node.draft && open(draftEditorOf(node.draft))}
                >
                  {m.business.draft.see}
                </Button>
              ) : null}
              {offers("describe") ? describeButton : null}
              {offers("skip") ? (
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
              ) : null}
            </div>
          </div>
          <FailureRegion line={controls.failure} />
        </div>
      )}
    </>
  );
}
