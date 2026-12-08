"use client";

import {
  COLOR_DECISIONS,
  COLOR_KEYS,
  COLOR_KNOWLEDGE,
  contrastRatio,
  PALETTE_CHECK_IDS,
  PALETTE_PAIRS,
  PALETTE_ROLES,
  type ColorDecisionKey,
  type ColorPaletteResult,
  type PaletteCheck,
} from "@orivilo/intent-engine";
import { type ReactNode, useId, useState } from "react";
import {
  Badge,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Field,
  PageHeader,
  RadioGroup,
  RadioGroupItem,
  Switch,
  Table,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "../components/index";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { LOCALE_TAGS } from "../i18n/locale";
import { fill, type Messages } from "../i18n/messages/index";
import {
  crowdedFailure,
  curatedPalette,
  demonstrationPalette,
  oriviloPalette,
  type Picks,
  picksOf,
} from "./knowledge-palettes.data";
import { KNOWLEDGE_LINK } from "./knowledge-links";

/**
 * The palette page (ORV-317 page 1): every palette the colour node can produce, read from the
 * engine when the page renders (`palette-page-data-1`). Nothing here is typed in: a hex, a ratio, a
 * count, a check result and a reason all come from `buildColorPalette` and the engine's lists, and
 * `knowledge-palettes.test.ts` fails the build when a value is typed into this file. Rule-based, not
 * AI, and not a colour recommendation for any brand.
 */

/** What every ratio is "to": a contrast ratio is read against one. The only number this file types. */
const RATIO_BASE = 1;

/** The higher floor of the contract pairs: the pairs at it are text, drawn with a sample of letters. */
const TEXT_FLOOR = Math.max(...PALETTE_PAIRS.map((pair) => pair.floor));

/** The text inset of a Collapsible trigger: a label and its content start on the column's edge. */
const LABEL_INSET = "ps-[calc(var(--cmp-button-padding-x-md)+1px)]";
const FRAME = "rounded-container border border-border-card bg-surface-card";
const ROW_GRID =
  "grid grid-cols-2 items-center gap-x-4 gap-y-1 @[48rem]:grid-cols-[minmax(0,17rem)_13rem_13rem]";
const HEADING = "m-0 font-display text-heading-sm text-text-primary";

const KNOWLEDGE = new Map(COLOR_KNOWLEDGE.map((entry) => [entry.id, entry]));

/** The word of one decision value, through the existing `business.color.*` words. */
function valueWord(m: Messages, key: ColorDecisionKey, value: string): string {
  const words: Record<ColorDecisionKey, Record<string, string>> = {
    signature: m.business.color.family,
    neutral: m.business.color.neutral,
    canvas: m.business.color.canvas,
  };
  return words[key][value] ?? value;
}

/** A count line: the words after the colon (the number and its unit) stay on one line. */
function CountLine({ text }: { text: string }) {
  const at = text.lastIndexOf(": ");
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at + 1)}{" "}
      <span className="whitespace-nowrap">{text.slice(at + 1).trimStart()}</span>
    </>
  );
}

/** A short line breaks only at its spaces; a part wider than the line still wraps inside itself. */
function Phrases({ text }: { text: string }) {
  const parts = text.split(" ");
  return (
    <>
      {parts.map((part, i) => (
        <span key={i}>
          <span className="inline-block max-w-full">{part}</span>
          {i < parts.length - 1 ? " " : null}
        </span>
      ))}
    </>
  );
}

/** A swatch is data: the engine's hex as an inline background, a name from the catalog, text beside it. */
function Swatch({ hex, label }: { hex: string; label: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      data-swatch
      className="block h-6 w-10 shrink-0 rounded-check border border-border-control"
      style={{ background: hex }}
    />
  );
}

function Value({ role, hex, mode }: { role: string; hex: string; mode: "light" | "dark" }) {
  const t = useMessages().knowledgePalettes;
  if (!hex.startsWith("#")) {
    return (
      <span className="flex min-w-0 items-start gap-2">
        <span
          aria-hidden="true"
          className="block h-6 w-10 shrink-0 rounded-check border border-dashed border-border-control"
        />
        <span className="text-body-sm text-text-secondary">{t.transparent}</span>
      </span>
    );
  }
  return (
    <span className="flex min-w-0 items-start gap-2">
      <Swatch
        hex={hex}
        label={fill(mode === "light" ? t.swatchLight : t.swatchDark, { role, hex })}
      />
      <span className="font-mono text-code-md tabular-nums text-text-primary">{hex}</span>
    </span>
  );
}

/**
 * The address of a knowledge entry on page 2. The page takes it as an optional prop: a build that
 * holds page 2 passes it, the public build does not (`knowledge-pages-public-1`), and without it
 * every knowledge id stays text.
 */
export type EntryLink = (id: string) => string;

/** A knowledge id: a link to its entry when the page has the link, text when it has not. */
function KnowledgeId({
  id,
  link,
  size,
  ink,
}: {
  id: string;
  link?: EntryLink | undefined;
  size?: string;
  ink?: string;
}) {
  return link === undefined ? (
    <span className={[size, ink].filter(Boolean).join(" ") || undefined}>{id}</span>
  ) : (
    <a
      href={link(id)}
      target="_top"
      className={`${KNOWLEDGE_LINK} -my-1 self-start wrap-break-word ${size ?? ""}`.trimEnd()}
    >
      {id}
    </a>
  );
}

/** The ids behind a value: its rules, and each knowledge entry with its statement in the page's language. */
export function Reasons({
  decided,
  rules,
  because,
  cols,
  link,
}: {
  decided?: ReactNode;
  rules: readonly string[];
  because: readonly string[];
  cols: string;
  link?: EntryLink | undefined;
}) {
  const locale = useLocale();
  const t = useMessages().knowledgePalettes;
  return (
    <dl className={`grid gap-y-3 pb-3 ${cols}`}>
      {decided ? (
        <>
          <dt className="text-label-md text-text-secondary">{t.decidedBy}</dt>
          <dd className="m-0">{decided}</dd>
        </>
      ) : null}
      <dt className="text-label-md text-text-secondary">{t.rules}</dt>
      <dd className="m-0">
        <ul className="m-0 list-none p-0">
          {rules.map((rule) => (
            <li key={rule} className="text-label-md text-text-primary">
              {rule}
            </li>
          ))}
        </ul>
      </dd>
      <dt className="text-label-md text-text-secondary">{t.because}</dt>
      <dd className="m-0">
        <ul
          className={`m-0 flex max-w-[65ch] list-none flex-col p-0 ${link === undefined ? "gap-3" : "gap-4"}`}
        >
          {because.map((id) => (
            <li key={id} className={link === undefined ? "flex flex-col" : "flex flex-col gap-2"}>
              <KnowledgeId id={id} link={link} size="text-label-md" ink="text-text-primary" />
              <span className="text-body-sm text-text-secondary">
                {KNOWLEDGE.get(id)?.statement[locale]}
              </span>
            </li>
          ))}
        </ul>
      </dd>
    </dl>
  );
}

/** The status of a palette: the one place a feedback colour is spent, always with its word. */
function Status({ result }: { result: ColorPaletteResult }) {
  const t = useMessages().knowledgePalettes;
  return result.status === "resolved" ? (
    <Badge variant="success" size="md" dot>
      {t.shown}
    </Badge>
  ) : (
    <Badge variant="danger" size="md" dot>
      {t.notShown}
    </Badge>
  );
}

/** One check's failure as a line; only the crowded-family failure of the demonstration has one. */
function failureLine(m: Messages, check: PaletteCheck): string[] {
  return check.failures.flatMap((failure) => {
    const crowded = crowdedFailure(failure);
    return crowded === null
      ? []
      : [
          fill(m.knowledgePalettes.failure, {
            family: m.business.color.family[crowded.family],
            count: crowded.entries,
          }),
        ];
  });
}

// ---------- the choice ----------

function Choice({
  orivilo,
  picks,
  onOrivilo,
  onPick,
}: {
  orivilo: boolean;
  picks: Picks;
  onOrivilo: (on: boolean) => void;
  onPick: (key: ColorDecisionKey, value: string) => void;
}) {
  const m = useMessages();
  return (
    <div className="flex flex-col gap-6" data-choice>
      <Field orientation="horizontal" label={m.knowledgePalettes.orivilo}>
        <Switch checked={orivilo} onCheckedChange={onOrivilo} />
      </Field>
      {COLOR_KEYS.map((key) => (
        <Field key={key} group label={m.business.field[key]}>
          <RadioGroup value={picks[key]} onValueChange={(value) => onPick(key, value)}>
            {COLOR_DECISIONS[key].map((value) => (
              <RadioGroupItem
                key={value}
                value={value}
                label={<Phrases text={valueWord(m, key, value)} />}
              />
            ))}
          </RadioGroup>
        </Field>
      ))}
    </div>
  );
}

// ---------- the summary ----------

function Summary({
  result,
  orivilo,
  link,
}: {
  result: ColorPaletteResult;
  orivilo: boolean;
  link?: EntryLink | undefined;
}) {
  const m = useMessages();
  const t = m.knowledgePalettes;
  const signature = result.evaluation.decisions.signature?.value ?? "";
  return (
    <div className={`${FRAME} @container flex flex-col gap-4 p-6`} data-summary>
      <div className="flex flex-col gap-2">
        <div>
          <Status result={result} />
        </div>
        {orivilo ? (
          <p className="m-0 max-w-[65ch] text-body-sm text-text-secondary" data-orivilo-note>
            {fill(t.oriviloNote, { signature: valueWord(m, "signature", signature) })}
          </p>
        ) : null}
      </div>
      <ul className="m-0 flex list-none flex-col p-0">
        {COLOR_KEYS.map((key) => {
          const decision = result.evaluation.decisions[key];
          if (decision === undefined) return null;
          return (
            <li
              key={key}
              className="border-t border-border-subtle py-2 first:border-t-0 first:pt-0"
              data-decision={key}
            >
              <Collapsible className="-ms-[calc(var(--cmp-button-padding-x-md)+1px)]">
                <div
                  className={`${LABEL_INSET} grid items-center gap-x-6 @[48rem]:grid-cols-[11rem_minmax(0,1fr)_auto]`}
                >
                  <span className="text-label-md text-text-secondary">{m.business.field[key]}</span>
                  <span className="font-display text-heading-sm text-text-primary">
                    <Phrases text={valueWord(m, key, decision.value)} />
                  </span>
                  <span className="-ms-[calc(var(--cmp-button-padding-x-md)+1px)] @[48rem]:ms-0">
                    <CollapsibleTrigger>
                      {fill(m.business.decision.rule, { rule: decision.rules.join(", ") })}
                    </CollapsibleTrigger>
                  </span>
                </div>
                <CollapsibleContent>
                  <Reasons
                    rules={decision.rules}
                    because={decision.because}
                    cols="gap-x-6 @[48rem]:grid-cols-[11rem_minmax(0,1fr)]"
                    link={link}
                  />
                </CollapsibleContent>
              </Collapsible>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------- the roles ----------

function ColumnHead() {
  const t = useMessages().knowledgePalettes;
  return (
    <div
      className={`${ROW_GRID} rounded-t-container border-b border-border-subtle bg-surface-sunken px-2 py-2 text-label-sm text-text-secondary`}
      aria-hidden="true"
    >
      <span className="hidden @[48rem]:block" />
      <span className={`${LABEL_INSET} @[48rem]:ps-0`}>{t.light}</span>
      <span>{t.dark}</span>
    </div>
  );
}

function RoleGroup({
  title,
  roles,
  result,
  link,
}: {
  title: string;
  roles: readonly string[];
  result: ColorPaletteResult;
  link?: EntryLink | undefined;
}) {
  const m = useMessages();
  return (
    <section className="flex flex-col gap-3">
      <h2 className={HEADING}>{title}</h2>
      <div className={`${FRAME} @container`}>
        <ColumnHead />
        <ul className="m-0 list-none p-0">
          {roles.map((path) => {
            const role = result.roles[path];
            if (role === undefined) return null;
            return (
              <li
                key={path}
                className="border-t border-border-subtle px-2 py-1 first:border-t-0"
                data-role={path}
              >
                <Collapsible>
                  <div className={ROW_GRID}>
                    <span className="col-span-2 min-w-0 @[48rem]:col-span-1">
                      <CollapsibleTrigger>{path}</CollapsibleTrigger>
                    </span>
                    <span className={`${LABEL_INSET} @[48rem]:ps-0`}>
                      <Value role={path} hex={role.light} mode="light" />
                    </span>
                    <Value role={path} hex={role.dark} mode="dark" />
                  </div>
                  <CollapsibleContent>
                    <Reasons
                      decided={
                        <ul className="m-0 flex list-none flex-wrap gap-x-4 p-0">
                          {role.decisions.map((key) => (
                            <li key={key} className="text-label-md text-text-primary">
                              {m.business.field[key]}{" "}
                              <span className="text-body-sm text-text-secondary">
                                {valueWord(m, key, result.evaluation.decisions[key]?.value ?? "")}
                              </span>
                            </li>
                          ))}
                        </ul>
                      }
                      rules={role.rules}
                      because={role.because}
                      cols="gap-x-4 @[48rem]:grid-cols-[calc(17rem-var(--cmp-button-padding-x-md)-1px)_minmax(0,1fr)]"
                      link={link}
                    />
                  </CollapsibleContent>
                </Collapsible>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function RolesPanel({
  result,
  link,
}: {
  result: ColorPaletteResult;
  link?: EntryLink | undefined;
}) {
  const m = useMessages();
  const bySignature = (path: string) => result.roles[path]?.decisions[0] === "signature";
  return (
    <div className="flex flex-col gap-8">
      <RoleGroup
        title={m.business.field.signature}
        roles={PALETTE_ROLES.filter(bySignature)}
        result={result}
        link={link}
      />
      <RoleGroup
        title={m.business.field.neutral}
        roles={PALETTE_ROLES.filter((path) => !bySignature(path))}
        result={result}
        link={link}
      />
      <section className="flex flex-col gap-3">
        <h2 className={HEADING}>{m.knowledgePalettes.contract}</h2>
        <ul className={`${FRAME} @container m-0 list-none p-0`} data-contract>
          {Object.entries(result.contractRoles).map(([path, role]) => (
            <li
              key={path}
              className={`grid gap-x-4 border-t border-border-subtle py-3 pe-4 ps-[calc(var(--ds-space-inline-md)+var(--cmp-button-padding-x-md)+1px)] first:border-t-0 @[48rem]:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] ${link === undefined ? "" : "gap-y-2"}`.trimEnd()}
            >
              <span className="text-label-md text-text-primary">{path}</span>
              <span
                className={`flex flex-col text-body-sm text-text-secondary ${link === undefined ? "" : "gap-2"}`.trimEnd()}
              >
                {role.because.map((id) => (
                  <KnowledgeId key={id} id={id} link={link} />
                ))}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

// ---------- the pairs ----------

const hexOf = (hex: string) => hex.replace("#", "");

function ModeCell({ fg, bg, floor }: { fg: string; bg: string; floor: number }) {
  const t = useMessages().knowledgePalettes;
  const ratio = contrastRatio(hexOf(fg), hexOf(bg));
  return (
    <span className="flex items-center gap-2" data-ratio-cell>
      <span
        aria-hidden="true"
        className="flex h-6 w-10 shrink-0 items-center justify-center rounded-check border border-border-control"
        style={{ background: bg }}
      >
        {floor === TEXT_FLOOR ? (
          <span className="text-label-md leading-none" style={{ color: fg }}>
            {t.sample}
          </span>
        ) : (
          <span className="block size-3 rounded-round" style={{ background: fg }} />
        )}
      </span>
      <span className="flex flex-col">
        <span
          className="whitespace-nowrap font-mono text-code-md tabular-nums text-text-primary"
          data-ratio
        >
          {fill(t.ratio, { ratio, base: RATIO_BASE })}
        </span>
        {ratio >= floor ? (
          <span className="text-body-sm text-text-secondary">{t.passes}</span>
        ) : (
          <Badge variant="danger" size="sm">
            {t.fails}
          </Badge>
        )}
      </span>
    </span>
  );
}

export function PairsPanel({ result }: { result: ColorPaletteResult }) {
  const t = useMessages().knowledgePalettes;
  const floors = [...new Set(PALETTE_PAIRS.map((pair) => pair.floor))];
  return (
    <div className="flex flex-col gap-8">
      {floors.map((floor) => {
        const caption = fill(t.floor, { floor, base: RATIO_BASE });
        return (
          <section key={floor} className="flex flex-col gap-3" data-floor={floor}>
            <h2 className={HEADING}>{caption}</h2>
            <Table
              caption={caption}
              captionHidden
              rows={PALETTE_PAIRS.filter((pair) => pair.floor === floor)}
              rowKey={(pair) => `${pair.fg}|${pair.bg}`}
              columns={[
                {
                  key: "pair",
                  header: t.pair,
                  cell: (pair) => (
                    <span className="flex flex-col">
                      <span className="text-label-md text-text-primary">{pair.fg}</span>
                      <span className="text-body-sm text-text-secondary">{pair.bg}</span>
                    </span>
                  ),
                },
                {
                  key: "light",
                  header: t.light,
                  width: "14rem",
                  cell: (pair) => (
                    <ModeCell
                      fg={result.roles[pair.fg]?.light ?? ""}
                      bg={result.roles[pair.bg]?.light ?? ""}
                      floor={pair.floor}
                    />
                  ),
                },
                {
                  key: "dark",
                  header: t.dark,
                  width: "14rem",
                  cell: (pair) => (
                    <ModeCell
                      fg={result.roles[pair.fg]?.dark ?? ""}
                      bg={result.roles[pair.bg]?.dark ?? ""}
                      floor={pair.floor}
                    />
                  ),
                },
              ]}
            />
          </section>
        );
      })}
    </div>
  );
}

// ---------- the checks ----------

export function ChecksPanel({ result }: { result: ColorPaletteResult }) {
  const m = useMessages();
  const t = m.knowledgePalettes;
  return (
    <ol className={`${FRAME} @container m-0 list-none p-0`}>
      {PALETTE_CHECK_IDS.map((id) => {
        const check = result.checks.find((entry) => entry.id === id);
        if (check === undefined) return null;
        const lines = failureLine(m, check);
        return (
          <li
            key={id}
            data-check={id}
            className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-4 gap-y-1 border-t border-border-subtle px-4 py-3 first:border-t-0 @[48rem]:grid-cols-[3rem_minmax(0,1fr)_auto]"
          >
            <span className="text-label-md text-text-secondary">{id}</span>
            <span className="flex min-w-0 flex-col">
              <span className="text-label-md text-balance text-text-primary">
                <Phrases text={t.check[id].name} />
              </span>
              <span className="text-body-sm text-text-secondary">
                <CountLine text={fill(t.check[id].count, { count: check.judged })} />
              </span>
              {check.failures.length === 0 ? (
                <span className="text-body-sm text-text-secondary">{t.noFailures}</span>
              ) : (
                lines.map((line) => (
                  <span key={line} className="text-body-sm text-text-secondary">
                    {line}
                  </span>
                ))
              )}
            </span>
            <span className="col-start-2 @[48rem]:col-start-auto" data-result={check.result}>
              {check.result === "pass" ? (
                <span className="text-label-md text-text-primary">{t.passes}</span>
              ) : check.result === "fail" ? (
                <Badge variant="danger" size="sm">
                  {t.fails}
                </Badge>
              ) : (
                <Badge variant="neutral" size="sm">
                  {t.notRun}
                </Badge>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

// ---------- the demonstration ----------

/** The failed-check case (`palette-page-demo-1`): a test rule the product never uses; no value, no swatch. */
export function Demonstration() {
  const m = useMessages();
  const t = m.knowledgePalettes;
  const headingId = useId();
  const result = demonstrationPalette();
  const failed = result.checks.find((check) => check.id === result.failedChecks[0]);
  const crowded = failed?.failures.map(crowdedFailure).find((failure) => failure !== null) ?? null;
  if (failed === undefined || crowded === null || crowded === undefined) {
    throw new Error("the demonstration input no longer fails the crowded-family check");
  }
  const family = m.business.color.family[crowded.family];
  return (
    <section
      data-demo
      aria-labelledby={headingId}
      className="@container flex flex-col gap-4 rounded-container bg-surface-sunken p-6"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 id={headingId} className={HEADING}>
          <Phrases text={t.demoTitle} />
        </h2>
        <Badge variant="info" size="sm">
          {t.demoBadge}
        </Badge>
      </div>
      <p className="m-0 max-w-[65ch] text-body-md text-text-secondary">
        {fill(t.demoText, { family, count: crowded.entries })}
      </p>
      <div className="flex flex-col gap-3 border-t border-border-subtle pt-4">
        <div>
          <Status result={result} />
        </div>
        <div className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-4 gap-y-1">
          <span className="text-label-md text-text-secondary" data-failed-check>
            {failed.id}
          </span>
          <span className="flex flex-col">
            <span className="text-label-md text-balance text-text-primary">
              <Phrases text={t.check[failed.id].name} />
            </span>
            <span className="text-body-sm text-text-secondary">
              {fill(t.failure, { family, count: crowded.entries })}
            </span>
          </span>
        </div>
      </div>
    </section>
  );
}

// ---------- the page ----------

export function KnowledgePalettes({ link }: { link?: EntryLink | undefined }) {
  const m = useMessages();
  const t = m.knowledgePalettes;
  const locale = useLocale();
  const [orivilo, setOrivilo] = useState(true);
  const [picks, setPicks] = useState<Picks>(() => picksOf(oriviloPalette()));
  const result = orivilo ? oriviloPalette() : curatedPalette(picks);
  const names = new Intl.ListFormat(LOCALE_TAGS[locale], {
    type: "unit",
    style: locale === "th" ? "narrow" : "short",
  }).format(COLOR_DECISIONS.signature.map((value) => valueWord(m, "signature", value)));
  return (
    <div className="@container mx-auto flex w-full max-w-[75rem] flex-col gap-12">
      <div className="flex flex-col gap-3">
        <PageHeader title={<Phrases text={t.title} />} description={t.note} />
        <p className="m-0 max-w-[65ch] text-body-sm text-text-secondary" data-limits>
          {fill(t.limits, { count: COLOR_DECISIONS.signature.length, names })}
        </p>
      </div>
      <div className="grid items-start gap-12 @[64rem]:grid-cols-[17rem_minmax(0,1fr)]">
        <div className="@[64rem]:sticky @[64rem]:top-4">
          <Choice
            orivilo={orivilo}
            picks={picks}
            onOrivilo={(on) => {
              setOrivilo(on);
              if (on) setPicks(picksOf(oriviloPalette()));
            }}
            onPick={(key, value) => {
              setOrivilo(false);
              setPicks((current) => ({ ...current, [key]: value }));
            }}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Summary result={result} orivilo={orivilo} link={link} />
          <Tabs defaultValue="roles">
            <TabsList>
              <TabsTrigger value="roles" count={PALETTE_ROLES.length}>
                {t.tabRoles}
              </TabsTrigger>
              <TabsTrigger value="pairs" count={PALETTE_PAIRS.length}>
                {t.tabPairs}
              </TabsTrigger>
              <TabsTrigger value="checks" count={PALETTE_CHECK_IDS.length}>
                {t.tabChecks}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="roles" className="pt-6">
              <RolesPanel result={result} link={link} />
            </TabsContent>
            <TabsContent value="pairs" className="pt-6">
              <PairsPanel result={result} />
            </TabsContent>
            <TabsContent value="checks" className="pt-6">
              <ChecksPanel result={result} />
            </TabsContent>
          </Tabs>
        </div>
      </div>
      <Demonstration />
    </div>
  );
}
