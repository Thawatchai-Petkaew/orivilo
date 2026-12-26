"use client";

import { type EntryProblem, VERBAL_KEPT, VERBAL_SAMPLE_KEYS } from "@orivilo/intent-engine";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import {
  Button,
  Field,
  Input,
  NodeStateMark,
  Panel,
  PhraseText,
  Row,
  RowList,
  Skeleton,
  Textarea,
} from "../components/index";
import { CollapseIcon, PlusIcon, TrashIcon } from "../components/icons";
import { useMessages } from "../i18n/LocaleProvider";
import { fill } from "../i18n/messages/index";
import { draftedLine, FIELD_NOTE } from "./business-text";
import { Phrases } from "./color-view";
import { FailureRegion, focusArrived, RestsOn, untabbed } from "./foundation-parts";
import type { FoundationControls } from "./foundation-view";
import { revealSubject } from "./step-panel";
import {
  checkFields,
  fieldsOf,
  partSignature,
  savedSignature,
  sentWords,
  saveRefused,
  payloadOf,
  type VerbalEditor,
  verbalHeld,
  type VerbalFields,
  type VerbalNode,
  type VerbalPart,
  type VerbalPartEditor,
  type VerbalPartId,
  wordsOf,
} from "./verbal-fields";

/**
 * The brand words' step (ORV-376 design section 3): four parts in the order of the pages, each with
 * its words, its state and its own buttons under them. No button agrees to more than the part it
 * stands in. Typed text is held by the board, part by part, so no press, run or redraw drops it.
 */

type How = "use" | "keep" | "save";
type Focus = { part: VerbalPartId; target: "name" | "first" | "opener" | "failing" | "arrived" };

const WORDS = "whitespace-pre-wrap wrap-anywhere";

/** A sentence of the brand: a Thai line ends between two phrases. */
function Said({ text }: { text: string }) {
  return (
    <bdi>
      <PhraseText text={text} />
    </bdi>
  );
}

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className={FIELD_NOTE}>{label}</p>
      {children}
    </div>
  );
}

/** The thing itself, whole and never cut. */
function Words({ id, words }: { id: VerbalPartId; words: NonNullable<VerbalPart["words"]> }) {
  const m = useMessages();
  const v = m.business.verbal;
  const held = wordsOf(words);
  switch (id) {
    case "vision": {
      const sentences = held.sentences as { vision?: string; mission?: string };
      return (
        <div className="flex min-w-0 flex-col gap-3">
          {(["vision", "mission"] as const).map((key) => (
            <Labelled key={key} label={v[key]}>
              {sentences[key] === undefined ? (
                <p className={FIELD_NOTE}>
                  <Phrases text={v.notTold} />
                </p>
              ) : (
                <p className={`${WORDS} text-body-lg`}>
                  <Said text={sentences[key]} />
                </p>
              )}
            </Labelled>
          ))}
        </div>
      );
    }
    case "values":
    case "messages": {
      const items =
        id === "values"
          ? held.values.map((item) => ({ head: item.title, line: item.line, q: item.quotes }))
          : held.messages.map((item) => ({ head: item.text, line: undefined, q: item.quotes }));
      return (
        <ul className="flex min-w-0 flex-col gap-5">
          {items.map((item, at) => (
            <li key={at} className="flex min-w-0 flex-col gap-1">
              <p className={`${WORDS} text-body-lg`} data-item="">
                <Said text={item.head} />
              </p>
              {item.line === undefined ? null : (
                <p className={`${WORDS} text-body-md`}>
                  <Said text={item.line} />
                </p>
              )}
              {item.q === undefined ? null : <RestsOn quotes={item.q} />}
            </li>
          ))}
        </ul>
      );
    }
    case "voice": {
      const voice = held.voice;
      if (voice === null) return null;
      return (
        <div className="flex min-w-0 flex-col gap-3">
          <p className={FIELD_NOTE} data-samples-line="">
            <Phrases text={v.samples} />
          </p>
          {VERBAL_SAMPLE_KEYS.map((key) =>
            voice.samples[key] === undefined ? null : (
              <Labelled key={key} label={v[key]}>
                <p className={`${WORDS} text-body-md`}>
                  <Said text={voice.samples[key]} />
                </p>
              </Labelled>
            ),
          )}
          {voice.lines.map((line) => (
            <div key={line.word} className="flex min-w-0 flex-col gap-1">
              <p className={`${WORDS} text-body-lg`}>
                <Said text={line.word} />
              </p>
              <p className={`${WORDS} text-body-md`}>
                <Said text={line.sounds} />
              </p>
              <p className={`${WORDS} text-body-sm text-text-secondary`}>
                {`${v.avoid}: `}
                <Said text={line.avoid} />
              </p>
            </div>
          ))}
        </div>
      );
    }
  }
}

/** A field of a value or a message: its name, with the arrow and the bin at the end of that line. */
function RowField({
  label,
  error,
  onUp,
  onDrop,
  inert,
  children,
}: {
  label: string;
  error: string | undefined;
  onUp: (() => void) | undefined;
  onDrop: (() => void) | undefined;
  inert: true | undefined;
  children: Parameters<typeof Field>[0]["children"];
}) {
  const v = useMessages().business.verbal;
  return (
    <div className="relative min-w-0">
      <Field label={<span className="flex min-h-8 items-center">{label}</span>} error={error}>
        {children}
      </Field>
      <div className="absolute end-0 top-0 flex gap-1">
        {onUp === undefined ? null : (
          <Button
            iconOnly
            size="sm"
            variant="ghost"
            data-choice="up"
            aria-label={fill(v.up, { name: label })}
            aria-disabled={inert}
            onClick={onUp}
          >
            <CollapseIcon />
          </Button>
        )}
        {onDrop === undefined ? null : (
          <Button
            iconOnly
            size="sm"
            variant="ghost"
            data-choice="drop"
            aria-label={fill(v.drop, { name: label })}
            aria-disabled={inert}
            onClick={onDrop}
          >
            <TrashIcon />
          </Button>
        )}
      </div>
    </div>
  );
}

/** The same part as fields, filled with what stood there. */
function Fields({
  fields,
  onChange,
  errorOf,
  inert,
}: {
  fields: VerbalFields;
  onChange: (next: VerbalFields) => void;
  errorOf: (path: string, max: number) => string | undefined;
  inert: true | undefined;
}) {
  const m = useMessages();
  const v = m.business.verbal;
  const area = (value: string, set: (text: string) => void, rows = 2) => (
    <Textarea
      size="md"
      rows={rows}
      maxRows={8}
      value={value}
      onChange={(event) => set(untabbed(event.target.value))}
    />
  );

  if (fields.part === "vision") {
    return (
      <div className="flex min-w-0 flex-col gap-3">
        {(["vision", "mission"] as const).map((key) => (
          <Field key={key} label={v[key]} error={errorOf(`payload.${key}`, 300)}>
            {area(fields[key], (text) => onChange({ ...fields, [key]: text }), 3)}
          </Field>
        ))}
      </div>
    );
  }

  if (fields.part === "voice") {
    return (
      <div className="flex min-w-0 flex-col gap-3">
        <p className={FIELD_NOTE} data-samples-line="">
          <Phrases text={v.samples} />
        </p>
        {VERBAL_SAMPLE_KEYS.map((key) => (
          <Field key={key} label={v[key]} error={errorOf(`payload.samples.${key}`, 160)}>
            {area(fields.samples[key], (text) =>
              onChange({ ...fields, samples: { ...fields.samples, [key]: text } }),
            )}
          </Field>
        ))}
        {fields.lines.map((line, at) => (
          <div key={line.word} className="mt-2 flex min-w-0 flex-col gap-3">
            <p className={`${WORDS} text-body-lg`}>
              <Said text={line.word} />
            </p>
            {(["sounds", "avoid"] as const).map((key) => (
              <Field key={key} label={v[key]} error={errorOf(`payload.lines.${at}.${key}`, 160)}>
                {area(line[key], (text) =>
                  onChange({
                    ...fields,
                    lines: fields.lines.map((l, i) => (i === at ? { ...l, [key]: text } : l)),
                  }),
                )}
              </Field>
            ))}
          </div>
        ))}
      </div>
    );
  }

  const values = fields.part === "values";
  const bound = values ? VERBAL_KEPT.values : VERBAL_KEPT.messages;
  const { rows } = fields;
  // The two parts are lists of rows: every change keeps the rows of its own kind.
  const set = (next: typeof rows) => onChange({ ...fields, rows: next } as VerbalFields);
  const swap = (at: number) => {
    const next = [...rows] as typeof rows;
    [next[at - 1], next[at]] = [next[at] as (typeof rows)[number], next[at - 1] as never];
    set(next);
  };
  const add = () => {
    const key = Math.max(...rows.map((row) => row.key)) + 1;
    set([...rows, values ? { key, title: "", line: "" } : { key, text: "" }] as typeof rows);
  };
  return (
    <div className="flex min-w-0 flex-col gap-5">
      {rows.map((row, at) => {
        const label = fill(values ? v.valueN : v.messageN, { n: String(at + 1) });
        const write = (key: string, text: string) =>
          set(rows.map((r, i) => (i === at ? { ...r, [key]: text } : r)) as typeof rows);
        const rowProps = {
          label,
          inert,
          onUp: at === 0 ? undefined : () => !inert && swap(at),
          onDrop:
            rows.length > bound.min
              ? () => !inert && set(rows.filter((_, i) => i !== at) as typeof rows)
              : undefined,
        };
        return "title" in row ? (
          <div key={row.key} className="flex min-w-0 flex-col gap-3" data-row-field="">
            <RowField {...rowProps} error={errorOf(`payload.values.${at}.title`, 60)}>
              <Input
                size="md"
                value={row.title}
                onChange={(event) => write("title", untabbed(event.target.value))}
              />
            </RowField>
            <Field label={v.valueLine} error={errorOf(`payload.values.${at}.line`, 160)}>
              {area(row.line, (text) => write("line", text))}
            </Field>
          </div>
        ) : (
          <div key={row.key} className="min-w-0" data-row-field="">
            <RowField {...rowProps} error={errorOf(`payload.messages.${at}.text`, 100)}>
              {area(row.text, (text) => write("text", text))}
            </RowField>
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-2">
        {rows.length < bound.max ? (
          <Button
            variant="secondary"
            data-choice="add"
            iconLeading={<PlusIcon />}
            aria-disabled={inert}
            onClick={() => !inert && add()}
          >
            {values ? v.addValue : v.addMessage}
          </Button>
        ) : null}
        <p className={FIELD_NOTE}>{values ? v.countValues : v.countMessages}</p>
      </div>
    </div>
  );
}

export function VerbalView({
  node,
  controls,
  voiceWords = [],
  drafting = false,
}: {
  node: VerbalNode;
  controls?: FoundationControls | undefined;
  /** The words of the personality, which a voice written by hand says how to sound. */
  voiceWords?: readonly string[] | undefined;
  /** AI is making the words now. */
  drafting?: boolean | undefined;
}) {
  const m = useMessages();
  const v = m.business.verbal;
  const ids = useId();
  const root = useRef<HTMLDivElement>(null);
  const [pressed, setPressed] = useState<{ part: VerbalPartId; how: How; from: string } | null>(
    null,
  );
  const [shown, setShown] = useState<{ part: VerbalPartId; problems: EntryProblem[] } | null>(null);
  const [seeing, setSeeing] = useState<readonly VerbalPartId[]>([]);
  const [focus, setFocus] = useState<Focus | null>(null);
  const [seen, setSeen] = useState(controls?.problems);
  const [hadWords, setHadWords] = useState(node.parts.some((part) => part.words !== null));

  const editor: VerbalEditor =
    controls?.editor?.node === "verbal"
      ? controls.editor
      : { node: "verbal", parts: {}, active: null };

  // A refusal from the caller is of the part that was asked.
  if (controls?.problems !== seen) {
    setSeen(controls?.problems);
    if (pressed !== null && controls?.problems?.length) {
      setShown({ part: pressed.part, problems: controls.problems });
      setFocus({ part: pressed.part, target: "failing" });
    }
  }
  // The save landed: the view does not move, and focus goes to the name of the part that was saved.
  if (pressed !== null && controls?.failure === undefined) {
    const now = node.parts.find((part) => part.id === pressed.part);
    if (now !== undefined && partSignature(now) !== pressed.from) {
      setPressed(null);
      setFocus({ part: pressed.part, target: "name" });
    }
  }
  const hasWords = node.parts.some((part) => part.words !== null);
  if (hasWords !== hadWords) {
    setHadWords(hasWords);
    if (hasWords && pressed === null) setFocus({ part: "vision", target: "arrived" });
  }

  const failed = (id: VerbalPartId) =>
    controls?.failure !== undefined && (pressed?.part ?? editor.active) === id;

  const onEditor = controls?.onEditor;
  const hold = (id: VerbalPartId, entry: VerbalPartEditor | null, active: VerbalPartId | null) => {
    const parts = Object.fromEntries(
      Object.entries({ ...editor.parts, [id]: entry }).filter(([, held]) => held !== null),
    ) as VerbalEditor["parts"];
    onEditor?.(Object.keys(parts).length === 0 ? null : { node: "verbal", parts, active });
  };

  // A part whose typed text was saved has no editor left.
  useEffect(() => {
    if (controls?.editor?.node !== "verbal") return;
    const held = verbalHeld(node, controls.editor, (id) =>
      saveRefused(controls, pressed?.part ?? editor.active, id),
    );
    if (held !== controls.editor) controls.onEditor(held);
  });

  // The step opens at the first part that waits.
  const waiting = node.parts.find(
    (part) => part.is === "draft" || (part.is === "changed" && part.by === "person"),
  );
  const first = useRef(waiting?.id);
  useEffect(() => {
    if (first.current === undefined || first.current === "vision") return;
    const part = root.current?.querySelector(`[data-part="${first.current}"]`);
    const region = part?.closest<HTMLElement>('[role="region"]');
    if (part && region) revealSubject(region, part);
  }, []);

  useEffect(() => {
    if (focus === null) return;
    const part = root.current?.querySelector<HTMLElement>(`[data-part="${focus.part}"]`);
    const find = (selector: string) => part?.querySelector<HTMLElement>(selector);
    switch (focus.target) {
      case "name":
        find("[data-part-name]")?.focus({ preventScroll: true });
        break;
      case "arrived":
        focusArrived(find("[data-part-name]"));
        break;
      case "first":
        find("textarea, input")?.focus();
        break;
      case "opener":
        find('[data-choice="edit"], [data-choice="write"]')?.focus();
        break;
      case "failing":
        find('[aria-invalid="true"]')?.focus();
        break;
    }
  }, [focus]);

  const busy = controls?.pending != null;
  const inert = busy || undefined;
  const saving = controls?.pending === "saving" && !controls.elsewhere;
  const loading = (id: VerbalPartId, how: How) =>
    saving && pressed?.part === id && pressed.how === how;
  const active = editor.active !== null && editor.parts[editor.active] ? editor.active : null;
  const differ = new Set(node.parts.map((part) => part.is)).size > 1;
  const primary = active === null ? waiting?.id : undefined;

  const send = (part: VerbalPart, how: How, request: ReturnType<typeof payloadOf>) => {
    if (busy || controls === undefined) return;
    setPressed({ part: part.id, how, from: partSignature(part) });
    controls.onDismiss?.();
    controls.onEnter(request);
  };
  const use = (part: VerbalPart, words: VerbalPart["words"]) =>
    send(part, "use", payloadOf(fieldsOf(part.id, words, []), node.draft?.id));
  // The person's own words stored again, with what they rest on now.
  const keep = (part: VerbalPart) =>
    send(part, "keep", payloadOf(fieldsOf(part.id, part.words, []), undefined));
  const blank = (part: VerbalPart): VerbalPartEditor => ({
    fields: fieldsOf(part.id, part.words, voiceWords),
    // Fields filled from the draft name it, so the server can say the words were edited.
    draft: part.by === "ai" ? node.draft?.id : undefined,
    from: savedSignature(part),
  });
  const open = (part: VerbalPart) => {
    if (busy) return;
    setShown(null);
    controls?.onDismiss?.();
    hold(part.id, blank(part), part.id);
    setFocus({ part: part.id, target: "first" });
  };
  const cancel = (part: VerbalPart) => {
    if (busy) return;
    setShown(null);
    setPressed(null);
    controls?.onDismiss?.();
    hold(part.id, null, null);
    setFocus({ part: part.id, target: "opener" });
  };
  const save = (part: VerbalPart) => {
    if (busy || controls === undefined) return;
    const entry = editor.parts[part.id] ?? blank(part);
    const checked = checkFields(entry.fields, entry.draft);
    if (!checked.ok) {
      setShown({ part: part.id, problems: checked.problems });
      setFocus({ part: part.id, target: "failing" });
      return;
    }
    // The same words again would be a second row of nothing, unless they are out of date: then
    // saving them says "still right".
    const stood = sentWords(fieldsOf(part.id, part.words, voiceWords));
    if (part.is === "person" && stood === sentWords(entry.fields)) {
      cancel(part);
      return;
    }
    setShown(null);
    hold(part.id, { ...entry, from: savedSignature(part), sent: true }, part.id);
    send(part, "save", checked.request);
  };

  const names: Record<VerbalPartId, string> = m.business.book.page;
  const asks: Record<VerbalPartId, string> = m.business.book.ask;
  const markOf = (part: VerbalPart) => {
    switch (part.is) {
      case "draft":
        return { state: "waiting", word: m.business.mark.check } as const;
      case "person":
        return { state: "done", word: m.business.next.rail.done } as const;
      case "changed":
        return { state: "changed", word: m.business.mark.changed } as const;
      case "none":
        return node.draft === null ? null : ({ state: "empty", word: v.noDraft } as const);
    }
  };

  return (
    <div ref={root} className="flex min-w-0 flex-col gap-3" data-verbal="">
      {node.parts.map((part) => {
        const id = part.id;
        const headId = `${ids}-${id}`;
        const name = names[id];
        const making = drafting && part.words === null;
        const entry = editor.parts[id];
        const lacking = part.is === "none" && node.draft !== null && controls !== undefined;
        const fieldsShown = !making && controls !== undefined && (entry !== undefined || lacking);
        const buttons = controls !== undefined && (active === null || active === id);
        const mark = differ ? markOf(part) : null;
        const main = primary === id ? "primary" : "secondary";
        const problems = shown?.part === id ? shown.problems : [];
        const errorOf = (path: string, max: number) => {
          const problem = problems.find((p) => p.path === path);
          if (problem === undefined) return undefined;
          return problem.kind === "too-long"
            ? fill(m.business.intake.tooLong, { max: String(max) })
            : v.required;
        };
        const who =
          part.by === "ai"
            ? m.business.draft.by
            : part.by === "person"
              ? (draftedLine(m, part.label?.label) ?? m.business.positioning.by.own)
              : null;
        // One line each, as the slot sets them: in English two sentences would run into one.
        const why =
          !differ || part.is !== "changed"
            ? []
            : part.by === "person"
              ? [m.business.panel.sourceChanged, m.business.panel.keeps]
              : [m.business.panel.draftChanged];
        /** A button's name says its part to a screen reader. */
        const named = (choice: string, ...also: string[]) => ({
          id: `${headId}-${choice}`,
          "data-choice": choice,
          "aria-labelledby": [`${headId}-${choice}`, ...also, `${headId}-name`].join(" "),
          "aria-disabled": inert,
        });
        const useButton = (
          words: VerbalPart["words"],
          variant: "primary" | "secondary",
          choice: string,
          ...also: string[]
        ) => (
          <Button
            {...named(choice, ...also)}
            variant={variant}
            data-next-action={variant === "primary" ? "" : undefined}
            loading={loading(id, "use")}
            loadingLabel={m.business.positioning.saving}
            onClick={() => use(part, words)}
          >
            {v.use}
          </Button>
        );
        const draftedOpen = part.drafted !== null && (part.is === "changed" || seeing.includes(id));
        return (
          <div key={id} data-part={id} data-next-subject={primary === id ? "" : undefined}>
            <Panel
              as="section"
              // A named group, not a landmark: two of these steps on one page share their names.
              role="group"
              title={
                <span id={`${headId}-name`} tabIndex={-1} data-part-name="">
                  {name}
                </span>
              }
              end={
                mark === null || making ? undefined : (
                  <NodeStateMark state={mark.state} word={mark.word} />
                )
              }
            >
              {making ? (
                <div className="flex min-w-0 flex-col gap-2" data-making="">
                  <Skeleton className="w-full" />
                  <Skeleton className="w-3/5" />
                </div>
              ) : fieldsShown ? (
                <div className="flex min-w-0 flex-col gap-3" data-editor={id}>
                  {part.is === "none" ? (
                    <>
                      <p className={`${WORDS} text-body-md`}>
                        <Phrases text={asks[id]} />
                      </p>
                      {lacking ? (
                        <p className={FIELD_NOTE}>
                          <Phrases text={v.couldNot} />
                        </p>
                      ) : null}
                    </>
                  ) : null}
                  <Fields
                    fields={(entry ?? blank(part)).fields}
                    errorOf={errorOf}
                    inert={inert}
                    onChange={(fields) => {
                      setShown(null);
                      hold(id, { ...(entry ?? blank(part)), fields, sent: false }, id);
                    }}
                  />
                  {buttons ? (
                    <div className="flex flex-wrap items-center gap-2" data-row>
                      <Button
                        {...named("save")}
                        variant={entry === undefined ? "secondary" : "primary"}
                        loading={loading(id, "save")}
                        loadingLabel={m.business.positioning.saving}
                        onClick={() => save(part)}
                      >
                        {v.save}
                      </Button>
                      {entry === undefined ? null : (
                        <Button
                          {...named("cancel")}
                          variant="secondary"
                          onClick={() => cancel(part)}
                        >
                          {m.business.positioning.cancel}
                        </Button>
                      )}
                    </div>
                  ) : null}
                </div>
              ) : part.words === null ? (
                <>
                  <p className={`${WORDS} text-body-md`}>
                    <Phrases text={asks[id]} />
                  </p>
                  {buttons ? (
                    <div className="flex flex-wrap items-center gap-2" data-row>
                      <Button {...named("write")} variant="secondary" onClick={() => open(part)}>
                        {m.business.positioning.writeOwn}
                      </Button>
                    </div>
                  ) : null}
                </>
              ) : (
                <>
                  <Words id={id} words={part.words} />
                  <div className="mt-2 flex min-w-0 flex-col gap-1">
                    <p className={FIELD_NOTE} data-who="">
                      {who}
                    </p>
                    {why.map((line) => (
                      <p key={line} className={FIELD_NOTE} data-why="">
                        <Phrases text={line} />
                      </p>
                    ))}
                  </div>
                  {buttons ? (
                    <div className="flex flex-wrap items-center gap-2" data-row>
                      {part.is === "draft" ? useButton(part.words, main, "use") : null}
                      {part.is === "changed" && part.by === "ai"
                        ? useButton(part.words, "secondary", "use")
                        : null}
                      {part.is === "changed" && part.by === "person" ? (
                        <Button
                          {...named("keep")}
                          variant={main}
                          data-next-action={main === "primary" ? "" : undefined}
                          loading={loading(id, "keep")}
                          loadingLabel={m.business.positioning.saving}
                          onClick={() => keep(part)}
                        >
                          {v.keep}
                        </Button>
                      ) : null}
                      <Button
                        {...named("edit")}
                        // Beside "Use this part" or "Still right" it is the lesser press.
                        variant={part.is === "person" ? "secondary" : "ghost"}
                        onClick={() => open(part)}
                      >
                        {v.edit}
                      </Button>
                      {part.is === "person" && part.drafted !== null ? (
                        <Button
                          {...named("see")}
                          variant="ghost"
                          aria-disabled={undefined}
                          aria-expanded={seeing.includes(id)}
                          onClick={() =>
                            setSeeing((now) =>
                              now.includes(id) ? now.filter((s) => s !== id) : [...now, id],
                            )
                          }
                        >
                          {seeing.includes(id) ? v.hide : m.business.draft.see}
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                  {draftedOpen && part.drafted !== null ? (
                    /* The list sets its own margin, so the gap over it stands on a box around it. */
                    <div className="mt-2">
                      <RowList as="ul">
                        <Row
                          data-drafted=""
                          title={
                            <div className="flex min-w-0 flex-col gap-3">
                              <p id={`${headId}-drafted`} className="text-label-md">
                                {part.is === "changed" ? v.newDraft : v.aiDraft}
                              </p>
                              <Words id={id} words={part.drafted} />
                              {buttons ? (
                                <div>
                                  {useButton(
                                    part.drafted,
                                    "secondary",
                                    "use-draft",
                                    `${headId}-drafted`,
                                  )}
                                </div>
                              ) : null}
                            </div>
                          }
                        />
                      </RowList>
                    </div>
                  ) : null}
                </>
              )}
              {controls === undefined ? null : (
                <FailureRegion line={failed(id) ? controls.failure : undefined} />
              )}
            </Panel>
          </div>
        );
      })}
    </div>
  );
}
