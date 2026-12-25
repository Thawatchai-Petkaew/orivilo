"use client";

import {
  brandPaletteOf,
  type BrandPalette,
  type ColourCautions,
  type ColourOfferView,
  type FoundationNode,
  type HueFamily,
  swatchInkOf,
} from "@orivilo/intent-engine";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Badge, Button, Row, RowList } from "../components/index";
import { CheckIcon, CopyIcon, InfoIcon } from "../components/icons";
import { formatNumber } from "../i18n/format";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { fill, type Messages } from "../i18n/messages/index";
import { cultureLine, familyWord, FIELD_NOTE, hexFill, labelOfKey } from "./business-text";
import { Phrases } from "./color-phrases";

/**
 * A brand's colour shown as a colour (ORV-363 design sections 2 and 5, ORV-389): the field with its
 * name, the offers as paint chips, the rows of values with their copy buttons and the grey caution
 * lines. One file for the card and the step. Every colour here is the customer's data, drawn only
 * through `hexFill` (`colour-swatch-1`); none is a token and none colours the Studio.
 */

export type ColorNode = Extract<FoundationNode, { id: "color" }>;

/** Black or white for small text on a colour; nothing for a value that is no hex. */
const smallInk = (hex: string) => (hexFill(hex) === null ? undefined : swatchInkOf(hex));
/** The colour's own text colour, for the name. */
const nameInk = (hex: string) =>
  hexFill(hex) === null ? undefined : brandPaletteOf(hex, null, null).onSignature.light;

const fillStyle = (hex: string, ink: string | undefined) => {
  const value = hexFill(hex);
  return value === null ? undefined : { backgroundColor: value, color: ink };
};

/** A colour that has no name of its own is called by its family (rules) or by its hex (typed). */
function titleOf(m: Messages, carried: NonNullable<ColorNode["carried"]>): string | null {
  if (carried.name !== null) return carried.name;
  return carried.from === "rules" ? familyWord(m, carried.family) : null;
}

/**
 * The one field of the Colour card on the board (design section 3, N2): the name on one line, the
 * hex and the text colour's hex under it. A typed colour has no name, so its hex stands large. A
 * screen reader hears the name and the main hex only; the values are read in the step.
 */
export function ColorCardField({ carried }: { carried: NonNullable<ColorNode["carried"]> }) {
  const m = useMessages();
  const { hex, palette } = carried;
  if (hex === null) return null;
  const name = titleOf(m, carried);
  const ink = nameInk(hex);
  const small = smallInk(hex);
  return (
    <div
      className="flex min-h-21 min-w-0 flex-col justify-end gap-1 rounded-check p-2"
      data-colour-field=""
      data-swatch="role"
      style={fillStyle(hex, ink)}
    >
      {/* The cut box keeps 4 px over and 2 px under, so a Thai mark stays whole (N8). */}
      <p className="truncate pt-1 pb-0.5 text-heading-md" data-colour-name="">
        {name === null ? hex : <bdi>{name}</bdi>}
      </p>
      <p
        className="flex min-w-0 flex-wrap justify-between gap-x-2 text-body-sm"
        style={{ color: small }}
      >
        <span className="font-mono tabular-nums">{name === null ? null : hex}</span>
        {palette === null ? null : (
          <span aria-hidden="true">
            {m.business.color.part.text}{" "}
            <span className="font-mono tabular-nums">{palette.onSignature.light}</span>
          </span>
        )}
      </p>
    </div>
  );
}

/** The large field of the step's values, 112 px high at the least, the name at its foot. */
export function ColorStepField({ carried }: { carried: NonNullable<ColorNode["carried"]> }) {
  const m = useMessages();
  const { hex } = carried;
  if (hex === null) return null;
  const name = titleOf(m, carried);
  return (
    <div
      className="flex min-h-28 min-w-0 flex-col justify-end rounded-check p-4"
      data-colour-field=""
      data-swatch="role"
      style={fillStyle(hex, nameInk(hex))}
    >
      <p className="text-heading-md wrap-anywhere" data-colour-name="">
        {name === null ? <span className="font-mono">{hex}</span> : <bdi>{name}</bdi>}
      </p>
    </div>
  );
}

const COPIED_MS = 2000;

/** Copy one value. Focus stays, the glyph is a tick for 2 s, and the outcome is said once. */
export function CopyButton({ hex }: { hex: string }) {
  const m = useMessages();
  const [result, setResult] = useState<"copied" | "failed" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const settle = (next: "copied" | "failed") => {
    clearTimeout(timer.current);
    setResult(next);
    if (next === "copied") timer.current = setTimeout(() => setResult(null), COPIED_MS);
  };
  const copy = () => {
    // Not every context has a clipboard (an insecure page, a locked-down frame); that is a failure.
    const clipboard: Clipboard | undefined = navigator.clipboard;
    if (typeof clipboard?.writeText !== "function") return settle("failed");
    clipboard.writeText(hex).then(
      () => settle("copied"),
      () => settle("failed"),
    );
  };
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        aria-label={fill(m.business.color.copy, { hex })}
        data-copy={result ?? ""}
        onClick={copy}
      >
        {result === "copied" ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
      </Button>
      <span role="status" className={result === "failed" ? "text-body-sm" : "sr-only"}>
        {result === "copied"
          ? fill(m.business.color.copied, { hex })
          : result === "failed"
            ? m.business.color.copyFailed
            : ""}
      </span>
    </>
  );
}

/** A 24 px sample of a value, and the value as text with its copy button. */
function Value({ hex, label, copy }: { hex: string; label: string; copy: boolean }) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-2" data-value-mode="">
      <span
        aria-hidden="true"
        className="block size-6 shrink-0 rounded-check"
        data-swatch="role"
        style={fillStyle(hex, undefined)}
      />
      {/* The value and its button stay together: in a narrow column they go under the sample. */}
      <span className="flex min-w-0 flex-wrap items-center gap-x-2">
        <span className="font-mono text-code-md tabular-nums text-text-primary">
          <span className="sr-only">{label} </span>
          {hex}
        </span>
        {copy ? <CopyButton hex={hex} /> : null}
      </span>
    </span>
  );
}

const PART_GRID =
  "grid min-w-0 grid-cols-2 items-center gap-x-3 gap-y-1 @[30rem]:grid-cols-[minmax(0,1fr)_10rem_10rem]";

/** The six parts of the small palette; a part with no decision behind it has no row. */
function partsOf(m: Messages, palette: Partial<BrandPalette>) {
  const part = m.business.color.part;
  const greys = palette.greys ?? null;
  return [
    ["main", part.main, palette.signature],
    ["onMain", part.onMain, palette.onSignature],
    ["text", part.text, greys?.primary],
    ["grey", part.grey, greys?.secondary],
    ["lines", part.lines, greys?.border],
    ["background", part.background, palette.background ?? undefined],
  ] as const;
}

/** One row for each part: its name, its value on light and on dark. */
export function PartRows({
  palette,
  copy = true,
}: {
  palette: Partial<BrandPalette>;
  /** A read-only document, the guidebook, holds no control: its values are text alone. */
  copy?: boolean;
}) {
  const m = useMessages();
  const { on } = m.business.color;
  return (
    <div className="@container flex min-w-0 flex-col gap-2" data-parts="">
      <div
        aria-hidden="true"
        className={`${PART_GRID} px-[calc(var(--cmp-row-padding-inline)+1px)] text-label-sm text-text-secondary`}
      >
        <span className="hidden @[30rem]:block" />
        <span>{on.light}</span>
        <span>{on.dark}</span>
      </div>
      <RowList as="ul" density="compact">
        {partsOf(m, palette).map(([id, name, value]) =>
          value === undefined ? null : (
            <Row
              key={id}
              data-part={id}
              title={
                <div className={PART_GRID}>
                  <span
                    className="col-span-2 min-w-0 text-label-md @[30rem]:col-span-1"
                    data-part-name=""
                  >
                    {name}
                  </span>
                  <Value hex={value.light} label={on.light} copy={copy} />
                  <Value hex={value.dark} label={on.dark} copy={copy} />
                </div>
              }
            />
          ),
        )}
      </RowList>
    </div>
  );
}

/** What can be said against a colour, as `cautionsOf` gives it; a part that is missing says nothing. */
export type Cautionable = Partial<Omit<ColourCautions, "crowd">> & {
  crowd?: ColourCautions["crowd"] | null | undefined;
};

/** The cautions, a grey line each with an info glyph (O7): none drops or changes a colour. */
export function CautionLines({ cautions }: { cautions: Cautionable }) {
  const m = useMessages();
  const locale = useLocale();
  const colour = m.business.color;
  const { crowd } = cautions;
  const lines = [
    cautions.status ? colour.status : null,
    cautions.hardToRead ? colour.hardToRead : null,
    cautions.faint ? colour.faint : null,
    crowd?.result === "fail"
      ? fill(colour.fail.crowded, {
          family: familyWord(m, crowd.family as HueFamily),
          entries: formatNumber(crowd.entries, locale),
        })
      : null,
    ...(cautions.culture ?? []).map((flag) => cultureLine(m, flag)),
  ].filter((line) => line !== null);
  if (lines.length === 0) return null;
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0" data-cautions="">
      {lines.map((line) => (
        <li key={line} className={`flex min-w-0 items-start gap-2 ${FIELD_NOTE} text-pretty`}>
          {/* As high as one line, so the glyph sits in the middle of the first one. */}
          <span className="flex h-[1lh] shrink-0 items-center">
            <InfoIcon className="size-4" />
          </span>
          <span className="min-w-0">
            <Phrases text={line} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The reason of a colour (O6): the person's own words stand in quote marks, marked where the
 * sentence holds them, else they come first.
 */
export function Reason({ reason, quote }: { reason: string; quote: string | null }) {
  if (quote === null)
    return (
      <p className="text-body-md text-text-primary text-pretty">
        <bdi>{reason}</bdi>
      </p>
    );
  const at = reason.indexOf(quote);
  const before = at < 0 ? "" : reason.slice(0, at);
  const after = at < 0 ? ` ${reason}` : reason.slice(at + quote.length);
  return (
    <p className="text-body-md text-text-primary text-pretty wrap-anywhere" data-reason="">
      {before}
      <span className="font-medium" data-quote="">
        {"\u201c"}
        <bdi>{quote}</bdi>
        {"\u201d"}
      </span>
      {after}
    </p>
  );
}

/**
 * The offers as paint chips (design section 2): one under the other, side by side from a group of
 * 34 rem. The layout follows the group's own width.
 */
export function Offers({
  offers,
  firstUsedForNow,
  footOf,
}: {
  offers: readonly ColourOfferView[];
  /** The person has no colour yet: the first offer says it is the one used for now. */
  firstUsedForNow: boolean;
  /** The press of an offer and what it got back; null where no pick is offered. */
  footOf: (offer: ColourOfferView) => { press: ReactNode; failure?: ReactNode };
}) {
  const m = useMessages();
  const colour = m.business.color;
  return (
    <div className="@container min-w-0">
      {/* The list's own recipe stacks it: from 34 rem it lies flat and the offers share the width. */}
      <RowList as="ul" className="@[34rem]:flex-row!">
        {offers.map((offer) => {
          const { press, failure } = footOf(offer);
          return (
            <Row
              key={offer.hex}
              data-offer={offer.n}
              className="items-stretch! overflow-hidden p-0! @[34rem]:basis-0 @[34rem]:flex-1"
              title={
                <div className="flex h-full min-w-0 flex-col">
                  <div
                    className="relative flex min-h-28 min-w-0 flex-col justify-end p-4 @[34rem]:min-h-40"
                    data-colour-field=""
                    style={fillStyle(offer.hex, nameInk(offer.hex))}
                  >
                    {firstUsedForNow && offer.n === 1 ? (
                      <span className="absolute start-3 top-3">
                        <Badge size="sm" variant="neutral">
                          {colour.usedForNow}
                        </Badge>
                      </span>
                    ) : null}
                    <p className="pt-8 text-heading-md wrap-anywhere" data-colour-name="">
                      <bdi>{offer.name}</bdi>
                    </p>
                  </div>
                  <div className="flex min-w-0 flex-col gap-2 p-4">
                    <div
                      className="flex min-w-0 flex-wrap items-center justify-between gap-2 @[34rem]:flex-col @[34rem]:items-stretch"
                      data-offer-row=""
                    >
                      <span className="flex items-center gap-1">
                        <span className="font-mono text-code-md tabular-nums">{offer.hex}</span>
                        <CopyButton hex={offer.hex} />
                      </span>
                      {press}
                    </div>
                    {failure}
                    <p className={FIELD_NOTE} data-from="">
                      {fill(colour.from, { field: labelOfKey(m, offer.quote.labelKey) })}
                    </p>
                    <Reason reason={offer.reason} quote={offer.quote.text} />
                    <CautionLines cautions={offer} />
                  </div>
                </div>
              }
            />
          );
        })}
      </RowList>
      {offers.some((offer) => offer.culture.length > 0) ? (
        <p className={`${FIELD_NOTE} pt-2 text-pretty`} data-culture-source="">
          {colour.culture.source}
        </p>
      ) : null}
    </div>
  );
}
