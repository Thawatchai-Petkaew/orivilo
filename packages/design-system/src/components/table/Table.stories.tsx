import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Badge } from "../badge/Badge";
import { Button } from "../button/Button";
import { fixtures } from "../fixtures";
import {
  expectGlass,
  expectGround,
  expectRimAtRest,
  expectRowTile,
  lengthToken,
  resolvedColor,
} from "../../testing/visual-asserts";
import { Backdrop } from "../backdrop/Backdrop";
import { Matrix, Narrow } from "../matrix";
import { Table, type TableColumn, type TableProps, type TableSort } from "./Table";

/** The generic Table bound to the fixture row type, so Storybook infers typed args. */
function ProjectTable(props: TableProps<Project>) {
  return <Table {...props} />;
}

interface Project {
  id: string;
  name: string;
  owner: string | undefined;
  status: "draft" | "review" | "approved";
  decisions: number;
  updated: string;
}

/** Thai, Latin, a long Thai name without spaces, and a missing owner (DESIGN.md §4). */
const projects: readonly Project[] = [
  {
    id: "canvas",
    name: fixtures.mixed,
    owner: "วรรณา",
    status: "review",
    decisions: 128,
    updated: "2026-10-21",
  },
  {
    id: "long",
    name: fixtures.longThai,
    owner: "Priya N.",
    status: "draft",
    decisions: 7,
    updated: "2026-10-19",
  },
  {
    id: "latin",
    name: fixtures.longLatin,
    owner: fixtures.missing,
    status: "approved",
    decisions: 1043,
    updated: "2026-09-30",
  },
  {
    id: "thai",
    name: fixtures.thai,
    owner: "กมล",
    status: "approved",
    decisions: 0,
    updated: "2026-08-02",
  },
];

const STATUS_LABEL: Record<Project["status"], string> = {
  draft: "ฉบับร่าง",
  review: "รอรีวิว",
  approved: "อนุมัติแล้ว",
};
const STATUS_VARIANT = { draft: "neutral", review: "warning", approved: "success" } as const;

const columns: readonly TableColumn<Project>[] = [
  { key: "name", header: "โปรเจกต์", sortable: true },
  { key: "owner", header: "เจ้าของ", sortable: true },
  {
    key: "status",
    header: "สถานะ",
    cell: (row) => <Badge variant={STATUS_VARIANT[row.status]}>{STATUS_LABEL[row.status]}</Badge>,
  },
  { key: "decisions", header: "การตัดสินใจ", numeric: true, sortable: true },
  { key: "updated", header: "แก้ไขล่าสุด", numeric: true, sortable: true },
];

const meta = {
  title: "Application/Table",
  component: ProjectTable,
  parameters: { layout: "padded" },
  args: {
    caption: "โปรเจกต์ในเวิร์กสเปซ",
    columns,
    rows: projects,
    rowKey: (row: Project) => row.id,
    rowLabel: (row: Project) => `เลือก ${row.name}`,
  },
} satisfies Meta<typeof ProjectTable>;

export default meta;
type Story = StoryObj<typeof meta>;

const style = (el: Element) => getComputedStyle(el);
const bodyRows = (scope: Element) =>
  Array.from(scope.querySelectorAll<HTMLElement>(".ds-table__body .ds-table__row"));
const cellsOf = (row: Element) => Array.from(row.querySelectorAll<HTMLElement>(".ds-table__td"));
const near = (a: number, b: number, why: string) =>
  expect(Math.abs(a - b), `${why}: ${a} against ${b}`).toBeLessThanOrEqual(0.5);

/**
 * Spec row 23, above 480 px: the cells draw each row as a tile. A middle cell takes the card's
 * tile ground and the row's two rim stops as its top and bottom lines; a selected row takes the
 * selected ground and the selection line all round; the next row sits one table row gap below.
 */
async function expectTableTiles(
  scope: Element,
  groundToken: `--${string}` = "--cmp-row-bg-on-card",
) {
  const rows = bodyRows(scope);
  for (const [i, row] of rows.entries()) {
    const cells = cellsOf(row);
    const middle = cells[1] as HTMLElement;
    const first = cells[0] as HTMLElement;
    const last = cells[cells.length - 1] as HTMLElement;
    if (row.hasAttribute("data-selected")) {
      const line = resolvedColor(row, "--cmp-table-row-selected-fg");
      expectGround(middle, "--cmp-table-row-selected");
      await expect(style(middle).borderTopColor).toBe(line);
      await expect(style(middle).borderBottomColor).toBe(line);
      await expect(style(first).borderInlineStartWidth).toBe("1px");
      await expect(style(first).borderInlineStartColor).toBe(line);
      await expect(style(last).borderInlineEndColor).toBe(line);
    } else {
      expectGround(middle, groundToken);
      await expect(style(middle).borderTopColor).toBe(resolvedColor(row, "--_rim-top"));
      await expect(style(middle).borderBottomColor).toBe(resolvedColor(row, "--_rim-bottom"));
    }
    const next = rows[i + 1];
    if (next) {
      near(
        next.getBoundingClientRect().top - row.getBoundingClientRect().bottom,
        lengthToken(row, "--cmp-table-row-gap"),
        "the gap between two rows",
      );
    }
  }
}

/** Thai and Latin rows, a long name that wraps, a missing owner that says so, numbers end-aligned in mono (AC 2). */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const table = canvas.getByRole("table", { name: "โปรเจกต์ในเวิร์กสเปซ" });
    await expect(within(table).getAllByText(fixtures.missingLabel)).toHaveLength(1);
    const long = within(table).getByText(fixtures.longThai);
    await expect(long.getBoundingClientRect().right).toBeLessThanOrEqual(
      table.getBoundingClientRect().right,
    );
    // Row 23: tiles with a gap and no divider; the long Thai cell stays inside its cell.
    await expectTableTiles(canvasElement);
    const cell = long.closest("td") as HTMLElement;
    await expect(cell.scrollWidth).toBeLessThanOrEqual(cell.clientWidth + 0.5);
  },
};

/** Compact keeps the table row gap (DESIGN.md §3.3, Density): only the row block shrinks. */
export const Compact: Story = {
  args: { density: "compact" },
  play: async ({ canvasElement }) => {
    await expectTableTiles(canvasElement);
  },
};

/** Clicking a header sorts, the second click reverses, and the sort is announced (AC 3). */
export const Sortable: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const header = canvas.getByRole("columnheader", { name: "การตัดสินใจ" });
    const button = within(header).getByRole("button");
    await userEvent.click(button);
    await expect(header).toHaveAttribute("aria-sort", "ascending");
    const firstCell = () =>
      canvas.getAllByRole("row")[1]?.querySelector("[data-numeric]")?.textContent;
    await expect(firstCell()).toBe("0");
    await expect(canvas.getByText("เรียงตาม การตัดสินใจ จากน้อยไปมาก")).toBeInTheDocument();
    await userEvent.click(button);
    await expect(header).toHaveAttribute("aria-sort", "descending");
    await expect(firstCell()).toBe("1043");
    await expect(canvas.getByText("เรียงตาม การตัดสินใจ จากมากไปน้อย")).toBeInTheDocument();
    // A missing value sorts last in both directions.
    const owner = within(canvas.getByRole("columnheader", { name: "เจ้าของ" })).getByRole("button");
    const lastOwner = () =>
      canvas.getAllByRole("row").at(-1)?.querySelector('[data-label="เจ้าของ"]')?.textContent;
    await userEvent.click(owner);
    await expect(lastOwner()).toBe(fixtures.missingLabel);
    await userEvent.click(owner);
    await expect(lastOwner()).toBe(fixtures.missingLabel);
  },
};

function ControlledSort() {
  const [sort, setSort] = useState<TableSort | null>({ key: "name", direction: "ascending" });
  return (
    <Table
      caption={`โปรเจกต์ในเวิร์กสเปซ, เรียงตาม ${sort?.key ?? "ไม่ได้เรียง"}`}
      columns={columns}
      rows={projects}
      rowKey={(row) => row.id}
      sort={sort}
      onSortChange={setSort}
    />
  );
}

/** The caller owns the sort; the table only asks for the next one. */
export const ControlledSortStory: Story = {
  name: "Controlled Sort",
  render: () => <ControlledSort />,
};

/** The header box selects every row, one row unchecked turns it mixed (AC 4); the boxes are `sm` (ORV-72). */
export const Selectable: Story = {
  args: { selectable: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const all = canvas.getByRole("checkbox", { name: "เลือกทุกแถว" });
    for (const box of canvas.getAllByRole("checkbox")) {
      await expect(box.getBoundingClientRect().width).toBe(16);
    }
    await userEvent.click(all);
    await expect(all).toHaveAttribute("aria-checked", "true");
    const rows = canvas.getAllByRole("row").slice(1);
    for (const row of rows) await expect(row).toHaveAttribute("data-selected");
    const one = canvas.getByRole("checkbox", { name: `เลือก ${fixtures.thai}` });
    await userEvent.click(one);
    await expect(all).toHaveAttribute("aria-checked", "mixed");
    await expect(one.closest("tr")).not.toHaveAttribute("data-selected");
    await expectTableTiles(canvasElement);
  },
};

/** Selected rows: `surface.selected` ground and a `selection.fg` edge, distinct from focus. */
export const RowSelected: Story = {
  args: { selectable: true, defaultSelectedKeys: new Set(["canvas", "latin"]) },
  play: async ({ canvasElement }) => {
    const rows = bodyRows(canvasElement);
    await expect(rows.filter((row) => row.hasAttribute("data-selected"))).toHaveLength(2);
    await expectTableTiles(canvasElement);
  },
};

/** Hover on a selectable table: the hairline on the tile's outer edge, never a ground change. */
export const Hovered: Story = {
  parameters: {
    pseudo: { rootSelector: "body", hover: [".ds-table__body .ds-table__row:nth-child(2)"] },
  },
  args: { selectable: true },
  play: async ({ canvasElement }) => {
    const row = bodyRows(canvasElement)[1] as HTMLElement;
    const [first, middle, , , , last] = cellsOf(row) as [
      HTMLElement,
      HTMLElement,
      HTMLElement,
      HTMLElement,
      HTMLElement,
      HTMLElement,
    ];
    const hairline = resolvedColor(row, "--cmp-row-border-hover");
    await expect(style(middle).borderTopColor).toBe(hairline);
    await expect(style(middle).borderBottomColor).toBe(hairline);
    await expect(style(first).borderInlineStartColor).toBe(hairline);
    await expect(style(last).borderInlineEndColor).toBe(hairline);
    expectGround(middle, "--cmp-row-bg-on-card");
  },
};

/**
 * Hover at 360 (spec row 23, below a 480 container): the row draws the tile, so the hairline is
 * the row's own border on all four sides, and the ground does not change.
 */
export const HoveredAt360: Story = {
  parameters: {
    pseudo: { rootSelector: "body", hover: [".ds-table__body .ds-table__row:nth-child(2)"] },
  },
  args: { selectable: true },
  render: (args) => (
    <Narrow>
      <ProjectTable {...args} />
    </Narrow>
  ),
  play: async ({ canvasElement }) => {
    const table = within(canvasElement).getByRole("table");
    await waitFor(() => expect(getComputedStyle(table).display).toBe("block"));
    const row = bodyRows(canvasElement)[1] as HTMLElement;
    const hairline = resolvedColor(row, "--cmp-row-border-hover");
    const edges = style(row);
    await expect(edges.borderTopColor).toBe(hairline);
    await expect(edges.borderBottomColor).toBe(hairline);
    await expect(edges.borderLeftColor).toBe(hairline);
    await expect(edges.borderRightColor).toBe(hairline);
    expectGround(row, "--cmp-row-bg-on-card");
  },
};

/** Loading: the rows the table already has stay readable above a status row; nothing sorts or selects meanwhile (AC 5). */
export const Loading: Story = {
  args: { loading: true, selectable: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("table")).toHaveAttribute("aria-busy", "true");
    await expect(canvas.getByText("กำลังโหลด")).toBeInTheDocument();
    await expect(canvas.getByRole("checkbox", { name: "เลือกทุกแถว" })).toBeDisabled();
    const header = canvas.getByRole("columnheader", { name: "โปรเจกต์" });
    await expect(within(header).getByRole("button")).toBeDisabled();
  },
};

/** Empty invites an action (AC 6). */
export const Empty: Story = {
  args: {
    rows: [],
    empty: {
      title: "ยังไม่มีโปรเจกต์",
      description: "สร้างโปรเจกต์แรกจากบรีฟหรือจากแบรนด์ที่มีอยู่",
      action: <Button variant="primary">สร้างโปรเจกต์</Button>,
    },
  },
};

/** Error says what went wrong and how to fix it; the rows the table already had stay (AC 7). */
export const ErrorState: Story = {
  args: {
    error: {
      message: "โหลดรายการล่าสุดไม่สำเร็จ เพราะการเชื่อมต่อขาด ลองอีกครั้งเมื่อออนไลน์",
      action: (
        <Button variant="secondary" size="sm">
          ลองอีกครั้ง
        </Button>
      ),
    },
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("alert")).toHaveTextContent(
      "โหลดรายการล่าสุดไม่สำเร็จ",
    );
  },
};

/** The name column opts into truncation at a fixed width; every other column wraps (AC 8). */
export const TruncatingColumn: Story = {
  args: {
    columns: [
      { ...columns[0], truncate: true, width: "14rem" } as TableColumn<Project>,
      ...columns.slice(1),
    ],
  },
};

/** 360 px: each row is a block, every cell prints its column name first, nothing scrolls sideways (AC 9). */
export const LongContentAt360: Story = {
  args: { selectable: true, defaultSelectedKeys: new Set(["long"]) },
  render: (args) => (
    <Narrow>
      <ProjectTable {...args} />
    </Narrow>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const table = canvas.getByRole("table");
    await waitFor(() => expect(getComputedStyle(table).display).toBe("block"));
    const frame = table.parentElement;
    await expect(frame?.scrollWidth).toBe(frame?.clientWidth);
    const cell = canvas
      .getAllByRole("cell")
      .find((c) => c.dataset["label"] === "โปรเจกต์" && c.textContent?.includes(fixtures.longThai));
    await expect(cell).toBeDefined();
    if (!cell) return;
    await expect(getComputedStyle(cell, "::before").content).toBe('"โปรเจกต์"');
    await expect(canvas.getByRole("columnheader", { name: "โปรเจกต์" })).toBeInTheDocument();
    // Row 23, under 480 px: the row is the tile (the cells draw nothing), one row gap apart; the
    // selected row takes the selected ground and the selection line.
    const rows = bodyRows(canvasElement);
    const gap = lengthToken(rows[0] as HTMLElement, "--cmp-row-gap");
    for (const [i, row] of rows.entries()) {
      if (row.hasAttribute("data-selected")) {
        expectGround(row, "--cmp-table-row-selected");
        await expect(style(row).borderTopColor).toBe(
          resolvedColor(row, "--cmp-table-row-selected-fg"),
        );
      } else {
        expectRowTile(row, "--cmp-row-bg-on-card");
      }
      const next = rows[i + 1];
      if (next) {
        near(next.getBoundingClientRect().top - row.getBoundingClientRect().bottom, gap, "gap");
      }
      await expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth + 0.5);
    }
  },
};

export const RecipesAndModes: Story = {
  args: { selectable: true, defaultSelectedKeys: new Set(["canvas"]), rows: projects.slice(0, 3) },
  render: (args) => (
    <Matrix>
      <ProjectTable {...args} />
    </Matrix>
  ),
  // Row 14: the table's frame draws the `container` rim on its own ground under its border
  // (`table.border`, Professional's line), in every set and both modes.
  play: async ({ canvasElement }) => {
    const cells = canvasElement.querySelectorAll<HTMLElement>("[data-matrix-cell]");
    await expect(cells).toHaveLength(6);
    for (const cell of cells) {
      const frame = cell.querySelector<HTMLElement>(".ds-table__frame") as HTMLElement;
      expectRimAtRest(frame, "--cmp-table-border");
      expectGround(frame, "--cmp-table-bg");
      // Row 23, every set and both modes: tiles on the card, the selected row on its own ground.
      await expectTableTiles(cell);
    }
  },
};

/** A page's own table on the backdrop is a top panel: glass and the panel rim, its rows white tiles. */
function OnBackdropTable(props: TableProps<Project>) {
  return (
    <Backdrop className="p-4">
      <ProjectTable {...props} surface="panel" />
    </Backdrop>
  );
}

async function expectOnBackdrop(canvasElement: HTMLElement) {
  const frame = canvasElement.querySelector<HTMLElement>(".ds-table__frame") as HTMLElement;
  await expect(frame).toHaveAttribute("data-surface", "panel");
  expectGlass(frame, "--cmp-table-panel", "--cmp-table-panel-bg");
  const rows = bodyRows(canvasElement);
  for (const row of rows) {
    if (!row.hasAttribute("data-selected")) {
      expectGround(cellsOf(row)[1] as HTMLElement, "--cmp-row-bg-on-panel");
    }
  }
  const box = canvasElement.querySelector(".ds-table__body .ds-checkbox__box") as HTMLElement;
  expectGround(box, "--cmp-row-control-fill-on-panel");
}

export const OnBackdrop: Story = {
  args: { selectable: true, defaultSelectedKeys: new Set(["long"]) },
  render: (args) => <OnBackdropTable {...args} />,
  play: ({ canvasElement }) => expectOnBackdrop(canvasElement),
};

export const OnBackdropInEnglish: Story = {
  globals: { locale: "en" },
  args: { selectable: true, defaultSelectedKeys: new Set(["long"]) },
  render: (args) => <OnBackdropTable {...args} />,
  play: async ({ canvasElement }) => {
    await expectOnBackdrop(canvasElement);
    await expect(
      within(canvasElement).getByRole("checkbox", { name: "Select every row" }),
    ).toBeInTheDocument();
  },
};

/** Under the English locale the announcement, the missing cell and the selection names are English (spec ORV-39 AC 9). */
export const English: Story = {
  globals: { locale: "en" },
  args: { selectable: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const table = canvas.getByRole("table", { name: "โปรเจกต์ในเวิร์กสเปซ" });
    await expect(within(table).getAllByText("No data")).toHaveLength(1);
    await expect(canvas.getByRole("checkbox", { name: "Select every row" })).toBeInTheDocument();
    const header = canvas.getByRole("columnheader", { name: "การตัดสินใจ" });
    await userEvent.click(within(header).getByRole("button"));
    await expect(canvas.getByText("Sorted by การตัดสินใจ, ascending")).toBeInTheDocument();
  },
};
