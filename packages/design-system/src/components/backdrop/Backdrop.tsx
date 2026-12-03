"use client";

import type { ComponentPropsWithoutRef } from "react";
import { cx } from "../cx";
import { BackdropProvider, useInBackdrop } from "./BackdropContext";

export type BackdropProps = ComponentPropsWithoutRef<"div">;

/**
 * The ground of a Studio overview page (`uil-glass-1`, design R3-A.6): the page ground with two
 * glows, fixed to the viewport. Its top panels (`Card variant="panel"`, `Table surface="panel"`)
 * and TopNavigation sit on it; it holds no text of its own. Studio only: inside a profile boundary
 * its three colours render as `surface.canvas`, so the backdrop is flat there. It never holds
 * another backdrop.
 */
export function Backdrop({ className, ...rest }: BackdropProps) {
  if (useInBackdrop()) throw new Error("Backdrop: a backdrop never holds a backdrop");
  return (
    <BackdropProvider value>
      <div {...rest} className={cx("ds-backdrop", className)} />
    </BackdropProvider>
  );
}
