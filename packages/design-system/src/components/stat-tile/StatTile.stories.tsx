import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { expect, within } from "storybook/test";
import { LocaleProvider } from "../../i18n/LocaleProvider";
import { groundOf, expectGround, resolvedColor, rimOf } from "../../testing/visual-asserts";
import { Backdrop } from "../backdrop/Backdrop";
import { Card } from "../card/Card";
import { statTileFixtures } from "../fixtures";
import { Matrix, Narrow } from "../matrix";
import { Panel } from "../panel/Panel";
import { StatTile } from "./StatTile";

const meta = {
  title: "Application/Stat tile",
  component: StatTile,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "One figure that leads its tile (ORV-325, `uil-numeral-1`): the label at the top, the numeral pinned to the bottom so the numerals of a row share one line at every label length, an optional unit and one foot line. Its ground is the next step under its parent (a card gives the sunken step, a nested panel or the page the white one) and it draws the container rim. It is not interactive. It has no trend, change indicator, chart or icon, because no screen holds data for one. The figures in these stories are mock data.",
      },
    },
  },
  args: { label: statTileFixtures.th.tiles[0].label, value: 12 },
} satisfies Meta<typeof StatTile>;

export default meta;
type Story = StoryObj<typeof meta>;

const inEnglish: NonNullable<Story["decorators"]> = [
  (Story) => <LocaleProvider locale="en">{Story()}</LocaleProvider>,
];

/** The layout of design R3-A.1: tiles two up at 360, four across where there is room. */
const GRID = "grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] gap-3";

interface Tile {
  label: string;
  value: number;
  unit: string;
  foot: string;
}
interface Copy {
  tiles: readonly (Tile & { parts?: readonly string[] })[];
  sample: string;
}

/**
 * A fixture tile drawn as a StatTile. A tile with `parts` draws its label as those phrases, each
 * one inline block with no space between them (Thai has none at a phrase break); `parts` itself is
 * not a StatTile prop and is not passed on.
 */
function FixtureTile({ tile }: { tile: Copy["tiles"][number] }) {
  const { parts, ...props } = tile;
  const label: ReactNode = parts
    ? parts.map((phrase) => (
        <span key={phrase} className="inline-block max-w-full">
          {phrase}
        </span>
      ))
    : props.label;
  return <StatTile {...props} label={label} />;
}

function Row({ copy }: { copy: Copy }) {
  return (
    <div className={GRID}>
      {copy.tiles.map((tile) => (
        <FixtureTile key={tile.label} tile={tile} />
      ))}
    </div>
  );
}

const tilesOf = (scope: Element) =>
  Array.from(scope.querySelectorAll<HTMLElement>(".ds-stat-tile"));
const part = (tile: Element, name: string) =>
  tile.querySelector<HTMLElement>(`.ds-stat-tile__${name}`);
const style = (el: Element) => getComputedStyle(el);

/** Spec row 27: the numeral is the largest text of its tile and no heavier than its label. */
async function expectNumeralLeads(tile: Element) {
  const numeral = part(tile, "numeral") as HTMLElement;
  const size = parseFloat(style(numeral).fontSize);
  for (const other of ["label", "unit", "foot"]) {
    const el = part(tile, other);
    if (el) {
      await expect(size, `the numeral against the ${other}`).toBeGreaterThan(
        parseFloat(style(el).fontSize),
      );
    }
  }
  await expect(parseInt(style(numeral).fontWeight)).toBeLessThanOrEqual(
    parseInt(style(part(tile, "label") as HTMLElement).fontWeight),
  );
  // Thai takes no letter-spacing: the label and the unit, which may be Thai, read normal.
  for (const other of ["label", "unit", "foot"]) {
    const el = part(tile, other);
    if (el) await expect(["normal", "0px"]).toContain(style(el).letterSpacing);
  }
}

/** Spec row 27: in a row of tiles every numeral's bottom is within 1 px of the first one's. */
async function expectOneLine(tiles: readonly HTMLElement[]) {
  const first = (part(tiles[0] as HTMLElement, "numeral") as HTMLElement).getBoundingClientRect();
  for (const tile of tiles) {
    const box = (part(tile, "numeral") as HTMLElement).getBoundingClientRect();
    await expect(
      Math.abs(box.bottom - first.bottom),
      "numerals share one line",
    ).toBeLessThanOrEqual(1);
  }
}

async function expectRow(canvasElement: HTMLElement, copy: Copy) {
  const tiles = tilesOf(canvasElement);
  await expect(tiles).toHaveLength(4);
  for (const tile of tiles) await expectNumeralLeads(tile);
  // The fourth label is the long one: the numerals still share one line (the value row is pinned
  // to the bottom of the tile).
  await expectOneLine(tiles);
  for (const [tile, { value }] of tiles.map((t, i) => [t, copy.tiles[i] as Tile] as const)) {
    await expect(part(tile, "numeral")).toHaveTextContent(
      String(value).replace(/\B(?=(\d{3})+$)/, ","),
    );
    await expect(tile.scrollWidth).toBeLessThanOrEqual(tile.clientWidth + 0.5);
  }
}

/** A row of four on a card: the fourth label is five lines of Thai; every numeral sits on one line. */
export const Default: Story = {
  render: () => (
    <Card as="article">
      <p className="text-text-secondary">{statTileFixtures.th.sample}</p>
      <Row copy={statTileFixtures.th} />
    </Card>
  ),
  play: ({ canvasElement }) => expectRow(canvasElement, statTileFixtures.th),
};

export const InEnglish: Story = {
  decorators: inEnglish,
  render: () => (
    <Card as="article">
      <p className="text-text-secondary">{statTileFixtures.en.sample}</p>
      <Row copy={statTileFixtures.en} />
    </Card>
  ),
  play: ({ canvasElement }) => expectRow(canvasElement, statTileFixtures.en),
};

/** `lg` (40) is the one lead stat on a top panel; it is larger than the `md` numeral beside it. */
function LargeOnPanel({ copy }: { copy: Copy }) {
  const [lead, other] = copy.tiles as readonly [Tile, Tile];
  return (
    <Backdrop className="p-4">
      <Card variant="panel">
        <div className="grid grid-cols-2 gap-3">
          <StatTile size="lg" {...lead} />
          <StatTile {...other} />
        </div>
      </Card>
    </Backdrop>
  );
}

async function expectLarge(canvasElement: HTMLElement) {
  const [lg, md] = tilesOf(canvasElement) as [HTMLElement, HTMLElement];
  const lgSize = parseFloat(style(part(lg, "numeral") as HTMLElement).fontSize);
  const mdSize = parseFloat(style(part(md, "numeral") as HTMLElement).fontSize);
  await expect(lgSize).toBeGreaterThan(mdSize);
  await expectNumeralLeads(lg);
  // A tile on a top panel takes the panel tile ground.
  expectGround(lg, "--cmp-row-bg-on-panel");
}

export const Large: Story = {
  render: () => <LargeOnPanel copy={statTileFixtures.th} />,
  play: ({ canvasElement }) => expectLarge(canvasElement),
};

export const LargeInEnglish: Story = {
  decorators: inEnglish,
  render: () => <LargeOnPanel copy={statTileFixtures.en} />,
  play: ({ canvasElement }) => expectLarge(canvasElement),
};

/** A tile whose value is missing says so in words and keeps its sibling's height. */
function MissingPair({ copy }: { copy: Copy }) {
  const [a] = copy.tiles as readonly [Tile];
  return (
    <div className="flex items-start gap-3">
      <StatTile className="w-40" label={a.label} value={a.value} />
      <StatTile className="w-40" label={a.label} value={null} />
    </div>
  );
}

async function expectMissing(canvasElement: HTMLElement, words: string) {
  const [present, missing] = tilesOf(canvasElement) as [HTMLElement, HTMLElement];
  await expect(part(missing, "missing")).toHaveTextContent(words);
  await expect(part(missing, "numeral")).toBeNull();
  await expect(
    Math.abs(missing.getBoundingClientRect().height - present.getBoundingClientRect().height),
  ).toBeLessThanOrEqual(1);
}

export const Missing: Story = {
  render: () => <MissingPair copy={statTileFixtures.th} />,
  play: ({ canvasElement }) => expectMissing(canvasElement, "ไม่มีข้อมูล"),
};

export const MissingInEnglish: Story = {
  decorators: inEnglish,
  render: () => <MissingPair copy={statTileFixtures.en} />,
  play: ({ canvasElement }) => expectMissing(canvasElement, "No data"),
};

/** Loading: a Skeleton one numeral high and a status with its words; the tile keeps its height. */
function LoadingPair({ copy }: { copy: Copy }) {
  const [a] = copy.tiles as readonly [Tile];
  return (
    <div className="flex items-start gap-3">
      <StatTile className="w-40" label={a.label} value={a.value} />
      <StatTile className="w-40" label={a.label} value={a.value} loading />
    </div>
  );
}

async function expectLoading(canvasElement: HTMLElement, words: string) {
  const [present, loading] = tilesOf(canvasElement) as [HTMLElement, HTMLElement];
  const status = within(loading).getByRole("status");
  await expect(status).toHaveTextContent(words);
  await expect(part(loading, "numeral")).toBeNull();
  await expect(loading.querySelector(".ds-skeleton")).toHaveAttribute("aria-hidden", "true");
  await expect(
    Math.abs(loading.getBoundingClientRect().height - present.getBoundingClientRect().height),
  ).toBeLessThanOrEqual(1);
}

export const Loading: Story = {
  render: () => <LoadingPair copy={statTileFixtures.th} />,
  play: ({ canvasElement }) => expectLoading(canvasElement, "กำลังโหลด"),
};

export const LoadingInEnglish: Story = {
  decorators: inEnglish,
  render: () => <LoadingPair copy={statTileFixtures.en} />,
  play: ({ canvasElement }) => expectLoading(canvasElement, "Loading"),
};

/** On a nested panel a tile is white; on a card it is the sunken step. Both draw the container rim. */
export const OnPanel: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <Card as="article">
        <StatTile {...statTileFixtures.th.tiles[0]} />
      </Card>
      <Panel title={statTileFixtures.th.sample}>
        <StatTile {...statTileFixtures.th.tiles[0]} />
      </Panel>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const [onCard, onPanel] = tilesOf(canvasElement) as [HTMLElement, HTMLElement];
    expectGround(onCard, "--cmp-row-bg-on-card");
    expectGround(onPanel, "--cmp-row-bg");
    await expect(rimOf(onCard)).not.toBeNull();
    await expect(rimOf(onPanel)).not.toBeNull();
    await expect(groundOf(onCard)).not.toEqual(groundOf(onPanel));
  },
};

/** At 360 two tiles sit side by side and the odd one stands alone at the same width; no label overflows. */
export const LongLabelAt360: Story = {
  render: () => (
    <Narrow>
      <div className={GRID}>
        {statTileFixtures.th.tiles
          .filter((_, i) => i !== 1)
          .map((tile) => (
            <FixtureTile key={tile.label} tile={tile} />
          ))}
      </div>
    </Narrow>
  ),
  play: async ({ canvasElement }) => {
    const tiles = tilesOf(canvasElement) as [HTMLElement, HTMLElement, HTMLElement];
    const [a, b, odd] = tiles;
    // The first two share a row; their numerals keep one line though the second label is long.
    await expect(
      Math.abs(a.getBoundingClientRect().top - b.getBoundingClientRect().top),
    ).toBeLessThanOrEqual(1);
    await expectOneLine([a, b]);
    // The odd tile starts on its own row at the same width.
    await expect(odd.getBoundingClientRect().top).toBeGreaterThan(a.getBoundingClientRect().bottom);
    await expect(
      Math.abs(odd.getBoundingClientRect().width - a.getBoundingClientRect().width),
    ).toBeLessThanOrEqual(1);
    for (const tile of tiles) {
      await expectNumeralLeads(tile);
      await expect(tile.scrollWidth).toBeLessThanOrEqual(tile.clientWidth + 0.5);
      await expect(
        (part(tile, "numeral") as HTMLElement).getBoundingClientRect().right,
      ).toBeLessThanOrEqual(tile.getBoundingClientRect().right);
    }
    // ORV-329 P4: the long Thai label breaks only between its phrases. Each phrase is one inline
    // block, so none is split across two lines (under 1.5 line heights tall), and the phrases
    // joined are the label.
    const label = part(odd, "label") as HTMLElement;
    const spans = Array.from(label.querySelectorAll<HTMLElement>(":scope > span"));
    await expect(spans.length).toBeGreaterThan(1);
    await expect(spans.map((span) => span.textContent).join("")).toBe(
      statTileFixtures.th.tiles[3].label,
    );
    const line = parseFloat(style(label).lineHeight);
    for (const span of spans) {
      await expect(
        span.getBoundingClientRect().height,
        `"${span.textContent}" stays on one line`,
      ).toBeLessThan(line * 1.5);
    }
  },
};

export const RecipesAndModes: Story = {
  render: () => (
    <Matrix>
      <Card as="article">
        <StatTile {...statTileFixtures.th.tiles[0]} />
      </Card>
      <Panel title={statTileFixtures.th.sample}>
        <StatTile {...statTileFixtures.th.tiles[1]} />
      </Panel>
    </Matrix>
  ),
  // Row R3-A.1, every set and both modes: the tile takes the next step under its parent and draws
  // the container rim, and its two inks come from the tokens.
  play: async ({ canvasElement }) => {
    const cells = canvasElement.querySelectorAll<HTMLElement>("[data-matrix-cell]");
    await expect(cells).toHaveLength(6);
    for (const cell of cells) {
      const [onCard, onPanel] = tilesOf(cell) as [HTMLElement, HTMLElement];
      expectGround(onCard, "--cmp-row-bg-on-card");
      expectGround(onPanel, "--cmp-row-bg");
      await expect(rimOf(onCard)).not.toBeNull();
      await expect(rimOf(onPanel)).not.toBeNull();
      await expect(style(part(onCard, "numeral") as HTMLElement).color).toBe(
        resolvedColor(onCard, "--cmp-stat-tile-value-fg"),
      );
      await expect(style(part(onCard, "label") as HTMLElement).color).toBe(
        resolvedColor(onCard, "--cmp-stat-tile-label-fg"),
      );
    }
  },
};
