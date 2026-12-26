"use client";

import { type AxisPoint, type BusinessView, PERSONALITY_AXES } from "@orivilo/intent-engine";
import type { ReactNode } from "react";
import {
  type NodePart,
  NodeParts,
  NodeQuotes,
  NodeScales,
  NodeStatement,
  Panel,
} from "../components/index";
import { verbalWaits } from "./next-step";
import { type VerbalNode, wordsOf } from "./verbal-fields";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { fill } from "../i18n/messages/index";
import {
  axisPointName,
  fieldLabel,
  foundationFieldLabel,
  listOfNodes,
  listOfWords,
  logoTypeWord,
} from "./business-text";
import { ColorCardSheet } from "./color-card-sheet";
import { Strip } from "./color-view";
import { DraftImage, type LogoMarkControls } from "./logo-mark-view";
import {
  draftReplacesValue,
  NodeDraft,
  type NodeMark,
  nodeMarkOf,
  type RunHeld,
} from "./node-mark";
import { ownWordsOf, tagsOf } from "./own-words";

/**
 * The thing itself in a node's tray (ORV-380 design sections 6 and 7), from the engine's view. A
 * node says its state, maker and action in its frame, so none of that is here.
 */

/** The roles the Colour card's strip draws, in the order of the palette's own strips (design 5.2). */
const STRIP_PATHS = [
  "brand.signature",
  "surface.canvas",
  "surface.card",
  "text.primary",
  "action.primary",
] as const;

type Foundation = BusinessView["foundation"][number];
type Told = BusinessView["nodes"][number];
type Identity = Extract<Foundation, { id: "identity-frame" }>;

/** The fields a told node quotes. What only AI's reading fills is no quote and is never missing. */
const QUOTED: Record<string, readonly Told["fields"][number]["field"][]> = {
  situation: ["situation.industry", "situation.website"],
  "business-core": ["business-core.offer"],
  audience: ["audience.customers", "audience.problem"],
  "competitive-frame": ["competitive-frame.alternatives"],
};

/** Whether the saved personality is in the person's own words, not a draft of AI's they took. */
const ownWords = (node: Identity): boolean => node.by?.label === "business.positioning.by.own";

/** Every answer the person gave, which their marked words are read from. */
function answersOf(view: BusinessView): string[] {
  const texts = view.nodes.flatMap((n) => n.fields.map((f) => f.answer?.text));
  for (const node of view.foundation) {
    if (node.id === "identity-frame" && ownWords(node))
      texts.push(node.person ?? undefined, node.never ?? undefined);
    if (node.id === "core-idea") texts.push(node.remember ?? undefined);
  }
  return texts.filter((text) => text !== undefined);
}

function Quotes({ node }: { node: Told }) {
  const m = useMessages();
  const fields = (QUOTED[node.id] ?? []).flatMap((id) => {
    const answer = node.fields.find((f) => f.field === id)?.answer ?? null;
    // The website is asked for nowhere, so it shows only when given; the type of business always.
    if (answer === null && id === "situation.website") return [];
    return [{ id, label: fieldLabel(m, id), text: answer?.text ?? null }];
  });
  return <NodeQuotes fields={fields} missing={m.business.state.empty} />;
}

/** What an empty tray asks for, or names that it waits for. It never asks what was answered. */
function Ask({ view, id }: { view: BusinessView; id: string }) {
  const m = useMessages();
  const locale = useLocale();
  const node = view.foundation.find((n) => n.id === id);
  const question = m.business.question;
  const asks = (): string => {
    if (node?.state === "waiting")
      return fill(m.business.state.waiting, { nodes: listOfNodes(m, locale, node.waitingFor) });
    switch (id) {
      case "positioning":
        if (view.positioning.needsValue) return question.only;
        return view.positioning.controls.includes("draft")
          ? m.business.positioning.draft
          : m.business.positioning.writeOwn;
      case "identity-frame":
        return question.person;
      case "architecture":
        // Answered "yes": the answer is kept, and this version goes no further.
        return node?.id === "architecture" && node.subBrands !== null
          ? m.business.architecture.notInVersion
          : question.subBrands;
      case "name":
        return m.business.name.give;
      case "core-idea":
        return node?.id === "core-idea" && node.remember !== null
          ? m.business.positioning.writeOwn
          : question.remember;
      case "logo-type":
        return question.appIcon;
      case "logo-mark":
        return m.business.logoMark.draw;
      case "verbal":
        return node?.id === "verbal" && verbalWaits(node)
          ? fill(m.business.state.waiting, {
              nodes: listOfNodes(m, locale, ["identity-frame", "core-idea"]),
            })
          : m.business.verbal.asks;
      case "color":
        // The competitors' colours are optional, so the node never asks for them (ORV-389 row 3).
        return node?.id === "color" && node.waitingFor.includes("identity-frame")
          ? m.business.color.needsPersonality
          : m.business.color.none;
      default:
        return question.scripts;
    }
  };
  return <p className="text-body-sm text-text-secondary">{asks()}</p>;
}

function Scales({ view, node, mark }: { view: BusinessView; node: Identity; mark: NodeMark }) {
  const m = useMessages();
  const locale = useLocale();
  const identity = m.business.identity;
  const loading = mark.kind === "making" && !mark.keeps;
  const given = node.person !== null || node.never !== null || node.axes !== null;
  const draft = given || !draftReplacesValue(mark) ? null : node.draft;
  if (!loading && !given && draft === null) return <Ask view={view} id={node.id} />;
  // The person's words where they gave them, else the draft's: as tags, or quoted whole.
  const words = draft?.words ?? [];
  const tags = given ? (node.person === null ? [] : tagsOf(node.person)) : tagsOf(words.join(", "));
  const whole = given ? node.person : words.length > 0 ? listOfWords(locale, words) : null;
  const points: readonly { axis: (typeof PERSONALITY_AXES)[number]; point: AxisPoint }[] | null =
    given ? node.axes : (draft?.points ?? null);
  return (
    <NodeScales
      traits={tags ?? []}
      said={tags === null && whole !== null ? { text: whole, own: given && ownWords(node) } : null}
      wordsLabel={m.business.field.person}
      avoid={{ label: m.business.field.never, text: given ? node.never : (draft?.never ?? null) }}
      missing={m.business.state.empty}
      scales={
        points?.map(({ axis, point }) => ({
          id: axis,
          low: identity.end[axis].low,
          high: identity.end[axis].high,
          point,
          label: `${fill(identity.axisLegend, m.business.axis[axis])}, ${axisPointName(m, axis, point)}`,
        })) ?? null
      }
      loading={loading}
    />
  );
}

/** The four parts of the brand words, each wearing its mark only while they do not stand alike. */
function Parts({ node, loading }: { node: VerbalNode; loading: boolean }) {
  const m = useMessages();
  const v = m.business.verbal;
  const differ = new Set(node.parts.map((part) => part.is)).size > 1;
  const marks = {
    draft: { state: "waiting", word: m.business.mark.check },
    person: { state: "done", word: m.business.next.rail.done },
    changed: { state: "changed", word: m.business.mark.changed },
    none: undefined,
  } as const;
  const parts = node.parts.map((part): NodePart => {
    const held = part.words === null ? null : wordsOf(part.words);
    const shared = {
      id: part.id,
      label: part.id === "voice" ? v.sampleOf : m.business.book.page[part.id],
      mark: differ ? marks[part.is] : undefined,
    };
    switch (part.id) {
      case "vision": {
        const { vision, mission } = (held?.sentences ?? {}) as {
          vision?: string;
          mission?: string;
        };
        const first = vision ?? mission;
        return {
          ...shared,
          // With one of the two, its own name.
          label:
            first === undefined || (vision !== undefined && mission !== undefined)
              ? shared.label
              : vision === undefined
                ? v.mission
                : v.vision,
          look: "lead",
          content: first === undefined ? null : [first, vision === undefined ? undefined : mission],
        };
      }
      case "voice": {
        const samples = held?.voice?.samples;
        const said = samples?.hello ?? samples?.offer ?? samples?.doubt ?? samples?.mistake;
        return { ...shared, look: "text", content: said ?? null };
      }
      case "values":
        return { ...shared, look: "lines", content: held?.values.map((i) => i.title) ?? null };
      case "messages":
        return { ...shared, look: "numbered", content: held?.messages.map((i) => i.text) ?? null };
    }
  });
  return (
    <NodeParts
      parts={parts}
      missing={v.noDraft}
      more={(n) => fill(v.more, { n: String(n) })}
      loading={loading}
    />
  );
}

/** A drawing of a box, a dot and a bar over one word: the two nodes that hold a kind. */
function Picture({ kind, word }: { kind: "brand" | "symbol" | "name"; word: string }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center" data-picture={kind}>
      <svg
        viewBox="0 0 120 56"
        width="120"
        height="56"
        aria-hidden="true"
        className="text-text-primary"
      >
        {kind === "brand" ? (
          <rect
            x="1"
            y="1"
            width="118"
            height="54"
            rx="12"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
        ) : null}
        {kind === "name" ? (
          <rect x="28" y="23" width="64" height="10" rx="5" fill="currentColor" />
        ) : (
          <>
            <circle cx="36" cy="28" r="9" fill="currentColor" />
            <rect x="52" y="23" width="40" height="10" rx="5" fill="currentColor" />
          </>
        )}
      </svg>
      <p className="text-body-md font-medium">{word}</p>
    </div>
  );
}

/** A face name under its field name, as the Typography card shows each of its two (design 5.2). */
function Face({ label, family, className }: { label: string; family: string; className: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="text-body-sm text-text-secondary">{label}</p>
      <p className={`${className} wrap-anywhere`}>
        <bdi>{family}</bdi>
      </p>
    </div>
  );
}

function Worked({
  view,
  node,
  mark,
  sources,
}: {
  view: BusinessView;
  node: Foundation;
  mark: NodeMark;
  sources: LogoMarkControls["sources"] | undefined;
}): ReactNode {
  const m = useMessages();
  const locale = useLocale();
  const loading = mark.kind === "making" && !mark.keeps;
  // A draft, and what AI drew that is out of date, is what stands on the node.
  const drafted = draftReplacesValue(mark);
  const ask = <Ask view={view} id={node.id} />;
  const lines = <NodeQuotes fields={[]} missing="" loading />;
  switch (node.id) {
    case "identity-frame":
      return <Scales view={view} node={node} mark={mark} />;
    case "verbal":
      return loading || node.parts.some((part) => part.words !== null) ? (
        <Parts node={node} loading={loading} />
      ) : (
        ask
      );
    case "name": {
      if (loading) return <NodeStatement text="" loading />;
      const text = node.name ?? node.drafted;
      return text === null ? ask : <NodeStatement text={text} />;
    }
    case "core-idea": {
      if (loading) return <NodeStatement text="" loading />;
      const option = node.options?.items[0]?.statement;
      const written = node.statement?.text;
      const text = drafted ? (option ?? written) : written;
      return text === undefined ? (
        ask
      ) : (
        <NodeStatement
          text={text}
          lines={5}
          own={ownWordsOf(text, answersOf(view), locale)}
          ownLabel={m.business.state.fromAnswers}
        />
      );
    }
    case "architecture":
      if (loading) return lines;
      return (node.value ?? node.drafted) === null ? (
        ask
      ) : (
        <Picture kind="brand" word={m.business.architecture.single} />
      );
    case "logo-type": {
      if (loading) return lines;
      const decision = node.decision ?? node.drafted;
      if (decision === null) return ask;
      return decision.type === "wordmark" ? (
        <Picture kind="name" word={m.business.logoType.nameAlone} />
      ) : (
        <Picture kind="symbol" word={logoTypeWord(m, decision.type)} />
      );
    }
    case "typography": {
      if (loading) return lines;
      const faces = node.faces ?? node.drafted;
      const display = faces?.display[0];
      const reading = faces?.reading[0];
      return display === undefined || reading === undefined ? (
        ask
      ) : (
        <div className="flex min-w-0 flex-col gap-3" data-faces="">
          <Face
            label={foundationFieldLabel(m, "displayFace")}
            family={display.family}
            className="text-heading-md"
          />
          <Face
            label={foundationFieldLabel(m, "readingFace")}
            family={reading.family}
            className="text-heading-sm"
          />
        </div>
      );
    }
    case "color": {
      const carried = node.carried;
      // The brand's colour, whenever there is one, also while it is made again (ORV-363 F1).
      if (carried !== null && carried.hex !== null)
        return <ColorCardSheet carried={carried} hex={carried.hex} />;
      if (loading || (drafted && carried !== null))
        return <NodeDraft view={view} id="color" mark={mark} />;
      // Drafted with both families crowded: greys and a background, but no signature to show. The
      // card says so, not only that it waits (ORV-380 R3).
      // With a lineup given, a draft holds no signature for that one reason.
      // Greys alone are no colour (ORV-363), so the node may stand as holding nothing.
      if (
        node.lineup !== null &&
        node.carried === null &&
        node.drafted?.signature === null &&
        !node.needsPersonality &&
        !node.notDecided
      )
        return <p className="text-body-sm text-text-secondary">{m.business.color.noSignature}</p>;
      return STRIP_PATHS.some((path) => node.roles[path] !== undefined) ? (
        <Panel aria-hidden="true">
          <Strip roles={node.roles} paths={STRIP_PATHS} mode="light" className="h-20" markFilled />
        </Panel>
      ) : (
        ask
      );
    }
    case "logo-mark": {
      if (node.pick !== null && !loading)
        return (
          // As large as the picture that goes on among four, so the card stays in its room.
          <div className="mx-auto w-full max-w-52">
            <DraftImage src={sources?.[node.pick.draftId]} alt="" />
          </div>
        );
      if (loading || (drafted && node.drafted !== null))
        return <NodeDraft view={view} id="logo-mark" mark={mark} sources={sources} />;
      const round = node.round?.drafts ?? [];
      return round.length === 0 ? (
        ask
      ) : (
        <div className="grid grid-cols-2 gap-2" data-drafts="">
          {round.map((draft) => (
            <DraftImage key={draft.id} src={sources?.[draft.id]} alt="" />
          ))}
        </div>
      );
    }
  }
}

function Positioning({ view, mark }: { view: BusinessView; mark: NodeMark }) {
  const m = useMessages();
  const locale = useLocale();
  if (mark.kind === "making" && !mark.keeps) return <NodeStatement text="" loading />;
  const option = view.positioning.options?.items[0]?.statement;
  const agreed = view.positioning.statement?.text;
  const text = draftReplacesValue(mark) ? (option ?? agreed) : agreed;
  return text === undefined ? (
    <Ask view={view} id="positioning" />
  ) : (
    <NodeStatement
      text={text}
      own={ownWordsOf(text, answersOf(view), locale)}
      ownLabel={m.business.state.fromAnswers}
    />
  );
}

/**
 * The body of a node. Its root carries `data-card-rest`, which `RunFrame` fades in when the node
 * fills. A failed node shows its reason in this place, which the frame draws itself.
 */
export function CardBody({
  id,
  view,
  held,
  sources,
}: {
  id: string;
  view: BusinessView;
  held: RunHeld;
  sources?: LogoMarkControls["sources"] | undefined;
}) {
  const mark = nodeMarkOf(view, id, held);
  const found = view.foundation.find((n) => n.id === id);
  const told = id === "positioning" ? undefined : view.nodes.find((n) => n.id === id);
  return (
    <div className="flex min-w-0 flex-col" data-card-rest="">
      {told !== undefined ? (
        <Quotes node={told} />
      ) : found !== undefined ? (
        <Worked view={view} node={found} mark={mark} sources={sources} />
      ) : (
        <Positioning view={view} mark={mark} />
      )}
    </div>
  );
}
