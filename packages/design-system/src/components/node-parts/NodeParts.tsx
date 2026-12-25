"use client";

import { CheckIcon, DraftStepIcon, FillEmptyIcon, StaleIcon } from "../icons";
import { Skeleton } from "../skeleton/Skeleton";
import { PhraseText } from "./PhraseText";

/** A phrase of this many letters or fewer never breaks on the card, whose width is fixed. */
const WHOLE_LEAD = 26;
const WHOLE_TEXT = 30;
/** Numbered lines shown: all of four, else three and how many more. */
const NUMBERED_MOST = 4;

export type NodePartState = "waiting" | "done" | "changed";

const MARKS = { waiting: DraftStepIcon, done: CheckIcon, changed: StaleIcon } as const;

/**
 * What a part holds, by its look: `lead` one large sentence and a second under it, `lines` one line
 * each, `text` two lines, `numbered` one line each with its number. Null is a part with nothing yet.
 */
export type NodePart = {
  id: string;
  /** The part's name. */
  label: string;
  /** How the part stands, at the end of its name; the word is for a screen reader. */
  mark?: { state: NodePartState; word: string } | undefined;
} & (
  | { look: "lead"; content: readonly [string, (string | undefined)?] | null }
  | { look: "text"; content: string | null }
  | { look: "lines" | "numbered"; content: readonly string[] | null }
);

export interface NodePartsProps {
  parts: readonly NodePart[];
  /** The words of a part with nothing yet. */
  missing: string;
  /** The words for the numbered lines left out, such as "and 2 more". */
  more: (count: number) => string;
  loading?: boolean | undefined;
}

function Line({ text, most, second }: { text: string; most: number; second?: boolean }) {
  return (
    <span className="ds-node-parts__text" data-second={second ? "" : undefined}>
      <bdi>
        <PhraseText text={text} most={most} />
      </bdi>
    </span>
  );
}

function Content({
  part,
  missing,
  more,
}: {
  part: NodePart;
} & Pick<NodePartsProps, "missing" | "more">) {
  if (part.content === null) {
    return (
      <span className="ds-node-parts__none">
        <FillEmptyIcon />
        {missing}
      </span>
    );
  }
  switch (part.look) {
    case "lead": {
      const [first, second] = part.content;
      return (
        <>
          <Line text={first} most={WHOLE_LEAD} />
          {second === undefined ? null : <Line text={second} most={WHOLE_TEXT} second />}
        </>
      );
    }
    case "text":
      return <Line text={part.content} most={WHOLE_TEXT} />;
    case "lines":
    case "numbered": {
      const List = part.look === "lines" ? "ul" : "ol";
      const cut = part.look === "numbered" && part.content.length > NUMBERED_MOST;
      const shown = part.content.slice(0, cut ? NUMBERED_MOST - 1 : NUMBERED_MOST);
      return (
        <>
          <List>
            {shown.map((item, at) => (
              <li key={at}>
                <Line text={item} most={WHOLE_TEXT} />
              </li>
            ))}
          </List>
          {cut ? (
            <p className="ds-node-parts__more">{more(part.content.length - shown.length)}</p>
          ) : null}
        </>
      );
    }
  }
}

/**
 * Named parts under each other, in a node's tray (ORV-376 design 2.1 and 2.2). Not a control: the
 * card is the button. Every cut text ends with an ellipsis; the whole of it is in the panel.
 */
export function NodeParts({ parts, missing, more, loading = false }: NodePartsProps) {
  return (
    <dl className="ds-node-parts">
      {parts.map((part) => {
        // A part being drafted wears no mark: the node says what is going on.
        const mark = loading ? undefined : part.mark;
        const Mark = mark === undefined ? null : MARKS[mark.state];
        return (
          <div key={part.id} className="ds-node-parts__part" data-look={part.look}>
            <dt>
              <span>{part.label}</span>
              {mark === undefined || Mark === null ? null : (
                <span className="ds-node-parts__mark" data-state={mark.state}>
                  <Mark />
                  <span className="sr-only">{mark.word}</span>
                </span>
              )}
            </dt>
            <dd>
              {loading ? (
                // The grey lines are silent.
                <div className="ds-node-parts__wait">
                  <Skeleton className="w-full" />
                  {part.look === "text" ? null : <Skeleton className="w-3/5" />}
                </div>
              ) : (
                <Content part={part} missing={missing} more={more} />
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
