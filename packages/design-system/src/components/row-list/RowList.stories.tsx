import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { LocaleProvider } from "../../i18n/LocaleProvider";
import {
  expectFocusBorderForm,
  expectGround,
  expectRowTile,
  lengthToken,
  resolvedColor,
  rimOf,
} from "../../testing/visual-asserts";
import { Badge } from "../badge/Badge";
import { Card } from "../card/Card";
import { Checkbox } from "../checkbox/Checkbox";
import { fixtures, rowFixtures } from "../fixtures";
import { Matrix, Narrow } from "../matrix";
import { Panel } from "../panel/Panel";
import { Skeleton, SkeletonGroup } from "../skeleton/Skeleton";
import { Row, RowList } from "./RowList";

const th = rowFixtures.th;
const en = rowFixtures.en;
type Copy = typeof th | typeof en;

const meta = {
  title: "Application/Row list",
  component: RowList,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "A list of records read one by one (ORV-325, `uil-row-1`): each record is a tile with a gap and no divider. A tile takes the ground of its parent, the container rim at rest, the hairline on hover and the border form of focus when it acts, a selection line when selected, and the ink plane when it is the one happening now. Columns compared across rows are a Table. An interactive row holds no other control. The words in these stories are mock.",
      },
    },
  },
  args: { children: null },
} satisfies Meta<typeof RowList>;

export default meta;
type Story = StoryObj<typeof meta>;

const inEnglish: NonNullable<Story["decorators"]> = [
  (Story) => <LocaleProvider locale="en">{Story()}</LocaleProvider>,
];

const style = (el: Element) => getComputedStyle(el);
const rowsOf = (scope: Element) => Array.from(scope.querySelectorAll<HTMLElement>(".ds-row"));
const near = (a: number, b: number, why: string) =>
  expect(Math.abs(a - b), `${why}: ${a} against ${b}`).toBeLessThanOrEqual(0.5);

function Plain({ copy, density }: { copy: Copy; density?: "compact" }) {
  return (
    <Card as="article">
      <RowList {...(density ? { density } : {})}>
        {copy.rows.map((row) => (
          <Row
            key={row.title}
            lead={<Checkbox label={row.title} />}
            title={row.title}
            meta={row.meta}
            end={<Badge>{row.end}</Badge>}
          />
        ))}
      </RowList>
    </Card>
  );
}

/** Spec row 23: each row a tile on its card's ground, one gap apart, no divider. */
async function expectTiles(canvasElement: HTMLElement, gapToken: `--${string}`) {
  const rows = rowsOf(canvasElement);
  await expect(rows).toHaveLength(3);
  const gap = lengthToken(rows[0] as HTMLElement, gapToken);
  for (const [i, row] of rows.entries()) {
    expectRowTile(row, "--cmp-row-bg-on-card");
    const next = rows[i + 1];
    if (next)
      near(next.getBoundingClientRect().top - row.getBoundingClientRect().bottom, gap, "gap");
  }
}

export const Default: Story = {
  render: () => <Plain copy={th} />,
  play: async ({ canvasElement }) => {
    await expectTiles(canvasElement, "--cmp-row-gap");
    const rows = rowsOf(canvasElement);
    await expect(within(canvasElement).getAllByRole("listitem")).toHaveLength(3);
    for (const row of rows) {
      await expect(parseFloat(style(row).paddingTop)).toBe(
        lengthToken(row, "--cmp-row-padding-block"),
      );
    }
    // The meta sits under the title in its own ink.
    const meta = rows[0]?.querySelector(".ds-row__meta") as HTMLElement;
    await expect(style(meta).color).toBe(resolvedColor(meta, "--cmp-row-meta-fg"));
  },
};

export const InEnglish: Story = {
  decorators: inEnglish,
  render: () => <Plain copy={en} />,
  play: ({ canvasElement }) => expectTiles(canvasElement, "--cmp-row-gap"),
};

async function expectCompact(canvasElement: HTMLElement) {
  await expectTiles(canvasElement, "--cmp-row-gap-compact");
  const row = rowsOf(canvasElement)[0] as HTMLElement;
  await expect(parseFloat(style(row).paddingTop)).toBe(
    lengthToken(row, "--cmp-row-padding-block-compact"),
  );
}

export const Compact: Story = {
  render: () => <Plain copy={th} density="compact" />,
  play: ({ canvasElement }) => expectCompact(canvasElement),
};

export const CompactInEnglish: Story = {
  decorators: inEnglish,
  render: () => <Plain copy={en} density="compact" />,
  play: ({ canvasElement }) => expectCompact(canvasElement),
};

/** Rest, hovered, focused, selected, current, warns and disabled in one list. */
function AllStates({ copy }: { copy: Copy }) {
  const [a, b, c] = copy.rows as readonly [
    (typeof copy.rows)[0],
    (typeof copy.rows)[1],
    (typeof copy.rows)[2],
  ];
  return (
    <Card as="article">
      <RowList>
        <Row data-testid="rest" title={a.title} meta={a.meta} />
        <Row data-testid="hover" title={b.title} meta={b.meta} onClick={fn()} />
        <Row data-testid="focus" title={c.title} meta={c.meta} onClick={fn()} />
        <Row data-testid="selected" selected title={a.title} meta={copy.selected} />
        <Row data-testid="current" current title={copy.current.title} meta={copy.current.meta} />
        <Row
          data-testid="warns"
          title={b.title}
          meta={b.meta}
          end={<Badge variant="warning">{b.end}</Badge>}
        />
        <Row data-testid="disabled" disabled title={c.title} meta={c.meta} />
      </RowList>
    </Card>
  );
}

/**
 * A row that is a link or a button keeps the row type (design R3-I.1, spec row 29): every row of a
 * list computes one size and one line height, and the rows whose text sits on two lines (one title
 * line, one meta line) stand one height.
 */
async function expectOneRowType(scope: HTMLElement) {
  const rows = Array.from(scope.querySelectorAll<HTMLElement>(".ds-row"));
  const first = rows[0] as HTMLElement;
  for (const row of rows) {
    await expect(style(row).fontSize).toBe(style(first).fontSize);
    await expect(style(row).lineHeight).toBe(style(first).lineHeight);
  }
  await expect(parseFloat(style(first).fontSize)).toBeCloseTo(
    lengthToken(first, "--cmp-row-type-font-size"),
    1,
  );
  const lineHeight = parseFloat(style(first).lineHeight);
  const twoLines = rows.filter((row) => {
    const main = row.querySelector(".ds-row__main") as HTMLElement;
    return main.getBoundingClientRect().height <= 2 * lineHeight + 0.5;
  });
  const [head, ...rest] = twoLines as [HTMLElement, ...HTMLElement[]];
  for (const row of rest) {
    await expect(
      Math.abs(row.getBoundingClientRect().height - head.getBoundingClientRect().height),
    ).toBeLessThanOrEqual(0.5);
  }
}

async function expectStates(canvasElement: HTMLElement) {
  await expectOneRowType(canvasElement);
  const canvas = within(canvasElement);
  const row = (id: string) => canvas.getByTestId(id);
  expectRowTile(row("rest"), "--cmp-row-bg-on-card");
  expectRowTile(row("warns"), "--cmp-row-bg-on-card");
  // Selected: the selection ground and one selection line, the rim kept under it.
  expectGround(row("selected"), "--cmp-row-bg-selected");
  await expect(style(row("selected")).borderTopColor).toBe(
    resolvedColor(row("selected"), "--cmp-row-border-selected"),
  );
  // Current: the ink plane, no rim, its own ink; the words say it is running.
  expectGround(row("current"), "--cmp-row-bg-current");
  await expect(rimOf(row("current"))).toBeNull();
  await expect(style(row("current")).color).toBe(
    resolvedColor(row("current"), "--cmp-row-fg-current"),
  );
  await expect(row("current")).toHaveTextContent(/\S/);
  // Disabled: the quiet ink, the rim kept.
  await expect(style(row("disabled")).color).toBe(
    resolvedColor(row("disabled"), "--cmp-row-fg-disabled"),
  );
  await expect(rimOf(row("disabled"))).not.toBeNull();
  // Hover is the hairline in place of the rim, never a ground change (exception 9).
  expectGround(row("hover"), "--cmp-row-bg-on-card");
  await expect(style(row("hover")).borderTopColor).toBe(
    resolvedColor(row("hover"), "--cmp-row-border-hover"),
  );
  // Focus is the border form, the rim still under the line.
  const focus = row("focus") as HTMLButtonElement;
  focus.focus();
  await expect(focus.matches(":focus-visible")).toBe(true);
  await expectFocusBorderForm(focus);
}

export const States: Story = {
  parameters: { pseudo: { rootSelector: "body", hover: ['[data-testid="hover"]'] } },
  render: () => <AllStates copy={th} />,
  play: ({ canvasElement }) => expectStates(canvasElement),
};

export const StatesInEnglish: Story = {
  decorators: inEnglish,
  parameters: { pseudo: { rootSelector: "body", hover: ['[data-testid="hover"]'] } },
  render: () => <AllStates copy={en} />,
  play: ({ canvasElement }) => expectStates(canvasElement),
};

/** A link row is named by its text; the selected one is `aria-current`; none holds another control. */
export const Links: Story = {
  render: () => (
    <Card as="article">
      <RowList aria-label={th.panelTitle}>
        {th.rows.map((row, i) => (
          <Row
            key={row.title}
            href={`#${i}`}
            selected={i === 1}
            title={row.title}
            meta={row.meta}
          />
        ))}
      </RowList>
    </Card>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectOneRowType(canvasElement);
    const links = canvas.getAllByRole("link");
    await expect(links).toHaveLength(3);
    await expect(links[1]).toHaveAttribute("aria-current", "true");
    await expect(links[0]).not.toHaveAttribute("aria-current");
    await expect(canvas.getByRole("link", { name: new RegExp(th.rows[0].title) })).toBeVisible();
    await expect(
      canvasElement.querySelectorAll("a.ds-row :is(a, button, input, select, textarea)"),
    ).toHaveLength(0);
    await expect(canvasElement.querySelectorAll("li > a.ds-row")).toHaveLength(3);
  },
};

/** A button row presses as one control; the selected one is `aria-pressed`; a disabled one is disabled. */
export const Buttons: Story = {
  args: { children: null },
  render: () => (
    <Card as="article">
      <RowList>
        <Row onClick={fn()} title={th.rows[0].title} meta={th.rows[0].meta} />
        <Row onClick={fn()} selected title={th.rows[1].title} meta={th.rows[1].meta} />
        <Row onClick={fn()} disabled title={th.rows[2].title} meta={th.rows[2].meta} />
      </RowList>
    </Card>
  ),
  play: async ({ canvasElement }) => {
    await expectOneRowType(canvasElement);
    const buttons = within(canvasElement).getAllByRole("button");
    await expect(buttons).toHaveLength(3);
    await expect(buttons[0]).toHaveAttribute("aria-pressed", "false");
    await expect(buttons[1]).toHaveAttribute("aria-pressed", "true");
    await expect(buttons[2]).toBeDisabled();
    await expect(
      canvasElement.querySelectorAll("button.ds-row :is(a, button, input, select, textarea)"),
    ).toHaveLength(0);
    await userEvent.click(buttons[0] as HTMLElement);
  },
};

/** On a nested panel a tile is white. */
export const OnPanel: Story = {
  render: () => (
    <Panel title={th.panelTitle}>
      <RowList>
        {th.rows.map((row) => (
          <Row key={row.title} title={row.title} meta={row.meta} />
        ))}
      </RowList>
    </Panel>
  ),
  play: async ({ canvasElement }) => {
    for (const row of rowsOf(canvasElement)) expectRowTile(row, "--cmp-row-bg");
  },
};

/** A value the data did not supply says so in words, in the quiet ink. */
export const Missing: Story = {
  render: () => (
    <Card as="article">
      <RowList>
        <Row
          title={th.rows[0].title}
          meta={<span className="ds-row__missing">{fixtures.missingLabel}</span>}
        />
      </RowList>
    </Card>
  ),
  play: async ({ canvasElement }) => {
    const missing = within(canvasElement).getByText(fixtures.missingLabel);
    await expect(style(missing).color).toBe(resolvedColor(missing, "--cmp-row-fg-missing"));
  },
};

/** Loading is Skeleton rows of the list's own tile shape; the shapes take the opposite step. */
export const Loading: Story = {
  render: () => (
    <Card as="article">
      <SkeletonGroup>
        <RowList as="div">
          {[0, 1, 2].map((i) => (
            <Row
              key={i}
              title={<Skeleton className="w-1/2" />}
              meta={<Skeleton className="w-1/3" />}
            />
          ))}
        </RowList>
      </SkeletonGroup>
    </Card>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("status")).toHaveTextContent(/\S/);
    const rows = rowsOf(canvasElement);
    await expect(rows).toHaveLength(3);
    for (const row of rows) expectRowTile(row, "--cmp-row-bg-on-card");
  },
};

/** 360 px, a long Thai name without spaces: it wraps in the main column and the end slot keeps its place. */
export const LongThaiAt360: Story = {
  render: () => (
    <Narrow>
      <Card as="article">
        <RowList>
          <Row title={th.long} meta={fixtures.longLatin} end={<Badge>{th.rows[0].end}</Badge>} />
        </RowList>
      </Card>
    </Narrow>
  ),
  play: async ({ canvasElement }) => {
    const row = rowsOf(canvasElement)[0] as HTMLElement;
    await expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth + 0.5);
    const box = row.getBoundingClientRect();
    const end = (row.querySelector(".ds-row__end") as HTMLElement).getBoundingClientRect();
    await expect(end.right).toBeLessThanOrEqual(box.right + 0.5);
    const main = (row.querySelector(".ds-row__main") as HTMLElement).getBoundingClientRect();
    await expect(main.right).toBeLessThanOrEqual(end.left + 0.5);
    // The end slot is centred on the row.
    near(end.top + end.height / 2, box.top + box.height / 2, "the end slot's centre");
  },
};

export const RecipesAndModes: Story = {
  render: () => (
    <Matrix>
      <Card as="article">
        <RowList>
          <Row title={th.rows[0].title} meta={th.rows[0].meta} />
          <Row selected title={th.rows[1].title} meta={th.selected} />
          <Row current title={th.current.title} meta={th.current.meta} />
        </RowList>
      </Card>
    </Matrix>
  ),
  // Rows R3-A.3, every set and both modes: the tile on its card's ground with the rim, the selected
  // ground, the current ink plane with no rim.
  play: async ({ canvasElement }) => {
    const cells = canvasElement.querySelectorAll<HTMLElement>("[data-matrix-cell]");
    await expect(cells).toHaveLength(6);
    for (const cell of cells) {
      const [rest, selected, current] = rowsOf(cell) as [HTMLElement, HTMLElement, HTMLElement];
      expectRowTile(rest, "--cmp-row-bg-on-card");
      expectGround(selected, "--cmp-row-bg-selected");
      expectGround(current, "--cmp-row-bg-current");
      await expect(rimOf(current)).toBeNull();
      await expect(style(current).color).toBe(resolvedColor(current, "--cmp-row-fg-current"));
    }
  },
};
