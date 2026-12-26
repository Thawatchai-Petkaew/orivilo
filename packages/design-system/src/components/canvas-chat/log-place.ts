/**
 * Where the conversation of the `box` chat stands (ORV-385 design section 8). Every place is read in
 * the chat's own px (`offsetTop`, `clientHeight`, `scrollTop`), so a board drawn at a scale gives the
 * same places; the scroll viewport is the offset parent of what lies in it.
 */

/** The room over the first line in view, when a question is too tall to stand at the top. */
const OVER_LINE = 2;

const px = (value: string) => Number.parseFloat(value) || 0;

const newest = (view: HTMLElement) =>
  view.querySelector<HTMLElement>(".ds-chat__exchange:last-child");

/** Where the newest exchange begins, in the log. */
export const newestTop = (view: HTMLElement) => newest(view)?.offsetTop ?? 0;

/**
 * The scroll place at which the newest question stands under the log's top, by the log's own
 * padding. A question that would leave its reply less than the reply's least room stands higher by
 * whole lines: the first line in view is whole, with 2 px over it.
 */
export function questionPlace(view: HTMLElement): number {
  const last = newest(view);
  const words = last?.querySelector<HTMLElement>(".ds-chat__question .ds-chat__text");
  const reply = last?.querySelector<HTMLElement>(".ds-chat__reply");
  if (!last?.parentElement || !words || !reply) return 0;
  const under = px(getComputedStyle(last.parentElement).paddingTop);
  const top = last.offsetTop - under;
  const line = px(getComputedStyle(words).lineHeight);
  // The recipe gives the reply one line more than its least room, so the log can scroll that far.
  const room = px(getComputedStyle(reply).minBlockSize) - line;
  const least = reply.offsetTop + room - view.clientHeight;
  if (least <= top || line === 0) return top;
  const first = words.offsetTop - OVER_LINE;
  const lines = Math.round(words.offsetHeight / line);
  const over = Math.max(0, Math.ceil((least - first) / line));
  if (over < lines) return first + over * line;
  // Little room: the question's last line stays while two lines of the reply fit under it, else the
  // reply takes its place.
  const end = first + (lines - 1) * line;
  return reply.offsetTop + 2 * line <= end + view.clientHeight ? end : reply.offsetTop - under;
}

/** How far words of the newest reply lie under the view: its text, its cut line or its failure. */
export function wordsUnder(view: HTMLElement): number {
  const words = newest(view)?.querySelectorAll<HTMLElement>(
    ".ds-chat__reply :is(.ds-chat__text, .ds-chat__cut, .ds-chat__failure p)",
  );
  const ends = [...(words ?? [])].map((el) => el.offsetTop + el.offsetHeight);
  return Math.max(0, ...ends) - view.scrollTop - view.clientHeight;
}

/** How far the newest reply's names lie under the view. */
export function namesUnder(view: HTMLElement): number {
  const names = newest(view)?.querySelector<HTMLElement>(".ds-chat__named");
  return names ? names.offsetTop + names.offsetHeight - view.scrollTop - view.clientHeight : 0;
}
