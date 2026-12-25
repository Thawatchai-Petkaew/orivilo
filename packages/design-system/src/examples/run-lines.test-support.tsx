import { createElement } from "react";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import type { BusinessView } from "@orivilo/intent-engine";
import type { DraftedNextStep } from "./next-step";
import type { RunHeld } from "./node-mark";
import { BoardLine, boardLineOf, OfferLine, SecondLine, useSecondLine } from "./run-line";

/**
 * The two lines as the board puts them together (ORV-379 design section 6), for the tests that read
 * them as markup. Not part of the library.
 */
export function RunLines({
  view,
  step,
  held,
  openNode,
}: {
  view: BusinessView;
  step: DraftedNextStep;
  held: RunHeld;
  openNode?: string | undefined;
}) {
  const m = useMessages();
  const locale = useLocale();
  const props = { view, step, held, openNode };
  const first = boardLineOf(m, locale, props);
  const nothing = () => {};
  const second = useSecondLine({ ...props, said: first, onRetry: nothing, onOffer: nothing });
  return createElement(
    "div",
    null,
    createElement(SecondLine, { said: second }),
    createElement(BoardLine, { ...props, onStop: nothing, onGo: nothing, onOpen: nothing }),
    createElement(OfferLine, { said: second }),
  );
}
