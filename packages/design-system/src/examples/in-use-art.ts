import { LOGO_FILL_RULE, type LogoBox, type LogoPiece } from "@orivilo/intent-engine";
import type { MeasuredKit } from "./brand-book-art";

/**
 * Which logo stands on a thing (ORV-371 design section 4). Pure numbers and path data; the ink is
 * the caller's.
 */
export type LogoArt = {
  box: LogoBox;
  parts: Array<{ path: string; transform?: string }>;
};

/** Another arrangement is taken when its letters stand this much larger in the same place. */
const LARGER = 1.25;
/** Under this many units of the page the letters cannot be read, and the symbol stands alone. */
const LETTERS_MIN = 10;

const placed = (piece: LogoPiece, at: { x: number; y: number; scale: number }) => ({
  path: piece.path,
  transform: `translate(${at.x - piece.box.x * at.scale} ${at.y - piece.box.y * at.scale}) scale(${at.scale})`,
});

export const pieceArt = (piece: LogoPiece): LogoArt => ({
  box: piece.box,
  parts: [{ path: piece.path }],
});

/**
 * The logo for a box: as it was drawn, or the other arrangement of ORV-375 where that makes its
 * letters a quarter larger; the symbol alone where they would still stand under 10 units of the
 * page. `k` is units of the page for one unit of the box. `reads` is false in the last case.
 */
export function logoArtIn(
  kit: MeasuredKit,
  symbol: LogoPiece | null,
  width: number,
  height: number,
  k = 1,
): { art: LogoArt; reads: boolean } {
  const { whole, letters } = kit;
  const drawn = Math.min(width / whole.box.width, height / whole.box.height);
  let art = pieceArt(whole);
  if (symbol === null || letters === null || kit.status !== "split") return { art, reads: true };
  let size = letters.height * drawn;
  const { lockup } = kit;
  const other =
    letters.height * lockup.name.scale * Math.min(width / lockup.width, height / lockup.height);
  if (other >= size * LARGER) {
    size = other;
    art = {
      box: { x: 0, y: 0, width: lockup.width, height: lockup.height },
      parts: [placed(symbol, lockup.symbol), placed(kit.name, lockup.name)],
    };
  }
  return size * k < LETTERS_MIN ? { art: pieceArt(symbol), reads: false } : { art, reads: true };
}

/**
 * The logo as a picture of its own in one ink, for a slanted face: Chrome drew inline SVG wrongly
 * under such a transform (ORV-308). It holds numbers and path data of the cut, and no text.
 */
export function pictureOfArt({ box, parts }: LogoArt, ink: string): string {
  const { x, y, width, height } = box;
  const paths = parts.map(
    ({ path, transform }) =>
      `<path fill-rule="${LOGO_FILL_RULE}" d="${path}"${transform ? ` transform="${transform}"` : ""}/>`,
  );
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${width} ${height}" width="${width}" height="${height}" fill="${ink}">${paths.join("")}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
