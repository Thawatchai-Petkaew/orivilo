"use client";

import {
  ANSWER_MAX_CHARS,
  CORE_IDEA_MAX,
  checkEntry,
  type EntryProblem,
  type EntryRequest,
  type FoundationNode,
} from "@orivilo/intent-engine";
import { Fragment, useEffect, useId, useRef, useState } from "react";
import { Badge, Button, Card, Field, Panel, Row, RowList, Textarea } from "../components/index";
import { useMessages } from "../i18n/LocaleProvider";
import { fill } from "../i18n/messages/index";
import { draftedLine, FIELD_NOTE, labelOfKey, nodeTitle } from "./business-text";
import { Phrases } from "./color-view";
import {
  AnswerField,
  editorDone,
  FailureRegion,
  FIELD_GRID,
  FIELD_WIDE,
  focusArrived,
  NO_PROJECT,
  savedAnswerOf,
  untabbed,
} from "./foundation-parts";
import type { FoundationControls, FoundationEditor } from "./foundation-view";
import { revealSubject } from "./step-panel";

/**
 * The Core idea view and its editor (ORV-291 design section 11, `core-idea-gate-1`), the second
 * gate. Two fields in the person's own words: the one thing to remember (optional) and the core idea
 * (required, 1 to 300 characters). The gate line is the viewer's description, not part of this view.
 * Save checks on the client first (`checkEntry`), so an empty idea and a text past its bound make no
 * call and keep both typed texts; Cancel saves nothing and returns focus to the control that opened
 * the editor. Which controls show comes from `node.controls`, never from a state this view decides.
 * The statement and the answer are text nodes inside `bdi`, never HTML and never a link.
 * ORV-362, ORV-373: the three ideas of a stored brand draft are picked or edited as the drafted
 * positioning options are, and a saved core idea is changed with "Edit".
 */

type CoreIdeaNode = Extract<FoundationNode, { id: "core-idea" }>;

const PATHS = { remember: "payload.remember", statement: "payload.statement" } as const;

type Editor = Extract<NonNullable<FoundationEditor>, { node: "core-idea" }>;
type Option = 1 | 2 | 3;

type Focus =
  | { target: "first" | "heading" | "arrived" | "newIdeas" }
  | { target: "opener"; choice: "writeOwn" | "change" | "edit"; option?: Option | undefined }
  | { target: "failing"; paths: string[] };

export function CoreIdeaView({
  node,
  controls,
  marked = false,
}: {
  node: CoreIdeaNode;
  controls?: FoundationControls | undefined;
  /** A slot above already says how the node stands. */
  marked?: boolean | undefined;
}) {
  const m = useMessages();
  const ids = useId();
  // The statement's heading; with no statement box, the line over the drafts.
  const heading = useRef<HTMLHeadingElement & HTMLParagraphElement>(null);
  const optionsBox = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const editorBox = useRef<HTMLDivElement>(null);
  const [pressed, setPressed] = useState<"save" | "skip" | `pick:${Option}` | null>(null);
  const [shown, setShown] = useState<EntryProblem[]>(controls?.problems ?? []);
  const [seen, setSeen] = useState(controls?.problems);
  const [focus, setFocus] = useState<Focus | null>(null);
  const answer = savedAnswerOf(node);
  const [wasAnswer, setWasAnswer] = useState(answer);
  const [hadOptions, setHadOptions] = useState(node.options !== null);
  const [wasSkipped, setWasSkipped] = useState(node.skipped);
  // Drafted again under the person's own out of date answer (D28): the engine offers `pick` there
  // only once the stored draft rests on what holds now.
  const again = answer !== null && node.controls.includes("pick");
  const [hadAgain, setHadAgain] = useState(again);
  const newIdeasLine = useRef<HTMLParagraphElement>(null);

  // A new refusal from the caller replaces what is shown and asks for focus on the first field it names.
  if (controls?.problems !== seen) {
    setSeen(controls?.problems);
    setShown(controls?.problems ?? []);
    if (controls?.problems?.length) {
      setFocus({ target: "failing", paths: controls.problems.map((p) => p.path) });
    }
  }
  // The decision landed: a saved idea (focus the Core idea heading) or a skip (focus the opener).
  if (answer !== wasAnswer) {
    setWasAnswer(answer);
    if (answer !== null) setFocus({ target: "heading" });
  }
  if (node.skipped && !wasSkipped) {
    setWasSkipped(true);
    setFocus({ target: "opener", choice: "writeOwn" });
  }
  if (again !== hadAgain) {
    setHadAgain(again);
    if (again) setFocus({ target: "newIdeas" });
  }
  // The ideas arrived after a draft request: focus the heading, as the Draft button is gone.
  if ((node.options !== null) !== hadOptions) {
    setHadOptions(node.options !== null);
    if (node.options !== null && answer === null) setFocus({ target: "arrived" });
  }

  useEffect(() => {
    if (focus === null) return;
    // One editor is on screen: the two fields, or the one field of a drafted idea's row.
    const textareas = () => (editorBox.current ?? optionsBox.current)?.querySelectorAll("textarea");
    const target = () => {
      switch (focus.target) {
        case "first":
          return textareas()?.[0];
        case "opener":
          return focus.choice === "edit"
            ? optionsBox.current?.querySelector<HTMLElement>(
                `[data-choice="edit"][data-option="${focus.option}"]`,
              )
            : row.current?.querySelector<HTMLElement>(`[data-choice="${focus.choice}"]`);
        case "heading":
        case "arrived":
          return heading.current;
        case "newIdeas":
          return newIdeasLine.current;
        case "failing": {
          // DOM order: the answer first, then the core idea; a row holds the core idea alone.
          const all = textareas();
          return focus.paths.includes(PATHS.remember) ? all?.[0] : all?.[all.length - 1];
        }
      }
    };
    if (focus.target === "arrived" || focus.target === "newIdeas") focusArrived(target());
    else target()?.focus();
    // The person's own form is read from its top, so its first question stands above the field and
    // its Save stays in view under the slot. The new ideas are read from the line over them.
    const shownForm = focus.target === "first" ? editorBox.current : null;
    const line = focus.target === "newIdeas" ? newIdeasLine.current : null;
    // Who types or stands elsewhere keeps their place.
    const subject = shownForm ?? (line === document.activeElement ? line : null);
    const region = subject?.closest<HTMLElement>('[role="region"]');
    if (subject && region) revealSubject(region, subject);
  }, [focus]);

  const options = answer === null || again ? node.options : null;
  // An editor whose save landed is no editor.
  const editor =
    controls?.editor?.node === "core-idea" &&
    !editorDone(controls.editor, answer, controls.failure !== undefined)
      ? controls.editor
      : null;
  // A drafted idea's row the view no longer holds: its text moves to the two fields.
  const editing =
    editor?.draft !== undefined && options?.id === editor.draft.id ? editor.draft.option : null;
  // A failed pick, or a failed save of an edited idea, is said in that idea's tile (ORV-367 5.1).
  const failedOption =
    controls?.failure === undefined
      ? undefined
      : options?.items.find((i) => i.n === controls.chosen)?.n;
  const stale = controls?.editor?.node === "core-idea" && editor === null;
  const onEditor = controls?.onEditor;
  useEffect(() => {
    if (stale) onEditor?.(null);
  }, [stale, onEditor]);

  // The drafts come first: no box for an idea there is none of (ORV-368 design section 7).
  const bare = node.statement === null && !node.skipped && options !== null;
  const busy = controls?.pending != null;
  const inert = busy || undefined;
  const fallback = node.skipped ? m.business.state.skipped : m.business.state.empty;
  const problemAt = (path: string) => shown.find((p) => p.path === path);
  const without = (path: string) => setShown((now) => now.filter((p) => p.path !== path));

  const open = (next: Editor) => {
    if (busy) return;
    setShown([]);
    controls?.onEditor(next);
    setFocus({ target: "first" });
  };
  // The person's own form opens at its first question, with what was said before over. A drafted
  // idea's own field does not: a failed pick stays with its idea.
  const openForm = (next: Editor) => {
    if (busy) return;
    controls?.onDismiss?.();
    open(next);
  };
  const openEditor = () => openForm({ node: "core-idea", remember: "", statement: "" });
  const openSaved = () =>
    openForm({
      node: "core-idea",
      remember: node.remember ?? "",
      statement: node.statement?.text ?? "",
      from: answer ?? undefined,
    });
  const openOption = (n: Option) => {
    const item = options?.items.find((i) => i.n === n);
    if (options === null || item === undefined) return;
    open({
      node: "core-idea",
      remember: "",
      statement: item.statement,
      draft: { id: options.id, option: n },
    });
  };
  const close = (to: Extract<Focus, { target: "opener" }>) => {
    setShown([]);
    controls?.onEditor(null);
    controls?.onDismiss?.();
    setFocus(to);
  };
  const cancel = () => {
    if (busy) return;
    close(
      answer !== null
        ? { target: "opener", choice: "change" }
        : editing === null
          ? { target: "opener", choice: "writeOwn" }
          : { target: "opener", choice: "edit", option: editing },
    );
  };
  const draft = () => {
    if (!busy) controls?.onDraft?.();
  };
  const pick = (n: Option) => {
    const item = options?.items.find((i) => i.n === n);
    if (busy || controls === undefined || options === null || item === undefined) return;
    setPressed(`pick:${n}`);
    controls.onChosen?.(n);
    controls.onEnter({
      node: "core-idea",
      kind: "written",
      payload: { statement: item.statement, draft: { id: options.id, option: n } },
    });
  };
  const skip = () => {
    if (busy || controls === undefined) return;
    setPressed("skip");
    controls.onChosen?.(null);
    controls.onEnter({ node: "core-idea", kind: "skipped", payload: {} });
  };
  const save = () => {
    if (editor === null || controls === undefined || busy) return;
    // The same answer saved again would be a second row of nothing, unless it is out of date: then
    // saving it says "still right" (D29).
    const same =
      node.statement !== null &&
      editor.statement.trim() === node.statement.text &&
      editor.remember.trim() === (node.remember ?? "");
    if (same && node.standing.is !== "changed") {
      close({ target: "opener", choice: "change" });
      return;
    }
    const checked = checkEntry({
      projectId: NO_PROJECT,
      node: "core-idea",
      kind: "written",
      payload: { statement: editor.statement, remember: editor.remember },
    });
    if (!checked.ok) {
      setShown(checked.problems);
      setFocus({ target: "failing", paths: checked.problems.map((p) => p.path) });
      return;
    }
    const request: EntryRequest = {
      node: "core-idea",
      kind: "written",
      payload: {
        statement: editor.statement,
        ...(editor.remember.trim() === "" ? {} : { remember: editor.remember }),
        ...(editor.draft === undefined ? {} : { draft: editor.draft }),
      },
    };
    setPressed("save");
    controls.onChosen?.(editing);
    // The same words give the same saved answer, so the editor closes with the press: no text can
    // be lost, and a refusal is said under the controls.
    if (same) {
      controls.onEditor(null);
      setFocus({ target: "opener", choice: "change" });
    } else controls.onEditor({ ...editor, from: answer ?? undefined, sent: true });
    controls.onEnter(request);
  };

  // Never "your words" under what AI drafted.
  const chosen = draftedLine(m, node.statement?.label);
  // A save runs, asked from this step: a draft, or a save from another one, spins nothing here.
  const saving = controls?.pending === "saving" && !controls.elsewhere;
  const errorOf = (path: string, required: string | undefined, max: number) => {
    const problem = problemAt(path);
    if (problem === undefined) return undefined;
    return problem.kind === "too-long"
      ? fill(m.business.intake.tooLong, { max: String(max) })
      : required;
  };
  const statementError = errorOf(
    PATHS.statement,
    m.business.coreIdea.statementRequired,
    CORE_IDEA_MAX,
  );
  const statementField = (label: string, held: Editor) => (
    <Field label={label} required error={statementError}>
      <Textarea
        size="md"
        rows={3}
        maxRows={8}
        value={held.statement}
        onChange={(event) => {
          without(PATHS.statement);
          controls?.onEditor({ ...held, statement: untabbed(event.target.value), sent: false });
        }}
      />
    </Field>
  );
  const saveAndCancel = (
    <div className="flex flex-wrap items-center gap-2" data-row>
      <Button
        variant="primary"
        data-choice="save"
        aria-disabled={inert}
        loading={saving && pressed === "save"}
        loadingLabel={m.business.positioning.saving}
        onClick={save}
      >
        {m.business.coreIdea.save}
      </Button>
      <Button variant="secondary" data-choice="cancel" aria-disabled={inert} onClick={cancel}>
        {m.business.positioning.cancel}
      </Button>
    </div>
  );

  if (editor !== null && editing === null && controls !== undefined) {
    return (
      <div ref={editorBox} className="flex min-w-0 flex-col gap-6" data-editor>
        <Field
          label={m.business.question.remember}
          error={errorOf(PATHS.remember, undefined, ANSWER_MAX_CHARS)}
        >
          <Textarea
            size="md"
            rows={3}
            maxRows={8}
            value={editor.remember}
            onChange={(event) => {
              without(PATHS.remember);
              controls.onEditor({ ...editor, remember: untabbed(event.target.value), sent: false });
            }}
          />
        </Field>
        {/* Who made the idea is said under its own field, as on a drafted option. */}
        <div className="flex min-w-0 flex-col gap-1">
          {statementField(m.business.field.coreIdea, editor)}
          {/* On the board the slot above already says an AI wrote the draft. */}
          {chosen === undefined && (marked || editor.draft === undefined) ? null : (
            <p className={FIELD_NOTE} data-drafted-by="">
              {chosen ?? m.business.draft.by}
            </p>
          )}
        </div>
        <div className="flex min-w-0 flex-col">
          {saveAndCancel}
          {/* A drafted idea's failed pick is said in its own tile, not under one's own words. */}
          <FailureRegion line={failedOption === undefined ? controls.failure : undefined} />
        </div>
      </div>
    );
  }

  const offers = (control: CoreIdeaNode["controls"][number]) => node.controls.includes(control);
  const drafts = offers("draft") && controls?.onDraft !== undefined;
  // While the idea is made, the pressed button stays and loads (D36).
  const making =
    controls?.making === true && controls.onDraft !== undefined && answer === null && !options;
  const writeOwnFirst = !drafts && !making && options === null;
  // With no personality and no AI button to make the idea, the box says what it waits for (D33).
  const held = controls !== undefined && offers("draft") && controls.onDraft === undefined;
  const boxLine =
    held && !offers("writeOwn") && !offers("skip")
      ? fill(m.business.state.waiting, { nodes: nodeTitle(m, "identity-frame") })
      : fallback;

  const fieldsBlock = (
    <>
      {bare && node.remember === null ? null : (
        <div className={FIELD_GRID} data-fields>
          <AnswerField
            field="remember"
            title={m.business.field.remember}
            text={node.remember}
            fallback={fallback}
            m={m}
          />
          {bare ? null : node.statement === null ? (
            <Panel className={FIELD_WIDE} data-field="coreIdea">
              <h3 ref={heading} tabIndex={-1} className={FIELD_NOTE}>
                {m.business.field.coreIdea}
              </h3>
              <p className={FIELD_NOTE}>{boxLine}</p>
            </Panel>
          ) : (
            <Card variant="emphasis" className={FIELD_WIDE} data-field="coreIdea">
              <h3 ref={heading} tabIndex={-1} className="text-label-md">
                {m.business.field.coreIdea}
              </h3>
              <p className="whitespace-pre-wrap text-heading-md">
                <bdi>{node.statement.text}</bdi>
              </p>
              <p className="text-body-sm">{chosen ?? m.business.positioning.by.own}</p>
            </Card>
          )}
        </div>
      )}
    </>
  );
  const optionsBlock = (
    <>
      {options === null ? null : (
        <div ref={optionsBox} className="min-w-0">
          <Panel role="group" aria-labelledby={`${ids}-intro`} data-drafted-options="">
            <p
              id={`${ids}-intro`}
              ref={again ? newIdeasLine : bare ? heading : undefined}
              tabIndex={bare || again ? -1 : undefined}
              className={again ? `${FIELD_NOTE} text-pretty` : FIELD_NOTE}
              data-new-ideas={again ? "" : undefined}
            >
              {again ? <Phrases text={m.business.coreIdea.newIdeas} /> : m.strategy.draftedOptions}
            </p>
            <RowList as="ul">
              {options.items.map((item) => {
                const name = fill(m.business.positioning.option, { n: String(item.n) });
                const open = editing === item.n;
                return (
                  <Row
                    key={item.n}
                    data-option={item.n}
                    title={
                      <div className="flex min-w-0 flex-col gap-1" data-next-subject="">
                        {open && editor !== null ? (
                          statementField(name, editor)
                        ) : (
                          <>
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 id={`${ids}-name-${item.n}`} className="text-label-md">
                                {name}
                              </h4>
                              {(node.standing.is === "draft" || node.standing.is === "changed") &&
                              node.standing.by === "ai" &&
                              item.n === options.items[0]?.n ? (
                                <Badge size="sm">{m.business.mark.carried}</Badge>
                              ) : null}
                            </div>
                            <p
                              className="whitespace-pre-wrap text-body-md"
                              data-option-statement=""
                            >
                              <bdi>{item.statement}</bdi>
                            </p>
                          </>
                        )}
                        <p className={FIELD_NOTE} data-drafted-by="">
                          {m.business.draft.by}
                        </p>
                        <div className="mt-2 flex min-w-0 flex-col gap-1">
                          <p className={FIELD_NOTE}>{m.business.positioning.restsOn}</p>
                          <ul className="flex flex-col gap-2">
                            {item.quotes.map((quote, q) => (
                              <li key={q} className="flex min-w-0 flex-col">
                                <p className="whitespace-pre-wrap text-body-sm" data-quote="">
                                  <q>
                                    <bdi>{quote.text}</bdi>
                                  </q>
                                </p>
                                <p className={FIELD_NOTE}>{labelOfKey(m, quote.labelKey)}</p>
                              </li>
                            ))}
                          </ul>
                        </div>
                        {open && controls !== undefined ? (
                          <div className="mt-3">{saveAndCancel}</div>
                        ) : controls !== undefined && editing === null && offers("pick") ? (
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <Button
                              id={`${ids}-pick-${item.n}`}
                              variant="secondary"
                              data-choice="pick"
                              data-option={item.n}
                              data-next-action={item.n === 1 && !again ? "" : undefined}
                              aria-labelledby={`${ids}-pick-${item.n} ${ids}-name-${item.n}`}
                              aria-disabled={inert}
                              loading={saving && pressed === `pick:${item.n}`}
                              loadingLabel={m.business.positioning.saving}
                              onClick={() => pick(item.n)}
                            >
                              {m.business.positioning.pick}
                            </Button>
                            {offers("edit") && !again ? (
                              <Button
                                id={`${ids}-edit-${item.n}`}
                                variant="ghost"
                                data-choice="edit"
                                data-option={item.n}
                                aria-labelledby={`${ids}-edit-${item.n} ${ids}-name-${item.n}`}
                                aria-disabled={inert}
                                onClick={() => openOption(item.n)}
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
        </div>
      )}
    </>
  );
  const controlsBlock = (
    <>
      {controls === undefined || (node.controls.length === 0 && !making) ? null : (
        <div className="flex min-w-0 flex-col">
          <div ref={row} className="flex min-w-0 flex-col gap-2">
            {editing !== null ? null : (
              <>
                {drafts || making ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="intent"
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
                  {offers("writeOwn") ? (
                    <Button
                      variant={writeOwnFirst ? "primary" : "secondary"}
                      data-choice="writeOwn"
                      data-next-action={writeOwnFirst ? "" : undefined}
                      aria-disabled={inert}
                      onClick={openEditor}
                    >
                      {m.business.positioning.writeOwn}
                    </Button>
                  ) : null}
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
              </>
            )}
          </div>
          <FailureRegion line={failedOption === undefined ? controls.failure : undefined} />
        </div>
      )}
    </>
  );

  // Under an answer the new ideas come after its "Edit" (D28).
  return (
    <>
      {fieldsBlock}
      {(again ? ["controls", "options"] : ["options", "controls"]).map((part) => (
        <Fragment key={part}>{part === "options" ? optionsBlock : controlsBlock}</Fragment>
      ))}
    </>
  );
}
