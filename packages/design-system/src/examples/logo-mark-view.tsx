"use client";

import type { FoundationNode, LogoFrameReady } from "@orivilo/intent-engine";
import {
  type Dispatch,
  Fragment,
  type ReactNode,
  type RefObject,
  type SetStateAction,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Alert,
  Badge,
  Button,
  Dialog,
  DialogContent,
  Panel,
  Skeleton,
  SkeletonGroup,
} from "../components/index";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { focusArrived } from "./foundation-parts";
import { fill } from "../i18n/messages/index";
import { FIELD_NOTE, phraseParts } from "./business-text";
import { PhraseSpans, Phrases } from "./color-view";
import {
  type LogoDrawAnswer,
  type LogoPickAnswer,
  logoDraftAlt,
  logoEstimateLines,
  logoFrameRows,
  logoStopLines,
  nextColourLine,
} from "./logo-mark-text";

/**
 * The Logo mark view (ORV-339 design sections 4 to 8, `logo-node-1` and `logo-label-1`): the frame a
 * round is drawn from, the estimate and the one button that draws four drafts, the newest round's
 * drafts two by two and, once one is picked, the pick above the rest. Each draft carries a short
 * mark and the round says its whole label and model line once under them (ORV-393); the pick keeps
 * both beside it. The drafts are AI directions, never the logo. Which parts show,
 * and what is decided, comes from the node's own fields, never from a state this view decides. The
 * image of a draft is a plain `src` the server gave: nothing here builds a path. The working name and
 * the core idea are the person's text: text nodes in `bdi`, never HTML.
 */

type LogoMarkNode = Extract<FoundationNode, { id: "logo-mark" }>;
type Round = NonNullable<LogoMarkNode["round"]>;
type Pick = NonNullable<LogoMarkNode["pick"]>;

export type { LogoDrawAnswer, LogoPickAnswer };

/** What the caller gives the view so a person can draw and pick (the real actions are the caller's). */
export interface LogoMarkControls {
  /** The path of each stored draft's image by draft id, as the server gave it. */
  sources: Readonly<Record<string, string>>;
  /**
   * Draws one round and answers how it ended. It never rejects: a call that threw is `unavailable`
   * to the view. The caller rebuilds the node with the stored round once a round came back.
   */
  onDraw: () => Promise<LogoDrawAnswer>;
  /**
   * Stores the pick of one draft and answers whether it was stored (`logo-pick-1`). It never rejects:
   * a call that threw is `failed` to the view. The caller rebuilds the node with the pick once one
   * was stored.
   */
  onPick: (draftId: string) => Promise<LogoPickAnswer>;
}

/** A round or a pick in flight and how the last one ended. A round costs money, so it outlives the view. */
export interface LogoRun {
  drawing: boolean;
  picking: boolean;
  answer: LogoDrawAnswer | null;
  /** The draft whose last pick was not stored; one line in the view at most (design 7.1, P1). */
  pickFailed: string | null;
}
export const LOGO_IDLE: LogoRun = {
  drawing: false,
  picking: false,
  answer: null,
  pickFailed: null,
};
export type LogoRunState = [LogoRun, Dispatch<SetStateAction<LogoRun>>];

/**
 * The model line (`logo-label-1`, design P3 a and c): its parts in phrases, and the model id kept
 * whole. The filled `{model}` is split after each slash into adjacent inline blocks joined by a
 * `<wbr>`, so the id breaks only at a slash and never at a hyphen, a dot or a digit; the template's
 * own characters stay attached to the first and the last block, and an id with no slash is one
 * block. The text content is the filled line, unchanged.
 */
function ModelPhrases({ template, modelId }: { template: string; modelId: string }) {
  return (
    <>
      {phraseParts(fill(template, { model: modelId })).map((part, i) => {
        const at = modelId === "" ? -1 : part.indexOf(modelId);
        const pieces =
          at < 0
            ? null
            : modelId.split(/(?<=\/)/).map((piece, j, all) => {
                const before = j === 0 ? part.slice(0, at) : "";
                const after = j === all.length - 1 ? part.slice(at + modelId.length) : "";
                return `${before}${piece}${after}`;
              });
        return (
          <Fragment key={i}>
            {i === 0 ? null : " "}
            {pieces === null ? (
              <PhraseSpans part={part} />
            ) : (
              pieces.map((piece, j) => (
                <Fragment key={j}>
                  {j === 0 ? null : <wbr />}
                  <span className="inline-block max-w-full">{piece}</span>
                </Fragment>
              ))
            )}
          </Fragment>
        );
      })}
    </>
  );
}

/**
 * The two lines of `logo-label-1`: the draft label and the model line, both set in phrases (design
 * P3). Beside one picture, or once under the drafts of a round.
 */
export function DraftLabels({
  modelId,
  lead,
  id,
}: {
  modelId: string;
  lead?: ReactNode;
  /** So the picture they stand beside can be described by them. */
  id?: string | undefined;
}) {
  const m = useMessages();
  return (
    <div id={id} className="flex min-w-0 flex-col gap-2" data-labels>
      {lead}
      <p className={FIELD_NOTE} data-draft-label>
        <Phrases text={m.business.logoMark.draftLabel} />
      </p>
      <p className={FIELD_NOTE} data-draft-model>
        <ModelPhrases template={m.business.logoMark.model} modelId={modelId} />
      </p>
    </div>
  );
}

export type DraftImageStatus = "loading" | "loaded" | "failed";

/**
 * The image box (design 5.2) in a given state: square, the whole image on the Panel's ground, the
 * swatch edge over it (a recipe rule), a Skeleton while it loads, and a line in its place when it
 * did not. `DraftImage` holds the state; the stories draw each state through this one.
 */
export function DraftImageBox({
  status,
  src,
  alt,
  describedBy,
  imageRef,
  onLoad,
  onError,
}: {
  status: DraftImageStatus;
  src: string | undefined;
  alt: string;
  describedBy?: string | undefined;
  imageRef?: RefObject<HTMLImageElement | null> | undefined;
  onLoad?: (() => void) | undefined;
  onError?: (() => void) | undefined;
}) {
  const m = useMessages();
  return (
    <div
      className="relative aspect-square w-full min-w-0"
      data-swatch="image"
      data-draft-image={status}
    >
      {status === "failed" || src === undefined ? (
        <p className={`${FIELD_NOTE} flex size-full items-center justify-center text-center`}>
          <span>
            <Phrases text={m.business.logoMark.imageFailed} />
          </span>
        </p>
      ) : (
        <>
          <img
            ref={imageRef}
            className="block size-full object-contain"
            src={src}
            alt={alt}
            aria-describedby={describedBy}
            width={1024}
            height={1024}
            onLoad={onLoad}
            onError={onError}
          />
          {status === "loading" ? (
            <SkeletonGroup className="absolute inset-0">
              <Skeleton shape="block" className="size-full" />
            </SkeletonGroup>
          ) : null}
        </>
      )}
    </div>
  );
}

/** How one draft's image stands: loading until the `img` fires `load`, failed when it fires `error`. */
function useDraftImage(src: string | undefined) {
  const imageRef = useRef<HTMLImageElement>(null);
  const [status, setStatus] = useState<DraftImageStatus>(src === undefined ? "failed" : "loading");
  // An image that was in the cache or arrived before this view took its handlers has already settled.
  useEffect(() => {
    const img = imageRef.current;
    if (img?.complete && img.hasAttribute("src"))
      setStatus(img.naturalWidth > 0 ? "loaded" : "failed");
  }, []);
  return {
    status,
    imageRef,
    onLoad: () => setStatus("loaded"),
    onError: () => setStatus("failed"),
  };
}

export function DraftImage({ src, alt }: { src: string | undefined; alt: string }) {
  return <DraftImageBox {...useDraftImage(src)} src={src} alt={alt} />;
}

/** The picture to show large and the button that asked for it, where focus goes back. */
type Enlarged = { n: number; src: string; alt: string; modelId: string; from: HTMLElement };
type Enlarge = (picture: Enlarged) => void;

/**
 * A draft's image that opens large (ORV-367 row 6). The button lies over the whole image, so the
 * focus line and its halo stand on the picture's edge. A picture that did not load is not a button.
 */
function DraftPicture({
  n,
  src,
  alt,
  describedBy,
  modelId,
  onEnlarge,
}: {
  n: number;
  src: string | undefined;
  alt: string;
  describedBy?: string | undefined;
  /** The model that drew this picture: the large one names it (`logo-label-1`). */
  modelId: string;
  onEnlarge: Enlarge;
}) {
  const m = useMessages();
  const image = useDraftImage(src);
  return (
    <div className="relative min-w-0 self-start">
      <DraftImageBox {...image} src={src} alt={alt} describedBy={describedBy} />
      {image.status === "failed" || src === undefined ? null : (
        <button
          type="button"
          className="absolute inset-0 cursor-zoom-in"
          aria-label={fill(m.business.panel.enlarge, { n })}
          aria-haspopup="dialog"
          aria-describedby={describedBy}
          data-enlarge=""
          onClick={(event) => onEnlarge({ n, src, alt, modelId, from: event.currentTarget })}
        />
      )}
    </div>
  );
}

/**
 * The large picture, for looking only. One for the whole view, outside every tile's `Panel`, since
 * the ladder of `uil-layer-1` reaches through a portal. The square is the panel's width or its
 * height, the smaller, so a long label above it never pushes it out of the window.
 */
function PictureViewer({ picture, onClose }: { picture: Enlarged | null; onClose: () => void }) {
  const m = useMessages();
  const last = useRef(picture);
  if (picture !== null) last.current = picture;
  return (
    <Dialog open={picture !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      {picture === null ? null : (
        <DialogContent
          size="viewer"
          title={fill(m.business.logoMark.draft, { n: picture.n })}
          // The two lines of `logo-label-1`, as spans: the description is a paragraph.
          description={
            <>
              <span className="block" data-draft-label>
                <Phrases text={m.business.logoMark.draftLabel} />
              </span>
              <span className="mt-2 block" data-draft-model>
                <ModelPhrases template={m.business.logoMark.model} modelId={picture.modelId} />
              </span>
            </>
          }
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            last.current?.from.focus();
          }}
        >
          <Panel className="flex min-h-0 flex-1 flex-col">
            <div className="flex min-h-0 w-full flex-1 justify-center [container-type:size]">
              <div className="size-[min(100cqw,100cqh)]">
                <DraftImage src={picture.src} alt={picture.alt} />
              </div>
            </div>
          </Panel>
        </DialogContent>
      )}
    </Dialog>
  );
}

/** The frame as field name over value, one up below 44 rem and two up from it (design F2). */
export function FrameRows({ frame }: { frame: LogoFrameReady }) {
  const m = useMessages();
  return (
    <dl className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-3 @[44rem]:grid-cols-2">
      {logoFrameRows(m, frame).map((row) => (
        <div key={row.id} className="flex min-w-0 flex-col gap-1" data-frame-row={row.id}>
          <dt className={`${FIELD_NOTE} flex flex-wrap items-center gap-2`}>
            {row.label}
            {row.drafted ? <Badge size="sm">{m.business.logoMark.frame.draft}</Badge> : null}
          </dt>
          <dd className="text-body-md">
            {row.own ? (
              <bdi className="block whitespace-pre-wrap">{row.text}</bdi>
            ) : (
              <Phrases text={row.text} />
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function PickButton({
  nameId,
  busy,
  next,
  onPick,
  describedBy,
}: {
  nameId: string;
  describedBy: string;
  busy: boolean;
  /** The board's next step points at this button (ORV-346). */
  next: boolean;
  onPick: () => void;
}) {
  const m = useMessages();
  const id = useId();
  return (
    <div className="flex flex-wrap items-center gap-2" data-row>
      <Button
        id={id}
        variant="secondary"
        data-next-action={next ? "" : undefined}
        aria-labelledby={`${id} ${nameId}`}
        aria-describedby={describedBy}
        aria-disabled={busy || undefined}
        onClick={onPick}
      >
        {m.business.logoMark.pick}
      </Button>
    </div>
  );
}

function Draft({
  first,
  n,
  draftId,
  noticeId,
  modelId,
  name,
  src,
  busy,
  failed,
  onPick,
  onEnlarge,
  carried,
}: {
  /** The picture that goes on until the person picks one (ORV-374). */
  carried: boolean;
  /** The first draft shown: its pick button is the one the board's next step points at. */
  first: boolean;
  n: number;
  draftId: string;
  /** The round's one notice, which describes this picture and its button (ORV-393). */
  noticeId: string;
  /** The round's model. */
  modelId: string;
  name: string;
  src: string | undefined;
  busy: boolean;
  /** The last pick of this draft was not stored (design 7.1, P1). */
  failed: boolean;
  onPick: ((draftId: string) => void) | undefined;
  onEnlarge: Enlarge;
}) {
  const m = useMessages();
  const nameId = useId();
  return (
    <li className="flex min-w-0">
      {/* Little room around the picture, so two rows of them fit the panel (ORV-393). */}
      <Panel
        className="min-w-0 flex-1 gap-y-2 [--cmp-panel-padding:var(--ds-space-inline-sm)]"
        data-draft={n}
        data-draft-id={draftId}
        data-next-subject=""
      >
        <div className="relative min-w-0" data-tile-picture>
          <DraftPicture
            n={n}
            src={src}
            alt={logoDraftAlt(m, n, name)}
            describedBy={noticeId}
            modelId={modelId}
            onEnlarge={onEnlarge}
          />
          {/*
           * In a notch of the tile's ground at the picture's start corner: the badge is never read
           * as part of the logo, and a tile that goes on is no taller than the one beside it.
           */}
          {carried ? (
            <span className="pointer-events-none absolute start-0 top-0 flex" data-notch>
              <Badge size="sm">{m.business.mark.carried}</Badge>
            </span>
          ) : null}
        </div>
        {/* One block, so the empty alert below costs the tile no gap. */}
        <div className="@container flex min-w-0 flex-col">
          {/* One line where both fit, else two in every tile, so the buttons stay level. */}
          <div className="flex flex-col @[10.5rem]:flex-row @[10.5rem]:items-baseline @[10.5rem]:gap-x-2">
            <h3 id={nameId} className="text-body-sm">
              {fill(m.business.logoMark.draft, { n })}
            </h3>
            <p className={FIELD_NOTE} data-draft-mark>
              <Phrases text={m.business.logoMark.shortMark} />
            </p>
          </div>
          {onPick === undefined ? null : (
            <>
              <PickButton
                nameId={nameId}
                describedBy={noticeId}
                busy={busy}
                next={first}
                onPick={() => onPick(draftId)}
              />
              {/* Mounted with the tile and empty, so the line is spoken once when it arrives (P4). */}
              <div role="alert" data-pick-failure>
                {failed ? (
                  <p
                    className="mt-2 text-body-sm text-pretty break-words text-feedback-danger-fg"
                    data-step-failure=""
                  >
                    <Phrases text={m.business.logoMark.errors.pickFailed} />
                  </p>
                ) : null}
              </div>
            </>
          )}
        </div>
      </Panel>
    </li>
  );
}

/** An alert title in phrases: one phrasing element, so the Alert rule holds (design R5, P3). */
const TitlePhrases = ({ text }: { text: string }) => (
  <span>
    <Phrases text={text} />
  </span>
);

/** The place of a draft among those that came back, from 1 (design V7). */
const placeOf = (round: Round, draftId: string): number | null => {
  const at = round.drafts.findIndex((d) => d.id === draftId);
  return at < 0 ? null : at + 1;
};

function PickedPanel({
  pick,
  round,
  name,
  src,
  onEnlarge,
}: {
  pick: Pick;
  round: Round | null;
  name: string;
  src: string | undefined;
  onEnlarge: Enlarge;
}) {
  const m = useMessages();
  const n = (round === null ? null : placeOf(round, pick.draftId)) ?? pick.variation + 1;
  const labelsId = useId();
  // A pick from an older round shows its own frame, since the frame panel describes the newest round.
  const older = round === null || round.id !== pick.roundId;
  return (
    <Panel className="@container min-w-0" data-picked data-draft={n} data-draft-id={pick.draftId}>
      <h3 className={FIELD_NOTE}>{fill(m.business.logoMark.draft, { n })}</h3>
      <div className="grid min-w-0 grid-cols-1 gap-3 @[36rem]:grid-cols-[15rem_minmax(0,1fr)] @[36rem]:gap-x-4">
        <DraftPicture
          n={n}
          src={src}
          alt={logoDraftAlt(m, n, name)}
          describedBy={labelsId}
          modelId={pick.modelId}
          onEnlarge={onEnlarge}
        />
        <div className="flex min-w-0 flex-col gap-2">
          <p className="text-body-md">
            <Phrases text={m.business.logoMark.picked} />
          </p>
          <DraftLabels
            id={labelsId}
            modelId={pick.modelId}
            lead={
              <p className={FIELD_NOTE} data-direction>
                <Phrases text={m.business.logoMark.direction} />
              </p>
            }
          />
        </div>
      </div>
      {older ? (
        <div className="flex min-w-0 flex-col gap-2" data-frame-lines>
          <p className={FIELD_NOTE}>{m.business.logoMark.frame.title}</p>
          <FrameRows frame={pick.frame} />
        </div>
      ) : null}
    </Panel>
  );
}

/**
 * Is colour decided now where the round was one colour? A colour the frame of now still drafts is not
 * decided (ORV-368 review R2).
 */
const colourDecidedSince = (frame: LogoMarkNode["frame"], shown: LogoFrameReady | null) =>
  shown !== null &&
  shown.madeWithout.includes("color") &&
  frame.status === "ready" &&
  !frame.madeWithout.includes("color") &&
  frame.drafts?.includes("color") !== true;

export function LogoMarkView({
  node,
  logo,
  run,
  top,
  slotDraws = false,
  drawingNow = false,
}: {
  /** A round over a picked logo is being drawn (ORV-374 D35). */
  drawingNow?: boolean | undefined;
  node: LogoMarkNode;
  logo?: LogoMarkControls | undefined;
  run?: LogoRunState | undefined;
  /** The heading and the head every node view shares, which sit above this node's own parts. */
  top: ReactNode;
  /** The slot above offers the next round, or one is being made. */
  slotDraws?: boolean | undefined;
}) {
  const m = useMessages();
  const locale = useLocale();
  const root = useRef<HTMLDivElement>(null);
  const estimateId = useId();
  const noticeId = useId();
  const own = useState(LOGO_IDLE);
  const [{ drawing, picking, answer, pickFailed }, setRun] = run ?? own;
  const patch = useCallback(
    (part: Partial<LogoRun>) => setRun((now) => ({ ...now, ...part })),
    [setRun],
  );
  const [focusRegion, setFocusRegion] = useState(0);
  const [enlarged, setEnlarged] = useState<Enlarged | null>(null);
  const [seen, setSeen] = useState({
    round: node.round?.id ?? null,
    pick: node.pick?.draftId ?? null,
  });

  // A round that returned drafts, or a new pick, moves focus to the view's scroll region at its top,
  // so the new state line (a polite status) is read first. A round that returned nothing leaves focus
  // on the Draw button; no text line ever takes focus (design V10).
  const roundNow = node.round?.id ?? null;
  const pickNow = node.pick?.draftId ?? null;
  if (seen.round !== roundNow || seen.pick !== pickNow) {
    setSeen({ round: roundNow, pick: pickNow });
    const newDrafts =
      roundNow !== seen.round && node.round !== null && node.round.drafts.length > 0;
    if (newDrafts || (pickNow !== null && pickNow !== seen.pick)) setFocusRegion((n) => n + 1);
  }
  // A new round drops the last answer, and a new round or pick the failed pick.
  const landed = useRef({ round: roundNow, pick: pickNow });
  useLayoutEffect(() => {
    const was = landed.current;
    if (was.round === roundNow && was.pick === pickNow) return;
    landed.current = { round: roundNow, pick: pickNow };
    patch(was.round === roundNow ? { pickFailed: null } : { answer: null, pickFailed: null });
  }, [roundNow, pickNow, patch]);
  useEffect(() => {
    if (focusRegion === 0) return;
    const region = root.current?.closest<HTMLElement>('[role="region"]');
    focusArrived(region);
    if (region) region.scrollTop = 0;
  }, [focusRegion]);

  const busy = drawing || picking;
  const { round, pick: picked, frame } = node;
  const shown: LogoFrameReady | null = round?.frame ?? (frame.status === "ready" ? frame : null);
  const name = shown?.name ?? picked?.frame.name ?? "";
  const sources = logo?.sources ?? {};

  const draw = () => {
    if (logo === undefined || drawing || drawingNow) return;
    patch({ drawing: true, answer: null, pickFailed: null });
    void logo
      .onDraw()
      .catch((): LogoDrawAnswer => ({ kind: "unavailable" }))
      .then((result) => patch({ answer: result }))
      .finally(() => patch({ drawing: false }));
  };
  const choose = (draftId: string) => {
    if (logo === undefined || busy) return;
    // The line clears at the press, so a second failure is put in again and spoken again (P5).
    patch({ pickFailed: null, picking: true });
    void logo
      .onPick(draftId)
      .catch((): LogoPickAnswer => ({ kind: "failed" }))
      .then((result) => {
        if (result.kind === "failed") patch({ pickFailed: draftId });
      })
      .finally(() => patch({ picking: false }));
  };

  const asked = logo !== undefined;
  const mayPick = asked && node.controls.includes("pick");
  // The engine takes `draw` away while the round runs; over a pick the button stays and loads.
  const mayDraw = asked && !slotDraws && (node.controls.includes("draw") || drawingNow);
  const partial =
    round !== null && round.returned > 0 && round.returned < round.requested ? round : null;
  // A stored round that returned nothing reads as a failed round after a reload, as the answer does at once.
  const stop =
    answer !== null && answer.kind !== "drawn"
      ? answer
      : round !== null && round.returned === 0
        ? ({ kind: "failed" } as const)
        : null;
  const stopLines = stop === null ? null : logoStopLines(m, stop);
  // Over a picked logo only this visit's answer is scrolled to; a stored line stays where it is.
  const scrollToStop = picked === null || (answer !== null && answer.kind !== "drawn");
  const stopMark = scrollToStop ? "" : undefined;
  const estimate = mayDraw ? logoEstimateLines(m, locale) : null;
  const nextColour = nextColourLine(m, node);
  const grid = round === null ? [] : round.drafts.filter((d) => d.id !== picked?.draftId);

  return (
    <div
      ref={root}
      // The step panel leaves the head out: its empty box takes no gap above the drafts.
      className="flex min-w-0 max-w-[60rem] flex-col gap-6 [&>div:empty]:hidden"
      data-node="logo-mark"
      aria-busy={drawing || undefined}
    >
      {top}
      {node.state === "waiting" ? null : (
        <div className="@container flex min-w-0 flex-col gap-3" data-fields>
          {partial === null ? null : (
            <div role="status" className="max-w-[42rem]">
              <Alert
                variant="warning"
                live="off"
                title={
                  <TitlePhrases
                    text={fill(m.business.logoMark.partial, {
                      count: partial.returned,
                      total: partial.requested,
                    })}
                  />
                }
                description={<TitlePhrases text={m.business.logoMark.counted} />}
              />
            </div>
          )}
          {picked === null ? null : (
            <PickedPanel
              pick={picked}
              round={round}
              name={name}
              src={sources[picked.draftId]}
              onEnlarge={setEnlarged}
            />
          )}
          {grid.length === 0 || round === null ? null : (
            <div className="flex min-w-0 flex-col gap-1">
              <ul
                className="grid max-w-[31rem] min-w-0 grid-cols-2 gap-2 @max-[18rem]:grid-cols-1"
                data-drafts
              >
                {grid.map((d, i) => (
                  <Draft
                    key={d.id}
                    first={i === 0 && picked === null}
                    n={placeOf(round, d.id) ?? d.variation + 1}
                    draftId={d.id}
                    noticeId={noticeId}
                    modelId={round.modelId}
                    name={name}
                    src={sources[d.id]}
                    busy={busy}
                    failed={pickFailed === d.id}
                    onPick={mayPick ? choose : undefined}
                    carried={picked === null && node.drafted?.draftId === d.id}
                    onEnlarge={setEnlarged}
                  />
                ))}
              </ul>
              <div id={noticeId} className="max-w-[31rem]" data-round-notice>
                <DraftLabels modelId={round.modelId} />
              </div>
            </div>
          )}
          {shown === null ? null : (
            <Panel
              className="@container min-w-0"
              title={m.business.logoMark.frame.title}
              data-frame
            >
              <FrameRows frame={shown} />
            </Panel>
          )}
          {estimate === null ? null : (
            <div className="flex min-w-0 max-w-[42rem] flex-col gap-2" data-round-controls>
              {colourDecidedSince(frame, shown) ? (
                <p className="text-body-sm" data-colour-after>
                  <Phrases text={m.business.logoMark.frame.colourAfter} />
                </p>
              ) : null}
              <div id={estimateId} className="flex min-w-0 flex-col gap-1" data-estimate>
                <p className="text-body-sm">{estimate.line}</p>
                <p className={FIELD_NOTE} data-estimate-note>
                  <Phrases text={estimate.note} />
                </p>
              </div>
              {nextColour === undefined ? null : (
                <p className="text-body-sm" data-next-colour>
                  <Phrases text={nextColour} />
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2" data-row>
                <Button
                  variant="intent"
                  data-choice="draw"
                  data-next-action={
                    picked !== null || node.controls.includes("pick") ? undefined : ""
                  }
                  loading={drawing || drawingNow}
                  loadingLabel={m.business.logoMark.drawing}
                  // Inert while a pick is in flight, as every pick is inert while a draw is
                  // (`logo-pick-1`, design V9): the Button blocks the press of an inert control.
                  aria-disabled={picking || undefined}
                  aria-describedby={estimateId}
                  onClick={draw}
                >
                  {round === null ? m.business.logoMark.draw : m.business.logoMark.drawAgain}
                </Button>
              </div>
              <div role="alert">
                {stopLines === null ? null : (
                  <div className="mt-1" data-step-failure={stopMark}>
                    <Alert
                      variant="danger"
                      live="off"
                      title={<TitlePhrases text={stopLines.title} />}
                      description={
                        stopLines.description === "" ? (
                          ""
                        ) : (
                          <TitlePhrases text={stopLines.description} />
                        )
                      }
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
      <PictureViewer picture={enlarged} onClose={() => setEnlarged(null)} />
    </div>
  );
}
