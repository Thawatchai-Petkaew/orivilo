/**
 * The texts from other nodes that an AI job may read beside its own values (ORV-364 tech notes
 * section 3, L7): one shape in the data block and in the stored frame, for `logo-image` and
 * `color-draft`. Nothing in the app fills it yet. Pure.
 */

import { z } from "zod";
import { FOUNDATION_NODES } from "./foundation-marks";
import { BUSINESS_NODES } from "./place";

export const LINKED_TEXT_MAX = 300;
export const LINKED_TEXTS_MAX = 3;

type LinkedTextNode = Exclude<
  (typeof BUSINESS_NODES)[number] | (typeof FOUNDATION_NODES)[number],
  "competitive-frame"
>;

/** Every node but `competitive-frame`, whose answers name other brands. */
export const LINKED_TEXT_NODES = [...BUSINESS_NODES, ...FOUNDATION_NODES].filter(
  (node): node is LinkedTextNode => node !== "competitive-frame",
);

export const linkedTextsSchema = z
  .array(
    z
      .object({
        from: z.enum(LINKED_TEXT_NODES as [LinkedTextNode, ...LinkedTextNode[]]),
        text: z.string().min(1).max(LINKED_TEXT_MAX),
      })
      .strict(),
  )
  .min(1)
  .max(LINKED_TEXTS_MAX)
  .refine((texts) => new Set(texts.map((t) => t.from)).size === texts.length, "No node twice.");

export type LinkedText = z.infer<typeof linkedTextsSchema>[number];
