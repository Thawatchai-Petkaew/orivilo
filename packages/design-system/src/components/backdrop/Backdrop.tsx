"use client";

import type { ComponentPropsWithoutRef } from "react";
import { cx } from "../cx";
import { BackdropProvider, useInBackdrop } from "./BackdropContext";

export type BackdropProps = ComponentPropsWithoutRef<"div"> & {
  /**
   * `stage` is the signed-out sign-in screen's ground only (ORV-347): the violet glow centred at
   * 30% 50%, and the top panel and the nodes of a ground-less board on it are glass in dark at
   * `elevation.glass.stage-opacity`. The default writes no attribute and draws as before.
   */
  variant?: "default" | "stage" | undefined;
};

/**
 * The ground of a Studio overview page (`uil-glass-1`, design R3-A.6): the page ground with two
 * glows, fixed to the viewport. Its top panels (`Card variant="panel"`, `Table surface="panel"`)
 * and TopNavigation sit on it; it holds no text of its own. Studio only: inside a profile boundary
 * its three colours render as `surface.canvas`, so the backdrop is flat there. It never holds
 * another backdrop.
 */
export function Backdrop({ className, variant, ...rest }: BackdropProps) {
  if (useInBackdrop()) throw new Error("Backdrop: a backdrop never holds a backdrop");
  return (
    <BackdropProvider value>
      <div
        {...rest}
        {...(variant === "stage" ? { "data-variant": "stage" } : {})}
        className={cx("ds-backdrop", className)}
      />
    </BackdropProvider>
  );
}
