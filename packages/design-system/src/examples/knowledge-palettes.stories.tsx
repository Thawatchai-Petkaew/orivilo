/// <reference types="vite/client" />
import {
  COLOR_DECISIONS,
  COLOR_KNOWLEDGE,
  contrastRatio,
  PALETTE_CHECK_IDS,
  PALETTE_PAIRS,
  PALETTE_ROLES,
} from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { holdsPage2, PUBLIC_BUILD_SETTING } from "../../.storybook/public-build.ts";
import { LOCALE_TAGS, type Locale } from "../i18n/locale";
import { fill, messagesFor } from "../i18n/messages/index";
import { cssColorToHex, expectNoGlyphClip, resolvedColor } from "../testing/visual-asserts";
import { expectFitsAt360, textOf } from "./business-story-helpers";
import {
  demonstrationPalette,
  oriviloPalette,
  curatedPalette,
  picksOf,
} from "./knowledge-palettes.data";
import { expectHaloClearOfInk } from "./knowledge-halo";
import { ENTRIES_STORY_ID, entryAddress, entryArg } from "./knowledge-links";
import { KnowledgePalettes } from "./knowledge-palettes";

/**
 * Whether this build holds page 2 (`knowledge-pages-public-1`): the public Storybook sets
 * `STORYBOOK_PUBLIC_BUILD=1` and leaves pages 2 and 3 out, the local Storybook and the test run do not.
 */
const PAGE_2_HELD = holdsPage2(import.meta.env[PUBLIC_BUILD_SETTING] as string | undefined);

/**
 * The palette page (ORV-317 page 1). Every value on it is read from the colour node's engine when
 * the story renders, so each play compares what the page shows with what the engine gives, never
 * with a number typed here. One page and one palette's detail per story, and at most one palette
 * pick per play (`palette-page-timing-1`); the unit test covers all 18 palettes.
 */
const meta = {
  title: "Examples/Knowledge: Colour palettes",
  component: KnowledgePalettes,
  args: { link: PAGE_2_HELD ? entryAddress : undefined },
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Every palette the colour node can produce, from the engine's code. The sets are curated and chosen by fixed rules: no AI made these values, and none of them is a colour recommendation for any brand. Each role shows its light and dark value, the contract pairs show their measured ratios, the seven checks show their results, and each value shows its reason. ORIVILO's worked example uses a stand-in competitor lineup, and the owner's chosen violet is named beside the rules' result without replacing it. The last section is a demonstration with a test rule the product never uses: the node hides that palette and names the check that failed.",
      },
    },
  },
} satisfies Meta<typeof KnowledgePalettes>;

export default meta;
type Story = StoryObj<typeof meta>;

// ----- helpers -----

const roleRow = (root: ParentNode, path: string) =>
  root.querySelector<HTMLElement>(`[data-role="${path}"]`) as HTMLElement;
const hexTexts = (row: HTMLElement) =>
  [...row.querySelectorAll<HTMLElement>("[data-swatch] + span")].map(textOf);
const part = (root: ParentNode, selector: string) =>
  root.querySelector<HTMLElement>(selector) as HTMLElement;

/** The signature colours as one line, the way the page joins them. */
const signatureNames = (locale: Locale) => {
  const m = messagesFor(locale);
  return new Intl.ListFormat(LOCALE_TAGS[locale], {
    type: "unit",
    style: locale === "th" ? "narrow" : "short",
  }).format(COLOR_DECISIONS.signature.map((value) => m.business.color.family[value]));
};

/**
 * Row 19: in a build that holds page 2 each knowledge id of a reason is a link to its entry there,
 * opened in the top window; in the public build, which holds none, the ids are text with no link.
 */
async function expectIdLinks(content: HTMLElement, ids: readonly string[]) {
  const links = [...content.querySelectorAll("a")];
  if (!PAGE_2_HELD) {
    await expect(links).toHaveLength(0);
    return;
  }
  await expect(links.map(textOf)).toEqual(ids);
  for (const link of links) {
    await expect(link).toHaveAttribute("href", entryAddress(textOf(link)));
    await expect(link).toHaveAttribute("target", "_top");
  }
}

/** The box of a node's first line of text, as the browser lays it out. */
const firstLine = (el: Element): DOMRect => {
  const range = document.createRange();
  range.selectNodeContents(el);
  return range.getClientRects()[0] as DOMRect;
};

/**
 * Design E9 and E13: a knowledge id that is a link stands on its label's line, 0 px between the two
 * first lines, when it sits beside the label; and `under` px lie between the id's line box (its
 * border box less its padding) and the label line above it when it stands under it: 12 under a
 * term (a line that can hold Thai), 8 under a role path (an id line).
 */
function expectIdOnItsLabel(label: Element, link: Element, under: 8 | 12) {
  const a = firstLine(label);
  const b = firstLine(link);
  if (b.left > a.right) {
    expect(Math.abs(b.bottom - a.bottom)).toBeLessThanOrEqual(0.5);
  } else {
    const box = link.getBoundingClientRect();
    const lineTop = box.top + parseFloat(getComputedStyle(link).paddingTop);
    expect(Math.abs(lineTop - label.getBoundingClientRect().bottom - under)).toBeLessThanOrEqual(
      0.5,
    );
  }
}

/**
 * Design E9 (the ink rule) and E13 (c, d) on an opened reason: each id link of its "Because" list
 * keeps the halo 2 px clear of the glyph ink of the line under it (its statement, a line that can
 * hold Thai) and of the line over it (the statement of the item before, else the term when the id
 * stands under it, else the last rule id of the list above, an id line), and each item's rows lie
 * 12 px apart with 24 px between the items.
 */
async function expectReasonHalos(content: HTMLElement, place: string) {
  const term = [...content.querySelectorAll("dt")].find((dt) =>
    dt.nextElementSibling?.querySelector("li > a"),
  );
  const list = term?.nextElementSibling?.querySelector("ul") as HTMLElement;
  const items = [...list.children] as HTMLElement[];
  await expect(items.length).toBeGreaterThan(0);
  await expect(getComputedStyle(list).rowGap).toBe("24px");
  const ruleIds = (term?.previousElementSibling as HTMLElement).querySelector("ul")
    ?.lastElementChild as HTMLElement | null;
  for (const [i, item] of items.entries()) {
    const link = item.querySelector("a") as HTMLElement;
    const statement = item.lastElementChild as HTMLElement;
    await expect(getComputedStyle(item).rowGap).toBe("12px");
    const stands =
      link.getBoundingClientRect().top >= (term as HTMLElement).getBoundingClientRect().bottom;
    const before = i > 0 ? (items[i - 1]?.lastElementChild as HTMLElement) : undefined;
    const over =
      before !== undefined
        ? { line: before, holds: "thai" as const }
        : stands
          ? { line: term as HTMLElement, holds: "thai" as const }
          : ruleIds === null
            ? undefined
            : { line: ruleIds, holds: "id" as const };
    await expectHaloClearOfInk(
      link,
      { ...(over ? { over } : {}), under: { line: statement, holds: "thai" } },
      `${place}, id ${i + 1} of ${items.length}`,
    );
  }
}

/** One role opened by its trigger: the `dl` of its reasons. */
async function openRole(canvasElement: HTMLElement, path: string) {
  const row = roleRow(canvasElement, path);
  const trigger = within(row).getByRole("button", { name: path });
  await userEvent.click(trigger);
  await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "true"));
  return row.querySelector("dl") as HTMLElement;
}

/** What both languages show on first render: the title, the note, the limits and ORIVILO's palette. */
async function expectFirstView(canvasElement: HTMLElement, locale: Locale) {
  const m = messagesFor(locale);
  const t = m.knowledgePalettes;
  const canvas = within(canvasElement);
  const result = oriviloPalette();
  await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent(t.title);
  await expect(canvasElement).toHaveTextContent(t.note);
  await expect(part(canvasElement, "[data-limits]")).toHaveTextContent(
    fill(t.limits, { count: COLOR_DECISIONS.signature.length, names: signatureNames(locale) }),
  );
  // ORIVILO is chosen first: its switch is on, and the badge is the first thing in the summary.
  const summary = part(canvasElement, "[data-summary]");
  await expect(canvas.getByRole("switch", { name: t.orivilo })).toBeChecked();
  await expect(summary.firstElementChild?.firstElementChild).toHaveTextContent(
    result.status === "resolved" ? t.shown : t.notShown,
  );
  const signature = result.evaluation.decisions.signature?.value ?? "";
  await expect(part(canvasElement, "[data-orivilo-note]")).toHaveTextContent(
    fill(t.oriviloNote, { signature: m.business.color.family[signature as "lime"] }),
  );
  // Every role, in the order of the engine's list; the first and the last by their values.
  await expect(canvasElement.querySelectorAll("[data-role]")).toHaveLength(PALETTE_ROLES.length);
  const first = PALETTE_ROLES[0] ?? "";
  const last = PALETTE_ROLES[PALETTE_ROLES.length - 1] ?? "";
  await expect(canvasElement.querySelector("[data-role]")).toBe(roleRow(canvasElement, first));
  const rows = canvasElement.querySelectorAll("[data-role]");
  await expect(rows[rows.length - 1]).toBe(roleRow(canvasElement, last));
  for (const path of [first, last]) {
    const role = result.roles[path];
    await expect(hexTexts(roleRow(canvasElement, path))).toEqual([role?.light, role?.dark]);
  }
  // The contract list holds every key the node leaves at the contract value.
  await expect(part(canvasElement, "[data-contract]").children).toHaveLength(
    Object.keys(result.contractRoles).length,
  );
  // The demonstration closes the page and sits apart from the palettes.
  await expect(canvasElement.querySelector("[data-demo]")?.parentElement?.lastElementChild).toBe(
    part(canvasElement, "[data-demo]"),
  );
  return { canvas, result, t };
}

// ----- stories -----

/** ORIVILO's palette, first, in English: the status, its three decisions and every role in light and dark. */
export const Default: Story = {
  globals: { locale: "en" },
  play: async ({ canvasElement }) => {
    const { canvas, result, t } = await expectFirstView(canvasElement, "en");
    // A swatch is named by its role, its mode and its hex, and draws the engine's hex.
    const role = result.roles["action.primary"];
    const swatch = canvas.getByRole("img", {
      name: fill(t.swatchLight, { role: "action.primary", hex: role?.light ?? "" }),
    });
    await expect(cssColorToHex(getComputedStyle(swatch).backgroundColor)).toBe(
      role?.light.toLowerCase(),
    );
    const dark = canvas.getByRole("img", {
      name: fill(t.swatchDark, { role: "action.primary", hex: role?.dark ?? "" }),
    });
    await expect(cssColorToHex(getComputedStyle(dark).backgroundColor)).toBe(
      role?.dark.toLowerCase(),
    );
    // On a wide stage the choice and the summary start on one line (the same grid row).
    const choice = part(canvasElement, "[data-choice]").getBoundingClientRect();
    const summary = part(canvasElement, "[data-summary]").getBoundingClientRect();
    await expect(Math.abs(choice.top - summary.top)).toBeLessThanOrEqual(1);
  },
};

/** The same page in Thai: Latin paths and hexes stay as they are. */
export const InThai: Story = {
  globals: { locale: "th" },
  play: async ({ canvasElement }) => {
    await expectFirstView(canvasElement, "th");
    // Design E9: with a reason opened, each id link keeps its halo clear of the Thai marks around it.
    if (PAGE_2_HELD)
      await expectReasonHalos(await openRole(canvasElement, "action.primary"), "Thai reasons");
  },
};

/** One pick with the keyboard: the page shows the picked palette, and ORIVILO's switch turns off. */
export const ChoosePalette: Story = {
  globals: { locale: "en" },
  play: async ({ canvasElement }) => {
    const m = messagesFor("en");
    const t = m.knowledgePalettes;
    const canvas = within(canvasElement);
    const start = picksOf(oriviloPalette());
    const next = COLOR_DECISIONS.signature.find((value) => value !== start.signature) ?? "";
    await userEvent.tab();
    await expect(canvas.getByRole("switch", { name: t.orivilo })).toHaveFocus();
    await userEvent.tab();
    const checked = canvas.getByRole("radio", {
      name: m.business.color.family[start.signature as "lime"],
    });
    await expect(checked).toHaveFocus();
    const target = canvas.getByRole("radio", { name: m.business.color.family[next as "lime"] });
    // The key is held until focus has moved, as a finger would hold it.
    await userEvent.keyboard("{ArrowDown>}");
    await waitFor(() => expect(target).toHaveFocus());
    await userEvent.keyboard("{/ArrowDown}");
    await waitFor(() => expect(target).toBeChecked());
    await expect(canvas.getByRole("switch", { name: t.orivilo })).not.toBeChecked();
    const shown = curatedPalette({ ...start, signature: next });
    const summary = part(canvasElement, "[data-summary]");
    await expect(summary).toHaveTextContent(shown.status === "resolved" ? t.shown : t.notShown);
    await expect(summary).toHaveTextContent(m.business.color.family[next as "lime"]);
    await expect(canvasElement.querySelector("[data-orivilo-note]")).toBeNull();
    await expect(hexTexts(roleRow(canvasElement, "brand.signature"))).toEqual([
      shown.roles["brand.signature"]?.light,
      shown.roles["brand.signature"]?.dark,
    ]);
  },
};

/** The pairs, grouped by floor: each group has its heading once, and each ratio is the engine's. */
export const Pairs: Story = {
  globals: { locale: "en" },
  play: async ({ canvasElement }) => {
    const t = messagesFor("en").knowledgePalettes;
    const canvas = within(canvasElement);
    const result = oriviloPalette();
    await userEvent.click(canvas.getByRole("tab", { name: new RegExp(t.tabPairs) }));
    const panel = await waitFor(() => {
      const found = canvasElement.querySelectorAll("[data-floor]");
      expect(found.length).toBeGreaterThan(0);
      return found;
    });
    const floors = [...new Set(PALETTE_PAIRS.map((pair) => pair.floor))];
    await expect(panel).toHaveLength(floors.length);
    await expect(
      [...panel].map((group) => textOf(group.querySelector("h2") as HTMLElement)),
    ).toEqual(floors.map((floor) => fill(t.floor, { floor, base: 1 })));
    await expect(canvasElement.querySelectorAll("[data-floor] tbody tr")).toHaveLength(
      PALETTE_PAIRS.length,
    );
    const pair = PALETTE_PAIRS.find(
      (entry) => entry.fg === "text.secondary" && entry.bg === "surface.canvas",
    );
    const fg = result.roles["text.secondary"];
    const bg = result.roles["surface.canvas"];
    const row = [
      ...canvasElement.querySelectorAll<HTMLTableRowElement>("[data-floor] tbody tr"),
    ].find((tr) => {
      const names = [...tr.querySelectorAll("span")].map(textOf);
      return names.includes("text.secondary") && names.includes("surface.canvas");
    }) as HTMLElement;
    const ratios = [...row.querySelectorAll<HTMLElement>("[data-ratio]")].map(textOf);
    const expected = (mode: "light" | "dark") =>
      fill(t.ratio, {
        ratio: contrastRatio(
          (fg?.[mode] ?? "").replace("#", ""),
          (bg?.[mode] ?? "").replace("#", ""),
        ),
        base: 1,
      });
    await expect(pair).toBeDefined();
    await expect(ratios).toEqual([expected("light"), expected("dark")]);
    await expect(row).toHaveTextContent(t.passes);
  },
};

/** The seven checks in the engine's order, each with its result word and its count. */
export const Checks: Story = {
  globals: { locale: "en" },
  play: async ({ canvasElement }) => {
    const t = messagesFor("en").knowledgePalettes;
    const canvas = within(canvasElement);
    const result = oriviloPalette();
    await userEvent.click(canvas.getByRole("tab", { name: new RegExp(t.tabChecks) }));
    const rows = await waitFor(() => {
      const found = canvasElement.querySelectorAll<HTMLElement>("[data-check]");
      expect(found.length).toBeGreaterThan(0);
      return [...found];
    });
    await expect(rows.map((row) => row.dataset["check"])).toEqual([...PALETTE_CHECK_IDS]);
    for (const row of rows) {
      const id = row.dataset["check"] as (typeof PALETTE_CHECK_IDS)[number];
      const check = result.checks.find((entry) => entry.id === id);
      await expect(row).toHaveTextContent(t.check[id].name);
      await expect(row).toHaveTextContent(fill(t.check[id].count, { count: check?.judged ?? -1 }));
      await expect(row).toHaveTextContent(check?.result === "pass" ? t.passes : t.fails);
      await expect(row).toHaveTextContent(t.noFailures);
    }
  },
};

/** One role opened: who decided it, its rule ids and each knowledge entry's statement. */
export const Reasons: Story = {
  globals: { locale: "en" },
  play: async ({ canvasElement }) => {
    const m = messagesFor("en");
    const t = m.knowledgePalettes;
    const role = oriviloPalette().roles["action.primary"];
    const row = roleRow(canvasElement, "action.primary");
    const trigger = within(row).getByRole("button", { name: "action.primary" });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(trigger);
    await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "true"));
    const content = row.querySelector("dl") as HTMLElement;
    await expect(content).toHaveTextContent(t.decidedBy);
    await expect(content).toHaveTextContent(t.rules);
    await expect(content).toHaveTextContent(t.because);
    for (const rule of role?.rules ?? []) await expect(content).toHaveTextContent(rule);
    await expect(role?.because).toContain("color.action-is-functional");
    for (const id of role?.because ?? []) await expect(content).toHaveTextContent(id);
    await expectIdLinks(content, role?.because ?? []);
    if (PAGE_2_HELD) {
      const because = [...content.querySelectorAll("dt")].find((dt) => textOf(dt) === t.because);
      const first = (because?.nextElementSibling as HTMLElement).querySelector("a") as HTMLElement;
      expectIdOnItsLabel(because as HTMLElement, first, 12);
      // The statement stands 12 px under the id's line box, and the next item 24 px under that one.
      const items = [...(first.closest("ul") as HTMLElement).children] as HTMLElement[];
      const line = (el: Element) => {
        const box = el.getBoundingClientRect();
        return box.bottom - parseFloat(getComputedStyle(el).paddingBottom);
      };
      await expect(items.length).toBeGreaterThan(1);
      await expect(items[0]?.lastElementChild?.getBoundingClientRect().top).toBeCloseTo(
        line(first) + 12,
        0,
      );
      await expect(
        (items[1] as HTMLElement).getBoundingClientRect().top -
          (items[0] as HTMLElement).getBoundingClientRect().bottom,
      ).toBeCloseTo(24, 0);
      await expectReasonHalos(content, "role reasons");
      // The contract list: each id stands on the role path's line beside it (the page is wide here).
      const row = part(canvasElement, "[data-contract] li");
      expectIdOnItsLabel(row.children[0] as HTMLElement, row.querySelector("a") as HTMLElement, 8);
      await expect(
        content.querySelector(`a[href$="args=entry:${entryArg("color.action-is-functional")}"]`),
      ).toHaveAttribute(
        "href",
        `./?path=/story/${ENTRIES_STORY_ID}&args=entry:color_action-is-functional`,
      );
    }
    // A decision's own reasons are linked the same way.
    const decision = oriviloPalette().evaluation.decisions["signature"];
    const summary = part(canvasElement, '[data-decision="signature"]');
    await userEvent.click(within(summary).getByRole("button"));
    await waitFor(() => expect(summary.querySelector("dl")).not.toBeNull());
    await expectIdLinks(summary.querySelector("dl") as HTMLElement, decision?.because ?? []);
    if (PAGE_2_HELD)
      await expectReasonHalos(summary.querySelector("dl") as HTMLElement, "decision reasons");
    const entry = COLOR_KNOWLEDGE.find((e) => e.id === "color.action-is-functional");
    await expect(textOf(content)).toContain(entry?.statement.en);
  },
};

/** The demonstration: a test rule the product never uses; the node hides the palette, so no value and no swatch. */
export const FailedCheck: Story = {
  globals: { locale: "en" },
  play: async ({ canvasElement }) => {
    const t = messagesFor("en").knowledgePalettes;
    const demo = part(canvasElement, "[data-demo]");
    const result = demonstrationPalette();
    await expect(demo.querySelectorAll("[data-swatch]")).toHaveLength(0);
    await expect(within(demo).queryAllByRole("img")).toHaveLength(0);
    await expect(textOf(demo)).not.toMatch(/#[0-9a-f]{6}/i);
    await expect(demo).toHaveTextContent(t.demoTitle);
    await expect(demo).toHaveTextContent(t.demoBadge);
    await expect(demo).toHaveTextContent(t.notShown);
    await expect(part(demo, "[data-failed-check]")).toHaveTextContent(result.failedChecks[0] ?? "");
    await expect(demo).toHaveTextContent(t.check.E1.name);
  },
};

/** The dark stage: the page's own grounds follow it, and a swatch keeps the engine's value. */
export const Dark: Story = {
  globals: { locale: "en", mode: "dark" },
  play: async ({ canvasElement }) => {
    const role = oriviloPalette().roles["brand.signature"];
    const swatch = roleRow(canvasElement, "brand.signature").querySelector("[data-swatch]");
    await expect(cssColorToHex(getComputedStyle(swatch as Element).backgroundColor)).toBe(
      role?.light.toLowerCase(),
    );
    const summary = part(canvasElement, "[data-summary]");
    await expect(getComputedStyle(summary).backgroundColor).toBe(
      resolvedColor(summary, "--ds-surface-card"),
    );
  },
};

/** The page at the width a 360 px screen leaves it (360 less the stage's 16 px on each side), in Thai. */
export const Narrow: Story = {
  globals: { locale: "th" },
  decorators: [
    (Story) => (
      <div data-narrow className="w-[328px] max-w-full overflow-hidden">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    await expectFitsAt360(canvasElement);
    const frame = part(canvasElement, "[data-narrow]");
    if (PAGE_2_HELD) {
      // Below 48rem the role path stands above its id, 8 px between the two lines (design E13 a).
      const row = part(canvasElement, "[data-contract] li");
      const id = row.querySelector("a") as HTMLElement;
      expectIdOnItsLabel(row.children[0] as HTMLElement, id, 8);
      await expectHaloClearOfInk(
        id,
        { over: { line: row.children[0] as HTMLElement, holds: "id" } },
        "contract id under its role path",
      );
      // An opened reason: the id stands under "Because" here, 12 px under the term.
      const content = await openRole(canvasElement, "action.primary");
      const because = [...content.querySelectorAll("dt")].find((dt) =>
        dt.nextElementSibling?.querySelector("li > a"),
      ) as HTMLElement;
      expectIdOnItsLabel(because, content.querySelector("li > a") as HTMLElement, 12);
      await expectReasonHalos(content, "narrow reasons");
    }
    await expect(part(canvasElement, "[data-choice]").getBoundingClientRect().bottom).toBeLessThan(
      part(canvasElement, "[data-summary]").getBoundingClientRect().top,
    );
    // The line most likely to clip: the background's value, and the demonstration's heading.
    expectNoGlyphClip(part(canvasElement, '[data-decision="canvas"]'), frame);
    expectNoGlyphClip(part(canvasElement, "[data-demo] h2"), frame);
  },
};
