"use client";

import type { KnowledgeEntry } from "@orivilo/intent-engine";
import { useEffect, useRef } from "react";
import { PageHeader, Row, RowList } from "../components/index";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { fill } from "../i18n/messages/index";
import { Phrases } from "./color-view";
import { entryRows, type EntryRow } from "./knowledge-entries.data";
import { entryArg, KNOWLEDGE_LINK, palettesAddress } from "./knowledge-links";

/**
 * The knowledge entries page (ORV-317 page 2): every entry of the colour node's `COLOR_KNOWLEDGE`
 * as the engine holds it, and where each is used. Every value is read when the page renders
 * (`knowledge-page-source-1`); nothing is typed in. Rule-based, not AI, and no recommendation for
 * any brand.
 */

const HEADING = "m-0 font-display text-heading-sm text-text-primary";
const SUB_HEADING = "m-0 text-label-md text-text-secondary";

type Text = KnowledgeEntry["statement"];

/**
 * A line of the entry in the page's language; a line the code holds in the other language only is
 * shown in that language, with a note under it (design E10).
 */
function Lang({ text }: { text: Text }) {
  const locale = useLocale();
  const t = useMessages().knowledgeEntries;
  const own = text[locale];
  if (own !== undefined) return <Phrases text={own} />;
  const other: Locale = locale === "th" ? "en" : "th";
  return (
    <>
      <span lang={other}>
        <Phrases text={text[other] ?? ""} />
      </span>
      <span className="block text-body-sm text-text-secondary" data-other-language>
        <Phrases text={t.otherLanguage} />
      </span>
    </>
  );
}

/** The five facts of an entry as term and word, in a rail (design E4). */
function Facts({ entry }: { entry: KnowledgeEntry }) {
  const t = useMessages().knowledgeEntries;
  const facts: [string, string, boolean][] = [
    [t.kind, t.kindWords[entry.kind], true],
    [t.severity, t.severityWords[entry.severity], true],
    [t.status, t.statusWords[entry.status], true],
    [t.confidence, String(entry.confidence), false],
    [t.basis, t.basisWords[entry.confidenceBasis], true],
  ];
  return (
    <dl className="m-0 grid grid-cols-[max-content_minmax(0,1fr)] content-start gap-x-4 gap-y-1">
      {facts.map(([term, value, isWord]) => (
        <div key={term} className="contents">
          <dt className="text-label-md text-text-secondary">
            <Phrases text={term} />
          </dt>
          <dd className="m-0 text-label-md text-text-primary">
            {isWord ? <Phrases text={value} /> : value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Do or avoid: a heading and one line per line the code holds. */
function Lines({ title, lines }: { title: string; lines: readonly Text[] }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <h3 className={SUB_HEADING}>
        <Phrases text={title} />
      </h3>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {lines.map((line, index) => (
          <li key={index} className="max-w-[65ch] text-body-sm text-text-primary">
            <Lang text={line} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Sources({ entry }: { entry: KnowledgeEntry }) {
  const t = useMessages().knowledgeEntries;
  return (
    <section className="flex flex-col gap-2">
      <h3 className={SUB_HEADING}>
        <Phrases text={t.sources} />
      </h3>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {entry.sources.map((source, index) => (
          <li key={index} className="flex min-w-0 flex-col">
            <span className="text-label-md text-text-primary wrap-anywhere">{source.title}</span>
            <span className="flex flex-wrap gap-x-4 text-body-sm text-text-secondary">
              <span>
                <Phrases text={t.sourceKindWords[source.kind]} />
              </span>
              {source.retrievedAt === undefined ? null : (
                <span>
                  <Phrases text={fill(t.retrieved, { date: source.retrievedAt })} />
                </span>
              )}
              <span>
                <Phrases text={t.licence} />{" "}
                <span className="text-text-primary">
                  <Phrases text={t.licenceWords[source.license]} />
                </span>
              </span>
            </span>
            {source.url === undefined ? null : (
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                data-source-link
                className={`${KNOWLEDGE_LINK} mt-1 self-start wrap-anywhere text-body-sm`}
              >
                {source.url} <Phrases text={t.newTab} />
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A list of ids, each a link to page 1, or the word for none. */
function Ids({ ids, kind }: { ids: readonly string[]; kind: "rule" | "role" }) {
  const t = useMessages().knowledgeEntries;
  if (ids.length === 0) {
    return (
      <span className="text-body-sm text-text-secondary">
        <Phrases text={t.none} />
      </span>
    );
  }
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-4 p-0 pt-1">
      {ids.map((id) => (
        <li key={id} className="max-w-full min-w-0">
          <a
            href={palettesAddress()}
            target="_top"
            data-where-link={kind}
            className={`${KNOWLEDGE_LINK} wrap-break-word text-label-md`}
          >
            {id}
          </a>
        </li>
      ))}
    </ul>
  );
}

function WhereUsed({ row }: { row: EntryRow }) {
  const t = useMessages().knowledgeEntries;
  const unused = row.rules.length === 0 && row.roles.length === 0;
  return (
    <section className="flex flex-col gap-2" data-where-used>
      <h3 className={SUB_HEADING}>
        <Phrases text={t.whereUsed} />
      </h3>
      {unused ? (
        <p className="m-0 text-body-sm text-text-secondary">
          <Phrases text={t.nobody} />
        </p>
      ) : (
        <>
          <p className="m-0 text-body-sm text-text-secondary">
            <Phrases text={t.openPalettes} />
          </p>
          <dl className="m-0 flex flex-col gap-3">
            <div className="flex flex-col">
              <dt className="text-body-sm text-text-secondary">
                <Phrases text={t.rules} />
              </dt>
              <dd className="m-0" data-rules>
                <Ids ids={row.rules} kind="rule" />
              </dd>
            </div>
            <div className="flex flex-col">
              <dt className="text-body-sm text-text-secondary">
                <Phrases text={t.roles} />
              </dt>
              <dd className="m-0" data-roles>
                <Ids ids={row.roles} kind="role" />
              </dd>
            </div>
          </dl>
        </>
      )}
    </section>
  );
}

/** One entry's tile content: the id, the facts in a rail, and what the entry says in a column. */
function EntryBody({ row, asked }: { row: EntryRow; asked: boolean }) {
  const t = useMessages().knowledgeEntries;
  const { entry } = row;
  return (
    <div className="flex flex-col gap-4 @[52rem]:p-2">
      {asked ? (
        <span
          aria-hidden="true"
          data-asked-mark
          className="absolute inset-y-4 start-1 w-1 rounded-round bg-border-strong"
        />
      ) : null}
      <h2 className={`${HEADING} wrap-anywhere`}>{entry.id}</h2>
      <div className="grid gap-x-8 gap-y-6 @[52rem]:grid-cols-[18rem_minmax(0,1fr)]">
        <Facts entry={entry} />
        <div className="flex min-w-0 flex-col gap-6">
          <p className="m-0 max-w-[65ch] text-body-md text-text-primary" data-statement>
            <Lang text={entry.statement} />
          </p>
          <div className="grid gap-x-8 gap-y-4 @[40rem]:grid-cols-2">
            <Lines title={t.do} lines={entry.do} />
            <Lines title={t.avoid} lines={entry.avoid} />
          </div>
          <Sources entry={entry} />
          <WhereUsed row={row} />
        </div>
      </div>
    </div>
  );
}

export type KnowledgeEntriesProps = {
  /**
   * The entry asked for, as its id in the form of `entryArg` (the form Storybook accepts in an
   * address): it is marked `aria-current="true"` and scrolled into view when the page mounts.
   */
  entry?: string | undefined;
  /** The page's rows; read from the engine when none is given. */
  rows?: readonly EntryRow[] | undefined;
};

export function KnowledgeEntries({ entry, rows }: KnowledgeEntriesProps) {
  const t = useMessages().knowledgeEntries;
  const shown = rows ?? entryRows();
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // No smooth behaviour, so reduced motion holds with nothing to switch off; focus stays put.
    // Scrolled again once the fonts are in: a font that arrives late changes the height of every
    // tile above the one asked for, and the first scroll would stop short of it.
    const scroll = () =>
      root.current?.querySelector("[data-entry][aria-current]")?.scrollIntoView({ block: "start" });
    scroll();
    let live = true;
    void document.fonts?.ready.then(() => {
      if (live) scroll();
    });
    return () => {
      live = false;
    };
  }, [entry]);
  return (
    <div
      ref={root}
      className="@container mx-auto flex w-full max-w-[75rem] flex-col gap-12 text-pretty"
    >
      <PageHeader title={<Phrases text={t.title} />} description={<Phrases text={t.note} />} />
      <RowList as="ul" data-entries>
        {shown.map((row) => {
          const asked = entry !== undefined && entryArg(row.entry.id) === entry;
          return (
            <Row
              key={row.entry.id}
              data-entry={row.entry.id}
              aria-current={asked ? "true" : undefined}
              className="@container relative scroll-mt-4"
              title={<EntryBody row={row} asked={asked} />}
            />
          );
        })}
      </RowList>
    </div>
  );
}
