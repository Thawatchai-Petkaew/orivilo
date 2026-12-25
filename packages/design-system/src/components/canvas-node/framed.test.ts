/** The closed lists of the framed node (ORV-380): which picture each name takes. */
import type { ComponentType } from "react";
import { describe, expect, it } from "vitest";
import { GLYPHS, MADE_BY } from "./FramedNode";
import { MARKS } from "./NodeStateMark";

const named = (icons: Record<string, ComponentType<never>>) =>
  Object.fromEntries(Object.entries(icons).map(([key, Icon]) => [key, Icon.displayName]));

describe("the framed node's pictures", () => {
  it("has one picture for each of the seventeen kinds", () => {
    expect(named(GLYPHS as Record<string, ComponentType<never>>)).toEqual({
      flag: "FlagIcon",
      compass: "DirectionIcon",
      gem: "GemIcon",
      users: "UsersIcon",
      target: "TargetIcon",
      smile: "SmileIcon",
      network: "NetworkIcon",
      lightbulb: "LightbulbIcon",
      tag: "TagIcon",
      droplet: "DropletIcon",
      type: "TypeIcon",
      shapes: "ArtifactIcon",
      hexagon: "HexagonIcon",
      quote: "QuoteIcon",
      grid: "GridIcon",
      devices: "DevicesIcon",
      book: "ReadStepIcon",
    });
  });

  it("marks each of the seven states with its own shape and tone", () => {
    expect(
      Object.fromEntries(
        Object.entries(MARKS).map(([state, { tone, Mark }]) => [state, [Mark.displayName, tone]]),
      ),
    ).toEqual({
      empty: ["FillEmptyIcon", "neutral"],
      drafting: ["SpinnerIcon", "neutral"],
      waiting: ["DraftStepIcon", "neutral"],
      done: ["CheckIcon", "success"],
      changed: ["StaleIcon", "warning"],
      failed: ["WarningIcon", "danger"],
      locked: ["LockIcon", "neutral"],
    });
  });

  it("says who made it with a person, a ruler or the sparkle", () => {
    expect(named(MADE_BY as Record<string, ComponentType<never>>)).toEqual({
      answers: "PersonIcon",
      person: "PersonIcon",
      rules: "RulerIcon",
      ai: "GenerateStepIcon",
    });
  });
});
