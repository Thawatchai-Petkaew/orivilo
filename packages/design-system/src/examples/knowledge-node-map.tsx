"use client";

import { useId } from "react";
import { PageHeader, Row, RowList } from "../components/index";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { fill } from "../i18n/messages/index";
import { Phrases } from "./color-view";
import {
  apartWord,
  nodeMap,
  nodeName,
  requiresLine,
  type NodeItem,
  type NodeMap,
} from "./knowledge-node-map.data";
import { KNOWLEDGE_LINK, palettesAddress } from "./knowledge-links";

/**
 * The node map page (ORV-317 page 3): the nodes the engine's lists hold, as a list, each with what
 * it requires, its number and whether the board has a view of it; then the ids the brand guidebook
 * names that are no node. Every value is read when the page renders (`node-map-source-1`); nothing
 * is typed in. The map draws no board and no line between nodes (`node-map-form-1`). Rule-based,
 * not AI, and no recommendation for any brand.
 */

const HEADING = "m-0 font-display text-heading-sm text-text-primary";

/** A list of ids as text, under its term. */
function IdList({ term, ids, kind }: { term: string; ids: readonly string[]; kind: string }) {
  return (
    <div className="flex flex-col gap-1" data-node-list={kind}>
      <dt className="text-label-md text-text-secondary">
        <Phrases text={term} />
      </dt>
      <dd className="m-0">
        <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
          {ids.map((id) => (
            <li key={id} className="text-body-sm text-text-primary wrap-anywhere">
              {id}
            </li>
          ))}
        </ul>
      </dd>
    </div>
  );
}

/** The rules and knowledge entries of a node, and the one link of the page (design N4). */
function Extra({ node }: { node: NodeItem }) {
  const t = useMessages().knowledgeNodeMap;
  return (
    <div
      className="flex min-w-0 flex-col gap-3 @[44rem]:col-start-2 @[44rem]:col-end-4"
      data-node-extra
    >
      <dl className="m-0 flex flex-col gap-3">
        {node.rules.length === 0 ? null : <IdList term={t.rules} ids={node.rules} kind="rules" />}
        {node.knowledge.length === 0 ? null : (
          <IdList term={t.knowledge} ids={node.knowledge} kind="knowledge" />
        )}
      </dl>
      <div>
        <a
          href={palettesAddress()}
          target="_top"
          data-open-palettes
          className={`${KNOWLEDGE_LINK} wrap-break-word text-label-md`}
        >
          <Phrases text={t.open} />
        </a>
      </div>
    </div>
  );
}

/** One node's tile content: who it is, what it requires, and whether it has a view (design N3). */
function NodeBody({ node }: { node: NodeItem }) {
  const m = useMessages();
  const locale = useLocale();
  const t = m.knowledgeNodeMap;
  const name = nodeName(m, node.id);
  return (
    <div className="grid gap-x-8 gap-y-3 @[44rem]:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_minmax(0,13rem)]">
      <div className="flex min-w-0 flex-col">
        <h2 className={HEADING}>{name === undefined ? node.id : <Phrases text={name} />}</h2>
        {name === undefined ? null : (
          <span className="text-body-sm text-text-secondary wrap-anywhere">{node.id}</span>
        )}
        {node.number === undefined ? (
          <span className="text-body-sm text-text-secondary" data-number>
            <Phrases text={t.noNumber} />
          </span>
        ) : (
          <span className="text-label-md text-text-primary" data-number>
            <Phrases text={fill(t.number, { number: String(node.number) })} />
          </span>
        )}
      </div>
      {node.requires.length === 0 ? (
        <p className="m-0 min-w-0 text-body-sm text-text-secondary" data-requires>
          <Phrases text={t.requiresNothing} />
        </p>
      ) : (
        <dl className="m-0 flex min-w-0 flex-col" data-requires>
          <dt className="text-label-md text-text-secondary">
            <Phrases text={t.requires} />
          </dt>
          <dd className="m-0 text-body-sm text-text-primary">
            <Phrases text={requiresLine(m, locale, node.requires)} />
          </dd>
        </dl>
      )}
      <p className="m-0 text-body-sm text-text-secondary" data-view>
        <Phrases text={node.hasView ? t.hasView : t.noView} />
      </p>
      {node.rules.length === 0 && node.knowledge.length === 0 ? null : <Extra node={node} />}
    </div>
  );
}

/** The ids the guidebook names that are no node: a sunken well, no tile, no link (design N5). */
function Apart({ ids }: { ids: readonly string[] }) {
  const m = useMessages();
  const t = m.knowledgeNodeMap;
  const headingId = useId();
  return (
    <section
      data-apart
      aria-labelledby={headingId}
      className="@container flex flex-col gap-4 rounded-container bg-surface-sunken p-6"
    >
      <h2 id={headingId} className={HEADING}>
        <Phrases text={t.apartTitle} />
      </h2>
      <p className="m-0 max-w-[65ch] text-body-md text-text-secondary">
        <Phrases text={t.apartNote} />
      </p>
      <ul className="m-0 grid list-none gap-x-8 gap-y-3 p-0 @[44rem]:grid-cols-3">
        {ids.map((id) => {
          const word = apartWord(m, id);
          return (
            <li key={id} className="flex min-w-0 flex-col" data-apart-id={id}>
              {word === undefined ? null : (
                <span className="text-label-md text-text-primary">
                  <Phrases text={word} />
                </span>
              )}
              <span className="text-body-sm text-text-secondary wrap-anywhere">{id}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export type KnowledgeNodeMapProps = {
  /** The nodes and the apart ids; read from the engine's lists when none is given. */
  map?: NodeMap | undefined;
};

export function KnowledgeNodeMap({ map }: KnowledgeNodeMapProps) {
  const t = useMessages().knowledgeNodeMap;
  const { nodes, apart } = map ?? nodeMap();
  return (
    <div className="@container mx-auto flex w-full max-w-[75rem] flex-col gap-12 text-pretty">
      <PageHeader title={<Phrases text={t.title} />} description={<Phrases text={t.note} />} />
      <RowList as="ul" data-nodes>
        {nodes.map((node) => (
          <Row
            key={node.id}
            data-node={node.id}
            className="@container"
            title={<NodeBody node={node} />}
          />
        ))}
      </RowList>
      <Apart ids={apart} />
    </div>
  );
}
