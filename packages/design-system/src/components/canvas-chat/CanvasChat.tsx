"use client";

import { flushSync } from "react-dom";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { surfaceCommands } from "../../commands/index";
import { LOCALE_TAGS } from "../../i18n/locale";
import { useLocale, useMessages, useWord } from "../../i18n/LocaleProvider";
import { fill } from "../../i18n/messages/index";
import { CANVAS_WORDS } from "../../tokens/canvas";
import { Button } from "../button/Button";
import { Card } from "../card/Card";
import type { ChatBasis } from "../canvas-board/graph";
import { useBoard } from "../canvas-board/context";
import { matches } from "../command-menu/CommandMenu";
import { cx } from "../cx";
import {
  CheckIcon,
  ChatIcon,
  ChevronDownIcon,
  CloseIcon,
  CopyIcon,
  FillUnlinkedIcon,
  JumpIcon,
  MentionIcon,
  RetryIcon,
  SendIcon,
  SpinnerIcon,
  StopIcon,
  WarningIcon,
} from "../icons";
import { ScrollArea } from "../scroll-area/ScrollArea";
import { Tag } from "../tag/Tag";
import { Textarea } from "../textarea/Textarea";
import { Tooltip } from "../tooltip/Tooltip";
import { countGraphemes } from "../textarea/graphemes";
import {
  holdPress,
  keepFocus as keepFieldFocus,
  Phrases,
  PRESS_HOLD_MS,
  ScopeChip,
  UnfoldButton,
} from "./box-parts";
import { namesUnder, newestTop, questionPlace, wordsUnder } from "./log-place";
import { replyTopic } from "./place-reply";

export type { ChatBasis };

export interface ChatRequest {
  /** What the person typed, trimmed. */
  text: string;
  /** Mentioned node ids still on the board, in the order picked (ORV-107). */
  mentions: readonly string[];
  /** The node selected alone on the board when the message was sent, if any (ORV-106). */
  contextNodeId?: string | undefined;
  /**
   * What the question is about, fixed at the send: a node id, or `null` for the whole brand. Absent
   * when the host gives the chat no `scope`.
   */
  scope?: string | null | undefined;
}

/** One snapshot of the reply: the whole text so far. The last snapshot is the reply. */
export interface ChatReply {
  text: string;
  basis: ChatBasis;
  /** The nodes the reply names, in the order named; each gets one button once it is finished. */
  nodeIds?: readonly string[] | undefined;
  /** The answer was too long and its end was cut; said under a finished reply. */
  cut?: boolean | undefined;
  /**
   * The text in pieces, a node where its name stands; `nodeTitle` words it, in medium weight, and
   * Copy writes the words as shown. In place of `text` when given.
   */
  parts?: readonly (string | { node: string })[] | undefined;
}

export interface CanvasChatProps {
  /**
   * `sidebar` is the floating card on the board. `box` is one field at the foot of the canvas, whose
   * conversation opens upward as a card of its own (ORV-385): it takes the width it is given and,
   * while the conversation is open, the height too. The at-cursor form joins in slice D.
   */
  variant: "sidebar" | "box";
  /** What answers today; shown as the honesty line under the composer. */
  basis: ChatBasis;
  /**
   * The host's answer. Yields snapshots while it streams; ends to finish; throws to fail.
   * The signal aborts when the person presses Stop, closes the chat, or the chat unmounts.
   */
  onAsk: (request: ChatRequest, signal: AbortSignal) => AsyncIterable<ChatReply>;
  /**
   * A finished reply: only one whose iterable ended, never a stopped or failed one. Returns the id
   * of the node the host placed it as, or nothing when it declines; with an id the chat offers a
   * jump to the node and announces it.
   */
  onReply?: ((reply: ChatReply, request: ChatRequest) => string | undefined) | undefined;
  /** What the next question is about: a node id, `null` for the whole brand. Shows the scope line. */
  scope?: string | null | undefined;
  /** The title of a node in the page's language, for the scope line, the question and the buttons. */
  nodeTitle?: ((id: string) => string) | undefined;
  /** A node button under a finished reply was pressed. Without it, or `nodeTitle`, there are none. */
  onOpenNode?: ((id: string) => void) | undefined;
  /** The line for what `onAsk` threw; `undefined` keeps the chat's own. Never developer text. */
  failureLine?: ((cause: unknown) => string | undefined) | undefined;
  /** False where no new try can mend what `onAsk` threw: that failure has no "Send again". */
  canRetry?: ((cause: unknown) => boolean) | undefined;
  /** The host's own starter prompts. The sidebar has three of its own without this; the box none. */
  starters?: readonly string[] | undefined;
  /** `box`, controlled: whether the conversation is open. Folded, a button in the box opens it. */
  open?: boolean | undefined;
  /** `box`: folded or opened by the person, or opened by a question sent while folded. */
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** `box`: the node that is open, or null. With `scope` null the chip's arrow goes back to it. */
  openNode?: string | null | undefined;
  /** `box`: the chip was taken off (null) or put back (the open node). */
  onScopeChange?: ((scope: string | null) => void) | undefined;
  /** `box`: the picture of a node, for the chip and the buttons under an answer. */
  nodeIcon?: ((id: string) => ReactNode) | undefined;
  /** `box`: the name of the model that answers, for the line under the field. */
  model?: string | undefined;
  /** `box`: the widest the starters stand, in px; without it, the box's own width. */
  startersWidth?: number | undefined;
  /** `box`: how many lines the field grows to before it scrolls; five without it. */
  maxRows?: number | undefined;
  /** Shows the close button (sidebar); a streaming reply is aborted before this runs. */
  onClose?: (() => void) | undefined;
  /** Controlled: the node ids mentioned. The shell adds one on `node.mention` from the context menu. */
  mentions?: readonly string[] | undefined;
  /** Uncontrolled start value of the mentions. */
  defaultMentions?: readonly string[] | undefined;
  /** Fires with the whole list after a pick or a remove by the person, never on a gone node. */
  onMentionsChange?: ((ids: readonly string[]) => void) | undefined;
  className?: string | undefined;
}

type ExchangeStatus = "streaming" | "done" | "stopped" | "failed";

interface Exchange {
  id: number;
  request: ChatRequest;
  /** The titles of `request.mentions` when it was sent. */
  mentionTitles: readonly string[];
  status: ExchangeStatus;
  /** The latest snapshot; dropped on failure. */
  reply: ChatReply | undefined;
  /** What `onAsk` threw. The cause is kept, not its words, so a language switch words it again. */
  failure?: { cause: unknown } | undefined;
  /** The board node the host placed the reply as. */
  placedId?: string | undefined;
  /** The placement was announced. */
  announced?: boolean | undefined;
}

/** The starter prompts, in the order shown (spec row 34). */
const STARTERS = ["starterMissing", "starterColours", "starterNext"] as const;

/** The soft limit of the message box, in graphemes (spec: Textarea's counter). */
const MAX_LENGTH = 2000;
/** The counter shows from here on, so a short message carries no number (ORV-107 comment 10146). */
const COUNTER_FROM = 1800;
/** Within this many pixels of the end, the transcript keeps following the newest reply. */
const FOLLOW_SLACK = 32;
/** How long "Reply copied" and the tick stay after the write resolves (ORV-217 copy-status-1). */
const COPIED_MS = 2000;
/** Under this width the button that opens the conversation is its picture (and number) alone. */
const NARROW = 560;
/** Under this width that button takes the room of the chip's picture. */
const TIGHT = 400;
/** A conversation lower than this has no room for the strip under its words. */
const LOW = 240;
/** Words count as under the view from this many px on. */
const UNDER_SLACK = 2;
const NO_MENTIONS: readonly string[] = [];

/** The one copy result of the chat: which reply, and whether the write worked. */
interface CopyStatus {
  exchangeId: number;
  result: "copied" | "failed";
}

/** The "@query" that ends at the caret: at the start or after a space, no space inside. */
function mentionToken(text: string, caret: number): { start: number; query: string } | null {
  const found = /(^|\s)@(\S*)$/.exec(text.slice(0, caret));
  if (!found) return null;
  const query = found[2] ?? "";
  return { start: caret - query.length - 1, query };
}

/**
 * The board chat (catalog `application/canvas-chat`, ORV-105 slice A; panel ORV-369). It asks the
 * host through `onAsk`, shows the reply as it streams, and says on every reply where it came from
 * (rules, mock data or AI, as the host says). It never makes text up and never calls a network or a
 * model. One request at a time. Question and reply render as plain text. The transcript lives
 * in component state and is gone on unmount. Inside a `CanvasBoard` it sends the node selected
 * alone as `contextNodeId`, and a reply the host placed as a node gets a jump to it (slice B).
 * Typing "@" or the Mention button opens a picker of the board's nodes; picked nodes are chips
 * above the box and travel as ids in `request.mentions` (slice C). Nothing reads their content.
 * The `box` variant (ORV-385) sends `scope` in place of mentions and the selected node, names it on a
 * chip beside the field and on each question, and offers one button per node a reply names. Its log
 * never moves by itself: a send puts the question at the top, and there it stays.
 */
export function CanvasChat({
  variant,
  basis,
  onAsk,
  onReply,
  scope,
  nodeTitle,
  onOpenNode,
  failureLine,
  canRetry,
  starters,
  open,
  onOpenChange,
  openNode = null,
  onScopeChange,
  nodeIcon,
  model,
  startersWidth,
  maxRows = 5,
  onClose,
  mentions,
  defaultMentions,
  onMentionsChange,
  className,
}: CanvasChatProps) {
  const m = useMessages();
  const locale = useLocale();
  const word = useWord();
  const board = useBoard();
  const titleId = useId();
  const noticeId = useId();
  const scopeId = useId();
  const namedId = useId();
  const isBox = variant === "box";
  const ai = basis === "ai";
  const basisWords: Record<ChatBasis, string> = {
    rules: m.taskBar.basisRules,
    mock: m.taskBar.basisMock,
    ai: m.chat.basisAi,
  };
  const notices: Record<ChatBasis, string> = {
    rules: m.chat.noticeRules,
    mock: m.chat.noticeMock,
    ai: !isBox ? m.chat.noticeAi : model ? fill(m.chat.noticeModel, { model }) : m.chat.noticeShort,
  };
  const streamingWord = ai ? m.chat.streamingAi : m.chat.streaming;
  const ownStarters = isBox ? [] : STARTERS.map((key) => m.chat[key]);
  const shownStarters = starters ?? ownStarters;
  const nameOf = (id: string) => nodeTitle?.(id) ?? id;
  /** The reply's words as they are shown, with each node by its title in the page's language. */
  const shownText = (reply: ChatReply) =>
    reply.parts?.map((part) => (typeof part === "string" ? part : nameOf(part.node))).join("") ??
    reply.text;
  const failureWords = (failure: Exchange["failure"]) =>
    (failure && failureLine?.(failure.cause)) ?? m.chat.failed;
  const [draft, setDraft] = useState("");
  const [exchanges, setExchanges] = useState<readonly Exchange[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const [copyStatus, setCopyStatus] = useState<CopyStatus | null>(null);
  // New text arrived while the reader was away from the end (ORV-217 latest-shown-1).
  const [unseen, setUnseen] = useState(false);
  const copyPress = useRef(0);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const copyFrame = useRef(0);
  const nextId = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const composerRef = useRef<HTMLFormElement>(null);
  const rootRef = useRef<HTMLElement>(null);
  const follow = useRef(true);
  // Where the chat itself last put the log. Its scroll event arrives a frame later, when the box may
  // have changed size again, and must not read as the reader leaving the end.
  const pinnedAt = useRef<number | null>(null);
  const composing = useRef(false);
  // The box's log stands where a send put it, not at its end. `toQuestion`: a send waits for its
  // question to be drawn. `atQuestion`, `atEnd`: it still stands there, so a change of size keeps it.
  // `stood`: how far the question stands from its exchange's top, and the chat's size it was worked
  // out for. `place`: where the log was left, because a browser may drop it for a folded one.
  const toQuestion = useRef(false);
  const atQuestion = useRef(false);
  const atEnd = useRef(false);
  const stood = useRef({ off: 0, size: "" });
  const place = useRef(0);
  const [below, setBelow] = useState(false);
  // Only the names of an answer lie under the view: the foot fades, with no button (V1).
  const [more, setMore] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [tight, setTight] = useState(false);
  const [low, setLow] = useState(false);
  const [wide, setWide] = useState(false);
  const [ownOpen, setOwnOpen] = useState(false);
  // How an answer ended that nobody has seen, because the conversation was folded.
  const [news, setNews] = useState<"answer" | "failed" | null>(null);
  // The starters may show: the field took the focus, and Escape has not put them away.
  const [starting, setStarting] = useState(false);
  // The last press was a finger's: only a tap on the box brings a phone's keyboard up.
  const finger = useRef(false);
  const focusNext = useRef<"unfold" | "conversation" | null>(null);
  const listId = useId();
  const [ownMentions, setOwnMentions] = useState<readonly string[]>(defaultMentions ?? []);
  const ids = isBox ? NO_MENTIONS : (mentions ?? ownMentions);
  // The title a mentioned node last had, so its chip can still name it after it is deleted.
  const titles = useRef(new Map<string, string>());
  const [caret, setCaret] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [active, setActive] = useState(0);
  const nextCaret = useRef<number | null>(null);
  const pickerRef = useRef<HTMLDivElement>(null);

  const latest = exchanges[exchanges.length - 1];
  const streaming = latest?.status === "streaming";
  const talking = exchanges.length > 0;
  const isOpen = talking && (open ?? ownOpen);
  const openNow = useRef(isOpen);
  // When Send or Stop last took the other's place, or Send had a press held back.
  const cameAt = useRef(-Infinity);
  // When the focus went from Stop to the field because the answer ended.
  const leftStopAt = useRef(-Infinity);
  const wasStreaming = useRef(streaming);
  useLayoutEffect(() => {
    if (wasStreaming.current === streaming) return;
    wasStreaming.current = streaming;
    cameAt.current = performance.now();
  }, [streaming]);
  const trimmed = draft.trim();
  const length = countGraphemes(draft, LOCALE_TAGS[locale]);
  const blocked = trimmed === "" || length > MAX_LENGTH;
  const showStarters = isBox && starting && !talking && draft === "" && shownStarters.length > 0;

  const token = pickerOpen ? mentionToken(draft, caret) : null;
  const canMention =
    !isBox &&
    board.graph.nodes.length > 0 &&
    surfaceCommands("chat").some((c) => c.id === "node.mention");
  const options = token
    ? board.graph.nodes
        .filter((n) => !n.hidden)
        .map((n) => ({
          id: n.id,
          title: n.data.title,
          word: word(CANVAS_WORDS.node[n.data.kind]),
          text: `${n.data.title} ${CANVAS_WORDS.node[n.data.kind].th} ${CANVAS_WORDS.node[n.data.kind].en}`,
        }))
        .filter((o) => matches(o.text, token.query))
    : [];
  const current = Math.min(active, Math.max(0, options.length - 1));
  const activeId = token && options.length > 0 ? `${listId}-${current}` : undefined;

  useLayoutEffect(() => {
    for (const id of ids) {
      const found = board.graph.nodes.find((n) => n.id === id);
      if (found) titles.current.set(id, found.data.title);
    }
  });
  // The picker never grows past the chat's top: its room is what lies above the composer.
  useLayoutEffect(() => {
    const picker = pickerRef.current;
    const root = rootRef.current;
    const composer = composerRef.current;
    if (!picker || !root || !composer) return;
    const room = composer.getBoundingClientRect().top - root.getBoundingClientRect().top;
    picker.style.maxBlockSize = `min(var(--cmp-chat-picker-max-block-size), ${Math.max(0, room)}px)`;
  });
  // Textarea always lists its counter in aria-describedby, but the counter is hidden below
  // COUNTER_FROM; a hidden counter is still read, so its id is left out until it shows (S4).
  useLayoutEffect(() => {
    const field = textarea();
    const counter = composerRef.current?.querySelector<HTMLElement>(".ds-textarea__counter");
    if (!field || !counter) return;
    field.setAttribute(
      "aria-describedby",
      [
        ...(scope === undefined ? [] : [scopeId]),
        noticeId,
        ...goneIds.map((_, index) => `${noticeId}-gone-${index}`),
        length >= COUNTER_FROM ? counter.id : "",
      ]
        .filter(Boolean)
        .join(" "),
    );
  });
  useLayoutEffect(() => {
    if (nextCaret.current === null) return;
    textarea()?.setSelectionRange(nextCaret.current, nextCaret.current);
    nextCaret.current = null;
  });

  // The chat unmounting aborts the request in flight; nothing is announced or stored after it.
  useEffect(() => () => abortRef.current?.abort(), []);
  // A copy result that arrives after unmount sets nothing: the press count moves on and the timer stops.
  useEffect(
    () => () => {
      copyPress.current += 1;
      clearTimeout(copyTimer.current);
      cancelAnimationFrame(copyFrame.current);
    },
    [],
  );

  const viewport = () =>
    rootRef.current?.querySelector<HTMLElement>(".ds-scroll__viewport") ?? null;
  const textarea = () => composerRef.current?.querySelector("textarea") ?? null;
  /** The focus goes to the field, but a finger's press never brings a phone's keyboard up by itself. */
  const toField = () => {
    if (!(isBox && finger.current)) textarea()?.focus();
  };

  const pin = (el: HTMLElement) => {
    // Out of view there is no end to go to, and 0 must not be taken for one.
    if (el.clientHeight === 0) return;
    el.scrollTop = el.scrollHeight;
    pinnedAt.current = el.scrollTop;
  };

  const changeOpen = (next: boolean) => {
    if (open === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };

  /** Reads, from where the log stands, what a change of size has to keep and what lies under it. */
  const look = (el: HTMLElement) => {
    place.current = el.scrollTop;
    atQuestion.current = Math.abs(el.scrollTop - newestTop(el) - stood.current.off) <= 1;
    atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight <= 1;
    setBelow(wordsUnder(el) > UNDER_SLACK);
    setMore(namesUnder(el) > UNDER_SLACK);
  };

  // Worked out once for a send and again only for a resized chat: a field that grows while the next
  // question is typed moves nothing.
  const standAtQuestion = (el: HTMLElement) => {
    const root = rootRef.current;
    if (!root) return;
    const size = `${root.clientWidth}x${root.clientHeight}`;
    if (size !== stood.current.size) {
      stood.current = { size, off: questionPlace(el) - newestTop(el) };
    }
    el.scrollTop = newestTop(el) + stood.current.off;
  };

  /** The box's log after new words, a change of size, or coming back into view. */
  const settle = (cause: "words" | "size" | "opened") => {
    const el = viewport();
    if (!el || el.clientHeight === 0) return;
    if (toQuestion.current) {
      toQuestion.current = false;
      stood.current = { off: 0, size: "" };
      atQuestion.current = true;
    }
    if (atQuestion.current) standAtQuestion(el);
    else if (cause === "opened") el.scrollTop = place.current;
    else if (cause === "size" && atEnd.current) el.scrollTop = el.scrollHeight;
    look(el);
  };

  /** Whether `text` fits on one line between the chip and the buttons, by the width of its words. */
  const fitsBeside = (text: string) => {
    const row = composerRef.current?.querySelector<HTMLElement>(".ds-chat__row");
    const measure = row?.querySelector<HTMLElement>(".ds-chat__measure > span");
    const field = textarea();
    if (!row || !measure || !field || row.clientWidth === 0) return true;
    if (text.includes("\n")) return false;
    measure.textContent = text;
    const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
    const style = getComputedStyle(field);
    let room = row.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    for (const part of row.querySelectorAll<HTMLElement>(
      ".ds-chat__subject, .ds-chat__unfold, .ds-chat__send",
    )) {
      room -= part.offsetWidth + gap;
    }
    // Widths are read in whole px, so one more keeps the last letter on the line.
    return measure.offsetWidth + 1 <= room;
  };

  // The sidebar follows the newest reply while it is at or near the end, and instantly.
  useEffect(() => {
    const el = viewport();
    if (!el || isBox) return;
    const onScroll = () => {
      const near = el.scrollHeight - el.scrollTop - el.clientHeight <= FOLLOW_SLACK;
      if (!near && el.scrollTop === pinnedAt.current) return;
      follow.current = near;
      if (follow.current) setUnseen(false);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [isBox]);
  // The box never follows: the words stay where they are read.
  useLayoutEffect(() => {
    if (isBox) return settle("words");
    const el = viewport();
    if (el && follow.current) pin(el);
  }, [exchanges]);
  // Opened: where it was left, and nothing in it is new any more.
  useLayoutEffect(() => {
    openNow.current = isOpen;
    if (!isBox) return;
    if (isOpen) {
      settle("opened");
      setNews(null);
    }
    const next = focusNext.current;
    focusNext.current = null;
    if (next === "conversation") viewport()?.focus({ preventScroll: true });
    if (next === "unfold") {
      composerRef.current?.querySelector<HTMLElement>(".ds-chat__unfold")?.focus();
    }
  }, [isOpen]);
  // Whether the words still fit beside the chip changes with the words, the chip, the buttons and the
  // width. Read before the frame is drawn, so the field never stands one frame at the wrong height.
  const fitRow = () => setWide(!fitsBeside(draft));
  useLayoutEffect(() => {
    if (isBox) fitRow();
  });
  // A change of size with no new words: the field grows, the window or the box changes, the
  // conversation comes back into view.
  const onSize = useRef(() => {});
  useLayoutEffect(() => {
    onSize.current = () => {
      const width = rootRef.current?.offsetWidth ?? 0;
      if (width === 0) return;
      setNarrow(width < NARROW);
      setTight(width < TIGHT);
      const card = rootRef.current?.querySelector<HTMLElement>(".ds-chat__conversation");
      if (card?.offsetHeight) setLow(card.offsetHeight < LOW);
      settle("size");
      fitRow();
    };
  });
  useEffect(() => {
    const root = rootRef.current;
    if (!isBox || !root) return;
    const observer = new ResizeObserver(() => onSize.current());
    observer.observe(root);
    const el = viewport();
    const onScroll = () => {
      if (el && el.clientHeight > 0) look(el);
    };
    if (el) observer.observe(el);
    el?.addEventListener("scroll", onScroll, { passive: true });
    void document.fonts?.ready.then(() => onSize.current());
    return () => {
      observer.disconnect();
      el?.removeEventListener("scroll", onScroll);
    };
  }, [isBox, talking]);

  // A placed reply is announced once its node shows up in the board's graph, by the title it has there.
  useEffect(() => {
    const pending = exchanges.find(
      (e) => e.placedId && !e.announced && board.graph.nodes.some((n) => n.id === e.placedId),
    );
    const node = pending && board.graph.nodes.find((n) => n.id === pending.placedId);
    if (!pending || !node) return;
    setAnnouncement(fill(m.chat.placed, { title: node.data.title }));
    setExchanges((list) => list.map((e) => (e.id === pending.id ? { ...e, announced: true } : e)));
  }, [exchanges, board.graph, m]);

  const onBoard = (id: string) => board.graph.nodes.some((n) => n.id === id);
  const goneIds = ids.filter((id) => !onBoard(id));
  const titleOf = (id: string) =>
    board.graph.nodes.find((n) => n.id === id)?.data.title ?? titles.current.get(id) ?? id;

  const changeMentions = (next: readonly string[]) => {
    if (mentions === undefined) setOwnMentions(next);
    onMentionsChange?.(next);
  };

  /** Picks a node: its "@query" becomes the title and a space, and it joins the chips once. */
  const pick = (id: string) => {
    if (!token) return;
    const label = `${titleOf(id)} `;
    const text = `${draft.slice(0, token.start)}${label}${draft.slice(caret)}`;
    const next = token.start + label.length;
    setDraft(text);
    setCaret(next);
    nextCaret.current = next;
    setPickerOpen(false);
    if (!ids.includes(id)) changeMentions([...ids, id]);
    textarea()?.focus();
  };

  /** The Mention button: an "@" at the caret (after a space) opens the same picker. */
  const openPicker = () => {
    const el = textarea();
    const at = el?.selectionStart ?? draft.length;
    const lead = at > 0 && !/\s/.test(draft[at - 1] ?? "") ? " " : "";
    const text = `${draft.slice(0, at)}${lead}@${draft.slice(at)}`;
    const next = at + lead.length + 1;
    setDraft(text);
    setCaret(next);
    nextCaret.current = next;
    setActive(0);
    setPickerOpen(true);
    el?.focus();
  };

  const onDraftChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const text = event.currentTarget.value;
    const at = event.currentTarget.selectionStart;
    const typed = (event.nativeEvent as InputEvent).data;
    setDraft(text);
    setStarting(true);
    setCaret(at);
    setActive(0);
    // "@" opens the picker when it is the typed character; later keys only narrow or end it.
    const found = canMention ? mentionToken(text, at) : null;
    setPickerOpen(found !== null && (pickerOpen || typed === "@"));
  };

  const patch = (id: number, change: Partial<Exchange>) => {
    if (!follow.current) setUnseen(true);
    setExchanges((list) => list.map((e) => (e.id === id ? { ...e, ...change } : e)));
  };

  /** Stop is about to unmount with the focus on it: move the focus to the textarea instead (D2). */
  const keepFocus = () => {
    const stopButton = composerRef.current?.querySelector(".ds-chat__send");
    if (!stopButton || stopButton !== document.activeElement) return;
    textarea()?.focus();
    leftStopAt.current = performance.now();
  };

  const run = async (id: number, request: ChatRequest) => {
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;
    setAnnouncement(streamingWord);
    let last: ChatReply | undefined;
    try {
      for await (const snapshot of onAsk(request, signal)) {
        if (signal.aborted) return;
        last = snapshot;
        patch(id, { reply: snapshot });
      }
    } catch (cause) {
      // The thrown message is never shown: it may be developer text (spec AC 9). The host may word it.
      if (signal.aborted) return;
      keepFocus();
      const failure = { cause };
      patch(id, { status: "failed", reply: undefined, failure });
      setAnnouncement(failureWords(failure));
      if (!openNow.current) setNews("failed");
      return;
    }
    if (signal.aborted) return;
    keepFocus();
    // An iterable that ended with no snapshot has no reply and no basis: a failure (D3).
    if (!last) {
      patch(id, { status: "failed", reply: undefined });
      setAnnouncement(m.chat.failed);
      if (!openNow.current) setNews("failed");
      return;
    }
    const placedId = onReply?.(last, request);
    patch(id, { status: "done", reply: last, placedId });
    // Emptied, so that the next send is a change and the waiting words never stay; a cut answer says
    // so here. Anything said meanwhile, such as a copy result, stays.
    // The live text of a folded conversation is hidden, so there the end itself is said.
    const folded = isBox && !openNow.current;
    if (folded) setNews("answer");
    const end = folded ? m.chat.news : last.cut ? m.chat.cut : undefined;
    setAnnouncement((said) => end ?? (said === streamingWord ? "" : said));
  };

  const start = (request: ChatRequest, titlesOf: readonly string[], retryId?: number) => {
    const id = retryId ?? nextId.current++;
    const fresh: Exchange = {
      id,
      request,
      mentionTitles: titlesOf,
      status: "streaming",
      reply: undefined,
    };
    follow.current = true;
    toQuestion.current = isBox;
    setNews(null);
    setUnseen(false);
    if (retryId !== undefined && copyStatus?.exchangeId === retryId) {
      copyPress.current += 1;
      clearTimeout(copyTimer.current);
      setCopyStatus(null);
    }
    setExchanges((list) =>
      retryId === undefined ? [...list, fresh] : list.map((e) => (e.id === id ? fresh : e)),
    );
    if (isBox && !(open ?? ownOpen)) changeOpen(true);
    void run(id, request);
  };

  const submit = () => {
    // In the box Send keeps its colour with nothing typed: it leads to the field.
    if (isBox && trimmed === "") textarea()?.focus();
    if (blocked || streaming) return;
    // The box says what it asks about with `scope`, not with the board's selection.
    const [only, ...more] = isBox ? NO_MENTIONS : board.selectedNodeIds;
    // A node deleted since it was picked keeps its chip but is left out of the request.
    const live = ids.filter(onBoard);
    start(
      {
        text: trimmed,
        mentions: live,
        ...(only !== undefined && more.length === 0 ? { contextNodeId: only } : {}),
        ...(scope === undefined ? {} : { scope }),
      },
      live.map(titleOf),
    );
    setDraft("");
    // The log is as tall as it will be when the question is stood in it.
    setWide(false);
    setPickerOpen(false);
    toField();
  };

  const stop = () => {
    if (!latest || !streaming) return;
    abortRef.current?.abort();
    patch(latest.id, { status: "stopped" });
    setAnnouncement(m.chat.stopped);
    toField();
  };

  const retry = (exchange: Exchange) => {
    start(exchange.request, exchange.mentionTitles, exchange.id);
    toField();
  };

  /** Puts the reply's text, exactly as shown, on the clipboard; success shows only after the write resolves. */
  const copy = (exchange: Exchange) => {
    const press = ++copyPress.current;
    const settle = (result: CopyStatus["result"]) => {
      // A later press, a Send again or an unmount has moved the count on: this result is stale.
      if (press !== copyPress.current) return;
      clearTimeout(copyTimer.current);
      // The region is emptied first and written on the next frame, so a result with the same text as
      // the one before (a second copy, a retry after a failure) is a change a screen reader announces.
      // The empty text is committed before the frame is asked for: on a slow page the frame can fire
      // before React renders a plain update, and then both texts fold into one render that changes
      // nothing (ORV-220).
      const text = result === "copied" ? m.chat.copied : m.chat.copyFailed;
      cancelAnimationFrame(copyFrame.current);
      flushSync(() => {
        setCopyStatus({ exchangeId: exchange.id, result });
        setAnnouncement("");
      });
      copyFrame.current = requestAnimationFrame(() => {
        if (press === copyPress.current) setAnnouncement(text);
      });
      if (result === "copied") {
        copyTimer.current = setTimeout(() => {
          setCopyStatus(null);
          setAnnouncement((text) => (text === m.chat.copied ? "" : text));
        }, COPIED_MS);
      }
    };
    // Not every context has a clipboard (an insecure page, a locked-down frame); that is a failure.
    const clipboard: Clipboard | undefined = navigator.clipboard;
    if (typeof clipboard?.writeText !== "function") return settle("failed");
    // The rejection's message is never shown: it is the browser's, not ours.
    clipboard.writeText(exchange.reply ? shownText(exchange.reply) : "").then(
      () => settle("copied"),
      () => settle("failed"),
    );
  };

  /** Jumps to the end at once, follows again, and moves focus to the textarea before the button unmounts. */
  const toLatest = () => {
    const el = viewport();
    if (el) el.scrollTop = el.scrollHeight;
    follow.current = true;
    toField();
    setUnseen(false);
  };

  const close = () => {
    abortRef.current?.abort();
    // A host that keeps the chat mounted must not see a reply stuck in "streaming": mark it and
    // say so before the host closes the chat.
    if (latest && streaming) {
      flushSync(() => {
        patch(latest.id, { status: "stopped" });
        setAnnouncement(m.chat.stopped);
      });
    }
    onClose?.();
  };

  /** A starter fills the textarea and focuses it, caret at the end; it never sends. */
  const fillStarter = (text: string) => {
    setDraft(text);
    setCaret(text.length);
    nextCaret.current = text.length;
    toField();
  };

  const foldOrOpen = (next: boolean, focus: "unfold" | "conversation" | null) => {
    focusNext.current = finger.current ? null : focus;
    changeOpen(next);
  };

  // The second press of a double click, or a press aimed at the button that was there, does nothing.
  // Each press held back on Send starts its time again. On Stop it does not: somebody who presses
  // again and again wants the answer to stop, and it does once the time is over.
  const holdBack = holdPress(cameAt, !streaming);

  // Escape inside the box concerns the chat alone: it folds the conversation, else it puts the
  // starters away, else nothing. The board never sees it as its own.
  const onBoxKeyDown = (event: KeyboardEvent) => {
    finger.current = false;
    if (event.key !== "Escape") return;
    if (event.nativeEvent.isComposing || event.keyCode === 229 || composing.current) return;
    event.preventDefault();
    if (!isOpen) return setStarting(false);
    foldOrOpen(false, event.target === textarea() ? null : "unfold");
  };

  /** A press beside the words and the buttons goes to the field: the card is the field. */
  const beside = (event: MouseEvent) =>
    isBox && !(event.target as Element).closest("button, textarea, .ds-chat__notice");

  const onFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit();
  };

  // Enter sends, Shift+Enter adds a line. Enter that commits a Thai IME composition never sends:
  // `isComposing` and keyCode 229 cover most engines, the flag covers Safari, whose compositionend
  // fires before the Enter keydown.
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const isComposing = event.nativeEvent.isComposing || event.keyCode === 229 || composing.current;
    if (token && !isComposing) {
      // The open picker owns the arrows, Enter and Escape; Escape closes the list only.
      const last = Math.max(0, options.length - 1);
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        setActive(
          event.key === "ArrowDown"
            ? (current + 1) % (last + 1)
            : (current - 1 + last + 1) % (last + 1),
        );
        event.preventDefault();
        return;
      }
      if (event.key === "Enter" && !event.shiftKey) {
        const chosen = options[current];
        if (chosen) pick(chosen.id);
        event.preventDefault();
        return;
      }
      if (event.key === "Escape") {
        setPickerOpen(false);
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    }
    if (event.key !== "Enter" || event.shiftKey) return;
    if (isComposing) return;
    event.preventDefault();
    // A held Enter repeats. One that was pressed on Stop goes on in the field and sends nothing. Nor
    // does one meant for Stop that comes just after the answer ended and the focus moved here.
    if (event.repeat || performance.now() - leftStopAt.current < PRESS_HOLD_MS) return;
    submit();
  };

  const status = (
    <span className="sr-only" role="status">
      {announcement}
    </span>
  );
  const ourLine = (text: string) => (isBox ? <Phrases text={text} /> : text);
  const replyWords = (reply: ChatReply) =>
    reply.parts?.map((part, i) =>
      typeof part === "string" ? (
        part
      ) : (
        <span key={i} className="ds-chat__name">
          {nameOf(part.node)}
        </span>
      ),
    ) ?? reply.text;
  const startersList = (
    <ul
      className="ds-chat__starters"
      aria-label={m.chat.starters}
      style={isBox && startersWidth !== undefined ? { maxInlineSize: startersWidth } : undefined}
    >
      {shownStarters.map((text) => (
        <li key={text}>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => fillStarter(text)}
            {...(isBox ? { onMouseDown: keepFieldFocus } : {})}
          >
            {text}
          </Button>
        </li>
      ))}
    </ul>
  );
  const toLatestButton = (
    <div className={isBox ? "ds-chat__foot" : "ds-chat__latest"}>
      {isBox && low ? (
        <Tooltip content={m.chat.toLatest}>
          <Button
            variant="secondary"
            size="sm"
            iconOnly
            aria-label={m.chat.toLatest}
            onClick={toLatest}
          >
            <ChevronDownIcon />
          </Button>
        </Tooltip>
      ) : (
        <Button variant="secondary" size="sm" iconLeading={<ChevronDownIcon />} onClick={toLatest}>
          {m.chat.toLatest}
        </Button>
      )}
    </div>
  );
  const scopeLine =
    scope === undefined ? null : (
      <p className={isBox ? "sr-only" : "ds-chat__scope"} id={scopeId}>
        {scope === null ? m.chat.scopeBrand : fill(m.chat.scopeNode, { title: nameOf(scope) })}
      </p>
    );
  const field = (
    <Textarea
      aria-label={ai ? m.chat.inputAi : m.chat.input}
      aria-describedby={noticeId}
      placeholder={isBox ? m.chat.ask : ai ? m.chat.placeholderAi : m.chat.placeholder}
      {...(isBox ? { size: "sm", enterKeyHint: "send" } : {})}
      maxLength={MAX_LENGTH}
      rows={1}
      maxRows={isBox ? maxRows : undefined}
      value={draft}
      onChange={onDraftChange}
      onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
      onKeyDown={onKeyDown}
      role={canMention ? "combobox" : undefined}
      aria-expanded={canMention ? token !== null && options.length > 0 : undefined}
      aria-controls={activeId ? listId : undefined}
      aria-activedescendant={activeId}
      aria-autocomplete={token ? "list" : undefined}
      onCompositionStart={() => {
        composing.current = true;
      }}
      onCompositionEnd={() => {
        setTimeout(() => {
          composing.current = false;
        }, 0);
      }}
    />
  );
  const sendOrStop = streaming ? (
    // Two keys, two buttons: React never turns the one into the other under a press,
    // which would submit the form with the press that was meant for Stop.
    <Tooltip key="stop" content={m.chat.stop}>
      <Button
        variant="secondary"
        size={isBox ? "md" : "sm"}
        iconOnly
        aria-label={m.chat.stop}
        className="ds-chat__send"
        onClickCapture={holdBack}
        onMouseDown={keepFieldFocus}
        onClick={stop}
      >
        <StopIcon />
      </Button>
    </Tooltip>
  ) : (
    <Tooltip key="send" content={m.chat.send}>
      <Button
        type="submit"
        variant="intent"
        size={isBox ? "md" : "sm"}
        iconOnly
        aria-label={m.chat.send}
        className="ds-chat__send"
        onClickCapture={holdBack}
        onMouseDown={keepFieldFocus}
        aria-disabled={isBox ? length > MAX_LENGTH : blocked}
      >
        <SendIcon />
      </Button>
    </Tooltip>
  );
  const transcript = (
    <ScrollArea label={m.chat.transcript} className="ds-chat__scroll">
      {exchanges.length === 0 ? (
        <div className="ds-chat__empty">
          <p>{ai ? m.chat.emptyAi : m.chat.empty}</p>
          {draft === "" && shownStarters.length > 0 ? startersList : null}
        </div>
      ) : (
        <ol className="ds-chat__log">
          {exchanges.map((exchange) => {
            const isLatest = exchange === latest;
            const { status, reply } = exchange;
            // The placed node, while it is still on the board; linked when an edge touches it.
            const placed = exchange.placedId
              ? board.graph.nodes.find((n) => n.id === exchange.placedId)
              : undefined;
            const linked = placed
              ? board.graph.edges.some((e) => e.source === placed.id || e.target === placed.id)
              : false;
            // Copy is for a finished reply with text; "copied" for an empty string has nothing behind it.
            const copyable = status === "done" && reply !== undefined && shownText(reply) !== "";
            const copyResult =
              copyStatus?.exchangeId === exchange.id ? copyStatus.result : undefined;
            const about = exchange.request.scope;
            // Each node once, under a finished reply only, and only when a button can name and open it.
            const named =
              status === "done" && onOpenNode && nodeTitle ? [...new Set(reply?.nodeIds)] : [];
            return (
              <li key={exchange.id} className="ds-chat__exchange" data-state={status}>
                <div className="ds-chat__question">
                  <span className="ds-chat__speaker sr-only">{m.chat.you}</span>
                  <p className="ds-chat__text">{exchange.request.text}</p>
                  {about === undefined ? null : (
                    <p className="ds-chat__refs ds-chat__about">
                      {about === null
                        ? m.chat.aboutBrand
                        : fill(m.chat.aboutNode, { title: nameOf(about) })}
                    </p>
                  )}
                  {exchange.mentionTitles.length > 0 ? (
                    <p className="ds-chat__refs">
                      {fill(m.chat.mentionedLine, {
                        label: m.chat.mentioned,
                        titles: exchange.mentionTitles.join(m.chat.listSeparator),
                      })}
                    </p>
                  ) : null}
                </div>
                <div className="ds-chat__reply">
                  {status === "failed" ? (
                    <div className="ds-chat__failure">
                      <span className="ds-chat__mark" aria-hidden="true">
                        <WarningIcon />
                      </span>
                      <p>{ourLine(failureWords(exchange.failure))}</p>
                      {isLatest && (canRetry?.(exchange.failure?.cause) ?? true) ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          iconLeading={<RetryIcon />}
                          onClick={() => retry(exchange)}
                        >
                          {m.chat.retry}
                        </Button>
                      ) : null}
                    </div>
                  ) : (
                    <>
                      <p
                        className="ds-chat__text"
                        aria-live={isLatest ? "polite" : undefined}
                        aria-busy={isLatest ? status === "streaming" : undefined}
                      >
                        {reply ? replyWords(reply) : null}
                      </p>
                      <div className="ds-chat__meta">
                        {status === "streaming" ? (
                          <span className="ds-chat__progress">
                            <span className="ds-chat__mark" aria-hidden="true">
                              <SpinnerIcon className="ds-spin" />
                            </span>
                            {streamingWord}
                          </span>
                        ) : null}
                        {reply && status !== "streaming" ? (
                          <span className="ds-chat__basis">{basisWords[reply.basis]}</span>
                        ) : null}
                        {status === "stopped" ? (
                          <span className="ds-chat__stopped">{m.chat.stopped}</span>
                        ) : null}
                        {copyable ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            iconLeading={copyResult === "copied" ? <CheckIcon /> : <CopyIcon />}
                            aria-label={fill(m.chat.copyLabel, {
                              topic: replyTopic(exchange.request.text, locale),
                            })}
                            onClick={() => copy(exchange)}
                          >
                            {m.chat.copy}
                          </Button>
                        ) : null}
                        {placed ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            iconLeading={<JumpIcon />}
                            aria-label={fill(m.chat.jumpLabel, {
                              topic: replyTopic(exchange.request.text, locale),
                            })}
                            onClick={() => board.jumpToNode(placed.id, { select: true })}
                          >
                            {m.chat.jump}
                          </Button>
                        ) : null}
                        {placed && !linked ? (
                          <span className="ds-chat__unlinked">
                            <span className="ds-chat__mark" aria-hidden="true">
                              <FillUnlinkedIcon />
                            </span>
                            {m.chat.unlinked}
                          </span>
                        ) : null}
                        {copyable && copyResult === "copied" ? (
                          <span className="ds-chat__copied">{m.chat.copied}</span>
                        ) : null}
                        {copyable && copyResult === "failed" ? (
                          <span className="ds-chat__copy-failed">
                            <span className="ds-chat__mark" aria-hidden="true">
                              <WarningIcon />
                            </span>
                            <span>{m.chat.copyFailed}</span>
                          </span>
                        ) : null}
                      </div>
                      {status === "done" && reply?.cut ? (
                        <p className="ds-chat__cut">{ourLine(m.chat.cut)}</p>
                      ) : null}
                      {named.length > 0 ? (
                        <div className="ds-chat__named">
                          <p id={`${namedId}-${exchange.id}`}>{m.chat.named}</p>
                          <ul aria-labelledby={`${namedId}-${exchange.id}`}>
                            {named.map((id) => (
                              <li key={id}>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  iconLeading={nodeIcon?.(id)}
                                  aria-label={fill(m.business.next.open, { node: nameOf(id) })}
                                  onClick={() => onOpenNode?.(id)}
                                >
                                  {nameOf(id)}
                                </Button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </ScrollArea>
  );

  if (isBox) {
    const folded = streaming ? "streaming" : (news ?? "plain");
    return (
      <section
        ref={rootRef}
        className={cx("ds-chat", className)}
        data-variant={variant}
        data-state={latest?.status ?? "idle"}
        data-open={isOpen ? "" : undefined}
        aria-label={m.chat.title}
        onKeyDown={onBoxKeyDown}
        onPointerDownCapture={(event) => {
          finger.current = event.pointerType === "touch";
        }}
        onFocus={(event) => {
          if (event.target === textarea()) setStarting(true);
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setStarting(false);
        }}
      >
        {talking ? (
          <Card
            variant="float"
            className="ds-chat__card ds-chat__conversation"
            data-low={low ? "" : undefined}
            hidden={!isOpen}
          >
            <header className="ds-chat__header">
              <span className="ds-chat__title">{m.chat.title}</span>
              <span className="ds-chat__kept">{m.chat.kept}</span>
              <Tooltip content={m.chat.fold}>
                <Button
                  variant="ghost"
                  size="sm"
                  iconOnly
                  aria-label={m.chat.fold}
                  className="ds-chat__fold"
                  onClick={() => foldOrOpen(false, "unfold")}
                >
                  <ChevronDownIcon />
                </Button>
              </Tooltip>
            </header>
            {transcript}
            {below ? (
              toLatestButton
            ) : more ? (
              <div className="ds-chat__more" aria-hidden="true" />
            ) : null}
          </Card>
        ) : null}
        {showStarters ? startersList : null}
        <form
          className="ds-chat__composer"
          ref={composerRef}
          onSubmit={onFormSubmit}
          onMouseDown={(event) => {
            if (beside(event)) event.preventDefault();
          }}
          onClick={(event) => {
            if (beside(event)) textarea()?.focus();
          }}
        >
          <Card variant="float" className="ds-chat__card">
            {scopeLine}
            <div
              className="ds-chat__row"
              data-wide={wide ? "" : undefined}
              data-counter={length >= COUNTER_FROM ? "" : undefined}
            >
              {scope === undefined ? null : (
                <ScopeChip
                  scope={scope}
                  openNode={openNode}
                  nameOf={nameOf}
                  icon={scope === null ? null : nodeIcon?.(scope)}
                  bare={tight && talking && !isOpen}
                  onChange={
                    onScopeChange &&
                    ((next) => {
                      onScopeChange(next);
                      toField();
                    })
                  }
                />
              )}
              {field}
              <span className="ds-chat__measure" aria-hidden="true">
                <span />
              </span>
              {talking && !isOpen ? (
                <UnfoldButton
                  state={folded}
                  count={exchanges.length}
                  narrow={narrow}
                  onOpen={() => foldOrOpen(true, "conversation")}
                />
              ) : null}
              {sendOrStop}
            </div>
            <p className="ds-chat__notice" id={noticeId}>
              {ourLine(notices[basis])}
            </p>
          </Card>
        </form>
        {status}
      </section>
    );
  }

  return (
    <section
      ref={rootRef}
      className={cx("ds-chat", className)}
      data-variant={variant}
      data-state={latest?.status ?? "idle"}
      data-open={isOpen ? "" : undefined}
      aria-labelledby={titleId}
    >
      {isBox ? null : (
        <header className="ds-chat__header">
          <ChatIcon aria-hidden="true" />
          <span className="ds-chat__title" id={titleId}>
            {m.chat.label}
          </span>
        </header>
      )}
      {transcript}
      {unseen ? toLatestButton : null}
      <form className="ds-chat__composer" ref={composerRef} onSubmit={onFormSubmit}>
        {token ? (
          <div className="ds-chat__picker" ref={pickerRef}>
            {options.length === 0 ? (
              <p className="ds-chat__picker-empty" role="status">
                {fill(m.chat.mentionNone, { query: token.query })}
              </p>
            ) : (
              <div
                id={listId}
                role="listbox"
                aria-label={m.chat.mentionList}
                className="ds-chat__options"
              >
                {options.map((option, index) => (
                  <div
                    key={option.id}
                    id={`${listId}-${index}`}
                    role="option"
                    aria-selected={index === current}
                    className="ds-chat__option"
                    data-active={index === current ? "" : undefined}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => pick(option.id)}
                  >
                    <span>
                      {option.title}
                      <span className="ds-chat__option-meta">{option.word}</span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
        {scopeLine}
        <div className="ds-chat__box" data-counter={length >= COUNTER_FROM ? "" : undefined}>
          {ids.length > 0 ? (
            <div className="ds-chat__mentions">
              <ul className="ds-chat__chips" aria-label={m.chat.mentioned}>
                {ids.map((id) => (
                  <li key={id} className="ds-chat__chip" data-gone={onBoard(id) ? undefined : ""}>
                    {onBoard(id) ? (
                      <Tag
                        size="sm"
                        label={titleOf(id)}
                        onRemove={() => changeMentions(ids.filter((other) => other !== id))}
                      />
                    ) : (
                      // Tag takes a string label, so the gone chip reuses its markup to hold the caution mark.
                      <span className="ds-tag" data-size="sm" title={titleOf(id)}>
                        <span className="ds-tag__main">
                          <span className="ds-chat__mark ds-chat__gone-mark" aria-hidden="true">
                            <WarningIcon />
                          </span>
                          <span className="ds-tag__label">{titleOf(id)}</span>
                        </span>
                        <button
                          type="button"
                          className="ds-tag__remove"
                          aria-label={fill(m.tag.remove, {
                            label: fill(m.chat.mentionGone, { title: titleOf(id) }),
                          })}
                          onClick={() => changeMentions(ids.filter((other) => other !== id))}
                        >
                          <CloseIcon className="size-4" />
                        </button>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              {goneIds.map((id, index) => (
                <p key={id} className="ds-chat__gone-message" id={`${noticeId}-gone-${index}`}>
                  {fill(m.chat.mentionGone, { title: titleOf(id) })}
                </p>
              ))}
            </div>
          ) : null}
          {field}
          <div className="ds-chat__actions">
            {canMention ? (
              <Tooltip content={m.chat.mention}>
                <Button
                  variant="ghost"
                  size="sm"
                  iconOnly
                  aria-label={m.chat.mention}
                  className="ds-chat__mention"
                  aria-haspopup="listbox"
                  aria-expanded={token !== null}
                  onClick={openPicker}
                >
                  <MentionIcon />
                </Button>
              </Tooltip>
            ) : null}
            {sendOrStop}
          </div>
        </div>
        <p className="ds-chat__notice" id={noticeId}>
          {notices[basis]}
        </p>
      </form>
      {onClose && !isBox ? (
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          aria-label={m.chat.close}
          className="ds-chat__close"
          onClick={close}
        >
          <CloseIcon />
        </Button>
      ) : null}
      {status}
    </section>
  );
}
