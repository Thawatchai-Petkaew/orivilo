import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState, type ComponentType } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Field } from "../field/Field";
import { fixtures } from "../fixtures";
import { resolvedColor } from "../../testing/visual-asserts";
import { Matrix, Narrow } from "../matrix";
import { Textarea } from "./Textarea";

/** A Field around the story, for stories of one textarea. Storybook adds a meta decorator to every
 * story (a story's `decorators: []` does not remove it), so each story that wants it names it. */
const inField = (Story: ComponentType) => (
  <div className="max-w-md">
    <Field label="บรีฟ">
      <Story />
    </Field>
  </div>
);

/** The same Field, disabled too, as a person would build a disabled field (G1, as Input's since C16). */
const inDisabledField = (Story: ComponentType) => (
  <div className="max-w-md">
    <Field label="บรีฟ" disabled>
      <Story />
    </Field>
  </div>
);

const meta = {
  title: "Base/Textarea",
  component: Textarea,
  args: { placeholder: "เล่าสั้น ๆ ว่าแบรนด์นี้ทำอะไรและเพื่อใคร" },
  parameters: { layout: "padded" },
} satisfies Meta<typeof Textarea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { decorators: [inField] };

export const Sizes: Story = {
  render: (args) => (
    <div className="flex max-w-md flex-col gap-4">
      <Field label="เล็ก">
        <Textarea {...args} size="sm" />
      </Field>
      <Field label="กลาง">
        <Textarea {...args} size="md" />
      </Field>
      <Field label="ใหญ่">
        <Textarea {...args} size="lg" />
      </Field>
    </div>
  ),
  play: ({ canvasElement }) => {
    // No Field nested in a Field: a meta decorator wrapping these stories would break labels.
    expect(canvasElement.querySelectorAll(".ds-field .ds-field")).toHaveLength(0);
  },
};

/** A synthetic pointer sets no `:hover`, so `parameters.pseudo` forces the hover look (spec ORV-84, `hover-force-1`). */
export const InteractionStates: Story = {
  parameters: { pseudo: { rootSelector: "body", hover: ['[data-testid="hover"]'] } },
  render: (args) => (
    <div className="flex max-w-md flex-col gap-4">
      <Field label="Default">
        <Textarea {...args} data-testid="default" />
      </Field>
      <Field label="Hover">
        <Textarea {...args} data-testid="hover" />
      </Field>
      <Field label="Focus">
        <Textarea {...args} data-testid="focus" />
      </Field>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.hover(canvas.getByTestId("hover"));
    canvas.getByTestId("focus").focus();
    await expect(canvas.getByTestId("focus")).toHaveFocus();
    await waitFor(() =>
      expect(getComputedStyle(canvas.getByTestId("hover")).borderColor).not.toBe(
        getComputedStyle(canvas.getByTestId("default")).borderColor,
      ),
    );
  },
};

/** Grows from `rows` to `maxRows`, then scrolls (AC 9). */
export const AutoGrow: Story = {
  decorators: [inField],
  args: { rows: 2, maxRows: 4 },
  play: async ({ canvasElement }) => {
    const textarea = within(canvasElement).getByLabelText("บรีฟ") as HTMLTextAreaElement;
    const start = textarea.getBoundingClientRect().height;
    await userEvent.click(textarea);
    await userEvent.keyboard("หนึ่ง{Enter}สอง{Enter}สาม");
    await waitFor(() => expect(textarea.getBoundingClientRect().height).toBeGreaterThan(start));
    const atThree = textarea.getBoundingClientRect().height;
    await expect(textarea.style.overflowY).toBe("hidden");
    await userEvent.keyboard("{Enter}สี่{Enter}ห้า{Enter}หก{Enter}เจ็ด");
    await waitFor(() => expect(textarea.style.overflowY).toBe("auto"));
    const bounded = textarea.getBoundingClientRect().height;
    await expect(bounded).toBeGreaterThan(atThree);
    await expect(bounded).toBeLessThan(atThree * 2);
  },
};

/** A narrower container wraps more lines: the box fits itself again, so no typed line is hidden. */
export const FitsAgainWhenNarrower: Story = {
  decorators: [inField],
  args: {
    rows: 1,
    defaultValue: [
      "How is this different from a chain cafe?",
      "จุดยืนนี้ต่างจากร้านแฟรนไชส์ตรงไหน",
      "And who is our main customer, really?",
    ].join("\n"),
  },
  play: async ({ canvasElement }) => {
    const textarea = within(canvasElement).getByLabelText("บรีฟ") as HTMLTextAreaElement;
    const holder = textarea.closest<HTMLElement>(".max-w-md") as HTMLElement;
    holder.style.width = "446px";
    // `scrollHeight` leaves out the border, `offsetHeight` holds it: no line lies below the box.
    const hidden = () => textarea.scrollHeight - textarea.offsetHeight;
    await waitFor(() => expect(hidden()).toBeLessThanOrEqual(0));
    const wide = textarea.getBoundingClientRect().height;
    holder.style.width = "220px";
    await waitFor(() => expect(textarea.getBoundingClientRect().height).toBeGreaterThan(wide));
    await expect(hidden()).toBeLessThanOrEqual(0);
    holder.style.width = "446px";
    await waitFor(() => expect(textarea.getBoundingClientRect().height).toBe(wide));
  },
};

/** Two frames: the layout, then what a size observer did about it. */
const painted = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );

const FIVE_LINES = "one\ntwo\nthree\nfour\nfive";

/** A tab or a panel that stays mounted: hidden, a width of 0 changes nothing. */
export const KeepsItsHeightWhileHidden: Story = {
  decorators: [inField],
  args: { rows: 1, defaultValue: FIVE_LINES },
  play: async ({ canvasElement }) => {
    const textarea = within(canvasElement).getByLabelText("บรีฟ") as HTMLTextAreaElement;
    const holder = textarea.closest<HTMLElement>(".max-w-md") as HTMLElement;
    await painted();
    const height = textarea.offsetHeight;
    holder.style.display = "none";
    await painted();
    holder.style.display = "";
    // Read before any frame has passed: the first one painted has the right height.
    await expect(textarea.offsetHeight).toBe(height);
    await painted();
    await expect(textarea.offsetHeight).toBe(height);
  },
};

function SetWhileHidden() {
  const [value, setValue] = useState("one");
  return (
    <>
      <button type="button" onClick={() => setValue(FIVE_LINES)}>
        เติมข้อความ
      </button>
      <div data-holder="">
        <Field label="บรีฟ">
          <Textarea rows={1} value={value} onChange={(e) => setValue(e.currentTarget.value)} />
        </Field>
      </div>
    </>
  );
}

/** A value that arrives while the box is hidden is fitted when it is shown, at the same width. */
export const FitsAValueSetWhileHidden: Story = {
  render: () => (
    <div className="max-w-md">
      <SetWhileHidden />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const textarea = within(canvasElement).getByLabelText("บรีฟ") as HTMLTextAreaElement;
    const holder = canvasElement.querySelector<HTMLElement>("[data-holder]") as HTMLElement;
    await painted();
    const oneLine = textarea.offsetHeight;
    holder.style.display = "none";
    await painted();
    await userEvent.click(within(canvasElement).getByRole("button", { name: "เติมข้อความ" }));
    await expect(textarea).toHaveValue(FIVE_LINES);
    holder.style.display = "";
    await waitFor(() => expect(textarea.offsetHeight).toBeGreaterThan(oneLine * 2));
    await expect(textarea.scrollHeight - textarea.offsetHeight).toBeLessThanOrEqual(0);
  },
};

/** The counter counts graphemes, not UTF-16 units (ORV-72, AC 4): `น้ำใจ` is 3, not 5. */
export const Counter: Story = {
  decorators: [inField],
  args: { maxLength: 10, rows: 2 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const textarea = canvas.getByLabelText("บรีฟ");
    await expect(canvas.getByText("0/10")).toBeVisible();
    await userEvent.click(textarea);
    await userEvent.keyboard("น้ำใจ");
    await expect(textarea).toHaveValue("น้ำใจ");
    await expect(canvas.getByText("3/10")).toBeVisible();
    await expect(textarea).toHaveAccessibleDescription("ตัวอักษร 3 จาก 10");
    await expect(textarea).not.toHaveAttribute("aria-invalid");
    await expect(textarea).not.toHaveAttribute("maxlength");
  },
};

/** `showCount` without a limit: the count alone (AC 6). */
export const CountWithoutLimit: Story = {
  decorators: [inField],
  args: { showCount: true, rows: 2, defaultValue: "แบรนด์ ORIVILO" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("13")).toBeVisible();
    await expect(canvas.getByLabelText("บรีฟ")).toHaveAccessibleDescription("ตัวอักษร 13");
  },
};

/**
 * Past the limit typing is not cut (AC 5): the counter turns danger ink, the box is invalid and
 * its description says how many over.
 */
export const OverLimit: Story = {
  decorators: [inField],
  args: { maxLength: 5, rows: 2, defaultValue: "น้ำใจ" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const textarea = canvas.getByLabelText("บรีฟ");
    await userEvent.click(textarea);
    await userEvent.keyboard("ไมตรี");
    await expect(textarea).toHaveValue("น้ำใจไมตรี");
    await expect(canvas.getByText("7/5")).toBeVisible();
    await expect(textarea).toHaveAttribute("aria-invalid", "true");
    await expect(textarea).toHaveAccessibleDescription("ตัวอักษร 7 จาก 5 เกินมา 2 ตัวอักษร");
  },
};

export const Invalid: Story = {
  render: (args) => (
    <div className="max-w-md">
      <Field label="บรีฟ" error="บรีฟสั้นเกินไป เขียนอย่างน้อยสองประโยคว่าแบรนด์ทำอะไรและเพื่อใคร">
        <Textarea {...args} defaultValue="ขายของ" />
      </Field>
    </div>
  ),
};

export const Disabled: Story = {
  decorators: [inDisabledField],
  args: { disabled: true, defaultValue: fixtures.mixed },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByLabelText("บรีฟ")).toBeDisabled();
    // G1: the label reads the disabled ink with the field, not the ink of a live label.
    const label = canvasElement.querySelector(".ds-field__label") as HTMLElement;
    await expect(getComputedStyle(label).color).toBe(resolvedColor(label, "--ds-text-disabled"));
  },
};

export const ReadOnly: Story = {
  decorators: [inField],
  args: { readOnly: true, defaultValue: fixtures.mixed },
};

export const LongContentAt360: Story = {
  render: (args) => (
    <Narrow>
      <Field label="บรีฟ">
        <Textarea
          {...args}
          defaultValue={`${fixtures.longThai}\n${fixtures.longLatin}\n${fixtures.mixed}`}
        />
      </Field>
    </Narrow>
  ),
};

export const RecipesAndModes: Story = {
  render: (args) => (
    <Matrix>
      <Field label="บรีฟ">
        <Textarea {...args} defaultValue={fixtures.mixed} rows={2} />
      </Field>
      <Field label="ผิดพลาด" error="บรีฟสั้นเกินไป เขียนอย่างน้อยสองประโยค">
        <Textarea {...args} defaultValue="ขายของ" rows={2} />
      </Field>
      <Field label="นับตัวอักษร">
        <Textarea {...args} defaultValue="น้ำใจ" maxLength={20} rows={2} size="sm" />
      </Field>
      <Field label="เกินจำนวน">
        <Textarea {...args} defaultValue="น้ำใจไมตรี" maxLength={5} rows={2} size="sm" />
      </Field>
    </Matrix>
  ),
  play: ({ canvasElement }) => {
    // No Field nested in a Field: a meta decorator wrapping these stories would break labels.
    expect(canvasElement.querySelectorAll(".ds-field .ds-field")).toHaveLength(0);
  },
};
