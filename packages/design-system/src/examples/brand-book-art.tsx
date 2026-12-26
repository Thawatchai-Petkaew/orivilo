"use client";

import { LOGO_FILL_RULE, type LogoKit, type LogoPiece } from "@orivilo/intent-engine";
import { type CSSProperties, Fragment, type SVGProps } from "react";
import { useMessages } from "../i18n/LocaleProvider";
import type { LogoRead } from "./brand-book-logo-kit";
import { plain } from "./brand-book-text";

/**
 * The logo on a page, in the pieces `cutLogo` gives (ORV-361 design section 4, ORV-375): outlines
 * that take any colour. Which colour is the record's, never the picture's. When the cut found
 * nothing, the picture stands as it was drawn on a white square of its own.
 */

export const langOf = (text: string): "th" | "en" => (/[\u0E00-\u0E7F]/.test(text) ? "th" : "en");

/** A string of ours: a Thai line ends at a space or at a place set by hand, nowhere else. */
export function Ours({ text }: { text: string }) {
  if (langOf(text) !== "th") return <>{plain(text)}</>;
  return (
    <>
      {text
        // The space before the mark of repetition is held: no line starts with that mark.
        .replace(/ (?=\u0E46)/g, "\u00A0")
        .split(/([ \n]+|\u200B ?)/)
        .filter(Boolean)
        .map((part, i) =>
          /^[ \n\u200B]+$/.test(part) ? (
            <Fragment key={i}>{part.includes(" ") ? " " : ""}</Fragment>
          ) : (
            <span className="ph" key={i}>
              {part}
            </span>
          ),
        )}
    </>
  );
}

export type MeasuredKit = Exclude<LogoKit, { status: "none" }>;

/** The pieces, once the cut found them. */
export const piecesOf = (read: LogoRead): MeasuredKit | null =>
  read.state === "ready" && read.kit.status !== "none" ? read.kit : null;

/** True when the pages take the form of a cut that found nothing. */
export const isNoneForm = (read: LogoRead): boolean =>
  read.state === "slow" ||
  read.state === "failed" ||
  (read.state === "ready" && read.kit.status === "none");

/** A logo that is the name alone, a badge and a symbol not told apart get no made-up symbol. */
export const symbolPieceOf = (kit: MeasuredKit | null, nameAlone: boolean): LogoPiece | null =>
  kit !== null && kit.status === "split" && !nameAlone ? kit.symbol : null;

/** A logo keeps its own proportions inside the box it is given. */
export function Piece({
  piece,
  className = "logo",
  paint,
  ...rest
}: { piece: LogoPiece; paint?: CSSProperties } & SVGProps<SVGSVGElement>) {
  const { x, y, width, height } = piece.box;
  return (
    <svg
      className={className}
      viewBox={`${x} ${y} ${width} ${height}`}
      aria-hidden="true"
      data-book-piece=""
      {...rest}
    >
      <path fillRule={LOGO_FILL_RULE} d={piece.path} style={paint} />
    </svg>
  );
}

/** The whole logo in a box of units, or its symbol alone where the letters would stand under 10. */
export function logoIn(
  kit: MeasuredKit,
  symbol: LogoPiece | null,
  width: number,
  height: number,
): LogoPiece {
  const { whole, letters } = kit;
  const scale = Math.min(width / whole.box.width, height / whole.box.height);
  return symbol !== null && letters !== null && letters.height * scale < 10 ? symbol : whole;
}

/** A picture that cannot be read: said in the place of the logo, in a sentence of ours. */
export function ImageFailed() {
  const text = useMessages().business.logoMark.imageFailed;
  return (
    <p className="t18 b on img-failed on-screen-only" data-book-image-failed="">
      <span>
        <Ours text={text} />
      </span>
    </p>
  );
}

/**
 * One logo or one draft in the place it is given: its outline, or the picture on a white square of
 * its own. While it is read the place stays empty.
 */
export function Drawn({
  read,
  src,
  place,
  paint,
}: {
  read: LogoRead;
  src: string | undefined;
  place?: string | undefined;
  paint?: CSSProperties | undefined;
}) {
  const kit = piecesOf(read);
  if (kit !== null) {
    return <Piece piece={kit.whole} preserveAspectRatio={place} {...(paint ? { paint } : {})} />;
  }
  if (read.state === "failed") return <ImageFailed />;
  if (!isNoneForm(read) || src === undefined) return null;
  return (
    <span className="own-white">
      <img className="drawn" alt="" src={src} />
    </span>
  );
}
