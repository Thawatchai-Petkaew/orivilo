"use client";

import { CHAT_NODE_IDS, type ChatNodeId } from "@orivilo/intent-engine";
import { type RefCallback, type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { CanvasChat, type CanvasChatProps } from "../components/index";
import { GLYPHS } from "../components/canvas-node/FramedNode";
import { useMessages } from "../i18n/LocaleProvider";
import type { Places } from "./board-places";
import { nodeTitle } from "./business-text";
import { NODE_GLYPHS } from "./node-mark";

/**
 * The chat's box on the board screen (ORV-385 design sections 2 to 4 and 10 to 12): what the board
 * gives `CanvasChat`, what it measures of it and what a phone's keyboard takes from the window.
 */

/** What the host gives the board for the chat; without it there is no box. */
export interface BoardChatControls {
  /** The name of the model that answers, from the server. */
  model?: string | undefined;
  onAsk: CanvasChatProps["onAsk"];
  failureLine?: CanvasChatProps["failureLine"];
  canRetry?: CanvasChatProps["canRetry"];
}

/** The node the chat can be asked about, or null. */
export const askableNode = (id: string | undefined): ChatNodeId | null =>
  CHAT_NODE_IDS.find((known) => known === id) ?? null;

const NODE_STARTERS = ["nodeExplain", "nodeMissing", "nodeAffects"] as const;
const BRAND_STARTERS = ["brandSum", "brandMissing", "brandClash"] as const;

export function BoardChat({
  chat,
  places,
  open,
  onOpenChange,
  scope,
  openNode,
  onScopeChange,
  onOpenNode,
}: {
  chat: BoardChatControls;
  places: Places;
  /** The person has the conversation open. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scope: ChatNodeId | null;
  openNode: ChatNodeId | null;
  onScopeChange: (scope: string | null) => void;
  /** A name under an answer was pressed; `button` is that name, which closing goes back to. */
  onOpenNode: (id: string, button: HTMLElement | null) => void;
}) {
  const m = useMessages();
  const words = m.business.chat;
  // Read from the press itself: Safari gives a pressed button no focus.
  const pressed = useRef<HTMLElement | null>(null);
  const chatBox = (
    <CanvasChat
      variant="box"
      basis="ai"
      onAsk={chat.onAsk}
      failureLine={chat.failureLine}
      canRetry={chat.canRetry}
      model={chat.model}
      scope={scope}
      openNode={openNode}
      onScopeChange={onScopeChange}
      nodeTitle={(id) => nodeTitle(m, id as ChatNodeId)}
      nodeIcon={(id) => {
        const Glyph = GLYPHS[NODE_GLYPHS[id as ChatNodeId]];
        return <Glyph />;
      }}
      onOpenNode={(id) => onOpenNode(id, pressed.current)}
      starters={(scope === null ? BRAND_STARTERS : NODE_STARTERS).map((key) => words[key])}
      // With no room for the conversation the box shows it as folded (design section 2, rule 4).
      open={open && places.talk !== null}
      onOpenChange={onOpenChange}
      startersWidth={places.hint}
      maxRows={places.rows ?? undefined}
    />
  );
  return (
    <div
      className="contents"
      onClickCapture={(event) => {
        pressed.current = (event.target as Element).closest("button");
      }}
    >
      {chatBox}
    </div>
  );
}

export interface ChatSize {
  box: number;
  /** The box with nothing typed, which the conversation's top is worked out from. */
  rest: number;
  /** The starters, while they are drawn. */
  starters: { w: number; h: number } | null;
}

/** Measures the box in the chat's place, also when only the chat itself drew again. */
export function useChatSize(): [RefCallback<HTMLElement>, ChatSize | undefined] {
  const [holder, setHolder] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState<ChatSize>();
  const ref = useCallback((el: HTMLElement | null) => setHolder(el), []);
  useEffect(() => {
    const composer = holder?.querySelector<HTMLElement>(".ds-chat__composer");
    if (!holder || !composer) return;
    let list: HTMLElement | null = null;
    const read = () => {
      const box = composer.offsetHeight;
      if (box === 0) return;
      const empty = composer.querySelector("textarea")?.value === "";
      const starters = list ? { w: list.offsetWidth, h: list.offsetHeight } : null;
      setSize((was) => {
        const rest = empty ? box : (was?.rest ?? box);
        return was?.box === box &&
          was.rest === rest &&
          was.starters?.w === starters?.w &&
          was.starters?.h === starters?.h
          ? was
          : { box, rest, starters };
      });
    };
    const watch = new ResizeObserver(read);
    watch.observe(composer);
    // The starters come and go with the field's focus.
    const find = () => {
      const now = holder.querySelector<HTMLElement>(".ds-chat > .ds-chat__starters");
      if (now === list) return;
      if (list) watch.unobserve(list);
      list = now;
      if (list) watch.observe(list);
      read();
    };
    const comes = new MutationObserver(find);
    comes.observe(holder, { childList: true, subtree: true });
    find();
    return () => {
      watch.disconnect();
      comes.disconnect();
    };
  }, [holder]);
  return [ref, size];
}

const NO_KEYBOARD = { keys: 0, scrolled: 0 };

/**
 * What the phone's keyboard takes from the foot of the window, counted only while the chat's field
 * has the focus, so the browser's own bars do not count (design section 12).
 */
export function useKeyboard(screen: RefObject<HTMLElement | null>, on: boolean) {
  const [keyboard, setKeyboard] = useState(NO_KEYBOARD);
  useEffect(() => {
    const root = screen.current;
    const view = window.visualViewport;
    if (!on || !root || !view) return;
    let frame = 0;
    const read = () => {
      const active = document.activeElement;
      const typing =
        active instanceof HTMLTextAreaElement &&
        root.contains(active) &&
        active.closest('[data-board-place="chat"]') !== null;
      const keys = typing
        ? Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop))
        : 0;
      const scrolled = typing ? Math.round(view.offsetTop) : 0;
      setKeyboard((was) =>
        was.keys === keys && was.scrolled === scrolled ? was : { keys, scrolled },
      );
    };
    // The focus has arrived somewhere else only after it has left.
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    };
    const listening = new AbortController();
    const options = { signal: listening.signal };
    view.addEventListener("resize", read, options);
    view.addEventListener("scroll", read, options);
    root.addEventListener("focusin", read, options);
    root.addEventListener("focusout", later, options);
    return () => {
      cancelAnimationFrame(frame);
      listening.abort();
    };
  }, [screen, on]);
  return keyboard;
}
