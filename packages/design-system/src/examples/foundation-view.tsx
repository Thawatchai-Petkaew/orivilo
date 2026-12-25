"use client";

import type {
  AxisPoint,
  EntryProblem,
  EntryRequest,
  FoundationNode,
  PersonalityAxis,
} from "@orivilo/intent-engine";
import { SectionHeader } from "../components/index";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import {
  FIELD_NOTE,
  foundationStateLine,
  nodeTitle,
  provisionalLines,
  uncheckedLine,
} from "./business-text";
import { ArchitectureView } from "./architecture-view";
import { ColorView } from "./color-view";
import { CoreIdeaView } from "./core-idea-view";
import { IdentityFrameView } from "./identity-frame-view";
import { LogoMarkView, type LogoMarkControls, type LogoRunState } from "./logo-mark-view";
import { LogoTypeView } from "./logo-type-view";
import { NameView } from "./name-view";
import { TypographyView } from "./typography-view";
import type { VerbalEditor } from "./verbal-fields";
import { VerbalView } from "./verbal-view";

/**
 * One brand foundation node as a reading surface (ORV-291 design section 4): the shared head, a
 * state line with `role="status"` and, under it, the mark line of `foundation-marks-1`, then the
 * node's own fields and controls. Words only, no badge, no icon: a mark line is plain text in the
 * primary ink so the caveat is read before the value. Every name, answer and statement is a text
 * node inside `bdi`, `whitespace-pre-wrap`, never HTML and never a link. The four nodes of ORV-291
 * are Brand personality, Brand architecture, Name and Core idea.
 */

/** A node's open editor. Held by the board by node, so it stays while the person is elsewhere. */
export type FoundationEditor =
  | {
      node: "identity-frame";
      person: string;
      never: string;
      /** The points the person chose; a scale with no key has none, and no scale is ever preset. */
      axes: Partial<Record<PersonalityAxis, AxisPoint>>;
      /** The stored brand draft that filled the fields (ORV-362), sent with the save. */
      draft?: string | undefined;
      /** The saved answer the editor was opened on or last sent over (`savedAnswerOf`). */
      from?: string | undefined;
      /** The text on screen was sent to be saved; typing clears it (`editorDone`). */
      sent?: boolean | undefined;
    }
  | {
      node: "name";
      name: string;
      /** The saved name the editor was opened on or last sent over; absent before one. */
      from?: string | undefined;
      sent?: boolean | undefined;
    }
  | {
      node: "core-idea";
      remember: string;
      statement: string;
      /** The drafted idea being edited, sent with the save; absent for the person's own words. */
      draft?: { id: string; option: 1 | 2 | 3 } | undefined;
      from?: string | undefined;
      sent?: boolean | undefined;
    }
  // ORV-298 PR 1: the lineup rows as typed; `key` is a stable React key and is never sent.
  | { node: "color"; part: "lineup"; rows: Array<{ key: number; name: string; hex: string }> }
  // ORV-321: the owner's colour as typed, before the view's own check (`own-colour-1`).
  | { node: "color"; part: "own"; hex: string }
  // ORV-376: the brand words' typed text, part by part, and the part typed in last.
  | VerbalEditor
  | null;

/** What the caller gives a view so a person can enter a value (`foundation-entry-1`). */
export interface FoundationControls {
  /** A request is running: its button shows `loading` with `business.positioning.saving`, every other button is inert. */
  pending: "saving" | "drafting" | null;
  /** The running request is another step's: the save button here is inert and not loading. */
  elsewhere?: boolean | undefined;
  /** AI is making this node: only its Draft button waits, loading; the person's own work (D27). */
  making?: boolean | undefined;
  /** What the server or the wrapper refused, by field path; a new value moves focus to the first field it names. */
  problems?: EntryProblem[] | null | undefined;
  /** A line already resolved by the caller (signed out, rate limited, failed), kept under the controls. */
  failure?: string | undefined;
  /** Asks for the brand draft (ORV-362). Absent, no Draft button is drawn. */
  onDraft?: (() => void) | undefined;
  /** Called with an entry the view has checked; the caller checks again and calls the action. */
  onEnter: (entry: EntryRequest) => void;
  /** Cancel, or the viewer closing: drop the last outcome, so no failure line outlives its editor. */
  onDismiss?: (() => void) | undefined;
  editor: FoundationEditor;
  onEditor: (next: FoundationEditor) => void;
  /** The drafted core idea last chosen, held by a board that outlives the view: its tile says a failure. */
  chosen?: 1 | 2 | 3 | null | undefined;
  onChosen?: ((option: 1 | 2 | 3 | null) => void) | undefined;
}

export interface FoundationNodeViewProps {
  node: FoundationNode;
  /** Draws the node's own level 2 heading; a surface that titles the node itself passes false. */
  heading?: boolean | undefined;
  /** False where a slot above the view says how the node stands (the board's step, ORV-374). */
  stateLine?: boolean | undefined;
  /** Absent, the view shows content and labels with no control. */
  controls?: FoundationControls | undefined;
  /** The Logo mark node's draw and pick, with the image paths of its drafts; absent, it shows no control. */
  logo?: LogoMarkControls | undefined;
  /** The Logo mark node's run, held by a board that outlives the view. Absent, the view holds it. */
  logoRun?: LogoRunState | undefined;
  /** The slot offers the next round, or one is being made: the logo view draws no button of its own. */
  slotDraws?: boolean | undefined;
  /** A round over a picked logo is being drawn: its button stays and loads (D35). */
  drawingNow?: boolean | undefined;
  /** The personality's words, for a voice written by hand (ORV-376). */
  voiceWords?: readonly string[] | undefined;
  /** AI is making the brand words now. */
  drafting?: boolean | undefined;
}

export function FoundationNodeView({
  node,
  heading = true,
  stateLine = true,
  controls,
  logo,
  logoRun,
  slotDraws,
  drawingNow,
  voiceWords,
  drafting,
}: FoundationNodeViewProps) {
  const m = useMessages();
  const locale = useLocale();
  const unchecked = uncheckedLine(m, locale, node);
  const provisional = provisionalLines(m, locale, node);
  // Colour only: what the node needs before it can decide, in words, as a mark line says what a value rests on.
  const ask =
    node.id !== "color"
      ? null
      : node.needsPersonality
        ? m.business.color.needsPersonality
        : node.notDecided
          ? m.business.color.notDecided
          : null;
  const top = (
    <>
      {heading ? <SectionHeader level={2} title={nodeTitle(m, node.id)} /> : null}
      <div className="flex flex-col gap-2" data-head>
        {stateLine ? (
          <p className={FIELD_NOTE} data-node-state={node.state} role="status">
            {foundationStateLine(m, locale, node)}
          </p>
        ) : null}
        {provisional === null ? null : (
          <div className="flex flex-col gap-1" data-marks="provisional">
            <p className="text-body-sm">{provisional.provisional}</p>
            <p className="text-body-sm">{provisional.restsOn}</p>
          </div>
        )}
        {unchecked === null ? null : (
          <p className="text-body-sm" data-marks="unchecked">
            {unchecked}
          </p>
        )}
        {ask === null ? null : (
          <p className="text-body-sm" data-ask>
            {ask}
          </p>
        )}
      </div>
    </>
  );
  // The Logo mark view is wider than the others (design V1) and has its own busy state, so it
  // draws its own root around the same heading and head.
  if (node.id === "logo-mark")
    return (
      <LogoMarkView
        node={node}
        logo={logo}
        run={logoRun}
        top={top}
        slotDraws={slotDraws}
        drawingNow={drawingNow}
      />
    );
  return (
    <div className="flex min-w-0 max-w-[42rem] flex-col gap-6" data-node={node.id}>
      {top}
      {node.id === "identity-frame" ? (
        <IdentityFrameView node={node} controls={controls} marked={!stateLine} />
      ) : node.id === "architecture" ? (
        <ArchitectureView node={node} controls={controls} />
      ) : node.id === "name" ? (
        <NameView node={node} controls={controls} />
      ) : node.id === "core-idea" ? (
        <CoreIdeaView node={node} controls={controls} marked={!stateLine} />
      ) : node.id === "logo-type" ? (
        <LogoTypeView node={node} controls={controls} />
      ) : node.id === "color" ? (
        <ColorView node={node} controls={controls} />
      ) : node.id === "verbal" ? (
        <VerbalView node={node} controls={controls} voiceWords={voiceWords} drafting={drafting} />
      ) : (
        <TypographyView node={node} controls={controls} />
      )}
    </div>
  );
}
