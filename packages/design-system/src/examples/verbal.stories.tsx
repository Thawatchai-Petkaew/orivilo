import {
  type BusinessView,
  checkEntry,
  type EntryRequest,
  INTAKE_VERSION,
  newestByNode,
  type RunEvent,
  type RunStepId,
  storedEntrySchema,
  type StoredEntry,
  type StoredVerbalDraft,
  toBusinessView,
  VERBAL_PARTS,
  verbalBasisNow,
} from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo, useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { fill, type Messages } from "../i18n/messages/index";
import { BusinessBoardScreen } from "./business-board";
import { DRAFT_MODEL_ID, POSITIONING_STATEMENTS, SAVED_AT } from "./business-fixtures";
import {
  atWindow,
  en,
  FixtureNote,
  inEnglish,
  ScreenBox,
  textOf,
  th,
} from "./business-story-helpers";
import { nodeTitle } from "./business-text";
import { coreIdeaEntry, CORE_IDEA_TEXT, givenEntry } from "./foundation-fixtures";

type Lang = "th" | "en";

const PROJECT_ID = "00000000-0000-4000-8000-000000000000";
const INTAKE_ID = "3f1c2a10-0000-4000-8000-000000000376";
const DRAFT_ID = "5b2c2a10-0000-4000-8000-000000000376";

const PERSON = {
  th: { person: "เป็นกันเอง, ตรงเวลา, ใส่ใจ", never: "ไม่อยากให้ดูเป็นทางการ" },
  en: { person: "Friendly, punctual, caring", never: "Never stiff" },
} as const;

const ANSWERS = {
  th: { idea: "ร้านกาแฟคั่วเองในซอย", value: "คั่วเองทีละน้อย" },
  en: { idea: "A roaster on a small lane", value: "We roast in small lots" },
} as const;

const quote = (locale: Lang) => ({
  answer: "value" as const,
  start: 0,
  end: ANSWERS[locale].value.length,
  text: ANSWERS[locale].value,
});

/** A draft written by hand for a fixture: no model made it. */
const WORDS = {
  th: {
    vision: {
      part: "vision" as const,
      vision: "ทุกเช้าของคนทำงานเริ่มได้ทันเวลา",
      mission: "คั่วกาแฟเองทีละน้อยเพื่อคนทำงานแถวซอย",
    },
    values: {
      part: "values" as const,
      values: [
        { title: "ใส่ใจตั้งแต่การคั่ว", line: "เราคั่วกาแฟเอง และคั่วทีละน้อย" },
        { title: "ตรงเวลาของคนทำงาน", line: "เรารับออเดอร์ล่วงหน้า ให้แวะมาหยิบได้เลย" },
      ],
    },
    voice: {
      part: "voice" as const,
      lines: [
        { word: "เป็นกันเอง", sounds: "พูดง่าย ๆ เหมือนทักเพื่อนบ้าน", avoid: "เรียนท่านลูกค้า" },
      ],
      samples: {
        hello: "เช้าซอยยินดีต้อนรับ วันนี้อยากเริ่มด้วยกาแฟแบบไหน",
        offer: "เรามีกาแฟคั่วเอง สั่งไว้ก่อนแล้วแวะหยิบได้เลย",
      },
    },
    messages: {
      part: "messages" as const,
      messages: [{ text: "คั่วเองทีละน้อย" }, { text: "สั่งไว้ก่อน มาถึงก็หยิบได้" }],
    },
  },
  en: {
    vision: {
      part: "vision" as const,
      vision: "Every working morning starts on time",
      mission: "We roast our own coffee for the people who work on this lane",
    },
    values: {
      part: "values" as const,
      values: [
        { title: "Care from the roast", line: "We roast our own coffee, a little at a time" },
        { title: "On time for work", line: "We take orders ahead so you can pick up and go" },
      ],
    },
    voice: {
      part: "voice" as const,
      lines: [{ word: "Friendly", sounds: "Plain, like greeting a neighbour", avoid: "Dear sir" }],
      samples: {
        hello: "Good morning, what would you like to start with today?",
        offer: "We roast our own coffee. Order ahead and pick it up.",
      },
    },
    messages: {
      part: "messages" as const,
      messages: [{ text: "Roasted in small lots" }, { text: "Order ahead, pick up and go" }],
    },
  },
};

type Project = {
  locale: Lang;
  /** The parts the draft holds; with none there is no draft. */
  drafted?: readonly (typeof VERBAL_PARTS)[number][] | undefined;
  entries?: StoredEntry[] | undefined;
  /** The draft and the saved parts rest on a core idea that has changed since. */
  stale?: boolean | undefined;
  /** The verbal call gave nothing. */
  failed?: boolean | undefined;
};

/** What the draft and the entries rest on: now, or a core idea that was there before. */
function basisOf({ locale, stale }: Project): StoredVerbalDraft["brand"]["on"] {
  const statement = POSITIONING_STATEMENTS[locale];
  const now = verbalBasisNow(
    ANSWERS[locale],
    "ORIVILO",
    statement,
    newestByNode([givenEntry(PERSON[locale]), coreIdeaEntry(CORE_IDEA_TEXT[locale].statement)]),
    null,
  );
  return stale ? { ...now, coreIdea: "An earlier idea" } : now;
}

function draftOf(project: Project): StoredVerbalDraft | null {
  const parts = project.drafted ?? [];
  if (parts.length === 0) return null;
  const { locale } = project;
  const quotes = { quotes: [quote(locale)] };
  return {
    id: DRAFT_ID,
    job: "verbal-draft",
    intakeId: INTAKE_ID,
    modelId: DRAFT_MODEL_ID,
    adapter: { id: "verbal-draft", version: "1" },
    promptVersion: "verbal-prompt-2",
    options: parts.map((id) => {
      const words = WORDS[locale][id];
      if (words.part === "values")
        return { ...words, values: words.values.map((v) => ({ ...v, ...quotes })) };
      if (words.part === "messages")
        return { ...words, messages: words.messages.map((v) => ({ ...v, ...quotes })) };
      return words;
    }) as StoredVerbalDraft["options"],
    brand: { on: basisOf(project) },
  };
}

function viewOf(project: Project, entries: StoredEntry[], draft: StoredVerbalDraft | null) {
  const { locale, failed } = project;
  const at = Date.parse(SAVED_AT);
  const events: RunEvent[] = failed
    ? [
        { kind: "claimed", id: "claim-verbal", step: "verbal", by: "person", at },
        { kind: "ended", claimId: "claim-verbal", outcome: "ai-failed", retryAt: null, at },
      ]
    : [];
  return toBusinessView({
    project: { id: "fixture", name: "ORIVILO", createdAt: SAVED_AT },
    intake: { version: INTAKE_VERSION, ...ANSWERS[locale] },
    positioning: {
      intakeId: INTAKE_ID,
      draft: null,
      choice: {
        id: "choice-written",
        intakeId: INTAKE_ID,
        kind: "written",
        statement: POSITIONING_STATEMENTS[locale],
        draftId: null,
        option: null,
        createdAt: SAVED_AT,
      },
    },
    brandDraft: null,
    colorDraft: null,
    verbalDraft: draft,
    draftModels: {},
    foundation: [
      givenEntry(PERSON[locale]),
      coreIdeaEntry(CORE_IDEA_TEXT[locale].statement),
      ...entries,
    ],
    run: { events, now: at + 1_000 },
  });
}

/** The entry a press stores, resting on what holds now, as the server writes it. */
function savedOf(project: Project, request: EntryRequest): StoredEntry {
  // As the server reads it: trimmed, and an empty optional text is no key at all.
  const checked = checkEntry({ projectId: PROJECT_ID, ...request });
  if (!checked.ok) throw new Error(`refused: ${checked.problems[0]?.path}`);
  const { draft, ...words } = checked.entry.payload as { draft?: { id: string } };
  return storedEntrySchema.parse({
    id: `entry-${request.node}`,
    createdAt: SAVED_AT,
    node: request.node,
    kind: "given",
    payload: {
      ...words,
      ...(draft === undefined ? {} : { draft: { ...draft, as: "picked" } }),
      on: basisOf({ ...project, stale: false }),
    },
  });
}

/** Shared by every story below; each play resets it first. */
const enter = fn<(request: EntryRequest) => void>();
const stepped = fn<(step: RunStepId) => void>();

/**
 * The board with a stub in place of the server: a press is stored as it would be and the view is
 * built again by the engine; "draft again" puts a draft of what holds now in the old one's place.
 */
function Host(project: Project) {
  const [entries, setEntries] = useState(project.entries ?? []);
  const [redrawn, setRedrawn] = useState(false);
  const view: BusinessView = useMemo(() => {
    const draft = draftOf(redrawn ? { ...project, stale: false } : project);
    return viewOf(project, entries, draft);
  }, [project, entries, redrawn]);
  return (
    <BusinessBoardScreen
      access="ready"
      view={view}
      signInHref="/account"
      listHref="/business"
      foundation={{
        pending: null,
        onEnter: (request) => {
          enter(request);
          setEntries((now) => [
            ...now.filter((e) => e.node !== request.node),
            savedOf(project, request),
          ]);
        },
      }}
      run={{
        held: { halted: null, pending: null },
        onStop: () => {},
        onGo: () => {},
        onOffer: () => {},
        onStep: (step) => {
          stepped(step);
          setRedrawn(true);
        },
      }}
    />
  );
}

const ALL = VERBAL_PARTS;

const meta = {
  title: "Examples/Application: Brand words",
  decorators: [
    (Story) => (
      <ScreenBox note={<FixtureNote />}>
        <Story />
      </ScreenBox>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "The brand words node of the business board (ORV-376): vision and mission, values, voice and key messages. Each part is agreed to, edited or written by itself. The drafts in these stories are written by hand, so no model runs here and nothing is sent anywhere. Every project is a labelled fixture.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const langOf = (m: Messages): Lang => (m === th ? "th" : "en");
const story = (
  project: Omit<Project, "locale">,
  m: Messages,
  play: (root: HTMLElement, m: Messages) => Promise<void>,
): Story => {
  const held = { ...project, locale: langOf(m) };
  return {
    render: () => <Host {...held} />,
    ...(m === en ? { decorators: [inEnglish] } : {}),
    play: async ({ canvasElement }) => {
      enter.mockClear();
      stepped.mockClear();
      await play(canvasElement, m);
    },
  };
};

const card = (root: ParentNode) =>
  root.querySelector<HTMLElement>('.react-flow__node[data-id="verbal"]') as HTMLElement;

/** Opens the step from its card, and gives the step's panel and a finder for a part. */
async function openWords(root: HTMLElement, m: Messages) {
  await waitFor(() => {
    expect(card(root)).not.toBeNull();
    expect(card(root).style.visibility).not.toBe("hidden");
  });
  card(root).focus({ preventScroll: true });
  await userEvent.keyboard("{Enter}");
  const panel = await within(document.body).findByRole("dialog", {
    name: nodeTitle(m, "verbal"),
  });
  const part = (id: (typeof VERBAL_PARTS)[number]) =>
    panel.querySelector<HTMLElement>(`[data-part="${id}"]`) as HTMLElement;
  return { panel, part };
}

const button = (root: HTMLElement, choice: string) =>
  root.querySelector<HTMLButtonElement>(`[data-choice="${choice}"]`) as HTMLButtonElement;
const headName = (part: HTMLElement) =>
  part.querySelector<HTMLElement>("[data-part-name]") as HTMLElement;
const primaries = (panel: HTMLElement) =>
  panel.querySelectorAll('[data-verbal] [data-variant="primary"]');
const sent = (at: number) => enter.mock.calls[at]?.[0];
const fields = (part: HTMLElement) => [
  ...part.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>("textarea, input"),
];
const write = async (field: Element, text: string) => {
  await userEvent.clear(field);
  await userEvent.type(field, text);
};

// ----- 1. agree to one part -----

async function agreePlay(root: HTMLElement, m: Messages) {
  const words = WORDS[langOf(m)];
  const { panel, part } = await openWords(root, m);
  await expect(panel.querySelectorAll("[data-part]")).toHaveLength(4);
  await expect(primaries(panel)).toHaveLength(1);
  const values = part("values");
  await expect(button(values, "edit")).toHaveAttribute("data-variant", "ghost");
  const use = button(values, "use");
  await expect(use).toHaveAccessibleName(`${m.business.verbal.use} ${m.business.book.page.values}`);
  use.scrollIntoView({ block: "center" });
  const before = headName(values).getBoundingClientRect().top;
  use.focus();
  await userEvent.keyboard("{Enter}");
  await waitFor(() => expect(headName(values)).toHaveFocus());
  // A second press at once lands on the part's name and sends nothing.
  await userEvent.keyboard("{Enter}");
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(sent(0)).toEqual({
    node: "verbal-values",
    kind: "given",
    payload: { values: words.values.values, draft: { id: DRAFT_ID } },
  });
  await expect(Math.abs(headName(values).getBoundingClientRect().top - before)).toBeLessThan(2);
  // The other three stand as they were, and now that the parts differ each wears its mark.
  for (const id of ["vision", "voice", "messages"] as const)
    await expect(button(part(id), "use")).not.toBeNull();
  await expect(textOf(values)).toContain(m.business.next.rail.done);
  await expect(button(values, "edit")).toHaveAttribute("data-variant", "secondary");
  await expect(textOf(part("vision"))).toContain(m.business.mark.check);
  await expect(textOf(panel)).toContain(fill(m.business.verbal.checked, { n: "1", total: "4" }));
}
export const AgreeOnePart: Story = story({ drafted: ALL }, th, agreePlay);
export const AgreeOnePartEnglish: Story = story({ drafted: ALL }, en, agreePlay);

// ----- 2. edit a value -----

async function editPlay(root: HTMLElement, m: Messages) {
  const words = WORDS[langOf(m)];
  const { panel, part } = await openWords(root, m);
  const values = part("values");
  await userEvent.click(button(values, "edit"));
  await expect(fields(values)).toHaveLength(4);
  // While one part is edited the others show no button.
  for (const id of ["vision", "voice", "messages"] as const)
    await expect(part(id).querySelector("button")).toBeNull();
  await expect(primaries(panel)).toHaveLength(1);
  const title = fields(values)[0] as HTMLInputElement;
  await write(title, "X".repeat(61));
  await userEvent.click(button(values, "save"));
  await expect(textOf(values)).toContain(fill(m.business.intake.tooLong, { max: "60" }));
  await waitFor(() => expect(title).toHaveFocus());
  await expect(enter).not.toHaveBeenCalled();
  await write(title, "Edited");
  // Typed text stays while the person is elsewhere.
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(textOf(card(root))).toContain(m.business.panel.unsavedCard));
  const again = await openWords(root, m);
  await expect((fields(again.part("values"))[0] as HTMLInputElement).value).toBe("Edited");
  await userEvent.click(button(again.part("values"), "save"));
  await waitFor(() => expect(headName(again.part("values"))).toHaveFocus());
  await expect(enter).toHaveBeenCalledTimes(1);
  const [first, second] = words.values.values;
  await expect(sent(0)).toEqual({
    node: "verbal-values",
    kind: "given",
    payload: { values: [{ ...first, title: "Edited" }, second], draft: { id: DRAFT_ID } },
  });
  await waitFor(() => expect(fields(again.part("values"))).toHaveLength(0));
  await expect(textOf(again.part("values"))).toContain("Edited");
}
export const EditAValue: Story = story({ drafted: ALL }, th, editPlay);
export const EditAValueEnglish: Story = story({ drafted: ALL }, en, editPlay);

// ----- 3. move, take out and add a message -----

async function messagesPlay(root: HTMLElement, m: Messages) {
  const [first, second] = WORDS[langOf(m)].messages.messages;
  const { part } = await openWords(root, m);
  const messages = part("messages");
  await userEvent.click(button(messages, "edit"));
  const texts = () => fields(messages).map((f) => f.value);
  const bins = () => messages.querySelectorAll('[data-choice="drop"]');
  // Two is the least: no bin. The arrow stands on every message but the first.
  await expect(bins()).toHaveLength(0);
  await expect(messages.querySelectorAll('[data-choice="up"]')).toHaveLength(1);
  await userEvent.click(button(messages, "up"));
  await expect(texts()).toEqual([second?.text, first?.text]);
  for (const count of [3, 4, 5]) {
    await userEvent.click(button(messages, "add"));
    await expect(fields(messages)).toHaveLength(count);
  }
  await expect(button(messages, "add")).toBeNull();
  await expect(bins()).toHaveLength(5);
  await userEvent.click(bins()[4] as Element);
  await userEvent.click(bins()[3] as Element);
  await userEvent.click(bins()[0] as Element);
  await expect(texts()).toEqual([first?.text, ""]);
  await userEvent.click(button(messages, "save"));
  await expect(textOf(messages)).toContain(m.business.verbal.required);
  await expect(enter).not.toHaveBeenCalled();
}
export const MoveAndCountMessages: Story = story({ drafted: ALL }, th, messagesPlay);

// ----- 4. out of date -----

const agreedEntry = (locale: Lang): StoredEntry =>
  savedOf(
    { locale },
    {
      node: "verbal-vision",
      kind: "given",
      payload: { vision: "Ours", mission: "Our mission", draft: { id: DRAFT_ID } },
    },
  );
/** The same words, saved on what held before. */
const oldEntry = (locale: Lang): StoredEntry => {
  const entry = agreedEntry(locale);
  return storedEntrySchema.parse({
    ...entry,
    payload: { ...entry.payload, on: basisOf({ locale, stale: true }) },
  });
};

async function stalePlay(root: HTMLElement, m: Messages) {
  const words = WORDS[langOf(m)];
  const { panel, part } = await openWords(root, m);
  await expect(textOf(card(root))).toContain(m.business.mark.changed);
  await expect(textOf(part("vision"))).toContain("Our mission");
  // All four stand alike, so the slot says why once.
  await expect(textOf(panel)).toContain(m.business.panel.sourceChanged);
  await expect(button(part("vision"), "keep")).toHaveAttribute("data-variant", "primary");
  // The price stands on the button.
  const redraw = panel.querySelector("[data-node-slot] [data-slot-action]") as HTMLElement;
  await expect(textOf(redraw)).toContain("$0.02");
  await userEvent.click(redraw);
  await expect(stepped).toHaveBeenCalledWith("verbal");
  // The new draft beside the person's words; a part nobody agreed to takes the new words at once.
  await waitFor(() => expect(textOf(panel)).toContain(m.business.verbal.newDraftLine));
  await expect(textOf(part("vision"))).toContain("Our mission");
  await expect(textOf(part("vision"))).toContain(words.vision.mission);
  await expect(textOf(part("values"))).toContain(m.business.mark.check);
  // 16 px between the old words' buttons and the box of the new draft (sign-off W1).
  const drafted = part("vision").querySelector("[data-drafted]")?.closest("ul") as HTMLElement;
  const above = button(part("vision"), "edit").getBoundingClientRect();
  await expect(Math.round(drafted.getBoundingClientRect().top - above.bottom)).toBe(16);
  // Two elements, never two sentences run into one.
  const bare = (text: string) => text.replaceAll("\u200B", "");
  await expect(
    [...part("vision").querySelectorAll("[data-why]")].map((p) => bare(textOf(p))),
  ).toEqual([bare(m.business.panel.sourceChanged), bare(m.business.panel.keeps)]);
  await userEvent.click(button(part("vision"), "use-draft"));
  await waitFor(() => expect(headName(part("vision"))).toHaveFocus());
  await expect(textOf(part("vision"))).not.toContain("Our mission");
  await expect(sent(0)).toEqual({
    node: "verbal-vision",
    kind: "given",
    payload: {
      vision: words.vision.vision,
      mission: words.vision.mission,
      draft: { id: DRAFT_ID },
    },
  });
}
export const OutOfDate: Story = {
  ...story({ drafted: ALL, stale: true, entries: [oldEntry("th")] }, th, stalePlay),
};
export const OutOfDateEnglish: Story = story(
  { drafted: ALL, stale: true, entries: [oldEntry("en")] },
  en,
  stalePlay,
);

// ----- 5. the call failed -----

async function failedPlay(root: HTMLElement, m: Messages) {
  await waitFor(() => expect(card(root)).not.toBeNull());
  await expect(textOf(card(root))).toContain(m.business.verbal.failed);
  const { panel, part } = await openWords(root, m);
  await expect(textOf(panel)).toContain(m.business.verbal.failed);
  const vision = part("vision");
  await userEvent.click(button(vision, "write"));
  await waitFor(() => expect(fields(vision)[0]).toHaveFocus());
  await userEvent.type(fields(vision)[1] as Element, "Our mission");
  await userEvent.click(button(vision, "save"));
  await waitFor(() => expect(headName(vision)).toHaveFocus());
  await expect(sent(0)).toEqual({
    node: "verbal-vision",
    kind: "given",
    payload: { vision: "", mission: "Our mission" },
  });
  await expect(textOf(vision)).toContain(m.business.positioning.by.own);
  // A break set by hand in the catalog is never shown.
  const whole = (text: string) => text.replaceAll("\u200B", "");
  await expect(whole(textOf(vision))).toContain(whole(m.business.verbal.notTold));
}
export const Failed: Story = story({ failed: true }, th, failedPlay);
export const FailedEnglish: Story = story({ failed: true }, en, failedPlay);

// ----- 6. nothing was ever sent -----

async function samplesPlay(root: HTMLElement, m: Messages) {
  const { part } = await openWords(root, m);
  const voice = part("voice");
  const line = () => voice.querySelector("[data-samples-line]") as HTMLElement;
  await expect(textOf(line())).toBe(m.business.verbal.samples);
  // The line stands before the first sentence, in the words and in the fields.
  const sentence = () =>
    [...voice.querySelectorAll("p, textarea")].find((el) =>
      (el.textContent ?? "").includes(WORDS[langOf(m)].voice.samples.offer.slice(0, 6)),
    ) as Element;
  await expect(
    line().compareDocumentPosition(sentence()) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  await userEvent.click(button(voice, "edit"));
  await expect(textOf(line())).toBe(m.business.verbal.samples);
  await expect(
    line().compareDocumentPosition(fields(voice)[0] as Element) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  // Four sentences, and two lines for each of the three words of the personality.
  await expect(fields(voice)).toHaveLength(10);
}
export const SamplesNeverSent: Story = story({ drafted: ALL }, th, samplesPlay);
export const SamplesNeverSentEnglish: Story = story({ drafted: ALL }, en, samplesPlay);

// ----- 7. a draft that lacks two parts -----

async function lackingPlay(root: HTMLElement, m: Messages) {
  const { panel, part } = await openWords(root, m);
  for (const id of ["values", "messages"] as const) {
    await expect(fields(part(id)).length).toBeGreaterThan(0);
    await expect(textOf(part(id))).toContain(m.business.verbal.noDraft);
    await expect(button(part(id), "save")).toHaveAttribute("data-variant", "secondary");
  }
  await expect(primaries(panel)).toHaveLength(1);
  // The first letter makes that part the one being edited, and nothing typed in another is lost.
  await userEvent.type(fields(part("values"))[0] as Element, "a");
  await expect(button(part("values"), "save")).toHaveAttribute("data-variant", "primary");
  await expect(button(part("vision"), "use")).toBeNull();
  await userEvent.type(fields(part("messages"))[0] as Element, "b");
  await expect((fields(part("values"))[0] as HTMLInputElement).value).toBe("a");
  await userEvent.click(button(part("messages"), "cancel"));
  await userEvent.click(button(part("values"), "cancel"));
  await userEvent.click(button(part("vision"), "use"));
  await userEvent.click(button(part("voice"), "use"));
  await expect(enter).toHaveBeenCalledTimes(2);
}
const LACKING = ["vision", "voice"] as const;
export const DraftLacksTwoParts: Story = story({ drafted: LACKING }, th, lackingPlay);
export const DraftLacksTwoPartsEnglish: Story = story({ drafted: LACKING }, en, lackingPlay);

// ----- 8. a space is no new word -----

async function spacePlay(root: HTMLElement, m: Messages) {
  const { part } = await openWords(root, m);
  const vision = part("vision");
  await userEvent.click(button(vision, "edit"));
  await userEvent.type(fields(vision)[0] as Element, " ");
  await userEvent.click(button(vision, "save"));
  await waitFor(() => expect(fields(vision)).toHaveLength(0));
  await expect(enter).not.toHaveBeenCalled();
}
export const SavingASpaceSendsNothing: Story = story(
  { drafted: ALL, entries: [agreedEntry("th")] },
  th,
  spacePlay,
);

// ----- 9. a port's name stays beside its port after the board has glided (sign-off V3) -----

async function portsPlay(root: HTMLElement) {
  await atWindow(1280, 800, async () => {
    await waitFor(() => expect(card(root).style.visibility).not.toBe("hidden"));
    const pane = () => (root.querySelector(".react-flow") as HTMLElement).getBoundingClientRect();
    const inside = () => card(root).getBoundingClientRect().right <= pane().right;
    // The card starts past the window's edge, and the keyboard's focus brings it in.
    await waitFor(() => expect(inside()).toBe(false));
    for (let i = 0; i < 200 && document.activeElement !== card(root); i++) await userEvent.tab();
    await expect(card(root)).toHaveFocus();
    await waitFor(() => expect(inside()).toBe(true), { timeout: 4_000 });
    const names = [...card(root).querySelectorAll<HTMLElement>(".ds-port__label")];
    await expect(names.length).toBeGreaterThan(0);
    await waitFor(() => {
      for (const name of names) {
        const box = name.getBoundingClientRect();
        // Moved only by what the window would cut, which is nothing here.
        if (box.width > 0 && box.right < pane().right - 1 && box.left > pane().left + 1)
          expect(name.style.transform).toBe("");
      }
    });
  });
}
export const PortNamesAfterAGlide: Story = story({ drafted: ALL }, en, portsPlay);

// ----- 10. the slot at 360: the button by the pill, the sentence under both (sign-off V5) -----

async function slotPlay(root: HTMLElement, m: Messages) {
  await atWindow(360, 640, async () => {
    const { panel } = await openWords(root, m);
    const slot = panel.querySelector("[data-node-slot]") as HTMLElement;
    const box = (selector: string) =>
      (slot.querySelector(selector) as HTMLElement).getBoundingClientRect();
    const pill = box("[data-node-mark]");
    const press = box("[data-slot-action]");
    const lines = box("[data-slot-lines]");
    await expect(press.top, "one row with the pill").toBeLessThan(pill.bottom);
    await expect(press.left, "beside the pill").toBeGreaterThanOrEqual(pill.right);
    const middle = (of: DOMRect) => (of.top + of.bottom) / 2;
    await expect(Math.abs(middle(press) - middle(pill)), "one middle line").toBeLessThanOrEqual(
      0.5,
    );
    await expect(lines.top, "under the button").toBeGreaterThanOrEqual(press.bottom);
    await expect(Math.round(lines.width), "the whole width").toBe(
      Math.round(slot.getBoundingClientRect().width),
    );
  });
}
export const FailedSlotOnAPhone: Story = story({ failed: true }, th, slotPlay);
export const FailedSlotOnAPhoneEnglish: Story = story({ failed: true }, en, slotPlay);
