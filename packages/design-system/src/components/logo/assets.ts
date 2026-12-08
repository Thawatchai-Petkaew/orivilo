/**
 * The Logo's generated files (ORV-118 slice B, rules `logo-icon-1` and `logo-asset-1`, tech.md
 * section 5): the favicon SVG, the two app icon PNGs, the Storybook brand image and the Storybook tab
 * icon (the favicon again, ORV-274), then the two lockups the prototype canvas lays on its scenes as
 * images (ORV-308: real Chrome draws an inline stroked SVG wrongly under a perspective transform, an
 * image of the same drawing right). They come from
 * `drawing.ts` (the function the component renders with) and the brand profile's tokens, never by hand;
 * `pnpm --filter @orivilo/design-system logo-assets` writes them and `assets.test.ts` fails when a
 * committed file differs from a fresh render. Pure apart from the wasm start: no clock and no
 * randomness, numbers printed with at most two decimals, LF line ends. Explicit `.ts` import paths and
 * no JSX, so `node scripts/*.ts` loads it. Build-time only: nothing at runtime imports it.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import { cloneElement, createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BRAND_PROFILES } from "../../profiles/index.ts";
import type { Mode, TokenSet } from "../../tokens/index.ts";
import { logoSvg } from "./drawing.ts";
import { GEOMETRY, logoSize, round2, type Geometry } from "./geometry.ts";

export const REPO_ROOT = path.resolve(import.meta.dirname, "../../../../..");

/**
 * The colours of the generated files: the brand profile `orivilo` (ORV-348, comment 11214). The
 * icons and lockups carry ORIVILO's own ink, not the Studio's grey of the base token set, so the
 * seven committed files stay as they are when the Studio's greys move.
 */
export const BRAND_TOKENS: TokenSet = (() => {
  const profile = BRAND_PROFILES.find((p) => p.id === "orivilo");
  if (!profile) throw new Error('Logo assets: the brand profile "orivilo" is missing');
  return profile.tokens;
})();

export interface LogoAssetFile {
  /** From the repo root, with forward slashes. */
  path: string;
  bytes: Uint8Array;
}

const FAVICON = "apps/web/app/icon1.svg";
const ICON_32 = "apps/web/app/icon2.png";
const ICON_180 = "apps/web/app/apple-icon.png";
const STORYBOOK = "packages/design-system/.storybook/static/orivilo-logo.svg";
/** The Storybook tab icon: the same bytes as the favicon. Storybook serves `<static dir>/favicon.svg`. */
const STORYBOOK_FAVICON = "packages/design-system/.storybook/static/favicon.svg";

const SCENE_DIR = "packages/design-system/.storybook/static/orv-274";

/**
 * The lockup on one scene of the prototype canvas: its width in px (lockup share times face width of
 * the scene record in `orivilo-canvas.data.ts`), its tone and the mode its colours resolve in. The
 * canvas test compares each to the scene record, so a changed record fails it until this list follows.
 */
export interface SceneLockup {
  id: "card" | "sign";
  /** From the repo root, with forward slashes. */
  path: string;
  width: number;
  tone: "full" | "one-colour";
  mode: Mode;
}
export const SCENE_LOCKUPS: readonly SceneLockup[] = [
  {
    id: "card",
    path: `${SCENE_DIR}/scene-lockup-card.svg`,
    width: 0.56 * 350,
    tone: "full",
    mode: "light",
  },
  {
    id: "sign",
    path: `${SCENE_DIR}/scene-lockup-sign.svg`,
    width: 0.65 * 600,
    tone: "one-colour",
    mode: "dark",
  },
];

type Layer = "semantic" | "component";

/** A colour token resolved for a mode; a missing or non-colour token throws with its path. */
function colour(set: TokenSet, layer: Layer, name: string, mode: Mode): string {
  const token = set.get(layer, name);
  if (!token) throw new Error(`Logo assets: ${layer} token "${name}" is missing`);
  if (token.type !== "color")
    throw new Error(`Logo assets: ${layer} token "${name}" is not a colour`);
  const value = set.resolve(token, mode).value;
  if (typeof value !== "string")
    throw new Error(`Logo assets: "${name}" does not resolve to a colour`);
  return value;
}

/** The recipe's colour rules, as a CSS string: ink for the lines, one colour for the dot. */
const inkAndDot = (ink: string, dot: string): string =>
  `.ds-logo__ring,.ds-logo__strokes{stroke:${ink}}.ds-logo__fills{fill:${ink}}.ds-logo__dot{fill:${dot}}`;

/** Inserts a `<style>` element right after the opening `<svg>` tag and ends the file with a line feed. */
function withStyle(markup: string, css: string): string {
  const at = markup.indexOf(">") + 1;
  return `${markup.slice(0, at)}<style>${css}</style>${markup.slice(at)}\n`;
}

const staticSvg = (element: ReactElement): string => renderToStaticMarkup(element);

/** The favicon: the mark in form 16, light colours, then the dark ones inside the media block. */
function faviconSvg(set: TokenSet, geometry: Geometry): string {
  const mark = logoSvg({ kind: "mark", height: 16, tone: "full" }, geometry);
  const light = inkAndDot(
    colour(set, "component", "logo.ink", "light"),
    colour(set, "component", "logo.dot-small", "light"),
  );
  const dark = inkAndDot(
    colour(set, "component", "logo.ink", "dark"),
    colour(set, "component", "logo.dot-small", "dark"),
  );
  return withStyle(staticSvg(mark), `${light}@media (prefers-color-scheme:dark){${dark}}`);
}

/**
 * The app icon at `side` px: a rounded ground, the mark box 2/3 of the side centred in it. The mark
 * is the drawing function's own svg placed with `x` and `y`, so its form follows the box height
 * (24 at 32 px, master at 180 px). `dotToken` is the semantic token whose dark value the form picks.
 */
function appIconSvg(set: TokenSet, geometry: Geometry, side: number, dotToken: string): string {
  const box = round2((side * 2) / 3);
  const offset = round2((side - box) / 2);
  const mark = logoSvg({ kind: "mark", height: box, tone: "full" }, geometry);
  const ground = createElement("rect", {
    className: "ds-icon__ground",
    width: side,
    height: side,
    rx: round2((side * 22) / 96),
  });
  const root = createElement(
    "svg",
    {
      xmlns: "http://www.w3.org/2000/svg",
      width: side,
      height: side,
      viewBox: `0 0 ${side} ${side}`,
    },
    ground,
    cloneElement(mark as ReactElement<{ x: number; y: number }>, { x: offset, y: offset }),
  );
  const css =
    `.ds-icon__ground{fill:${colour(set, "semantic", "surface.inverse", "light")}}` +
    inkAndDot(
      colour(set, "semantic", "text.on-inverse", "light"),
      colour(set, "semantic", dotToken, "dark"),
    );
  return withStyle(staticSvg(root), css);
}

/** The Storybook brand image: the horizontal lockup at height 24, light colours. */
function storybookSvg(set: TokenSet, geometry: Geometry): string {
  const lockup = logoSvg({ kind: "horizontal", height: 24, tone: "full" }, geometry);
  return withStyle(
    staticSvg(lockup),
    inkAndDot(
      colour(set, "component", "logo.ink", "light"),
      colour(set, "component", "logo.dot-small", "light"),
    ),
  );
}

/**
 * A scene lockup: the horizontal lockup at the height its width calls for (width times 150 / 663, as
 * the canvas draws it), with the colours of the recipe in the scene's mode. The dot follows the form
 * rule of the recipe (form 16 and 24 take `logo.dot-small`) and the one-colour tone paints it as ink.
 */
function sceneLockupSvg(set: TokenSet, geometry: Geometry, scene: SceneLockup): string {
  const height = (scene.width * 150) / 663;
  const lockup = logoSvg({ kind: "horizontal", height, tone: scene.tone }, geometry);
  const ink = colour(set, "component", "logo.ink", scene.mode);
  const small = logoSize("horizontal", height).form !== "master";
  const dot =
    scene.tone === "one-colour"
      ? ink
      : colour(set, "component", small ? "logo.dot-small" : "logo.dot", scene.mode);
  return withStyle(staticSvg(lockup), inkAndDot(ink, dot));
}

let wasmReady: Promise<void> | undefined;
/** Starts the rasteriser once per process, from the `.wasm` file the package ships. */
function startRasteriser(): Promise<void> {
  wasmReady ??= initWasm(
    readFileSync(createRequire(import.meta.url).resolve("@resvg/resvg-wasm/index_bg.wasm")),
  );
  return wasmReady;
}

/** The SVG as PNG bytes at its own size. The drawing has no text, so no font is loaded. */
function png(svg: string): Uint8Array {
  return new Resvg(svg, { fitTo: { mode: "original" } }).render().asPng();
}

const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text);

/** The seven generated files, in a fixed order, rendered in memory from the token set and geometry. */
export async function logoAssetFiles(
  set: TokenSet = BRAND_TOKENS,
  geometry: Geometry = GEOMETRY,
): Promise<LogoAssetFile[]> {
  await startRasteriser();
  const favicon = utf8(faviconSvg(set, geometry));
  return [
    { path: FAVICON, bytes: favicon },
    { path: ICON_32, bytes: png(appIconSvg(set, geometry, 32, "brand.dot-small")) },
    { path: ICON_180, bytes: png(appIconSvg(set, geometry, 180, "brand.signature")) },
    { path: STORYBOOK, bytes: utf8(storybookSvg(set, geometry)) },
    { path: STORYBOOK_FAVICON, bytes: favicon },
    ...SCENE_LOCKUPS.map((scene) => ({
      path: scene.path,
      bytes: utf8(sceneLockupSvg(set, geometry, scene)),
    })),
  ];
}

/** The paths whose committed bytes differ from the fresh ones, or are missing. */
export function staleAssets(
  files: readonly LogoAssetFile[],
  readCommitted: (path: string) => Uint8Array | undefined,
): string[] {
  return files
    .filter((file) => {
      const committed = readCommitted(file.path);
      return committed === undefined || !Buffer.from(committed).equals(Buffer.from(file.bytes));
    })
    .map((file) => file.path);
}
