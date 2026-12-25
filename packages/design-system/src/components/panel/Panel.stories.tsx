import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { LocaleProvider } from "../../i18n/LocaleProvider";
import { expectGround, lengthToken, resolvedColor, rimOf } from "../../testing/visual-asserts";
import { Badge } from "../badge/Badge";
import { Button } from "../button/Button";
import { Checkbox } from "../checkbox/Checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../collapsible/Collapsible";
import { Field } from "../field/Field";
import { collapsibleFixtures, rowFixtures } from "../fixtures";
import { Input } from "../input/Input";
import { NodeStateMark } from "../canvas-node/NodeStateMark";
import { nodePartsFixtures } from "../node-parts/fixtures";
import { Kbd } from "../kbd/Kbd";
import { Matrix, Narrow } from "../matrix";
import { Progress } from "../progress/Progress";
import { Row, RowList } from "../row-list/RowList";
import { StatTile } from "../stat-tile/StatTile";
import { Tag } from "../tag/Tag";
import { Panel } from "./Panel";

const th = rowFixtures.th;
const en = rowFixtures.en;
type Copy = typeof th | typeof en;

const meta = {
  title: "Application/Panel",
  component: Panel,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "A recess inside a card or a view (ORV-325, `uil-layer-1`): one step under its parent, no rim, no border, the media radius. Tiles and row tiles inside it are white; a control inside it takes the card value as its fill, so a field, a secondary button, a tag or a kbd keeps its step. A panel never holds a panel, and it never sits in a top panel on the backdrop: it throws. The words in these stories are mock.",
      },
    },
  },
  args: { children: null },
} satisfies Meta<typeof Panel>;

export default meta;
type Story = StoryObj<typeof meta>;

const inEnglish: NonNullable<Story["decorators"]> = [
  (Story) => <LocaleProvider locale="en">{Story()}</LocaleProvider>,
];

const style = (el: Element) => getComputedStyle(el);

/** A panel head and a body with one of each control the scoped fill rule names. */
function Controls({ copy }: { copy: Copy }) {
  return (
    <Panel title={copy.panelTitle} meta={copy.panelMeta}>
      <Field label={copy.field}>
        <Input defaultValue={copy.rows[0].title} />
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary">{copy.rows[1].title}</Button>
        <Tag label={copy.rows[2].title} />
        <Kbd shortcut="Mod+K" />
        <Badge>{copy.rows[0].end}</Badge>
      </div>
      <Checkbox label={copy.rows[0].meta} />
      <Progress label={copy.current.title} value={40} />
    </Panel>
  );
}

/** Spec R3-A.2: the recess's own look, then every control inside it on the card value. */
async function expectPanel(canvasElement: HTMLElement, copy: Copy) {
  const panel = canvasElement.querySelector<HTMLElement>(".ds-panel") as HTMLElement;
  await expect(
    within(panel).getByRole("heading", { level: 3, name: copy.panelTitle }),
  ).toBeVisible();
  await expect(style(panel).backgroundColor).toBe(resolvedColor(panel, "--cmp-panel-bg"));
  await expect(style(panel).backgroundImage, "no rim: a recess").toBe("none");
  await expect(parseFloat(style(panel).borderTopLeftRadius)).toBeCloseTo(
    lengthToken(panel, "--cmp-panel-radius"),
    1,
  );
  await expect(style(panel).borderTopWidth).toBe("0px");
  for (const selector of [
    "input",
    "button.ds-button",
    ".ds-tag",
    ".ds-kbd",
    ".ds-badge",
    ".ds-checkbox__box",
    ".ds-progress__bar",
  ]) {
    expectGround(panel.querySelector(selector) as Element, "--cmp-panel-control-fill");
  }
}

export const Default: Story = {
  render: () => <Controls copy={th} />,
  play: ({ canvasElement }) => expectPanel(canvasElement, th),
};

export const InEnglish: Story = {
  decorators: inEnglish,
  render: () => <Controls copy={en} />,
  play: ({ canvasElement }) => expectPanel(canvasElement, en),
};

/** Tiles inside a panel are white: a row on `--cmp-row-bg`, its own button on the row's fill. */
export const WithTiles: Story = {
  render: () => (
    <Panel title={th.panelTitle} meta={th.panelMeta}>
      <p className="ds-panel__label">{th.rows[0].meta}</p>
      <RowList>
        {th.rows.map((row) => (
          <Row
            key={row.title}
            title={row.title}
            meta={row.meta}
            end={
              <Button variant="secondary" size="sm">
                {row.end}
              </Button>
            }
          />
        ))}
      </RowList>
      <div className="grid grid-cols-2 gap-3">
        <StatTile label={th.rows[0].title} value={12} />
        <StatTile label={th.rows[1].title} value={4} />
      </div>
    </Panel>
  ),
  play: async ({ canvasElement }) => {
    // The label of a line of the panel's content is quiet: the panel's label ink.
    const label = canvasElement.querySelector(".ds-panel__label") as HTMLElement;
    await expect(style(label).color).toBe(resolvedColor(label, "--cmp-panel-label-fg"));
    const rows = canvasElement.querySelectorAll<HTMLElement>(".ds-row");
    await expect(rows).toHaveLength(3);
    for (const row of rows) expectGround(row, "--cmp-row-bg");
    expectGround(
      canvasElement.querySelector(".ds-row button") as Element,
      "--cmp-row-control-fill",
    );
    for (const tile of canvasElement.querySelectorAll(".ds-stat-tile")) {
      expectGround(tile, "--cmp-row-bg");
      await expect(rimOf(tile)).not.toBeNull();
    }
  },
};

const longTitle = th.long;
const { marks } = nodePartsFixtures.th;

/** A state mark at the end of the head (ORV-376): centred on the title, which keeps its height. */
export const EndMark: Story = {
  render: () => (
    <Narrow>
      <div className="flex flex-col gap-3">
        <Panel
          title={longTitle}
          end={<NodeStateMark state="waiting" word={marks.waiting} />}
          data-testid="with"
        >
          <p>{th.rows[0].meta}</p>
        </Panel>
        <Panel title={longTitle} data-testid="without">
          <p>{th.rows[0].meta}</p>
        </Panel>
        <Panel title={th.panelTitle} end={<NodeStateMark state="done" word={marks.done} />}>
          <p>{th.rows[0].meta}</p>
        </Panel>
        <Panel title={th.panelTitle}>
          <p>{th.rows[0].meta}</p>
        </Panel>
      </div>
    </Narrow>
  ),
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    const panels = [...canvasElement.querySelectorAll<HTMLElement>(".ds-panel")];
    const bodyTop = (panel: HTMLElement) =>
      (panel.querySelector("p") as HTMLElement).getBoundingClientRect().top -
      panel.getBoundingClientRect().top;
    // A short title: the head is as high with the mark as without.
    await expect(bodyTop(panels[2] as HTMLElement)).toBeCloseTo(
      bodyTop(panels[3] as HTMLElement),
      0,
    );
    for (const panel of [panels[0], panels[2]] as HTMLElement[]) {
      const box = panel.getBoundingClientRect();
      const title = (
        panel.querySelector(".ds-panel__title") as HTMLElement
      ).getBoundingClientRect();
      const end = (panel.querySelector(".ds-panel__end") as HTMLElement).getBoundingClientRect();
      const inset = lengthToken(panel, "--cmp-panel-padding");
      await expect(end.right).toBeCloseTo(box.right - inset, 0);
      await expect((end.top + end.bottom) / 2).toBeCloseTo((title.top + title.bottom) / 2, 0);
      await expect(title.right).toBeLessThanOrEqual(end.left + 0.5);
      await expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth + 0.5);
    }
  },
};

/** Empty: one line in the secondary ink that says what to do; the panel draws no illustration. */
function EmptyPanel({ copy }: { copy: Copy }) {
  return (
    <Panel title={copy.panelTitle}>
      <p className="text-text-secondary">{copy.empty}</p>
    </Panel>
  );
}

export const Empty: Story = {
  render: () => <EmptyPanel copy={th} />,
  play: async ({ canvasElement }) => {
    const line = within(canvasElement).getByText(th.empty);
    await expect(style(line).color).toBe(resolvedColor(line, "--ds-text-secondary"));
    await expect(canvasElement.querySelector("svg, img")).toBeNull();
  },
};

export const EmptyInEnglish: Story = {
  decorators: inEnglish,
  render: () => <EmptyPanel copy={en} />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(en.empty)).toBeVisible();
  },
};

/** 360 px, a long Thai name without spaces in a field: it scrolls inside the field, the panel never overflows. */
export const LongThaiAt360: Story = {
  render: () => (
    <Narrow>
      <Panel title={th.panelTitle} meta={th.panelMeta}>
        <Field label={th.field}>
          <Input defaultValue={th.long} />
        </Field>
      </Panel>
    </Narrow>
  ),
  play: async ({ canvasElement }) => {
    const panel = canvasElement.querySelector<HTMLElement>(".ds-panel") as HTMLElement;
    const input = panel.querySelector("input") as HTMLElement;
    await expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth + 0.5);
    const box = panel.getBoundingClientRect();
    const field = input.getBoundingClientRect();
    await expect(field.left).toBeGreaterThanOrEqual(box.left - 0.5);
    await expect(field.right).toBeLessThanOrEqual(box.right + 0.5);
    // Head and body keep the panel's padding: the field starts the panel's padding in from its edge.
    await expect(
      Math.abs(field.left - box.left - lengthToken(panel, "--cmp-panel-padding")),
    ).toBeLessThanOrEqual(0.5);
  },
};

/**
 * A Collapsible that is a Panel's child gives up its content's inline inset (R3-F.3): the Panel
 * already insets its content, so the content's text sits on the Panel's content edge, which is the
 * edge of the trigger's box.
 */
export const WithCollapsible: Story = {
  render: () => (
    <Panel title={th.panelTitle} meta={th.panelMeta}>
      <Collapsible>
        <CollapsibleTrigger>{collapsibleFixtures.trigger}</CollapsibleTrigger>
        <CollapsibleContent>{collapsibleFixtures.content}</CollapsibleContent>
      </Collapsible>
    </Panel>
  ),
  play: async ({ canvasElement }) => {
    const panel = canvasElement.querySelector<HTMLElement>(".ds-panel") as HTMLElement;
    await userEvent.click(within(panel).getByRole("button", { name: collapsibleFixtures.trigger }));
    const content = panel.querySelector<HTMLElement>(
      ".ds-collapsible__content:not([hidden])",
    ) as HTMLElement;
    await expect(style(content).paddingInlineStart).toBe("0px");
    await expect(style(content).paddingInlineEnd).toBe("0px");
    const trigger = panel.querySelector(".ds-collapsible__trigger") as HTMLElement;
    const edge = panel.getBoundingClientRect().left + lengthToken(panel, "--cmp-panel-padding");
    await expect(Math.abs(content.getBoundingClientRect().left - edge)).toBeLessThanOrEqual(0.5);
    await expect(
      Math.abs(content.getBoundingClientRect().left - trigger.getBoundingClientRect().left),
    ).toBeLessThanOrEqual(0.5);
  },
};

export const RecipesAndModes: Story = {
  render: () => (
    <Matrix>
      <Panel title={th.panelTitle} meta={th.panelMeta}>
        <Field label={th.field}>
          <Input defaultValue={th.rows[0].title} />
        </Field>
        <Button variant="secondary">{th.rows[1].title}</Button>
        <RowList density="compact">
          <Row title={th.rows[2].title} meta={th.rows[2].meta} />
        </RowList>
      </Panel>
    </Matrix>
  ),
  // Row R3-A.2 and R3-B.7, every set and both modes: the recess has the panel ground and no rim, its
  // controls the card value, its tile the white ground.
  play: async ({ canvasElement }) => {
    const cells = canvasElement.querySelectorAll<HTMLElement>("[data-matrix-cell]");
    await expect(cells).toHaveLength(6);
    for (const cell of cells) {
      const panel = cell.querySelector<HTMLElement>(".ds-panel") as HTMLElement;
      await expect(style(panel).backgroundColor).toBe(resolvedColor(panel, "--cmp-panel-bg"));
      await expect(style(panel).backgroundImage).toBe("none");
      expectGround(panel.querySelector("input") as Element, "--cmp-panel-control-fill");
      expectGround(panel.querySelector("button.ds-button") as Element, "--cmp-panel-control-fill");
      const row = panel.querySelector(".ds-row") as Element;
      expectGround(row, "--cmp-row-bg");
    }
  },
};
