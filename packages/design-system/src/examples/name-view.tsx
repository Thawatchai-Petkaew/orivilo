"use client";

import {
  checkEntry,
  type EntryProblem,
  type FoundationNode,
  WORKING_NAME_MAX,
} from "@orivilo/intent-engine";
import { useEffect, useRef, useState } from "react";
import { Button, Card, Field, Input, Panel } from "../components/index";
import { useMessages } from "../i18n/LocaleProvider";
import { fill } from "../i18n/messages/index";
import { FIELD_NOTE } from "./business-text";
import {
  FailureRegion,
  FIELD_GRID,
  FIELD_WIDE,
  NO_PROJECT,
  editorDone,
  savedAnswerOf,
  untabbed,
} from "./foundation-parts";
import type { FoundationControls } from "./foundation-view";

/**
 * The Name view and its editor (ORV-291 design section 9, `working-name-1`). The name is the
 * person's own text: a text node inside `bdi`, never HTML, never a link, with the line that says it
 * was not screened for trademarks. Save checks on the client first (`checkEntry`), so an empty name
 * and one past its bound make no call and keep what was typed; Cancel saves nothing and returns
 * focus to the control that opened the editor. ORV-362, ORV-373: before a name the field is open and
 * holds the project name (`name-start-1`), stored only when the person presses; a saved name is
 * changed with "Edit".
 */

type NameNode = Extract<FoundationNode, { id: "name" }>;
type Focus = "input" | "opener" | "heading";
type Editor = Extract<NonNullable<FoundationControls["editor"]>, { node: "name" }>;

export function NameView({
  node,
  controls,
}: {
  node: NameNode;
  controls?: FoundationControls | undefined;
}) {
  const m = useMessages();
  const heading = useRef<HTMLHeadingElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const editorBox = useRef<HTMLDivElement>(null);
  // A view drawn again shows the refusal it was drawn without.
  const [problem, setProblem] = useState<EntryProblem["kind"] | null>(() => {
    const named = controls?.problems?.find((p) => p.path === "payload.name");
    return named === undefined ? null : named.kind === "too-long" ? "too-long" : "required";
  });
  const [focus, setFocus] = useState<{ on: Focus } | null>(null);
  const [seen, setSeen] = useState(controls?.problems);
  const answer = savedAnswerOf(node);
  const [wasAnswer, setWasAnswer] = useState(answer);
  // The person cancelled the filled field: it stays away until asked for again.
  const [dismissed, setDismissed] = useState(false);

  // A new refusal from the caller (the server's own check) shows under the input and takes focus.
  if (controls?.problems !== seen) {
    setSeen(controls?.problems);
    const named = controls?.problems?.find((p) => p.path === "payload.name");
    if (named !== undefined) {
      setProblem(named.kind === "too-long" ? "too-long" : "required");
      setFocus({ on: "input" });
    }
  }

  // The name landed, first or changed: focus the Working name heading, where it reads on.
  if (answer !== wasAnswer) {
    setWasAnswer(answer);
    if (answer !== null) setFocus({ on: "heading" });
  }
  useEffect(() => {
    if (focus === null) return;
    const target = {
      input: () => editorBox.current?.querySelector<HTMLElement>("input"),
      opener: () =>
        row.current?.querySelector<HTMLElement>('[data-choice="give"], [data-choice="change"]'),
      heading: () => heading.current,
    }[focus.on];
    target()?.focus();
  }, [focus]);

  const held =
    controls?.editor?.node === "name" &&
    !editorDone(controls.editor, answer, controls.failure !== undefined)
      ? controls.editor
      : null;
  // `name-start-1`: the project name, or nothing when it is too long. In no state until the person
  // types, so it is not "text not saved".
  const startEditor = (): Editor => ({ node: "name", name: untabbed(node.start ?? "") });
  const proposed =
    held === null && !dismissed && controls !== undefined && node.controls.includes("give")
      ? startEditor()
      : null;
  const editor = held ?? proposed;
  // An editor whose save landed has nothing left to do.
  const stale = controls?.editor?.node === "name" && held === null;
  const onEditor = controls?.onEditor;
  useEffect(() => {
    if (stale) onEditor?.(null);
  }, [stale, onEditor]);

  const busy = controls?.pending != null;
  const inert = busy || undefined;

  // `Button` swallows a press while it is `aria-disabled` or loading.
  const open = (next: Editor) => {
    if (busy) return;
    setProblem(null);
    setDismissed(false);
    controls?.onEditor(next);
    setFocus({ on: "input" });
  };
  const close = () => {
    setProblem(null);
    controls?.onEditor(null);
    controls?.onDismiss?.();
    setFocus({ on: "opener" });
  };
  const cancel = () => {
    if (busy) return;
    setDismissed(true);
    close();
  };
  const save = () => {
    if (editor === null || controls === undefined || busy) return;
    // The same name saved again would be a second row of nothing.
    if (node.name !== null && editor.name.trim() === node.name) {
      close();
      return;
    }
    const checked = checkEntry({
      projectId: NO_PROJECT,
      node: "name",
      kind: "given",
      payload: { name: editor.name },
    });
    if (!checked.ok) {
      setProblem(checked.problems[0]?.kind ?? "required");
      setFocus({ on: "input" });
      return;
    }
    controls.onEditor({ ...editor, from: answer ?? undefined, sent: true });
    controls.onEnter({ node: "name", kind: "given", payload: { name: editor.name } });
  };
  // What the board's next step points at: the button, or the field when it opened empty.
  const startsEmpty = node.name === null && !node.start;

  if (editor !== null && controls !== undefined) {
    const error =
      problem === null
        ? undefined
        : problem === "too-long"
          ? fill(m.business.intake.tooLong, { max: String(WORKING_NAME_MAX) })
          : m.business.name.required;
    return (
      <div
        ref={editorBox}
        className="flex min-w-0 flex-col gap-3"
        data-editor
        data-next-subject={node.name === null ? "" : undefined}
      >
        <Field label={m.business.field.workingName} required error={error}>
          <Input
            size="md"
            value={editor.name}
            autoComplete="off"
            data-next-action={startsEmpty ? "" : undefined}
            onChange={(event) => {
              setProblem(null);
              controls.onEditor({ ...editor, name: untabbed(event.target.value), sent: false });
            }}
          />
        </Field>
        <div className="flex min-w-0 flex-col">
          <div className="flex flex-wrap items-center gap-2" data-row>
            <Button
              variant="primary"
              data-choice="save"
              data-next-action={node.name === null && !startsEmpty ? "" : undefined}
              loading={busy && !controls.elsewhere}
              aria-disabled={controls.elsewhere}
              loadingLabel={m.business.positioning.saving}
              onClick={save}
            >
              {m.business.name.save}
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

  return (
    <>
      <div className={FIELD_GRID} data-fields>
        {node.name === null ? (
          <Panel data-field="workingName">
            <h3 ref={heading} tabIndex={-1} className={FIELD_NOTE}>
              {m.business.field.workingName}
            </h3>
            <p className={FIELD_NOTE}>{m.business.state.empty}</p>
          </Panel>
        ) : (
          <Card variant="emphasis" className={FIELD_WIDE} data-field="workingName">
            <h3 ref={heading} tabIndex={-1} className="text-label-md">
              {m.business.field.workingName}
            </h3>
            <p className="whitespace-pre-wrap text-heading-md">
              <bdi>{node.name}</bdi>
            </p>
            <p className="text-body-sm">{m.business.name.notScreened}</p>
          </Card>
        )}
      </div>
      {controls === undefined || node.controls.length === 0 ? null : (
        <div className="flex min-w-0 flex-col">
          <div ref={row} className="flex flex-wrap items-center gap-2" data-row>
            {node.controls.includes("edit") && node.name !== null ? (
              <Button
                variant="secondary"
                data-choice="change"
                aria-disabled={inert}
                onClick={() =>
                  open({ node: "name", name: node.name ?? "", from: node.name ?? undefined })
                }
              >
                {m.business.panel.edit}
              </Button>
            ) : null}
            {node.controls.includes("give") ? (
              <Button
                variant="primary"
                data-choice="give"
                data-next-action=""
                aria-disabled={inert}
                onClick={() => open(startEditor())}
              >
                {m.business.name.give}
              </Button>
            ) : null}
          </div>
          <FailureRegion line={controls.failure} />
        </div>
      )}
    </>
  );
}
