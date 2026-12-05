import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { COMMANDS, commandAvailable } from "../../commands/index";
import { BOARD, BOARD_NODES } from "../canvas-board/fixtures";
import { MatrixBoard, Stateful } from "../canvas-board/story-shell";
import { Matrix } from "../matrix";
import {
  expectGround,
  expectInkClearsAbove,
  expectRowTile,
  inVitest,
  lengthToken,
} from "../../testing/visual-asserts";

const meta = {
  title: "Application/Shortcut sheet",
  component: Stateful,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Every registry command with its keys, grouped by scope (E4-3, Shift+/). A command that is not available yet is listed as not available yet, never as something that works today. The list is the registry itself. Fixture board, labelled as such.",
      },
    },
  },
  args: { initial: BOARD, label: "กระดานแบรนด์ (ข้อมูลตัวอย่าง)", minimap: false },
} satisfies Meta<typeof Stateful>;

export default meta;
type Story = StoryObj<typeof meta>;

const body = () => within(document.body);
const nodeEls = (root: HTMLElement) => root.querySelectorAll<HTMLElement>(".react-flow__node");
const openSheet = async (region: HTMLElement) => {
  region.focus();
  await userEvent.keyboard("{Shift>}/{/Shift}");
  return body().findByRole("dialog", { name: "คีย์ลัดทั้งหมด" });
};

/** Shift+/: every registry command is a row; one not available yet says so (AC 10). */
export const Open: Story = {
  play: async ({ canvasElement }) => {
    const region = within(canvasElement).getByRole("region");
    await waitFor(() => expect(nodeEls(region)).toHaveLength(BOARD_NODES.length));
    const dialog = await openSheet(region);
    const rows = dialog.querySelectorAll("[data-command]");
    await expect(rows).toHaveLength(COMMANDS.length);
    const later = COMMANDS.filter((c) => !commandAvailable(c));
    await expect(dialog.querySelectorAll("[data-command]:not([data-available])")).toHaveLength(
      later.length,
    );
    // ORV-329 P7: a command not available yet says so in words, and no text in the dialog names
    // a story key.
    await expect(within(dialog).getAllByText("ยังใช้ไม่ได้").length).toBe(later.length);
    for (const node of dialog.querySelectorAll("*")) {
      for (const text of node.childNodes) {
        if (text.nodeType === Node.TEXT_NODE) await expect(text.textContent).not.toMatch(/E\d-\d/);
      }
    }
    await expect(dialog).toHaveAccessibleDescription(
      "คีย์ทุกตัวมาจากทะเบียนคำสั่งของกระดาน คำสั่งที่ยังใช้ไม่ได้มีป้ายบอกไว้",
    );
    await expect(dialog.querySelector('[data-command="selection.nudge"] kbd')).not.toBeNull();
    await expect(
      dialog.querySelectorAll('[data-command="selection.nudge"] .ds-kbd-group'),
    ).toHaveLength(4);
    await expect(within(dialog).getAllByText("ไม่มีคีย์").length).toBeGreaterThan(0);
    // Row R3-B.5: the group headings are not upper-cased; each row is a tile, a compact gap apart,
    // and a key chip on a tile takes the card value.
    for (const heading of dialog.querySelectorAll(".ds-sheet__heading")) {
      await expect(getComputedStyle(heading).textTransform).toBe("none");
    }
    const sheetRows = Array.from(dialog.querySelectorAll<HTMLElement>(".ds-sheet__row"));
    await expect(sheetRows.length).toBeGreaterThan(2);
    for (const row of sheetRows.slice(0, 3)) expectRowTile(row, "--cmp-row-bg-on-card");
    const [first, second] = sheetRows as [HTMLElement, HTMLElement];
    await expect(
      Math.abs(
        second.getBoundingClientRect().top -
          first.getBoundingClientRect().bottom -
          lengthToken(first, "--cmp-row-gap-compact"),
      ),
    ).toBeLessThanOrEqual(0.5);
    expectGround(
      dialog.querySelector(".ds-sheet__row .ds-kbd") as Element,
      "--cmp-row-control-fill-on-card",
    );
    // G2: the story ends with the layer open; `ClosesOnEscape` keeps the Escape check.
    await waitFor(() => expect(dialog).toBeVisible());
  },
};

/** Escape closes the sheet and the story finds the layer gone (G2: the check moved out of `Open`). */
export const ClosesOnEscape: Story = {
  play: async ({ canvasElement }) => {
    const region = within(canvasElement).getByRole("region");
    await waitFor(() => expect(nodeEls(region)).toHaveLength(BOARD_NODES.length));
    await openSheet(region);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(body().queryByRole("dialog")).toBeNull());
  },
};

/** The control opens the same sheet; it still opens in the present variant (AC 17). */
export const FromControl: Story = {
  args: { variant: "present" },
  play: async ({ canvasElement }) => {
    const region = within(canvasElement).getByRole("region");
    await waitFor(() => expect(nodeEls(region)).toHaveLength(BOARD_NODES.length));
    await userEvent.click(
      region.querySelector('[data-command="board.shortcut-sheet"]') as HTMLElement,
    );
    await body().findByRole("dialog", { name: "คีย์ลัดทั้งหมด" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(body().queryByRole("dialog")).toBeNull());
  },
};

/** Boards under every profile in both modes; the play opens and closes the sheet in each cell. */
export const RecipesAndModes: Story = {
  render: (args) => (
    <Matrix>
      <MatrixBoard {...args} height={300} />
    </Matrix>
  ),
  play: async ({ canvasElement }) => {
    const cells = canvasElement.querySelectorAll<HTMLElement>("[data-matrix-cell]");
    await expect(cells).toHaveLength(6);
    for (const cell of cells) {
      const region = within(cell).getByRole("region");
      await waitFor(() => expect(nodeEls(region)).toHaveLength(BOARD_NODES.length));
      // ORV-329 P8: the credit sits whole under the wrapped toolbar, its glyph tops not under its foot.
      if (inVitest) {
        await expectInkClearsAbove(
          region.querySelector(".react-flow__attribution a") as HTMLElement,
          region.querySelector(".react-flow__panel.ds-controls") as HTMLElement,
          2,
        );
      }
      const dialog = await openSheet(region);
      await expect(dialog.querySelectorAll("[data-command]")).toHaveLength(COMMANDS.length);
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(body().queryByRole("dialog")).toBeNull());
    }
  },
};
