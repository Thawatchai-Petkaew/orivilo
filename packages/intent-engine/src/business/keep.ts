/**
 * `keep-1` (ORV-381 tech notes section 2, ADR 0031): to keep an answer that is out of date is to save
 * the same answer again. The server stores it with what it rests on now, so the mark goes by itself
 * and comes back when one of those things changes again. This builds that request from the view alone,
 * for whatever screen holds the press.
 */

import { PERSONALITY_AXES } from "../knowledge";
import type { AxisValue, EntryRequest } from "./foundation";
import type { ChoiceInput } from "./positioning";
import type { RunNodeId } from "./run";
import type { BusinessView } from "./view";

/** A choice as a screen sends it: `ChoiceInput` without the project, which the caller knows. */
export type ChoiceRequest = ChoiceInput extends infer C
  ? C extends unknown
    ? Omit<C, "projectId">
    : never
  : never;

/** What the press sends, by the action that takes it. */
export type KeepRequest =
  | { to: "positioning"; choice: ChoiceRequest }
  | { to: "foundation"; entry: EntryRequest }
  | { to: "logo"; draftId: string };

/** The request that keeps the node's answer as it is; null where the view offers no `keep`. */
export function keepRequestOf(view: BusinessView, id: RunNodeId): KeepRequest | null {
  if (id === "positioning") {
    const { statement, controls } = view.positioning;
    if (statement === null || !controls.includes("keep")) return null;
    const { text, from } = statement;
    return {
      to: "positioning",
      choice:
        from === null
          ? { kind: "written", statement: text }
          : { kind: "edited", ...from, statement: text },
    };
  }
  const node = view.foundation.find((one) => one.id === id);
  if (node === undefined || !(node.controls as readonly string[]).includes("keep")) return null;
  if (node.id === "identity-frame" && node.axes !== null) {
    const { axes: given, person, never } = node;
    const axes = Object.fromEntries(
      PERSONALITY_AXES.map((axis) => [axis, given.find((one) => one.axis === axis)?.value]),
    ) as Record<(typeof PERSONALITY_AXES)[number], AxisValue>; // the view holds all five
    return {
      to: "foundation",
      entry: {
        node: node.id,
        kind: "given",
        payload: {
          axes,
          ...(person === null ? {} : { person }),
          ...(never === null ? {} : { never }),
        },
      },
    };
  }
  if (node.id === "core-idea" && node.statement !== null) {
    const { statement, remember } = node;
    return {
      to: "foundation",
      entry: {
        node: node.id,
        kind: "written",
        payload: { statement: statement.text, ...(remember === null ? {} : { remember }) },
      },
    };
  }
  if (node.id === "color" && node.carried?.hex != null && node.carried.draft !== null) {
    const { hex, draft } = node.carried;
    return { to: "foundation", entry: { node: node.id, kind: "own", payload: { hex, draft } } };
  }
  if (node.id === "logo-mark" && node.pick !== null) {
    return { to: "logo", draftId: node.pick.draftId };
  }
  return null;
}
