import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { commandById, isApplePlatform, shortcutsOf } from "../../commands/index";
import { Button } from "../button/Button";
import { fixtures } from "../fixtures";
import { expectGround, expectNoGlyphClip, rimOf } from "../../testing/visual-asserts";
import { Matrix } from "../matrix";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./DropdownMenu";

const label = (id: Parameters<typeof commandById>[0]) => commandById(id).label.th;
const key = (id: Parameters<typeof commandById>[0]) => shortcutsOf(id)[0];

/** The node's more menu: registry commands with their shortcuts, the destructive item last. */
function NodeMenu({
  onSelect = () => undefined,
  open,
  modal = true,
  pinned = false,
}: {
  onSelect?: (id: string) => void;
  open?: boolean | undefined;
  modal?: boolean | undefined;
  /** Keep the menu under its trigger instead of flipping or shifting to fit the viewport (matrix cells). */
  pinned?: boolean | undefined;
}) {
  return (
    <DropdownMenu open={open} modal={modal}>
      <DropdownMenuTrigger>
        <Button variant="secondary" size="sm">
          เพิ่มเติม
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        aria-label="เมนูของ node"
        avoidCollisions={!pinned}
        style={pinned ? { maxHeight: "none" } : undefined}
      >
        <DropdownMenuLabel>{fixtures.mixed}</DropdownMenuLabel>
        <DropdownMenuItem
          shortcut={key("selection.duplicate")}
          onSelect={() => onSelect("selection.duplicate")}
        >
          {label("selection.duplicate")}
        </DropdownMenuItem>
        <DropdownMenuItem shortcut={key("node.rename")} onSelect={() => onSelect("node.rename")}>
          {label("node.rename")}
        </DropdownMenuItem>
        <DropdownMenuItem shortcut={key("selection.lock")} disabled>
          {label("selection.lock")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          destructive
          shortcut={key("selection.delete")}
          onSelect={() => onSelect("selection.delete")}
        >
          {label("selection.delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const meta = {
  title: "Base/Dropdown menu",
  component: NodeMenu,
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component:
          "A list of actions behind one trigger (E4-3). Radix gives arrow keys, typeahead, Escape and focus return; items share the ds-menu recipe with Select; shortcuts render with Kbd from the command registry; the destructive item uses feedback.danger and sits last.",
      },
    },
  },
  args: { onSelect: fn() },
} satisfies Meta<typeof NodeMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

const body = () => within(document.body);

/** Each open menu sits inside its own matrix cell, so no menu covers a neighbour (ORV-80). */
async function expectMenusInTheirCells() {
  await waitFor(() => expect(body().getAllByRole("menu")).toHaveLength(6));
  const cells = Array.from(document.querySelectorAll("[data-matrix-cell]"));
  const menus = body().getAllByRole("menu");
  for (const menu of menus) {
    const trigger = document.getElementById(menu.getAttribute("aria-labelledby") ?? "");
    const cell = trigger?.closest("[data-matrix-cell]");
    await expect(cell).toBeTruthy();
    const m = menu.getBoundingClientRect();
    const c = (cell as Element).getBoundingClientRect();
    await expect(m.top).toBeGreaterThanOrEqual(c.top);
    await expect(m.bottom).toBeLessThanOrEqual(c.bottom);
    await expect(m.left).toBeGreaterThanOrEqual(c.left);
    await expect(m.right).toBeLessThanOrEqual(c.right);
    // Row 14: the open menu is solid on its own ground and draws the `float` rim, in every set and
    // both modes; the five overlay edges are gone, so the line is the rim and not a grey ring.
    expectGround(menu, "--cmp-menu-bg");
    await expect(rimOf(menu), "the open menu draws a rim").not.toBeNull();
  }
  await expect(cells).toHaveLength(6);
}

/** Closed: only the trigger is in the page; nothing claims a menu (catalog state closed). */
export const Closed: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("button", { name: "เพิ่มเติม" })).toBeVisible();
    await expect(body().queryByRole("menu")).toBeNull();
  },
};

/** Open: four items in registry order with key caps, the disabled one keeps its shortcut, delete last and in the danger colour (AC 3). */
export const Open: Story = {
  // G2: this story ends with the layer open, and the a11y scan runs on the open page. Radix hides
  // the rest of a modal menu with `aria-hidden`, not `inert`, so the trigger it hides is still
  // focusable (focus is trapped in the layer): the one rule is off here and nowhere else.
  parameters: { a11y: { config: { rules: [{ id: "aria-hidden-focus", enabled: false }] } } },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "เพิ่มเติม" }));
    // Radix names the menu by its trigger (aria-labelledby wins over the content's aria-label).
    const menu = await body().findByRole("menu", { name: "เพิ่มเติม" });
    const items = within(menu).getAllByRole("menuitem");
    await expect(
      items.map((i) => i.textContent?.replace(/Ctrl|Cmd|Shift|Delete/g, "").trim()),
    ).toEqual([
      `${label("selection.duplicate")}D`,
      `${label("node.rename")}F2`,
      `${label("selection.lock")}L`,
      `${label("selection.delete")}`,
    ]);
    await expect(items[2]).toHaveAttribute("data-disabled");
    await expect(
      Array.from((items[2] as HTMLElement).querySelectorAll(".ds-kbd"), (k) => k.textContent),
    ).toEqual([isApplePlatform() ? "Cmd" : "Ctrl", "Shift", "L"]);
    const last = items[3] as HTMLElement;
    await expect(last).toHaveAttribute("data-destructive");
    await expect(getComputedStyle(last).color).not.toBe(
      getComputedStyle(items[0] as HTMLElement).color,
    );
    // G2: the story ends with the layer open; the close moved to the two stories below.
    await expect(menu).toBeVisible();
  },
};

/** Choosing an item runs its command and closes the menu (AC 3). */
export const ChoosesAnItem: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "เพิ่มเติม" }));
    const menu = await body().findByRole("menu", { name: "เพิ่มเติม" });
    await userEvent.click(within(menu).getAllByRole("menuitem")[0] as HTMLElement);
    await expect(args.onSelect).toHaveBeenCalledWith("selection.duplicate");
    await waitFor(() => expect(body().queryByRole("menu")).toBeNull());
  },
};

/** Escape closes the menu and the story finds the layer gone, focus back on the trigger (G2). */
export const ClosesOnEscape: Story = {
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "เพิ่มเติม" });
    await userEvent.click(trigger);
    await body().findByRole("menu", { name: "เพิ่มเติม" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(body().queryByRole("menu")).toBeNull());
    await expect(trigger).toHaveFocus();
  },
};

/** Keyboard: arrows move, typeahead picks, Enter runs, Escape closes and returns focus to the trigger (AC 3). */
export const Keyboard: Story = {
  play: async ({ canvasElement, args }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "เพิ่มเติม" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const menu = await body().findByRole("menu");
    await userEvent.keyboard("{ArrowDown}");
    await expect(within(menu).getByRole("menuitem", { name: /เปลี่ยนชื่อ/ })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(body().queryByRole("menu")).toBeNull());
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await body().findByRole("menu");
    await userEvent.keyboard("{End}");
    await userEvent.keyboard("{Enter}");
    await expect(args.onSelect).toHaveBeenCalledWith("selection.delete");
  },
};

/** The open menu under every profile in both modes; non-modal so six can stay open at once. */
export const RecipesAndModes: Story = {
  parameters: { layout: "padded" },
  render: (args) => (
    <Matrix>
      <div className="min-h-80">
        <NodeMenu {...args} open modal={false} pinned />
      </div>
    </Matrix>
  ),
  play: expectMenusInTheirCells,
};

/** The board's view menu: on/off options that keep the menu open, and one sort order (ORV-78). */
function ViewMenu({
  open,
  modal = true,
  pinned = false,
}: {
  open?: boolean | undefined;
  modal?: boolean | undefined;
  /** Keep the menu under its trigger instead of flipping or shifting to fit the viewport (matrix cells). */
  pinned?: boolean | undefined;
}) {
  const [grid, setGrid] = useState(true);
  const [minimap, setMinimap] = useState(false);
  const [sort, setSort] = useState("updated");
  return (
    <DropdownMenu open={open} modal={modal}>
      <DropdownMenuTrigger>
        <Button variant="secondary" size="sm">
          มุมมอง
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        avoidCollisions={!pinned}
        style={pinned ? { maxHeight: "none" } : undefined}
      >
        <DropdownMenuLabel>แสดง</DropdownMenuLabel>
        <DropdownMenuCheckboxItem checked={grid} onCheckedChange={setGrid}>
          เส้นตาราง
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem checked={minimap} onCheckedChange={setMinimap}>
          แผนที่ย่อ
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem checked={false} disabled>
          ไม้บรรทัด
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem checked disabled>
          จุดยึด
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>เรียงตาม</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={sort} onValueChange={setSort}>
          <DropdownMenuRadioItem value="updated">แก้ไขล่าสุด</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="name">ชื่อ</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="created">วันที่สร้าง</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem shortcut={key("selection.duplicate")}>
          {label("selection.duplicate")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Checkbox items toggle and keep the menu open; a radio choice closes it; checked shows a glyph
 * and the selected fill; checked and unchecked labels line up; a disabled item does not toggle (AC 1 to 5).
 */
export const Checkable: Story = {
  render: () => <ViewMenu />,
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "มุมมอง" });
    await userEvent.click(trigger);
    const menu = await waitFor(() => body().getByRole("menu", { name: "มุมมอง" }));
    const grid = within(menu).getByRole("menuitemcheckbox", { name: "เส้นตาราง" });
    const minimap = within(menu).getByRole("menuitemcheckbox", { name: "แผนที่ย่อ" });
    const bg = (el: HTMLElement) => getComputedStyle(el).backgroundColor;
    const ink = (el: HTMLElement) => getComputedStyle(el).color;
    // AC 1: checked is a glyph plus the selected fill; unchecked has neither.
    await expect(grid).toHaveAttribute("aria-checked", "true");
    await expect(grid.querySelector("svg")).not.toBeNull();
    await expect(minimap).toHaveAttribute("aria-checked", "false");
    await expect(minimap.querySelector("svg")).toBeNull();
    // AC 3: the glyph column stays when unchecked, so checked and unchecked labels line up.
    const left = (el: HTMLElement) =>
      (
        el.querySelector(":scope > .ds-menu__indicator + span") as HTMLElement
      ).getBoundingClientRect().left;
    await expect(left(minimap)).toBe(left(grid));
    // AC 1: a click toggles and the menu stays open; the fill follows the state.
    await userEvent.click(minimap);
    await expect(minimap).toHaveAttribute("aria-checked", "true");
    await expect(body().getByRole("menu")).toBeInTheDocument();
    // Highlighted by the pointer and checked shows the focus line, so it reads apart from checked.
    await userEvent.hover(minimap);
    await waitFor(() => expect(minimap).toHaveAttribute("data-highlighted"));
    // The line sits inside the selected fill (offset -1px), not the global focus line outside the box,
    // so it shows for a pointer too, where :focus-visible does not apply.
    await expect(getComputedStyle(minimap).outlineStyle).toBe("solid");
    await expect(getComputedStyle(minimap).outlineOffset).toBe("-1px");
    await expect(getComputedStyle(grid).outlineOffset).not.toBe("-1px");
    // AC 4: arrows move, Enter and Space toggle.
    minimap.focus();
    await userEvent.keyboard("{ArrowUp}");
    await expect(grid).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(grid).toHaveAttribute("aria-checked", "false");
    await userEvent.keyboard(" ");
    await expect(grid).toHaveAttribute("aria-checked", "true");
    await userEvent.keyboard("{ArrowDown}");
    await expect(minimap).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(minimap).toHaveAttribute("aria-checked", "false");
    await expect(bg(minimap)).not.toBe(bg(grid));
    // AC 5: a disabled item does not toggle and keeps the disabled ink, checked or not.
    const ruler = within(menu).getByRole("menuitemcheckbox", { name: "ไม้บรรทัด" });
    const snap = within(menu).getByRole("menuitemcheckbox", { name: "จุดยึด" });
    await userEvent.click(ruler);
    await expect(ruler).toHaveAttribute("aria-checked", "false");
    await expect(snap).toHaveAttribute("aria-checked", "true");
    await expect(ink(snap)).toBe(ink(ruler));
    await expect(ink(ruler)).not.toBe(ink(minimap));
    // AC 2: one radio is chosen and shows the dot; a choice closes the menu.
    const latest = within(menu).getByRole("menuitemradio", { name: "แก้ไขล่าสุด" });
    await expect(latest).toHaveAttribute("aria-checked", "true");
    await expect(latest.querySelector("svg")).not.toBeNull();
    await userEvent.click(within(menu).getByRole("menuitemradio", { name: "ชื่อ" }));
    await waitFor(() => expect(body().queryByRole("menu")).toBeNull());
    await userEvent.click(trigger);
    const again = await waitFor(() => body().getByRole("menu", { name: "มุมมอง" }));
    const chosen = within(again)
      .getAllByRole("menuitemradio")
      .filter((r) => r.getAttribute("aria-checked") === "true");
    await expect(chosen.map((r) => r.textContent)).toEqual(["ชื่อ"]);
    await expect(chosen[0]?.querySelector("svg")).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(body().queryByRole("menu")).toBeNull());
  },
};

/** The view menu under every profile in both modes, with checked and unchecked items. */
export const CheckableRecipesAndModes: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <Matrix>
      <div className="min-h-136">
        <ViewMenu open modal={false} pinned />
      </div>
    </Matrix>
  ),
  play: expectMenusInTheirCells,
};

/* Links and width panel (ORV-379 design 9): a menu that names places. Fixture words and addresses. */

const PANEL_WORDS = {
  th: {
    open: "คาเฟ่ริมคลอง",
    name: "บริษัทพัฒนาซอฟต์แวร์เพื่อธุรกิจขนาดเล็กและกลางแห่งประเทศไทยจำกัดมหาชน",
    group: "แบรนด์อื่นของคุณ",
    other: "ร้านกาแฟคั่วบดหอมกรุ่นริมคลองบางกอกน้อยสาขาใหญ่ที่สุดในย่าน",
    all: "แบรนด์ทั้งหมด",
    language: "ภาษา",
  },
  en: {
    open: "Canal Cafe",
    name: "The Canalside Coffee Roasting and Pastry Company of Thonburi Public Company Limited",
    group: "Your other brands",
    other: "Morning Mist Highland Tea and Ceramic Studio of Chiang Rai Province",
    all: "All brands",
    language: "Language",
  },
} as const;

type PanelLang = keyof typeof PANEL_WORDS;

function PanelMenu({
  lang,
  open,
  pinned = false,
}: {
  lang: PanelLang;
  open?: boolean;
  pinned?: boolean;
}) {
  const words = PANEL_WORDS[lang];
  return (
    <DropdownMenu open={open} modal={false}>
      <DropdownMenuTrigger>
        <Button variant="ghost">{words.open}</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        width="panel"
        aria-label={words.open}
        avoidCollisions={!pinned}
        style={pinned ? { maxHeight: "none" } : undefined}
      >
        <DropdownMenuLabel>{words.name}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{words.group}</DropdownMenuLabel>
        <DropdownMenuItem href="#brand-2">{words.other}</DropdownMenuItem>
        <DropdownMenuItem href="#brands">{words.all}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{words.language}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={lang}>
          <DropdownMenuRadioItem value="th">ไทย</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="en">English</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

async function playPanel(root: HTMLElement, lang: PanelLang) {
  const words = PANEL_WORDS[lang];
  await document.fonts.ready;
  await userEvent.click(within(root).getByRole("button", { name: words.open }));
  const menu = await within(document.body).findByRole("menu");
  await expect(menu).toHaveAttribute("data-width", "panel");
  // `size.panel.default`, whatever the names are.
  await waitFor(() => expect(menu.offsetWidth).toBe(320));
  const link = within(menu).getByRole("menuitem", { name: words.other });
  await expect(link.tagName).toBe("A");
  await expect(link).toHaveAttribute("href", "#brand-2");
  await expect(getComputedStyle(link).textDecorationLine).toBe("none");
  // A link's long name is cut with an ellipsis; the menu's own long name wraps whole.
  const cut = link.querySelector("span") as HTMLElement;
  await expect(cut.scrollWidth).toBeGreaterThan(cut.clientWidth);
  await expect(getComputedStyle(cut).textOverflow).toBe("ellipsis");
  expectNoGlyphClip(cut, menu);
  const whole = within(menu).getByText(words.name);
  await expect(whole.scrollWidth).toBeLessThanOrEqual(whole.clientWidth);
  await expect(whole.getBoundingClientRect().height).toBeGreaterThan(30);
  // One-line labels of the menu are the chrome face.
  await expect(getComputedStyle(link).fontFamily).toMatch(/^Inter, Anuphan,/);
}

/** Links at panel width, Thai, dark. */
export const PanelWidthLinks: Story = {
  globals: { mode: "dark" },
  render: () => <PanelMenu lang="th" />,
  play: async ({ canvasElement }) => playPanel(canvasElement, "th"),
};

/** Links at panel width, English, light. */
export const PanelWidthLinksInEnglish: Story = {
  globals: { locale: "en", mode: "light" },
  render: () => <PanelMenu lang="en" />,
  play: async ({ canvasElement }) => playPanel(canvasElement, "en"),
};

/** The panel menu open under every profile in both modes. */
export const PanelWidthRecipesAndModes: Story = {
  render: () => (
    <Matrix>
      <div className="h-96">
        <PanelMenu lang="th" open pinned />
      </div>
    </Matrix>
  ),
};
