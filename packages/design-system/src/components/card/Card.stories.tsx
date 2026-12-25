import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Badge } from "../badge/Badge";
import { Button } from "../button/Button";
import { fixtures } from "../fixtures";
import { LocaleProvider } from "../../i18n/LocaleProvider";
import {
  emphasisFindings,
  emphasisFindingsInDocument,
  expectFocusBorderForm,
  expectGlass,
  expectGround,
  expectNoGlyphClip,
  expectRimAtRest,
  glassClips,
  groundOf,
  inVitest,
  expectPanelsInColumn,
  expectPanelsInRow,
  parseCssColor,
  resolvedColor,
  rimOf,
} from "../../testing/visual-asserts";
import { atWindow } from "../../testing/window";
import { Backdrop } from "../backdrop/Backdrop";
import { Matrix, Narrow } from "../matrix";
import { Panel as RecordsPanel } from "../panel/Panel";
import { Card, CardFooter, CardTitle, CardValue } from "./Card";
import {
  BrandBookIcon,
  ChevronDownIcon,
  CloseIcon,
  DarkModeIcon,
  LightModeIcon,
  StepsIcon,
} from "../icons";
import { Logo } from "../logo/Logo";
import { Progress } from "../progress/Progress";
import { Row, RowList } from "../row-list/RowList";
import { Spinner } from "../spinner/Spinner";

/** The unit every story shows: a title and a line of secondary text. */
const content = (
  <>
    <CardTitle>{fixtures.mixed}</CardTitle>
    <p className="text-text-secondary">
      Design system และ Product ของทีม แก้ไขล่าสุดเมื่อ 2 ชั่วโมงก่อน
    </p>
  </>
);

const meta = {
  title: "Application/Card",
  component: Card,
  parameters: { layout: "padded" },
  args: { as: "article", children: content },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A static card: a unit with a title, text and actions in the footer. */
export const Default: Story = {
  render: () => (
    <Card as="article">
      {content}
      <CardFooter>
        <Badge>ฉบับร่าง</Badge>
        <Button variant="ghost" size="sm" className="ms-auto">
          เปิด
        </Button>
      </CardFooter>
    </Card>
  ),
  play: async ({ canvasElement }) => {
    // ORV-192 row 18: the paragraph has no type token of its own, so it takes the boundary's body
    // type, 16 / 1.7 (27.2 px), not Tailwind's 16 / 1.5 (24 px).
    const paragraph = canvasElement.querySelector("article p") as HTMLElement;
    await expect(getComputedStyle(paragraph).lineHeight).toBe("27.2px");
    // ORV-275 type-face-1: untyped text is body text, Inter for Latin and looped Sarabun for Thai,
    // never the heading face.
    const stack = getComputedStyle(paragraph).fontFamily;
    await expect(stack).toMatch(/^Inter, Sarabun,/);
    await expect(stack).not.toContain("Anuphan");
  },
};

/** The whole card is one button; its text is its name. Selected renders `aria-pressed` (AC 8). */
export const Interactive: Story = {
  render: () => (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card interactive>{content}</Card>
      <Card interactive selected>
        {content}
      </Card>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const cards = canvas.getAllByRole("button", {
      name: (name: string) => name.includes(fixtures.mixed),
    });
    await expect(cards).toHaveLength(2);
    await expect(cards[0]).toHaveAttribute("aria-pressed", "false");
    await expect(cards[1]).toHaveAttribute("aria-pressed", "true");
  },
};

/** The whole card is one link; selected renders `aria-current`. */
export const Link: Story = {
  render: () => (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card interactive href="#canvas">
        {content}
      </Card>
      <Card interactive href="#design-system" selected>
        {content}
      </Card>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const links = within(canvasElement).getAllByRole("link");
    await expect(links[1]).toHaveAttribute("aria-current", "true");
  },
};

/**
 * Hover shows an edge, focus the ring, pressed the same edge; none is a tint alone (DESIGN.md §7).
 * A synthetic pointer sets no `:hover`, so `parameters.pseudo` forces the hover look on the hover
 * card (spec ORV-84, `hover-force-1`).
 */
export const InteractionStates: Story = {
  parameters: { pseudo: { rootSelector: "body", hover: ['[data-testid="hover"]'] } },
  render: () => (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card interactive data-testid="default">
        {content}
      </Card>
      <Card interactive data-testid="hover">
        {content}
      </Card>
      <Card interactive data-testid="focus">
        {content}
      </Card>
      <Card interactive data-testid="press">
        {content}
      </Card>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.pointer({ keys: "[MouseLeft>]", target: canvas.getByTestId("press") });
    await userEvent.hover(canvas.getByTestId("hover"));
    canvas.getByTestId("focus").focus();
    await expect(canvas.getByTestId("focus")).toHaveFocus();
    await waitFor(() =>
      expect(getComputedStyle(canvas.getByTestId("hover")).borderColor).not.toBe(
        getComputedStyle(canvas.getByTestId("default")).borderColor,
      ),
    );
    // Border form (ORV-192 row 9): the card's own border turns focus.ring, no outline beside it.
    // The rim is under the focus line, not beside it (design R2-A.5): while the card holds
    // keyboard focus the layer is still drawn and the border over it is the line.
    await expect(canvas.getByTestId("focus").matches(":focus-visible")).toBe(true);
    await expect(rimOf(canvas.getByTestId("focus")), "the rim stays under the line").not.toBeNull();
    await expectFocusBorderForm(canvas.getByTestId("focus"));
    // A resting card draws the rim under its own border.
    expectRimAtRest(canvas.getByTestId("default"), "--cmp-card-border");
  },
};

/** A static selected card: `surface.selected` and a `selection.fg` edge; the list labels what selected means. */
export const Selected: Story = {
  render: () => (
    <ul aria-label="โปรเจกต์ (เลือกอยู่ 1)" className="grid list-none gap-4 p-0 sm:grid-cols-2">
      <Card as="li">{content}</Card>
      <Card as="li" selected aria-label={`${fixtures.mixed}, เลือกอยู่`}>
        {content}
      </Card>
    </ul>
  ),
};

/** The airy bento (DESIGN.md §2): borderless cards on the canvas, a numeral tile with `CardValue`, one lime badge at most. */
export const Bento: Story = {
  render: () => (
    <div className="grid gap-4 sm:grid-cols-3">
      <Card as="article">
        <CardTitle>โปรเจกต์ที่กำลังทำ</CardTitle>
        <CardValue>12</CardValue>
        <p className="text-text-secondary">เพิ่มขึ้น 3 จากสัปดาห์ก่อน</p>
      </Card>
      <Card as="article">
        <CardTitle>การตัดสินใจที่มีเหตุผลกำกับ</CardTitle>
        <CardValue>98%</CardValue>
        <p className="text-text-secondary">จาก 412 รายการ</p>
      </Card>
      <Card as="article">
        <CardTitle>รอรีวิว</CardTitle>
        <CardValue>4</CardValue>
        <CardFooter>
          <Badge variant="brand">Intent Engine</Badge>
        </CardFooter>
      </Card>
    </div>
  ),
};

/** 360 px with a long Thai name without spaces: the title wraps inside the card, nothing overflows. */
export const LongContentAt360: Story = {
  render: () => (
    <Narrow>
      <Card as="article">
        <CardTitle>{fixtures.longThai}</CardTitle>
        <p className="text-text-secondary">{fixtures.longLatin}</p>
        <CardFooter>
          <Badge>{fixtures.missingLabel}</Badge>
        </CardFooter>
      </Card>
    </Narrow>
  ),
};

/** Mock words for the planes: a name the person wrote, one sentence, a figure. */
const planeCopy = {
  th: {
    label: "ชื่อแบรนด์ที่ตกลงแล้ว",
    statement: "บ้านกาแฟ",
    note: "คุณเขียนเอง",
    numeral: "412",
    message: "ผลนี้ยังไม่ได้ยืนยัน",
    detail: "ตรวจกับบรีฟก่อนใช้ต่อ",
    action: "เปิดบรีฟ",
    panel: "โปรเจกต์ที่กำลังทำ",
    panelLine: "ข้อมูลตัวอย่าง",
  },
  en: {
    label: "Agreed brand name",
    statement: "Baan Coffee",
    note: "You wrote it",
    numeral: "412",
    message: "This result is not confirmed yet",
    detail: "Check it against the brief before you use it",
    action: "Open the brief",
    panel: "Projects in progress",
    panelLine: "Sample data",
  },
} as const;
type PlaneCopy = (typeof planeCopy)[keyof typeof planeCopy];

const inEnglish: NonNullable<Story["decorators"]> = [
  (Story) => <LocaleProvider locale="en">{Story()}</LocaleProvider>,
];

function EmphasisCard({ copy }: { copy: PlaneCopy }) {
  return (
    <Card variant="emphasis" as="article">
      <CardTitle>{copy.label}</CardTitle>
      <p className="text-heading-md">{copy.statement}</p>
      <p className="text-body-sm">{copy.note}</p>
    </Card>
  );
}

/** Row R3-A.4: a gradient plane, the plane's ink, no rim, no line round it. */
async function expectEmphasis(canvasElement: HTMLElement) {
  const card = canvasElement.querySelector<HTMLElement>(
    '.ds-card[data-variant="emphasis"]',
  ) as HTMLElement;
  const style = getComputedStyle(card);
  await expect(style.backgroundImage.startsWith("radial-gradient(")).toBe(true);
  await expect(style.color).toBe(resolvedColor(card, "--cmp-card-fg-emphasis"));
  await expect(rimOf(card)).toBeNull();
  await expect(parseCssColor(style.borderTopColor)[3], "a plane has no line round it").toBe(0);
  // Text in the card takes the plane's ink by inheritance: the title and the lines read it.
  for (const text of card.querySelectorAll("h3, p")) {
    await expect(getComputedStyle(text).color).toBe(style.color);
  }
  await expect(emphasisFindings(canvasElement)).toEqual([]);
}

/** The view's one decided statement: a label, the statement, one sentence, all in the plane's ink. */
export const Emphasis: Story = {
  render: () => <EmphasisCard copy={planeCopy.th} />,
  play: ({ canvasElement }) => expectEmphasis(canvasElement),
};

export const EmphasisInEnglish: Story = {
  decorators: inEnglish,
  render: () => <EmphasisCard copy={planeCopy.en} />,
  play: ({ canvasElement }) => expectEmphasis(canvasElement),
};

/** A lead number on the plane: `CardValue` takes the plane's ink through the re-pointed value ink. */
export const EmphasisNumeral: Story = {
  render: () => (
    <Card variant="emphasis" as="article">
      <CardTitle>{planeCopy.th.panel}</CardTitle>
      <CardValue>{planeCopy.th.numeral}</CardValue>
      <p className="text-body-sm">{planeCopy.th.panelLine}</p>
    </Card>
  ),
  play: async ({ canvasElement }) => {
    await expectEmphasis(canvasElement);
    const card = canvasElement.querySelector(".ds-card") as HTMLElement;
    const value = card.querySelector(".ds-card__value") as HTMLElement;
    await expect(getComputedStyle(value).color).toBe(getComputedStyle(card).color);
  },
};

/** 360 px, a long Thai name without spaces: the statement wraps inside the plane. */
export const EmphasisLongThaiAt360: Story = {
  render: () => (
    <Narrow>
      <Card variant="emphasis" as="article">
        <CardTitle>{planeCopy.th.label}</CardTitle>
        <p className="text-heading-md">{fixtures.longThai}</p>
        <p className="text-body-sm">{fixtures.longLatin}</p>
      </Card>
    </Narrow>
  ),
  play: async ({ canvasElement }) => {
    await expectEmphasis(canvasElement);
    const card = canvasElement.querySelector(".ds-card") as HTMLElement;
    await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth + 0.5);
    const box = card.getBoundingClientRect();
    for (const text of card.querySelectorAll("p")) {
      await expect(text.getBoundingClientRect().right).toBeLessThanOrEqual(box.right + 0.5);
    }
  },
};

function InverseCard({ copy }: { copy: PlaneCopy }) {
  return (
    <Card variant="inverse" as="article">
      <CardTitle>{copy.message}</CardTitle>
      <p className="ds-card__secondary">{copy.detail}</p>
      <Button variant="secondary" size="sm" className="self-start">
        {copy.action}
      </Button>
    </Card>
  );
}

/** Row R3-A.5: the inverse ground, one action on the toast's fill, its focus line in the card's ink. */
async function expectInverse(canvasElement: HTMLElement) {
  const card = canvasElement.querySelector<HTMLElement>(
    '.ds-card[data-variant="inverse"]',
  ) as HTMLElement;
  expectGround(card, "--cmp-card-bg-inverse");
  await expect(getComputedStyle(card).color).toBe(resolvedColor(card, "--cmp-card-fg-inverse"));
  const secondary = card.querySelector(".ds-card__secondary") as HTMLElement;
  await expect(getComputedStyle(secondary).color).toBe(
    resolvedColor(card, "--cmp-card-fg-inverse-secondary"),
  );
  const action = within(card).getByRole("button");
  await expect(groundOf(action)[3], "the action's fill is translucent").toBeLessThan(1);
  await userEvent.tab();
  await expect(action).toHaveFocus();
  // The border may be mid-transition for a frame: wait for the ink, never for a fixed time.
  // The ink is read before the wait: `resolvedColor` adds a probe to the card, and a DOM change
  // inside `waitFor` runs its callback again.
  const ink = resolvedColor(card, "--cmp-card-fg-inverse");
  await waitFor(() => expect(getComputedStyle(action).borderTopColor).toBe(ink));
}

export const Inverse: Story = {
  render: () => <InverseCard copy={planeCopy.th} />,
  play: ({ canvasElement }) => expectInverse(canvasElement),
};

export const InverseInEnglish: Story = {
  decorators: inEnglish,
  render: () => <InverseCard copy={planeCopy.en} />,
  play: ({ canvasElement }) => expectInverse(canvasElement),
};

function TopPanel({ copy }: { copy: PlaneCopy }) {
  return (
    <Backdrop className="p-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card variant="panel" as="article">
          <CardTitle>{copy.panel}</CardTitle>
          <p className="text-text-secondary">{copy.panelLine}</p>
        </Card>
        <Card variant="panel" interactive>
          <CardTitle>{copy.panel}</CardTitle>
          <p className="text-text-secondary">{copy.panelLine}</p>
        </Card>
        <Card variant="panel" interactive selected>
          <CardTitle>{copy.panel}</CardTitle>
          <p className="text-text-secondary">{copy.panelLine}</p>
        </Card>
      </div>
    </Backdrop>
  );
}

/** Row R3-A.6: glass at the panel share, the rim layer; a selected panel is opaque. */
async function expectTopPanel(canvasElement: HTMLElement) {
  const [rest, interactive, selected] = Array.from(
    canvasElement.querySelectorAll<HTMLElement>('.ds-card[data-variant="panel"]'),
  ) as [HTMLElement, HTMLElement, HTMLElement];
  const share = expectGlass(rest, "--cmp-card-panel", "--cmp-card-panel-bg");
  await expect(share).toBeCloseTo(glassClips() ? 0.6 : 1, 2);
  expectGlass(interactive, "--cmp-card-panel", "--cmp-card-panel-bg");
  await expect(getComputedStyle(rest).backgroundImage.match(/linear-gradient\(/g)).toHaveLength(2);
  expectGround(selected, "--cmp-card-bg-selected");
  await expect(groundOf(selected)[3]).toBe(1);
  // ORV-329 P6: three panels of one width, height and top in a row, one column at 360.
  if (inVitest) {
    await atWindow(1280, 800, async () => expectPanelsInRow([rest, interactive, selected]));
    await atWindow(360, 800, async () => expectPanelsInColumn([rest, interactive, selected]));
  }
}

export const Panel: Story = {
  render: () => <TopPanel copy={planeCopy.th} />,
  play: ({ canvasElement }) => expectTopPanel(canvasElement),
};

export const PanelInEnglish: Story = {
  decorators: inEnglish,
  render: () => <TopPanel copy={planeCopy.en} />,
  play: ({ canvasElement }) => expectTopPanel(canvasElement),
};

/**
 * The tripwire of `uil-emphasis-1` (spec row 26): the project `afterEach` reads every story's canvas,
 * so a story that held two emphasis cards would fail there. This play proves the reader sees two: it
 * builds a sample of two emphasis cards in one view outside the canvas, so the project check passes,
 * reads it and expects one finding, then removes it.
 */
export const EmphasisRule: Story = {
  render: () => <EmphasisCard copy={planeCopy.th} />,
  play: async ({ canvasElement }) => {
    await expect(emphasisFindings(canvasElement)).toEqual([]);
    const sample = document.createElement("div");
    sample.innerHTML =
      '<div class="ds-card" data-variant="emphasis"></div><div class="ds-card" data-variant="emphasis"></div>';
    document.body.append(sample);
    try {
      await expect(emphasisFindings(sample)).toEqual([
        "the view holds 2 emphasis cards, at most 1",
      ]);
    } finally {
      sample.remove();
    }
  },
};

/**
 * The tripwire of the portaled layer (spec rows 26 and 28): a dialog holding two emphasis cards,
 * built in the document body outside the canvas as a Dialog portals there, is one finding. The
 * sample is taken out before the project check reads the document.
 */
export const EmphasisRuleInDialog: Story = {
  render: () => <EmphasisCard copy={planeCopy.th} />,
  play: async ({ canvasElement }) => {
    await expect(emphasisFindingsInDocument(canvasElement)).toEqual([]);
    const sample = document.createElement("div");
    sample.setAttribute("role", "dialog");
    sample.innerHTML =
      '<div class="ds-card" data-variant="emphasis"></div><div class="ds-card" data-variant="emphasis"></div>';
    document.body.append(sample);
    try {
      await expect(emphasisFindingsInDocument(canvasElement)).toEqual([
        "the open dialog holds 2 emphasis cards, at most 1",
      ]);
    } finally {
      sample.remove();
    }
  },
};

export const RecipesAndModes: Story = {
  render: () => (
    <Matrix>
      <Card as="article">{content}</Card>
      <Card interactive>{content}</Card>
      <Card interactive selected>
        {content}
      </Card>
      <EmphasisCard copy={planeCopy.th} />
      <InverseCard copy={planeCopy.th} />
      <Backdrop className="p-4">
        <Card variant="panel" as="article">
          {content}
        </Card>
      </Backdrop>
    </Matrix>
  ),
  // Row 14, every set and both modes: a resting card draws the `container` rim under its border
  // (transparent, or Professional's `border.card` line over it) on its own ground; a selected card
  // changes the ground through `--_g`, so the rim is still drawn under the selection line.
  play: async ({ canvasElement }) => {
    const cells = canvasElement.querySelectorAll<HTMLElement>("[data-matrix-cell]");
    await expect(cells).toHaveLength(6);
    for (const cell of cells) {
      const [rest, interactive, selected] = Array.from(
        cell.querySelectorAll<HTMLElement>(".ds-card"),
      ) as [HTMLElement, HTMLElement, HTMLElement];
      for (const card of [rest, interactive]) {
        expectRimAtRest(card, "--cmp-card-border");
        expectGround(card, "--cmp-card-bg");
      }
      expectGround(selected, "--cmp-card-bg-selected");
      await expect(rimOf(selected), "the selected card keeps its rim layer").not.toBeNull();
      // One plane of each kind per cell, and the top panel's glass (the share is 0.60 in neutral
      // light where the browser can clip, 1 everywhere else).
      const emphasis = cell.querySelector('.ds-card[data-variant="emphasis"]') as HTMLElement;
      await expect(getComputedStyle(emphasis).backgroundImage.startsWith("radial-gradient(")).toBe(
        true,
      );
      await expect(getComputedStyle(emphasis).color).toBe(
        resolvedColor(emphasis, "--cmp-card-fg-emphasis"),
      );
      expectGround(
        cell.querySelector('.ds-card[data-variant="inverse"]') as HTMLElement,
        "--cmp-card-bg-inverse",
      );
      const share = expectGlass(
        cell.querySelector('.ds-card[data-variant="panel"]') as HTMLElement,
        "--cmp-card-panel",
        "--cmp-card-panel-bg",
      );
      const neutralLight =
        cell.getAttribute("data-matrix-profile") === "neutral" &&
        cell.getAttribute("data-matrix-mode") === "light";
      await expect(share).toBeCloseTo(neutralLight && glassClips() ? 0.6 : 1, 2);
    }
  },
};

/* The float card and its bar (ORV-379 design 14): the parts that float over a canvas. Fixture
 * words; nothing here is a screen. ------------------------------------------------------------- */

const FLOAT = {
  th: {
    brand: "คาเฟ่ริมคลอง",
    longBrand: "บริษัทพัฒนาซอฟต์แวร์เพื่อธุรกิจขนาดเล็กและกลาง",
    all: "ทุกขั้นตอน",
    parts: ["สิ่งที่คุณเล่า", "กลยุทธ์แบรนด์", "หน้าตาแบรนด์"],
    theme: "เปลี่ยนเป็นธีมสว่าง",
    working: "AI กำลังร่าง เติมแล้ว 4 จาก 9",
    what: "กำลังร่างบุคลิกของแบรนด์และแนวคิดหลัก",
    meter: "เติมแล้ว",
    stop: "หยุดก่อน",
    steps: ["จุดยืน", "บุคลิกของแบรนด์", "ชื่อแบรนด์"],
    state: "รอให้คุณเลือก",
    note: "เลือกขั้นนี้ตามกฎที่ตั้งไว้จากสิ่งที่อยู่บนกระดาน",
    close: "ปิดรายการขั้นตอน",
  },
  en: {
    brand: "Canal Cafe",
    longBrand: "The Canalside Coffee Roasting and Pastry Company of Thonburi",
    all: "All steps",
    parts: ["What you told", "Brand strategy", "Brand look"],
    theme: "Switch to the dark theme",
    working: "AI is drafting, 4 of 9 filled",
    what: "Drafting the brand's personality and its big idea.",
    meter: "Filled",
    stop: "Stop",
    steps: ["Positioning", "Brand personality", "Brand name"],
    state: "Waiting for you",
    note: "This step was picked by a rule, from what is on the board.",
    close: "Close the list of steps",
  },
} as const;

type FloatLang = keyof typeof FLOAT;

/** The top row: the brand's bar, the parts of the board, the theme's and the Brand Book. */
function FloatTopRow({ lang, long = false }: { lang: FloatLang; long?: boolean }) {
  const words = FLOAT[lang];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Card variant="float" shape="bar" data-testid="brand">
        <Button
          variant="ghost"
          className="max-w-[232px] min-w-0"
          aria-haspopup="menu"
          aria-expanded
        >
          <Logo kind="mark" decorative />
          <span className="min-w-0 truncate" data-testid="brand-name">
            {long ? words.longBrand : words.brand}
          </span>
          <ChevronDownIcon className="size-4 shrink-0" />
        </Button>
      </Card>
      <Card variant="float" shape="bar" data-testid="parts">
        <Button variant="ghost" iconOnly aria-label={words.all} aria-expanded>
          <StepsIcon className="size-5" />
        </Button>
        {words.parts.map((part, index) => (
          <Button
            key={part}
            variant="ghost"
            size="sm"
            {...(index === 1 ? { "aria-current": "true" as const } : {})}
          >
            <span>0{index + 1}</span>
            <span className="truncate" data-testid="part-name">
              {part}
            </span>
            <Badge size="sm" variant={index === 0 ? "success" : "neutral"}>
              {index === 0 ? "4/4" : "3/5"}
            </Badge>
          </Button>
        ))}
      </Card>
      <Card variant="float" shape="bar" data-testid="theme">
        <Button variant="ghost" iconOnly aria-label={words.theme}>
          {lang === "th" ? (
            <LightModeIcon className="size-4" />
          ) : (
            <DarkModeIcon className="size-4" />
          )}
        </Button>
      </Card>
      {/* A pill of its own, outside every bar: no ring round the one primary action. */}
      <Button
        variant="primary"
        className="min-h-11!"
        iconLeading={<BrandBookIcon />}
        data-testid="book"
      >
        Brand Book
      </Button>
    </div>
  );
}

/** The line while AI works: the live edge, the strong words, the quiet words, the meter, stop. */
function FloatLine({ lang, pressed = false }: { lang: FloatLang; pressed?: boolean }) {
  const words = FLOAT[lang];
  return (
    <div className="flex">
      <Card variant="float" shape="bar" live data-testid="line">
        <span className="ps-2">
          <Spinner label={words.working} labelHidden />
        </span>
        <span className="min-w-0 px-1 text-label-md" data-testid="strong">
          {words.working}
        </span>
        <span
          className="min-w-0 pe-1 font-body text-body-xs text-text-secondary"
          data-testid="quiet"
        >
          {words.what}
        </span>
        <span className="me-1 w-18 shrink-0">
          <Progress label={words.meter} labelHidden value={4} max={9} size="sm" />
        </span>
        <Button variant={pressed ? "primary" : "secondary"} size="sm" loading={pressed}>
          {words.stop}
        </Button>
      </Card>
    </div>
  );
}

/** A side card with a list on it: a head, a note and rows that take the card's own value. */
function FloatList({ lang }: { lang: FloatLang }) {
  const words = FLOAT[lang];
  return (
    <div className="max-w-[332px]">
      <Card variant="float" data-testid="list">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="font-display">{words.all}</CardTitle>
          <Button variant="ghost" size="sm" iconOnly aria-label={words.close}>
            <CloseIcon className="size-4" />
          </Button>
        </div>
        <p className="m-0 text-body-xs text-text-secondary">{words.note}</p>
        <RowList density="compact">
          {words.steps.map((step, index) => (
            <Row
              key={step}
              title={step}
              selected={index === 0}
              onClick={() => undefined}
              end={<span className="text-body-xs text-text-secondary">{words.state}</span>}
            />
          ))}
        </RowList>
        <RecordsPanel title={words.meter} titleAs="h4">
          <RowList density="compact">
            <Row title={<span data-testid="in-panel">{words.what}</span>} />
          </RowList>
        </RecordsPanel>
      </Card>
      {/* The list in the dialog that covers the board, under 1024 px. */}
      <div data-chrome-rows="">
        <RowList density="compact">
          <Row title={<span data-testid="in-dialog">{words.all}</span>} />
        </RowList>
      </div>
    </div>
  );
}

const CHROME_STACK = /^Inter, Anuphan,/;
const BODY_STACK = /^Inter, Sarabun,/;
const family = (el: Element) => getComputedStyle(el).fontFamily;
const heightOf = (el: Element) => el.getBoundingClientRect().height;

async function playTopRow(root: HTMLElement, lang: FloatLang) {
  const canvas = within(root);
  const words = FLOAT[lang];
  await document.fonts.ready;
  const book = canvas.getByTestId("book");
  await expect(heightOf(book)).toBeCloseTo(44, 0);
  await expect(book.closest(".ds-card")).toBeNull();
  // The open list button has the selection look; the menu's trigger, open too, does not.
  const list = canvas.getByRole("button", { name: words.all });
  await expect(getComputedStyle(list).backgroundColor).toBe(
    resolvedColor(list, "--ds-selection-bg"),
  );
  await expect(getComputedStyle(list).color).toBe(resolvedColor(list, "--ds-selection-fg"));
  const brand = canvas.getByTestId("brand-name").closest("button") as HTMLElement;
  await expect(brand).toHaveAttribute("aria-expanded", "true");
  await expect(getComputedStyle(brand).backgroundColor).toBe("rgba(0, 0, 0, 0)");
  for (const id of ["brand", "parts", "theme"]) {
    const bar = canvas.getByTestId(id);
    await expect(heightOf(bar), id).toBeCloseTo(44, 0);
    await expect(getComputedStyle(bar).borderTopLeftRadius).toBe("22px");
    expectGround(bar, "--cmp-card-float-bg");
    expectRimAtRest(bar, "--cmp-card-border");
    await expect(getComputedStyle(bar).boxShadow).not.toBe("none");
    // Every control is 2 px (a 40 px one) or 6 px (a 32 px one) inside its bar, all round.
    for (const button of bar.querySelectorAll("button")) {
      const inner = button.getBoundingClientRect();
      const outer = bar.getBoundingClientRect();
      const room = (44 - inner.height) / 2;
      await expect(inner.top - outer.top).toBeCloseTo(room, 0);
      await expect(outer.bottom - inner.bottom).toBeCloseTo(room, 0);
    }
  }
  // The theme's bar is a circle: 40 px of control, 2 px of bar on each side.
  await expect(canvas.getByTestId("theme").getBoundingClientRect().width).toBeCloseTo(44, 0);
  // One-line labels are the chrome face; size and weight stay the control's.
  const name = canvas.getByTestId("brand-name");
  await expect(family(name)).toMatch(CHROME_STACK);
  await expect(family(canvas.getAllByTestId("part-name")[0] as Element)).toMatch(CHROME_STACK);
  for (const badge of root.querySelectorAll(".ds-badge")) {
    await expect(family(badge)).toMatch(CHROME_STACK);
  }
  await expect(getComputedStyle(name).fontSize).toBe("14px");
  // No Thai mark is cut, in the brand's name (which is cut with an ellipsis) or in the parts.
  expectNoGlyphClip(name);
  for (const part of canvas.getAllByTestId("part-name")) expectNoGlyphClip(part);
  // The focus halo of one control stops before its neighbour: 4 px between them.
  const [first, second] = [...canvas.getByTestId("parts").querySelectorAll("button")];
  await expect(
    (second as Element).getBoundingClientRect().left -
      (first as Element).getBoundingClientRect().right,
  ).toBeCloseTo(4, 0);
  await expect(canvas.getByRole("button", { name: words.all })).toBeVisible();
}

/** The top row in Thai, dark: four bars of 44 px, each label one line in the chrome face. */
export const FloatBar: Story = {
  globals: { mode: "dark" },
  render: () => <FloatTopRow lang="th" />,
  play: async ({ canvasElement }) => playTopRow(canvasElement, "th"),
};

/** The top row in English, light. */
export const FloatBarInEnglish: Story = {
  globals: { locale: "en", mode: "light" },
  render: () => <FloatTopRow lang="en" />,
  play: async ({ canvasElement }) => playTopRow(canvasElement, "en"),
};

/** A long Thai name without spaces is cut with an ellipsis, no mark cut. */
export const FloatBarLongName: Story = {
  render: () => <FloatTopRow lang="th" long />,
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    const name = within(canvasElement).getByTestId("brand-name");
    await expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
    await expect(getComputedStyle(name).textOverflow).toBe("ellipsis");
    expectNoGlyphClip(name);
    const bar = within(canvasElement).getByTestId("brand");
    await expect(bar.getBoundingClientRect().width).toBeLessThanOrEqual(236);
  },
};

async function playLine(root: HTMLElement) {
  const canvas = within(root);
  await document.fonts.ready;
  const line = canvas.getByTestId("line");
  await expect(line).toHaveAttribute("data-live", "");
  // The edge runs from the one gradient colour to the other and stands still.
  const image = getComputedStyle(line).backgroundImage;
  await expect(image).toContain("120deg");
  await expect(image).toContain(resolvedColor(line, "--ds-ai-gradient-start"));
  await expect(image).toContain(resolvedColor(line, "--ds-ai-gradient-end"));
  await expect(getComputedStyle(line).animationName).toBe("none");
  await expect(getComputedStyle(line.querySelector(".ds-spinner__ring") as Element).color).toBe(
    resolvedColor(line, "--ds-ai-gradient-start"),
  );
  // Strong words in the chrome face, text to read in the body face.
  await expect(family(canvas.getByTestId("strong"))).toMatch(CHROME_STACK);
  await expect(family(canvas.getByTestId("quiet"))).toMatch(BODY_STACK);
}

/** The line while AI works, Thai, dark: the live edge, one row. */
export const FloatLiveLine: Story = {
  globals: { mode: "dark" },
  render: () => <FloatLine lang="th" />,
  play: async ({ canvasElement }) => playLine(canvasElement),
};

/** A press on the line's button is under way: its ring keeps the button's ink, not the line's. */
export const FloatLiveLinePressed: Story = {
  globals: { mode: "dark" },
  render: () => <FloatLine lang="th" pressed />,
  play: async ({ canvasElement }) => {
    const line = within(canvasElement).getByTestId("line");
    const button = line.querySelector<HTMLElement>(".ds-button") as HTMLElement;
    const ringIn = (el: Element) =>
      getComputedStyle(el.querySelector(".ds-spinner__ring") as Element).color;
    await expect(ringIn(button)).toBe(getComputedStyle(button).color);
    await expect(ringIn(line)).toBe(resolvedColor(line, "--ds-ai-gradient-start"));
  },
};

/** The live line in English, light. */
export const FloatLiveLineInEnglish: Story = {
  globals: { locale: "en", mode: "light" },
  render: () => <FloatLine lang="en" />,
  play: async ({ canvasElement }) => playLine(canvasElement),
};

async function playList(root: HTMLElement) {
  const canvas = within(root);
  const list = canvas.getByTestId("list");
  const style = getComputedStyle(list);
  await expect(style.paddingTop).toBe("16px");
  await expect(style.rowGap).toBe("12px");
  await expect(style.borderTopLeftRadius).toBe("24px");
  await expect(style.boxShadow).not.toBe("none");
  expectGround(list, "--cmp-card-float-bg");
  expectRimAtRest(list, "--cmp-card-border");
  const rows = [...list.querySelectorAll<HTMLElement>(".ds-row")].filter(
    (row) => row.closest(".ds-panel") === null,
  );
  // A row straight on it takes the card's own value: its rim alone sets it off.
  expectGround(rows[1] as HTMLElement, "--cmp-row-bg");
  for (const row of rows) await expect(family(row)).toMatch(CHROME_STACK);
  // A row in a panel on the card is text to read; the dialog's list is chrome.
  await expect(family(canvas.getByTestId("in-panel"))).toMatch(BODY_STACK);
  await expect(family(canvas.getByTestId("in-dialog"))).toMatch(CHROME_STACK);
  // The note is text to read.
  await expect(family(list.querySelector("p") as Element)).toMatch(BODY_STACK);
}

/** The side card with a list, Thai, dark. */
export const FloatSideCard: Story = {
  globals: { mode: "dark" },
  render: () => <FloatList lang="th" />,
  play: async ({ canvasElement }) => playList(canvasElement),
};

/** The side card in English, light. */
export const FloatSideCardInEnglish: Story = {
  globals: { locale: "en", mode: "light" },
  render: () => <FloatList lang="en" />,
  play: async ({ canvasElement }) => playList(canvasElement),
};

/** The float card, its bar and the live edge under every profile in both modes. */
export const FloatRecipesAndModes: Story = {
  render: () => (
    <Matrix>
      <FloatTopRow lang="th" />
      <FloatLine lang="th" />
      <FloatList lang="th" />
    </Matrix>
  ),
  play: async ({ canvasElement }) => {
    const cells = canvasElement.querySelectorAll<HTMLElement>("[data-matrix-cell]");
    await expect(cells).toHaveLength(6);
    for (const cell of cells) {
      for (const card of cell.querySelectorAll<HTMLElement>('.ds-card[data-variant="float"]')) {
        expectGround(card, "--cmp-card-float-bg");
        await expect(rimOf(card)).not.toBeNull();
      }
    }
  },
};

/** Runs `check` with a finger for a pointer. Vitest's Chromium only; the static Storybook skips it. */
async function withFinger(check: () => Promise<void>) {
  if (!inVitest) return;
  const { cdp } = await import("vitest/browser");
  const session = cdp();
  const touch = (enabled: boolean) =>
    session.send("Emulation.setTouchEmulationEnabled", { enabled, maxTouchPoints: 1 });
  await touch(true);
  try {
    expect(matchMedia("(pointer: coarse)").matches).toBe(true);
    await check();
  } finally {
    await touch(false);
  }
}

/** For a finger the X at the head of a side card takes a press 44 px high and wide. */
export const FloatSideCardForAFinger: Story = {
  render: () => <FloatList lang="th" />,
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    await withFinger(async () => {
      const close = within(canvasElement).getByRole("button", { name: FLOAT.th.close });
      const box = close.getBoundingClientRect();
      await expect(box.height).toBeCloseTo(32, 0);
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      for (const [dx, dy] of [
        [-21.5, 0],
        [21.5, 0],
        [0, -21.5],
        [0, 21.5],
      ] as const) {
        const hit = document.elementFromPoint(x + dx, y + dy);
        await expect(close.contains(hit), `${dx}, ${dy}`).toBe(true);
      }
    });
  },
};

/** For a finger the look stays and each control's hit area is 44 high, out to its bar's edges. */
export const FloatBarForAFinger: Story = {
  render: () => <FloatTopRow lang="th" />,
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    await withFinger(async () => {
      await expect(heightOf(within(canvasElement).getByTestId("book"))).toBeCloseTo(44, 0);
      for (const id of ["brand", "parts", "theme"]) {
        const bar = within(canvasElement).getByTestId(id);
        await expect(heightOf(bar), id).toBeCloseTo(44, 0);
        const outer = bar.getBoundingClientRect();
        for (const button of bar.querySelectorAll("button")) {
          const box = button.getBoundingClientRect();
          const x = box.left + box.width / 2;
          for (const y of [outer.top + 0.5, outer.bottom - 0.5]) {
            const hit = document.elementFromPoint(x, y);
            await expect(button.contains(hit), `${id} at ${y - outer.top}`).toBe(true);
          }
        }
      }
    });
  },
};
