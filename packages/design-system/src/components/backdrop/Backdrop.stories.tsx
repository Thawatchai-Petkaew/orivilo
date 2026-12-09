import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { DesignProfileBoundary } from "../../boundary/DesignProfileBoundary";
import { LocaleProvider } from "../../i18n/LocaleProvider";
import {
  expectGlass,
  expectBackdropKeepsContentHeight,
  expectBackdropReachesFoot,
  expectGround,
  expectPanelsInColumn,
  expectPanelsInRow,
  glassClips,
  groundOf,
  inVitest,
  rimOf,
} from "../../testing/visual-asserts";
import { atWindow, withMedia } from "../../testing/window";
import { Card, CardTitle } from "../card/Card";
import { navFixtures, rowFixtures } from "../fixtures";
import { Logo } from "../logo/Logo";
import { Matrix, Narrow } from "../matrix";
import { Row, RowList } from "../row-list/RowList";
import { TopNavigation } from "../top-navigation/TopNavigation";
import { Backdrop } from "./Backdrop";

const th = rowFixtures.th;
const en = rowFixtures.en;
type Copy = typeof th | typeof en;

const meta = {
  title: "Application/Backdrop",
  component: Backdrop,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          'The ground of a Studio overview page (ORV-325, `uil-glass-1`): the page ground with two glows, fixed to the viewport so a long page does not stretch them. TopNavigation and the top panels sit on it (`Card variant="panel"`, `Table surface="panel"`); it holds no text of its own. Glass in light, opaque in dark and under reduced transparency. Studio only: inside a profile boundary its three colours render as the canvas, so it is flat there. The words in these stories are mock.',
      },
    },
  },
  args: { children: null },
} satisfies Meta<typeof Backdrop>;

export default meta;
type Story = StoryObj<typeof meta>;

const inEnglish: NonNullable<Story["decorators"]> = [
  (Story) => <LocaleProvider locale="en">{Story()}</LocaleProvider>,
];

const style = (el: Element) => getComputedStyle(el);
const near = (a: number, b: number, why: string) =>
  expect(Math.abs(a - b), `${why}: ${a} against ${b}`).toBeLessThanOrEqual(0.5);

/** A top panel with a title and one row tile. */
function TopPanel({ copy, testId }: { copy: Copy; testId?: string }) {
  return (
    <Card variant="panel" as="article" {...(testId ? { "data-testid": testId } : {})}>
      <CardTitle>{copy.panelTitle}</CardTitle>
      <RowList>
        <Row title={copy.rows[0].title} meta={copy.rows[0].meta} />
      </RowList>
    </Card>
  );
}

type Nav = typeof navFixtures.th | typeof navFixtures.en;

function Overview({ copy, nav }: { copy: Copy; nav: Nav }) {
  return (
    <Backdrop className="p-4">
      <TopNavigation
        name={nav.name}
        brand={<Logo />}
        items={nav.items.map(({ label, href }) => ({ label, href }))}
      />
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <TopPanel copy={copy} testId="static" />
        <Card variant="panel" interactive data-testid="interactive">
          <CardTitle>{copy.panelTitle}</CardTitle>
          <p className="text-text-secondary">{copy.rows[1].meta}</p>
        </Card>
        <Card variant="panel" interactive selected data-testid="selected">
          <CardTitle>{copy.panelTitle}</CardTitle>
          <p className="text-text-secondary">{copy.selected}</p>
        </Card>
      </div>
    </Backdrop>
  );
}

/**
 * The panel draws the rim layer: two gradient layers, the ground and the rim. Where the browser
 * clips to the border area the glass is translucent and the rim's two ends differ (`rimOf`); where
 * it cannot, the ground is solid and in light the white rim sits on white, so both ends are the
 * same colour and only the layer's presence can be read.
 */
async function expectRimLayer(panel: Element) {
  await expect(style(panel).backgroundImage.match(/linear-gradient\(/g)).toHaveLength(2);
  if (glassClips()) await expect(rimOf(panel)).not.toBeNull();
}

/**
 * The backdrop's own look: two radial glows over the ground, fixed to the viewport. The first glow
 * is centred at `at`: 8% 0% by default, 30% 50% on the stage variant (ORV-347 tech notes 3.1).
 */
async function expectBackdrop(backdrop: Element, at = "8% 0%") {
  const image = style(backdrop).backgroundImage;
  await expect(image.match(/radial-gradient\(/g), "two glows").toHaveLength(2);
  await expect(image.split("radial-gradient(")[1], "the first glow's centre").toContain(`at ${at}`);
  // One value per layer (two glows and the ground): every layer is fixed.
  await expect(new Set(style(backdrop).backgroundAttachment.split(", "))).toEqual(
    new Set(["fixed"]),
  );
}

async function expectOverview(canvasElement: HTMLElement) {
  const backdrop = canvasElement.querySelector<HTMLElement>(".ds-backdrop") as HTMLElement;
  await expectBackdrop(backdrop);
  // The default writes no attribute: nothing says `stage` on a page backdrop.
  await expect(backdrop.hasAttribute("data-variant")).toBe(false);
  const panel = (id: string) =>
    canvasElement.querySelector<HTMLElement>(`[data-testid="${id}"]`) as HTMLElement;
  // Static and interactive panels are glass at the panel share; light neutral 0.60, 1 where the
  // browser cannot clip.
  const share = expectGlass(panel("static"), "--cmp-card-panel", "--cmp-card-panel-bg");
  await expect(share).toBeCloseTo(glassClips() ? 0.6 : 1, 2);
  expectGlass(panel("interactive"), "--cmp-card-panel", "--cmp-card-panel-bg");
  await expectRimLayer(panel("static"));
  // Selected is opaque: a selected glass panel would read as a lilac wash.
  expectGround(panel("selected"), "--cmp-card-bg-selected");
  await expect(groundOf(panel("selected"))[3]).toBe(1);
  // A row tile on a top panel takes the panel tile ground.
  expectGround(panel("static").querySelector(".ds-row") as Element, "--cmp-row-bg-on-panel");
  // ORV-329 P6: three panels of one width, height and top in a row, one column at 360.
  if (inVitest) {
    const panels = () => ["static", "interactive", "selected"].map(panel);
    await atWindow(1280, 800, async () => expectPanelsInRow(panels()));
    await atWindow(360, 800, async () => expectPanelsInColumn(panels()));
  }
}

/** The ground reaches the window's foot (design R3-I.3), not the content's: no edge across the page. */
export const Default: Story = {
  render: () => <Overview copy={th} nav={navFixtures.th} />,
  play: async ({ canvasElement }) => {
    await expectOverview(canvasElement);
    expectBackdropReachesFoot(canvasElement);
  },
};

export const InEnglish: Story = {
  decorators: inEnglish,
  render: () => <Overview copy={en} nav={navFixtures.en} />,
  play: ({ canvasElement }) => expectOverview(canvasElement),
};

/** Under reduced transparency the panel is solid and blurs nothing; the backdrop keeps its glows. */
export const ReducedTransparency: Story = {
  render: () => <Overview copy={th} nav={navFixtures.th} />,
  play: async ({ canvasElement }) => {
    await withMedia("prefers-reduced-transparency", "reduce", async () => {
      const panel = canvasElement.querySelector<HTMLElement>(
        '[data-testid="static"]',
      ) as HTMLElement;
      expectGlass(panel, "--cmp-card-panel", "--cmp-card-panel-bg", true);
      await expectRimLayer(panel);
      await expectBackdrop(canvasElement.querySelector(".ds-backdrop") as Element);
    });
  },
};

/** A long page at 360: the glows are fixed to the viewport, so the backdrop keeps both layers. */
export const Scrolled360: Story = {
  render: () => (
    <Narrow>
      <Backdrop className="flex flex-col gap-4 p-4">
        {Array.from({ length: 10 }, (_, i) => (
          <TopPanel key={i} copy={th} />
        ))}
      </Backdrop>
    </Narrow>
  ),
  play: async ({ canvasElement }) => {
    const backdrop = canvasElement.querySelector<HTMLElement>(".ds-backdrop") as HTMLElement;
    await expectBackdrop(backdrop);
    await expect(backdrop.getBoundingClientRect().height).toBeGreaterThan(window.innerHeight);
    await expect(backdrop.scrollWidth).toBeLessThanOrEqual(backdrop.clientWidth + 0.5);
    for (const panel of canvasElement.querySelectorAll<HTMLElement>(".ds-card")) {
      near(panel.getBoundingClientRect().left - backdrop.getBoundingClientRect().left, 16, "inset");
    }
  },
};

/** Each cell is its own Backdrop: glass in light neutral only, flat canvas under a profile boundary. */
export const RecipesAndModes: Story = {
  render: () => (
    <Matrix>
      <Backdrop className="p-4">
        <TopPanel copy={th} />
      </Backdrop>
    </Matrix>
  ),
  play: async ({ canvasElement }) => {
    const cells = canvasElement.querySelectorAll<HTMLElement>("[data-matrix-cell]");
    await expect(cells).toHaveLength(6);
    for (const cell of cells) {
      const panel = cell.querySelector<HTMLElement>(".ds-card") as HTMLElement;
      const share = expectGlass(panel, "--cmp-card-panel", "--cmp-card-panel-bg");
      const neutralLight =
        cell.getAttribute("data-matrix-profile") === "neutral" &&
        cell.getAttribute("data-matrix-mode") === "light";
      await expect(share).toBeCloseTo(neutralLight && glassClips() ? 0.6 : 1, 2);
      await expectRimLayer(panel);
      expectGround(panel.querySelector(".ds-row") as Element, "--cmp-row-bg-on-panel");
      // Studio only: the glows render in neutral and orivilo; a profile boundary makes it flat.
      const layers = style(cell.querySelector(".ds-backdrop") as Element).backgroundImage.match(
        /radial-gradient\(/g,
      );
      await expect(layers).toHaveLength(2);
      // A cell is not a page shell: its backdrop keeps its content height (design R3-I.3).
      expectBackdropKeepsContentHeight(cell.querySelector(".ds-backdrop") as Element);
    }
  },
};

/** The sign-in card on the stage backdrop, in dark: the one place the `stage` variant is drawn. */
function StageCard({ copy, testId }: { copy: Copy; testId: string }) {
  return (
    <DesignProfileBoundary profile="neutral" mode="dark">
      <Backdrop variant="stage" className="p-4" data-testid="backdrop">
        <Card variant="panel" as="article" data-testid={testId}>
          <CardTitle>{copy.panelTitle}</CardTitle>
          <p className="text-text-secondary">{copy.rows[0].meta}</p>
        </Card>
      </Backdrop>
    </DesignProfileBoundary>
  );
}

/**
 * The stage backdrop (ORV-347 `signin-glass-1`, ORV-351): the first glow is centred at 30% 50%, and
 * the top panel is glass at the stage share, 0.40 in dark, with the stage rim.
 */
async function expectStage(canvasElement: HTMLElement, reduced = false) {
  const backdrop = canvasElement.querySelector<HTMLElement>(
    '[data-testid="backdrop"]',
  ) as HTMLElement;
  await expect(backdrop.getAttribute("data-variant")).toBe("stage");
  await expectBackdrop(backdrop, "30% 50%");
  const card = canvasElement.querySelector<HTMLElement>('[data-testid="card"]') as HTMLElement;
  const share = expectGlass(card, "--cmp-card-panel-stage", "--cmp-card-panel-stage-bg", reduced);
  await expect(share).toBeCloseTo(reduced || !glassClips() ? 1 : 0.4, 2);
  await expectRimLayer(card);
}

export const Stage: Story = {
  render: () => <StageCard copy={th} testId="card" />,
  play: ({ canvasElement }) => expectStage(canvasElement),
};

export const StageEnglish: Story = {
  name: "Stage, English",
  decorators: inEnglish,
  render: () => <StageCard copy={en} testId="card" />,
  play: ({ canvasElement }) => expectStage(canvasElement),
};

/** Under reduced transparency the stage card is solid and blurs nothing; the glow keeps its centre. */
export const StageReducedTransparency: Story = {
  name: "Stage, reduced transparency",
  render: () => <StageCard copy={th} testId="card" />,
  play: ({ canvasElement }) =>
    withMedia("prefers-reduced-transparency", "reduce", () => expectStage(canvasElement, true)),
};
