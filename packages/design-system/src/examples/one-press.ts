import { type KeyboardEvent, type MouseEvent, useRef } from "react";

const controlOf = (target: EventTarget) =>
  target instanceof Element ? target.closest("button, a[href]") : null;

/**
 * One press counts once (ORV-373): a press that opens a step or swaps a button moves another button
 * under the key or the pointer, and nobody has read it yet. An Enter that repeats is ignored, except
 * in a text box, where it writes lines; so is a later click of a double click that lands on another
 * control than the first did. Spread on the screen's root, so it also hears the dialog's portal.
 */
export function useOnePress() {
  const first = useRef<Element | null>(null);
  const drop = (event: KeyboardEvent | MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };
  return {
    onKeyDownCapture: (event: KeyboardEvent) => {
      if (event.key !== "Enter" || !event.repeat) return;
      if (!(event.target as Element).closest("textarea")) drop(event);
    },
    onClickCapture: (event: MouseEvent) => {
      const control = controlOf(event.target);
      if (event.detail <= 1) first.current = control;
      else if (control !== null && control !== first.current) drop(event);
    },
  };
}
