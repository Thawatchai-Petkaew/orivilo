"use client";

import { type CarriedColour, swatchInkOf, type SwatchValue } from "@orivilo/intent-engine";
import { useMessages } from "../i18n/LocaleProvider";
import { familyWord, hexFill } from "./business-text";

/**
 * The brand's colour on its node (ORV-363 design section 3, N2 to N8), on the node frame of
 * ORV-380: the parts stand in the frame's own tray, which shows 2 px between them, so there is no
 * box in a box. Every colour is the brand's data, drawn only through `hexFill`, with black or white
 * over it (N7). Every value is one the engine holds: a part with none behind it is not drawn.
 */

type Carried = CarriedColour;
type Palette = NonNullable<Carried["palette"]>;
type Mode = keyof SwatchValue;

const paint = (hex: string, ink?: string) => {
  const fill = hexFill(hex);
  return fill === null ? undefined : { backgroundColor: fill, color: ink ?? swatchInkOf(fill) };
};

const VALUE = "font-mono tabular-nums";

/** The four parts beside the main colour, in the palette's order. */
function partsOf({ greys, background }: Palette) {
  return [
    ["text", greys?.primary],
    ["greyShort", greys?.secondary],
    ["lines", greys?.border],
    ["background", background ?? undefined],
  ] as const;
}

/** A strip of the parts on one ground, a label over the hex on light and the hex alone on dark. */
function Parts({ palette, mode }: { palette: Palette; mode: Mode }) {
  const m = useMessages();
  const parts = partsOf(palette).flatMap(([id, value]) =>
    value === undefined ? [] : [{ id, hex: value[mode] }],
  );
  if (parts.length === 0) return null;
  return (
    <div className="flex min-w-0 gap-0.5" data-colour-strip={mode} aria-hidden="true">
      {parts.map(({ id, hex }) => (
        <div
          key={id}
          // As wide as its words ask, so a long label such as "Background" stands whole.
          className="flex min-w-0 flex-auto flex-col px-1 py-1 text-label-sm"
          data-part={id}
          data-swatch="role"
          style={paint(hex)}
        >
          {mode === "light" ? (
            <span className="whitespace-nowrap">{m.business.color.part[id]}</span>
          ) : null}
          <span className={VALUE}>{hex}</span>
        </div>
      ))}
    </div>
  );
}

export function ColorCardSheet({ carried, hex }: { carried: Carried; hex: string }) {
  const m = useMessages();
  const { palette } = carried;
  // A typed colour has no name, so its hex stands large in the name's place. A colour of the rules
  // is called by its family.
  const name = carried.name ?? (carried.from === "rules" ? familyWord(m, carried.family) : null);
  return (
    <div className="flex min-w-0 flex-col gap-0.5" data-colour-sheet="">
      <div
        className="flex min-h-21 min-w-0 flex-col justify-end px-2 pt-2 pb-2"
        data-colour-field=""
        data-swatch="role"
        // The name takes the brand's own text colour; the small values black or white.
        style={paint(hex, palette === null ? undefined : palette.onSignature.light)}
      >
        {/* The cut box keeps room over and under the line, so a Thai mark stays whole (N8). */}
        <p className="truncate pt-1 pb-0.5 text-heading-md" data-colour-name="">
          {name === null ? <span className={VALUE}>{hex}</span> : <bdi>{name}</bdi>}
        </p>
        <p
          className="flex min-w-0 flex-wrap justify-between gap-x-2 text-body-sm"
          style={{ color: swatchInkOf(hex) }}
        >
          <span className={VALUE}>{name === null ? null : hex}</span>
          {palette === null ? null : (
            <span aria-hidden="true">
              {m.business.color.part.text}{" "}
              <span className={VALUE}>{palette.onSignature.light}</span>
            </span>
          )}
        </p>
      </div>
      {palette === null ? null : (
        <>
          <Parts palette={palette} mode="light" />
          <div
            className="flex min-w-0 flex-wrap justify-between gap-x-2 px-2 py-1 text-label-sm"
            data-colour-band=""
            data-swatch="role"
            aria-hidden="true"
            style={paint(palette.signature.dark, swatchInkOf(palette.signature.dark))}
          >
            <span>
              {m.business.color.on.dark} <span className={VALUE}>{palette.signature.dark}</span>
            </span>
            <span>
              {m.business.color.part.text} <span className={VALUE}>{palette.onSignature.dark}</span>
            </span>
          </div>
          <Parts palette={palette} mode="dark" />
        </>
      )}
    </div>
  );
}
