"use client";

import type { BusinessView } from "@orivilo/intent-engine";
import { Card, Panel } from "../components/index";
import { RadioDotIcon } from "../components/icons";
import { useMessages } from "../i18n/LocaleProvider";
import {
  FIELD_NOTE,
  fieldLabel,
  foundationFieldLabel,
  logoTypeWord,
  nextActionLine,
  nodeStateLine,
} from "./business-text";
import { Strip } from "./color-view";
import { DraftImage, type LogoMarkControls } from "./logo-mark-view";
import { type DraftedNextStep } from "./next-step";
import {
  draftReplacesValue,
  nextTileReplacesDraft,
  NodeDraft,
  NodeFirstLine,
  nodeMarkOf,
  type RunHeld,
  standingOf,
} from "./node-mark";

// ----- the card at rest (design 5) -----

/** The roles the Colour card's strip draws, in the order of the palette's own strips (design 5.2). */
const STRIP_PATHS = [
  "brand.signature",
  "surface.canvas",
  "surface.card",
  "text.primary",
  "action.primary",
] as const;

type Foundation = BusinessView["foundation"][number];

/** The person's own text, clamped, with its own direction (design 5.1). */
function Own({ text, className }: { text: string; className: string }) {
  return (
    <p className={`${className} whitespace-pre-wrap`}>
      <bdi>{text}</bdi>
    </p>
  );
}

/** A face name over its field name, as the Typography card shows each of its two pairs (design 5.2). */
function FacePair({
  label,
  family,
  className,
}: {
  label: string;
  family: string;
  className: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className={FIELD_NOTE}>{label}</p>
      <p className={className}>
        <bdi>{family}</bdi>
      </p>
    </div>
  );
}

/**
 * What a foundation card holds beside its state line (design 5.2), or null when the state line alone
 * says it: a node that waits, was skipped, has no entry or no result shows no value.
 */
function FoundationValue({
  node,
  sources,
  unsaved,
}: {
  node: Foundation;
  sources: LogoMarkControls["sources"] | undefined;
  /** The card also says "text not saved": the longest answers give it that line. */
  unsaved: boolean;
}) {
  const m = useMessages();
  const long = unsaved ? "line-clamp-2" : "line-clamp-3";
  switch (node.id) {
    case "identity-frame":
      return node.state === "given" && node.person !== null ? (
        <Own text={node.person} className={`text-body-md ${long}`} />
      ) : null;
    case "architecture":
      return node.state === "derived" && node.value !== null ? (
        <p className="text-body-md">{m.business.architecture.single}</p>
      ) : null;
    case "name":
      return node.state === "given" && node.name !== null ? (
        <Own text={node.name} className="text-display-md wrap-anywhere line-clamp-2" />
      ) : null;
    case "core-idea":
      return (node.state === "agreed" || node.state === "given") && node.statement !== null ? (
        <Own text={node.statement.text} className={`text-body-lg ${long}`} />
      ) : null;
    case "logo-type":
      return node.state === "derived" && node.decision !== null ? (
        <p className="text-heading-sm">{logoTypeWord(m, node.decision.type)}</p>
      ) : null;
    case "logo-mark": {
      if (node.state === "picked" && node.pick !== null) {
        return <DraftImage src={sources?.[node.pick.draftId]} alt="" />;
      }
      if (node.state === "awaitingChoice" && node.round !== null && node.round.drafts.length > 0) {
        return (
          <div className="grid grid-cols-2 gap-2" data-drafts="">
            {node.round.drafts.map((draft) => (
              <DraftImage key={draft.id} src={sources?.[draft.id]} alt="" />
            ))}
          </div>
        );
      }
      return null;
    }
    case "color":
      return (node.state === "derived" || node.state === "partly") &&
        STRIP_PATHS.some((path) => node.roles[path] !== undefined) ? (
        <Panel aria-hidden="true">
          <Strip roles={node.roles} paths={STRIP_PATHS} mode="light" className="h-10" markFilled />
        </Panel>
      ) : null;
    case "typography": {
      const display = node.faces?.display[0];
      const reading = node.faces?.reading[0];
      return node.state === "derived" && display !== undefined && reading !== undefined ? (
        <div className="flex min-w-0 flex-col gap-2" data-faces="">
          <FacePair
            label={foundationFieldLabel(m, "displayFace")}
            family={display.family}
            className="text-heading-md"
          />
          <FacePair
            label={foundationFieldLabel(m, "readingFace")}
            family={reading.family}
            className="text-heading-sm"
          />
        </div>
      ) : null;
    }
  }
}

/**
 * The next tile (design 5.3): the card of the node the region names carries "Next step" over the
 * action's words, on the inverse plane, so the region's button and this tile share one ground. It is
 * static: the card around it is the control (row 14), so the tile holds no button and no Tab stop.
 */
function NextTile({
  step,
  words,
}: {
  step: Extract<DraftedNextStep, { kind: "next" }>;
  words: string | undefined;
}) {
  const m = useMessages();
  return (
    <Card variant="inverse" data-next-tile="">
      <p className="flex items-center gap-1 text-label-md">
        <RadioDotIcon />
        {m.business.next.title}
      </p>
      <p className="text-body-md font-medium">{words ?? nextActionLine(m, step)}</p>
    </Card>
  );
}

/**
 * What a card shows at rest (design 5.1 and 5.2, ORV-368 design section 6): how the node stands
 * first, then the draft or what the node holds, then the next tile when the region names this node.
 * A node that waits or was skipped shows its state line only. The full text stays in the view.
 */
export function CardRest({
  id,
  view,
  step,
  quiet,
  held,
  sources,
  unsaved,
  nextWords,
}: {
  id: string;
  view: BusinessView;
  step: DraftedNextStep;
  quiet: boolean;
  held: RunHeld;
  sources: LogoMarkControls["sources"] | undefined;
  unsaved: boolean;
  /** The tile's words where the step does not hold its usual act (ORV-374 D33). */
  nextWords?: string | undefined;
}) {
  const m = useMessages();
  const tile =
    !quiet && step.kind === "next" && step.node === id ? (
      <NextTile step={step} words={nextWords} />
    ) : null;
  const note = unsaved ? (
    <p className="text-body-sm text-text-primary" data-unsaved="">
      {m.business.panel.unsavedCard}
    </p>
  ) : null;
  const found = view.foundation.find((n) => n.id === id);
  const node = view.nodes.find((n) => n.id === id);
  if (node !== undefined && standingOf(view, id) === undefined) {
    const given = node.fields.find((f) => f.answer !== null);
    return (
      <div className="flex min-w-0 flex-col gap-2" data-card-rest="">
        <p className={FIELD_NOTE} data-node-state={node.state}>
          {nodeStateLine(m, node.id, node.state)}
        </p>
        {given?.answer == null ? null : (
          <div className="flex min-w-0 flex-col gap-1">
            <p className={FIELD_NOTE}>{fieldLabel(m, given.field)}</p>
            <Own text={given.answer.text} className="text-body-md line-clamp-3" />
          </div>
        )}
        {tile}
        {note}
      </div>
    );
  }
  if (found === undefined && node === undefined) return null;
  const mark = nodeMarkOf(view, id, held);
  // A colour the rules could not carry on keeps the strip of what they did work out.
  const stripOnly = mark.kind === "draft" && found?.id === "color" && found.carried === null;
  const drafted = draftReplacesValue(mark) && !stripOnly;
  // A card stands below three of the nodes: there the tile takes the draft's place.
  // An out of date draft is a draft here too: no card grows over the next label (D38).
  const tiled =
    tile !== null &&
    (mark.kind === "draft" || (mark.kind === "changed" && mark.by === "ai")) &&
    nextTileReplacesDraft(id);
  const statement = view.positioning.statement;
  return (
    <div className="flex min-w-0 flex-col gap-2" data-card-rest="">
      <NodeFirstLine view={view} id={id} mark={mark} />
      {tiled ? null : drafted ? (
        <NodeDraft view={view} id={id} mark={mark} sources={sources} unsaved={unsaved} />
      ) : found !== undefined ? (
        <FoundationValue node={found} sources={sources} unsaved={unsaved} />
      ) : (node?.gatePassed || mark.kind === "changed") && statement !== null ? (
        <Own text={statement.text} className="text-body-md line-clamp-4" />
      ) : null}
      {tile}
      {note}
    </div>
  );
}
