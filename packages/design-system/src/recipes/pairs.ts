import { contrastRatio } from "../foundations/contrast.ts";
import type { Mode, TokenSet } from "../tokens/model.ts";

/**
 * The colour pairs the recipes put together: a foreground on the ground it sits on. Text pairs
 * need 4.5, UI pairs (glyphs, fills and the kept edges against their ground) need 3.0 (DESIGN.md
 * §11), under every profile in both modes. `recipes.test.ts` resolves each pair from the token
 * source; the design gate reads this list as the "real pairs used" evidence.
 *
 * The resting and hovered boundary of a control or a container is not floored in the four Studio
 * sets (ADR 0024, ORV-322): its 29 slots are `BOUNDARY_RECIPE_PAIRS` below, computed and printed by
 * `pnpm contrast` with a ratio and no floor, and guarded by `recipes.test.ts` (a closed list, and no
 * foreground that passes through focus, the error edge, selection, feedback, action, brand,
 * status, port, edge or canvas selection).
 *
 * Not listed: `menu.border`, `tabs.border`, `dialog.border`, `table.row-border`, `row.border`,
 * `stat-tile.border`, `top-nav.panel-border` and `group.border`, which are `border.subtle` or fill-tone
 * lines (a group is identified by its ground and label; its selected edge is listed), and
 * `card.border`, which is transparent in the Studio sets. A menu is identified by
 * its shadow, its edge of light and its options, a tab list by its tabs and the selected edge, a
 * dialog by its scrim and shadow, a card by its ground; the edge is decoration and WCAG 1.4.11 does
 * not apply to it. The edge of light (the rim, ADR 0026) is reported by name in `RIM_RULES`
 * (`contrast-pairs.ts`), and text on a translucent surface is held over its worst backdrop in
 * `TRANSLUCENT_RULES`.
 *
 * `node.swatch-edge` at `node.swatch-edge-opacity`, an inset of `text.primary` at 0.16 over the user's
 * colour: its ground is data, so it has no pair; it is decoration and WCAG 1.4.11 does not apply to
 * it (ORV-322 round 3, design R3-G row G5).
 *
 * `progress.track`, a filled `surface.sunken` bar, 1.1 to 1.2 against the page: the value is printed
 * as text beside every bar, so the track is not the only carrier and WCAG 1.4.11 does not apply to
 * it (ORV-192 row 14). The fill, done fill and failed fill are listed against the track at 3.0.
 *
 * `skeleton.bg`, a filled `surface.sunken` shape: it is hidden from assistive technology and the
 * hidden status of the group carries the state, so WCAG 1.4.11 does not apply to it (ORV-201).
 *
 * `logo.dot`, the master dot (`brand.signature`; 6.6 on the light canvas under neutral, 2.3 under
 * Friendly): a logotype's accent is decoration and the ring carries the shape; WCAG 1.4.11 does
 * not apply to a logotype. It stays out of the list because Friendly's master dot is under 3.0.
 *
 * `separator.line`, a `surface.sunken` divider, for both values of `decorative`: the space around the
 * line separates on screen and the role tells a screen reader, so the line is decoration and WCAG
 * 1.4.11 does not apply to it (ORV-230, `sep-look-1`).
 *
 * `featured-icon.<kind>.bg`, a filled `feedback.<kind>.surface` tile against the page: the glyph on
 * it is the graphic and is listed at 3.0 for the four kinds; the tile ground is decoration, and the
 * words beside the tile say the same thing (ORV-222, `fi-colour-1`). WCAG 1.4.11 does not apply to
 * the ground. The same holds for `featured-icon.neutral.bg`, a filled `surface.sunken` tile
 * (ORV-223, `fi-neutral-colour-1`): against its ground it measures about 1.1, the glyph on it is
 * listed at 3.0, and the words beside it carry the meaning.
 *
 * `file-upload.zone-border-disabled`, a `border.disabled` edge (none in the Studio sets): like
 * `border.disabled` on any control it does not carry the state, the disabled button and the disabled
 * text do. `file-upload.item-border`, a `border.subtle` hairline that carries no state: a row is identified by its text and its Remove
 * button (ORV-227).
 *
 * `alert.success-edge`, `alert.warning-edge` and `alert.info-edge`, a 1 px `feedback.<kind>.border`
 * line round the block: `contrast-pairs.ts` holds `feedback.*.border` as decoration, and the tile
 * and the words say the kind, so WCAG 1.4.11 does not apply to them. `alert.danger-edge`, the
 * foreground ink of the kind, is listed at 3.0 so the strength of a failure's edge is proven
 * (ORV-222, `alert-look-1`).
 *
 * Paths are component-token paths (`button.primary.fg`) or semantic paths prefixed `ds:` where a
 * recipe sits on a page ground rather than its own (`ds:surface.canvas`).
 */
export interface RecipePair {
  recipe: string;
  slot: string;
  fg: string;
  bg: string;
  floor: 4.5 | 3;
}

const TEXT = 4.5;
const UI = 3;

export const RECIPE_PAIRS: readonly RecipePair[] = [
  // Button
  {
    recipe: "button",
    slot: "primary",
    fg: "button.primary.fg",
    bg: "button.primary.bg",
    floor: TEXT,
  },
  {
    recipe: "button",
    slot: "primary hover",
    fg: "button.primary.fg",
    bg: "button.primary.bg-hover",
    floor: TEXT,
  },
  {
    recipe: "button",
    slot: "primary press",
    fg: "button.primary.fg",
    bg: "button.primary.bg-press",
    floor: TEXT,
  },
  {
    recipe: "button",
    slot: "primary on canvas",
    fg: "button.primary.bg",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  {
    recipe: "button",
    slot: "primary disabled",
    fg: "button.primary.fg-disabled",
    bg: "button.primary.bg-disabled",
    floor: UI,
  },
  {
    recipe: "button",
    slot: "secondary",
    fg: "button.secondary.fg",
    bg: "button.secondary.bg",
    floor: TEXT,
  },
  {
    recipe: "button",
    slot: "secondary hover",
    fg: "button.secondary.fg",
    bg: "button.secondary.bg-hover",
    floor: TEXT,
  },
  {
    recipe: "button",
    slot: "secondary press",
    fg: "button.secondary.fg",
    bg: "button.secondary.bg-press",
    floor: TEXT,
  },
  {
    recipe: "button",
    slot: "secondary disabled",
    fg: "button.secondary.fg-disabled",
    bg: "button.secondary.bg",
    floor: UI,
  },
  {
    recipe: "button",
    slot: "ghost on canvas",
    fg: "button.ghost.fg",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "button",
    slot: "ghost on card",
    fg: "button.ghost.fg",
    bg: "ds:surface.card",
    floor: TEXT,
  },
  {
    recipe: "button",
    slot: "ghost hover",
    fg: "button.ghost.fg",
    bg: "button.ghost.bg-hover",
    floor: TEXT,
  },
  {
    recipe: "button",
    slot: "ghost press",
    fg: "button.ghost.fg",
    bg: "button.ghost.bg-press",
    floor: TEXT,
  },
  {
    recipe: "button",
    slot: "ghost disabled",
    fg: "button.ghost.fg-disabled",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  { recipe: "button", slot: "intent", fg: "button.intent.fg", bg: "button.intent.bg", floor: TEXT },
  {
    recipe: "button",
    slot: "intent hover",
    fg: "button.intent.fg",
    bg: "button.intent.bg-hover",
    floor: TEXT,
  },
  {
    recipe: "button",
    slot: "intent press",
    fg: "button.intent.fg",
    bg: "button.intent.bg-press",
    floor: TEXT,
  },
  {
    recipe: "button",
    slot: "destructive",
    fg: "button.destructive.fg",
    bg: "button.destructive.bg",
    floor: TEXT,
  },
  {
    recipe: "button",
    slot: "destructive hover",
    fg: "button.destructive.fg",
    bg: "button.destructive.bg-hover",
    floor: TEXT,
  },
  {
    recipe: "button",
    slot: "destructive press",
    fg: "button.destructive.fg",
    bg: "button.destructive.bg-press",
    floor: TEXT,
  },
  {
    recipe: "button",
    slot: "destructive on canvas",
    fg: "button.destructive.bg",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  {
    recipe: "button",
    slot: "destructive disabled",
    fg: "button.destructive.fg-disabled",
    bg: "button.destructive.bg-disabled",
    floor: UI,
  },
  // Button link variant (ORV-67)
  {
    recipe: "button",
    slot: "link on canvas",
    fg: "button.link.fg",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "button",
    slot: "link on card",
    fg: "button.link.fg",
    bg: "ds:surface.card",
    floor: TEXT,
  },
  {
    recipe: "button",
    slot: "link hover on canvas",
    fg: "button.link.fg-hover",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "button",
    slot: "link hover on card",
    fg: "button.link.fg-hover",
    bg: "ds:surface.card",
    floor: TEXT,
  },
  {
    recipe: "button",
    slot: "link disabled",
    fg: "button.link.fg-disabled",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  {
    recipe: "button",
    slot: "ghost current",
    fg: "ds:selection.fg",
    bg: "ds:selection.bg",
    floor: TEXT,
  },
  // InputGroup slots (ORV-67): a text addon or an icon on the input ground
  {
    recipe: "input-group",
    slot: "addon text",
    fg: "input-group.addon-fg",
    bg: "input.bg",
    floor: TEXT,
  },
  // Text controls (Input, Textarea, Select trigger)
  { recipe: "control", slot: "text", fg: "input.fg", bg: "input.bg", floor: TEXT },
  { recipe: "control", slot: "placeholder", fg: "input.placeholder", bg: "input.bg", floor: TEXT },
  { recipe: "control", slot: "edge focus", fg: "input.border-focus", bg: "input.bg", floor: UI },
  { recipe: "control", slot: "edge error", fg: "input.border-error", bg: "input.bg", floor: UI },
  { recipe: "control", slot: "icon", fg: "input.icon", bg: "input.bg", floor: UI },
  {
    recipe: "control",
    slot: "disabled text",
    fg: "input.fg-disabled",
    bg: "input.bg-disabled",
    floor: UI,
  },
  {
    recipe: "control",
    slot: "read-only on canvas",
    fg: "input.fg",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  // Menu (Select listbox)
  { recipe: "menu", slot: "option", fg: "menu.option.fg", bg: "menu.bg", floor: TEXT },
  {
    recipe: "menu",
    slot: "option highlighted",
    fg: "menu.option.fg",
    bg: "menu.option.bg-hover",
    floor: TEXT,
  },
  {
    recipe: "menu",
    slot: "option selected",
    fg: "menu.option.fg-selected",
    bg: "menu.option.bg-selected",
    floor: TEXT,
  },
  {
    recipe: "menu",
    slot: "option description",
    fg: "menu.option.description-fg",
    bg: "menu.bg",
    floor: TEXT,
  },
  {
    recipe: "menu",
    slot: "option description hover",
    fg: "menu.option.description-fg",
    bg: "menu.option.bg-hover",
    floor: TEXT,
  },
  {
    recipe: "menu",
    slot: "option description selected",
    fg: "menu.option.description-fg",
    bg: "menu.option.bg-selected",
    floor: TEXT,
  },
  { recipe: "menu", slot: "empty line", fg: "menu.empty", bg: "menu.bg", floor: TEXT },
  // Checkable menu item (ORV-78): the focus.ring (the brand) line on the selected fill when highlighted
  {
    recipe: "menu",
    slot: "checked highlighted ring",
    fg: "ds:focus.ring",
    bg: "menu.option.bg-selected",
    floor: UI,
  },
  // Combobox list (ORV-228, D17): the ScrollArea thumb sits in the popup's end padding, on the menu ground
  {
    recipe: "menu",
    slot: "scroll thumb at rest",
    fg: "scroll-area.thumb-hover",
    bg: "menu.bg",
    floor: UI,
  },
  {
    recipe: "menu",
    slot: "scroll thumb on hover",
    fg: "scroll-area.thumb",
    bg: "menu.bg",
    floor: UI,
  },
  // Checkbox
  {
    recipe: "checkbox",
    slot: "glyph",
    fg: "checkbox.fg-checked",
    bg: "checkbox.bg-checked",
    floor: UI,
  },
  {
    recipe: "checkbox",
    slot: "filled on canvas",
    fg: "checkbox.bg-checked",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  {
    recipe: "checkbox",
    slot: "edge error",
    fg: "checkbox.border-error",
    bg: "checkbox.bg",
    floor: UI,
  },
  {
    recipe: "checkbox",
    slot: "disabled glyph",
    fg: "checkbox.fg-disabled",
    bg: "checkbox.bg-disabled",
    floor: UI,
  },
  { recipe: "checkbox", slot: "label", fg: "field.label", bg: "ds:surface.canvas", floor: TEXT },
  // RadioGroup (ORV-221, control-pairs-1)
  {
    recipe: "radio",
    slot: "checked edge on canvas",
    fg: "radio.border-checked",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  {
    recipe: "radio",
    slot: "checked edge on card",
    fg: "radio.border-checked",
    bg: "ds:surface.card",
    floor: UI,
  },
  { recipe: "radio", slot: "dot", fg: "radio.dot", bg: "radio.bg-checked", floor: UI },
  { recipe: "radio", slot: "edge error", fg: "radio.border-error", bg: "radio.bg", floor: UI },
  // The inner line of a focused checked radio sits on the checked ground (D22, D23)
  {
    recipe: "radio",
    slot: "focus line on checked",
    fg: "ds:focus.ring",
    bg: "radio.bg-checked",
    floor: UI,
  },
  {
    recipe: "radio",
    slot: "error line on checked",
    fg: "radio.border-error",
    bg: "radio.bg-checked",
    floor: UI,
  },
  {
    recipe: "radio",
    slot: "disabled dot",
    fg: "radio.dot-disabled",
    bg: "radio.bg-disabled",
    floor: UI,
  },
  // Switch (ORV-249, control-pairs-1): a track is a UI edge or fill on the ground, a thumb sits on its track
  {
    recipe: "switch",
    slot: "on track on canvas",
    fg: "switch.track-on",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  {
    recipe: "switch",
    slot: "on track on card",
    fg: "switch.track-on",
    bg: "ds:surface.card",
    floor: UI,
  },
  {
    recipe: "switch",
    slot: "thumb on hover",
    fg: "switch.thumb",
    bg: "switch.track-hover",
    floor: UI,
  },
  {
    recipe: "switch",
    slot: "thumb on press",
    fg: "switch.thumb",
    bg: "switch.track-press",
    floor: UI,
  },
  { recipe: "switch", slot: "on thumb", fg: "switch.thumb-on", bg: "switch.track-on", floor: UI },
  {
    recipe: "switch",
    slot: "on thumb on press",
    fg: "switch.thumb-on",
    bg: "switch.track-press",
    floor: UI,
  },
  {
    recipe: "switch",
    slot: "edge error on canvas",
    fg: "switch.edge-error",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  {
    recipe: "switch",
    slot: "edge error on card",
    fg: "switch.edge-error",
    bg: "ds:surface.card",
    floor: UI,
  },
  {
    recipe: "switch",
    slot: "disabled thumb",
    fg: "switch.thumb-disabled",
    bg: "switch.track-disabled",
    floor: UI,
  },
  { recipe: "switch", slot: "ring on thumb", fg: "switch.ring", bg: "switch.thumb", floor: UI },
  {
    recipe: "switch",
    slot: "ring on on thumb",
    fg: "switch.ring",
    bg: "switch.thumb-on",
    floor: UI,
  },
  // Field
  { recipe: "field", slot: "label", fg: "field.label", bg: "ds:surface.canvas", floor: TEXT },
  { recipe: "field", slot: "label on card", fg: "field.label", bg: "ds:surface.card", floor: TEXT },
  {
    recipe: "field",
    slot: "description",
    fg: "field.description",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  { recipe: "field", slot: "error", fg: "field.error", bg: "ds:surface.canvas", floor: TEXT },
  { recipe: "field", slot: "error on card", fg: "field.error", bg: "ds:surface.card", floor: TEXT },
  // Textarea counter (ORV-72): under the box, on the canvas or a card
  {
    recipe: "textarea",
    slot: "counter",
    fg: "textarea.counter-fg",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "textarea",
    slot: "counter on card",
    fg: "textarea.counter-fg",
    bg: "ds:surface.card",
    floor: TEXT,
  },
  {
    recipe: "textarea",
    slot: "counter over",
    fg: "textarea.counter-fg-over",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "textarea",
    slot: "counter over on card",
    fg: "textarea.counter-fg-over",
    bg: "ds:surface.card",
    floor: TEXT,
  },
  // Tooltip
  { recipe: "tooltip", slot: "text", fg: "tooltip.fg", bg: "tooltip.bg", floor: TEXT },
  {
    recipe: "tooltip",
    slot: "description",
    fg: "tooltip.description-fg",
    bg: "tooltip.bg",
    floor: TEXT,
  },
  { recipe: "tooltip", slot: "on canvas", fg: "tooltip.bg", bg: "ds:surface.canvas", floor: UI },
  // Badge
  { recipe: "badge", slot: "neutral", fg: "badge.neutral.fg", bg: "badge.neutral.bg", floor: TEXT },
  { recipe: "badge", slot: "success", fg: "badge.success.fg", bg: "badge.success.bg", floor: TEXT },
  { recipe: "badge", slot: "warning", fg: "badge.warning.fg", bg: "badge.warning.bg", floor: TEXT },
  { recipe: "badge", slot: "danger", fg: "badge.danger.fg", bg: "badge.danger.bg", floor: TEXT },
  { recipe: "badge", slot: "info", fg: "badge.info.fg", bg: "badge.info.bg", floor: TEXT },
  { recipe: "badge", slot: "brand", fg: "badge.brand.fg", bg: "badge.brand.bg", floor: TEXT },
  {
    recipe: "badge",
    slot: "neutral dot",
    fg: "badge.dot.neutral",
    bg: "badge.neutral.bg",
    floor: UI,
  },
  {
    recipe: "badge",
    slot: "success dot",
    fg: "badge.dot.success",
    bg: "badge.success.bg",
    floor: UI,
  },
  {
    recipe: "badge",
    slot: "warning dot",
    fg: "badge.dot.warning",
    bg: "badge.warning.bg",
    floor: UI,
  },
  {
    recipe: "badge",
    slot: "danger dot",
    fg: "badge.dot.danger",
    bg: "badge.danger.bg",
    floor: UI,
  },
  {
    recipe: "badge",
    slot: "info dot",
    fg: "badge.dot.info",
    bg: "badge.info.bg",
    floor: UI,
  },
  {
    recipe: "badge",
    slot: "brand dot",
    fg: "badge.dot.brand",
    bg: "badge.brand.bg",
    floor: UI,
  },
  // Popover
  { recipe: "popover", slot: "text", fg: "popover.fg", bg: "popover.bg", floor: TEXT },
  // Tabs
  { recipe: "tabs", slot: "tab", fg: "tabs.fg", bg: "ds:surface.canvas", floor: TEXT },
  { recipe: "tabs", slot: "tab on card", fg: "tabs.fg", bg: "ds:surface.card", floor: TEXT },
  { recipe: "tabs", slot: "tab hover", fg: "tabs.fg-hover", bg: "tabs.bg-hover", floor: TEXT },
  {
    recipe: "tabs",
    slot: "tab selected",
    fg: "tabs.fg-selected",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "tabs",
    slot: "tab selected on card",
    fg: "tabs.fg-selected",
    bg: "ds:surface.card",
    floor: TEXT,
  },
  { recipe: "tabs", slot: "count", fg: "tabs.count-fg", bg: "tabs.count-bg", floor: TEXT },
  { recipe: "tabs", slot: "indicator", fg: "tabs.indicator", bg: "ds:surface.canvas", floor: UI },
  // Dialog
  { recipe: "dialog", slot: "text", fg: "dialog.fg", bg: "dialog.bg", floor: TEXT },
  { recipe: "dialog", slot: "description", fg: "dialog.description", bg: "dialog.bg", floor: TEXT },
  { recipe: "dialog", slot: "error", fg: "dialog.error", bg: "dialog.bg", floor: TEXT },
  {
    recipe: "dialog",
    slot: "destructive glyph",
    fg: "dialog.destructive",
    bg: "dialog.bg",
    floor: UI,
  },
  // Card
  { recipe: "card", slot: "text", fg: "card.fg", bg: "card.bg", floor: TEXT },
  { recipe: "card", slot: "value", fg: "card.value-fg", bg: "card.bg", floor: TEXT },
  { recipe: "card", slot: "secondary text", fg: "ds:text.secondary", bg: "card.bg", floor: TEXT },
  { recipe: "card", slot: "selected text", fg: "card.fg", bg: "card.bg-selected", floor: TEXT },
  {
    recipe: "card",
    slot: "selected edge",
    fg: "card.border-selected",
    bg: "card.bg-selected",
    floor: UI,
  },
  {
    recipe: "card",
    slot: "selected secondary text",
    fg: "ds:text.secondary",
    bg: "card.bg-selected",
    floor: TEXT,
  },
  // Card variants (ORV-322 round 3): the emphasis plane over both stops, the inverse card's two inks
  // and the top panel's text on its solid ground (the glass is `TRANSLUCENT_RULES`).
  {
    recipe: "card",
    slot: "emphasis text on the start",
    fg: "card.fg-emphasis",
    bg: "card.emphasis-start",
    floor: TEXT,
  },
  {
    recipe: "card",
    slot: "emphasis text on the end",
    fg: "card.fg-emphasis",
    bg: "card.emphasis-end",
    floor: TEXT,
  },
  {
    recipe: "card",
    slot: "inverse title",
    fg: "card.fg-inverse",
    bg: "card.bg-inverse",
    floor: TEXT,
  },
  {
    recipe: "card",
    slot: "inverse text",
    fg: "card.fg-inverse-secondary",
    bg: "card.bg-inverse",
    floor: TEXT,
  },
  { recipe: "card", slot: "top panel text", fg: "card.fg", bg: "card.panel-bg", floor: TEXT },
  // ORV-347 tech notes 3.6: the sign-in card's solid fallback on the stage backdrop. The glass is
  // proven by TRANSLUCENT_RULES ("Top panel on the stage").
  {
    recipe: "card",
    slot: "top panel text on the stage",
    fg: "card.fg",
    bg: "card.panel-stage-bg",
    floor: TEXT,
  },
  // Table
  {
    recipe: "table",
    slot: "text",
    fg: "table.fg",
    bg: "table.bg",
    floor: TEXT,
  },
  {
    recipe: "table",
    slot: "secondary text",
    fg: "table.fg-secondary",
    bg: "table.bg",
    floor: TEXT,
  },
  {
    recipe: "table",
    slot: "missing cell",
    fg: "table.fg-missing",
    bg: "table.bg",
    floor: TEXT,
  },
  {
    recipe: "table",
    slot: "header",
    fg: "table.header-fg",
    bg: "table.bg",
    floor: TEXT,
  },
  {
    recipe: "table",
    slot: "error",
    fg: "table.error",
    bg: "table.bg",
    floor: TEXT,
  },
  {
    recipe: "table",
    slot: "row text",
    fg: "table.fg",
    bg: "row.bg-on-card",
    floor: TEXT,
  },
  {
    recipe: "table",
    slot: "secondary text on a row tile",
    fg: "table.fg-secondary",
    bg: "row.bg-on-card",
    floor: TEXT,
  },
  {
    recipe: "table",
    slot: "missing cell on a row tile",
    fg: "table.fg-missing",
    bg: "row.bg-on-card",
    floor: TEXT,
  },
  {
    recipe: "table",
    slot: "text on a panel tile",
    fg: "table.fg",
    bg: "row.bg-on-panel",
    floor: TEXT,
  },
  {
    recipe: "table",
    slot: "secondary text on a panel tile",
    fg: "table.fg-secondary",
    bg: "row.bg-on-panel",
    floor: TEXT,
  },
  {
    recipe: "table",
    slot: "missing cell on a panel tile",
    fg: "table.fg-missing",
    bg: "row.bg-on-panel",
    floor: TEXT,
  },
  {
    recipe: "table",
    slot: "selected text",
    fg: "table.fg",
    bg: "table.row-selected",
    floor: TEXT,
  },
  {
    recipe: "table",
    slot: "selected secondary text",
    fg: "table.fg-secondary",
    bg: "table.row-selected",
    floor: TEXT,
  },
  {
    recipe: "table",
    slot: "selected edge",
    fg: "table.row-selected-fg",
    bg: "table.row-selected",
    floor: UI,
  },
  // Row (ORV-322 round 3, uil-row-1): a record is one tile; its ground comes from its parent. The title,
  // the meta, the missing value and the disabled ink on the three grounds a row sits on, then the
  // selected and the current row. The disabled ink and the selected edge are at the UI floor.
  { recipe: "row", slot: "title on the page", fg: "row.fg", bg: "row.bg", floor: TEXT },
  { recipe: "row", slot: "meta on the page", fg: "row.meta-fg", bg: "row.bg", floor: TEXT },
  {
    recipe: "row",
    slot: "missing value on the page",
    fg: "row.fg-missing",
    bg: "row.bg",
    floor: TEXT,
  },
  { recipe: "row", slot: "disabled on the page", fg: "row.fg-disabled", bg: "row.bg", floor: UI },
  { recipe: "row", slot: "title on a card", fg: "row.fg", bg: "row.bg-on-card", floor: TEXT },
  { recipe: "row", slot: "meta on a card", fg: "row.meta-fg", bg: "row.bg-on-card", floor: TEXT },
  {
    recipe: "row",
    slot: "missing value on a card",
    fg: "row.fg-missing",
    bg: "row.bg-on-card",
    floor: TEXT,
  },
  {
    recipe: "row",
    slot: "disabled on a card",
    fg: "row.fg-disabled",
    bg: "row.bg-on-card",
    floor: UI,
  },
  {
    recipe: "row",
    slot: "title on a panel tile",
    fg: "row.fg",
    bg: "row.bg-on-panel",
    floor: TEXT,
  },
  {
    recipe: "row",
    slot: "meta on a panel tile",
    fg: "row.meta-fg",
    bg: "row.bg-on-panel",
    floor: TEXT,
  },
  { recipe: "row", slot: "selected title", fg: "row.fg", bg: "row.bg-selected", floor: TEXT },
  { recipe: "row", slot: "selected meta", fg: "row.meta-fg", bg: "row.bg-selected", floor: TEXT },
  {
    recipe: "row",
    slot: "selected edge",
    fg: "row.border-selected",
    bg: "row.bg-selected",
    floor: UI,
  },
  { recipe: "row", slot: "current title", fg: "row.fg-current", bg: "row.bg-current", floor: TEXT },
  {
    recipe: "row",
    slot: "current meta",
    fg: "row.meta-fg-current",
    bg: "row.bg-current",
    floor: TEXT,
  },
  // The placeholder of a field on a top panel tile (the control takes the tile's fill).
  {
    recipe: "row",
    slot: "placeholder on a panel tile",
    fg: "ds:text.placeholder",
    bg: "row.control-fill-on-panel",
    floor: TEXT,
  },
  // StatTile (ORV-322 round 3): the label, the numeral and the muted unit, foot and missing word, on the
  // three grounds a tile sits on.
  {
    recipe: "stat-tile",
    slot: "label on the page",
    fg: "stat-tile.label-fg",
    bg: "row.bg",
    floor: TEXT,
  },
  {
    recipe: "stat-tile",
    slot: "numeral on the page",
    fg: "stat-tile.value-fg",
    bg: "row.bg",
    floor: TEXT,
  },
  {
    recipe: "stat-tile",
    slot: "unit, foot and missing on the page",
    fg: "stat-tile.muted-fg",
    bg: "row.bg",
    floor: TEXT,
  },
  {
    recipe: "stat-tile",
    slot: "label on a card",
    fg: "stat-tile.label-fg",
    bg: "row.bg-on-card",
    floor: TEXT,
  },
  {
    recipe: "stat-tile",
    slot: "numeral on a card",
    fg: "stat-tile.value-fg",
    bg: "row.bg-on-card",
    floor: TEXT,
  },
  {
    recipe: "stat-tile",
    slot: "unit, foot and missing on a card",
    fg: "stat-tile.muted-fg",
    bg: "row.bg-on-card",
    floor: TEXT,
  },
  {
    recipe: "stat-tile",
    slot: "label on a panel tile",
    fg: "stat-tile.label-fg",
    bg: "row.bg-on-panel",
    floor: TEXT,
  },
  {
    recipe: "stat-tile",
    slot: "numeral on a panel tile",
    fg: "stat-tile.value-fg",
    bg: "row.bg-on-panel",
    floor: TEXT,
  },
  {
    recipe: "stat-tile",
    slot: "unit, foot and missing on a panel tile",
    fg: "stat-tile.muted-fg",
    bg: "row.bg-on-panel",
    floor: TEXT,
  },
  // Panel (ORV-322 round 3): its title, its label and its meta and empty line on the recess.
  { recipe: "panel", slot: "title", fg: "panel.title-fg", bg: "panel.bg", floor: TEXT },
  { recipe: "panel", slot: "label", fg: "panel.label-fg", bg: "panel.bg", floor: TEXT },
  {
    recipe: "panel",
    slot: "meta and empty line",
    fg: "panel.meta-fg",
    bg: "panel.bg",
    floor: TEXT,
  },
  // Canvas (E4-2): node text on its grounds, status and state words, ports and edges on the
  // node ground and the board. Port and edge colours also sit in the semantic contrast set (E4-1).
  { recipe: "node", slot: "body", fg: "node.fg", bg: "node.bg", floor: TEXT },
  { recipe: "node", slot: "header", fg: "node.header-fg", bg: "node.header-bg", floor: TEXT },
  { recipe: "node", slot: "kind", fg: "node.kind-fg", bg: "node.header-bg", floor: TEXT },
  { recipe: "node", slot: "running", fg: "node.fg-running", bg: "node.header-bg", floor: TEXT },
  { recipe: "node", slot: "stale", fg: "node.fg-stale", bg: "node.header-bg", floor: TEXT },
  { recipe: "node", slot: "locked", fg: "node.fg-locked", bg: "node.header-bg", floor: TEXT },
  // The glass frame (ORV-59) is a 4 to 10 percent tint over the card, so its ground sits between
  // the card and `node.header-bg`; the header words are proven on both ends.
  { recipe: "node", slot: "header on glass", fg: "node.header-fg", bg: "node.bg", floor: TEXT },
  { recipe: "node", slot: "kind on glass", fg: "node.kind-fg", bg: "node.bg", floor: TEXT },
  { recipe: "node", slot: "running on glass", fg: "node.fg-running", bg: "node.bg", floor: TEXT },
  { recipe: "node", slot: "stale on glass", fg: "node.fg-stale", bg: "node.bg", floor: TEXT },
  { recipe: "node", slot: "locked on glass", fg: "node.fg-locked", bg: "node.bg", floor: TEXT },
  { recipe: "node", slot: "step", fg: "node.kind-fg", bg: "node.bg", floor: TEXT },
  { recipe: "node", slot: "missing", fg: "node.fg-on-missing", bg: "node.fg-missing", floor: TEXT },
  { recipe: "node", slot: "error", fg: "node.fg-error", bg: "node.bg", floor: TEXT },
  { recipe: "node", slot: "kind icon", fg: "node.chip-fg", bg: "node.chip-bg", floor: UI },
  { recipe: "node", slot: "running ring start", fg: "node.ring-start", bg: "node.bg", floor: UI },
  { recipe: "node", slot: "running ring end", fg: "node.ring-end", bg: "node.bg", floor: UI },
  { recipe: "node", slot: "port label", fg: "node.kind-fg", bg: "node.bg", floor: TEXT },
  // A note is glass (ORV-56). Checked against its solid base, as the toolbar is; the blur over the
  // board is not computable, so that case is `TRANSLUCENT_RULES` (the note card, over its worst
  // backdrop) and the reduced-transparency fallback.
  // The stage's nodes (ORV-347 tech notes 3.6): the solid fallbacks beside their solid twins. The glass
  // and the inner layer are proven by TRANSLUCENT_RULES ("Node on the stage", "Inner layer on the
  // stage"). The mark's dot (`logo.dot`) stays out, as the header note says: a logotype's accent.
  { recipe: "node", slot: "body on the stage", fg: "node.fg", bg: "node.stage-bg", floor: TEXT },
  {
    recipe: "node",
    slot: "mark on the stage layer, solid",
    fg: "logo.ink",
    bg: "node.stage-layer-solid",
    floor: UI,
  },
  { recipe: "node", slot: "note body", fg: "node.fg", bg: "node.note-bg", floor: TEXT },
  { recipe: "node", slot: "note header", fg: "node.header-fg", bg: "node.header-bg", floor: TEXT },
  { recipe: "node", slot: "note kind", fg: "node.kind-fg", bg: "node.header-bg", floor: TEXT },
  {
    recipe: "node",
    slot: "selected edge",
    fg: "node.border-selected",
    bg: "ds:surface.board",
    floor: UI,
  },
  {
    recipe: "node",
    slot: "error edge",
    fg: "node.border-error",
    bg: "ds:surface.board",
    floor: UI,
  },
  // A present board's ground is `surface.canvas`, not `surface.board` (ORV-274).
  {
    recipe: "node",
    slot: "present selected edge",
    fg: "node.border-selected",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  {
    recipe: "node",
    slot: "present label",
    fg: "ds:text.secondary",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "node",
    slot: "present label, hover or selected",
    fg: "ds:text.primary",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "node",
    slot: "present page count",
    fg: "ds:text.tertiary",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "node",
    slot: "source pill",
    fg: "ds:text.secondary",
    bg: "ds:surface.card",
    floor: TEXT,
  },
  // The framed node and its bodies (ORV-380, design section 12).
  {
    recipe: "node",
    slot: "framed kind on its tile",
    fg: "node.tile-fg",
    bg: "node.tile-bg",
    floor: UI,
  },
  {
    recipe: "node",
    slot: "framed text in the tray",
    fg: "node.fg",
    bg: "node.tray-bg",
    floor: TEXT,
  },
  {
    recipe: "node",
    slot: "framed waiting pill",
    fg: "node.fg",
    bg: "badge.neutral.bg",
    floor: TEXT,
  },
  {
    recipe: "node",
    slot: "framed neutral pill",
    fg: "badge.neutral.fg",
    bg: "badge.neutral.bg",
    floor: TEXT,
  },
  {
    recipe: "node",
    slot: "framed reason strip",
    fg: "node.fg",
    bg: "ds:feedback.warning.surface",
    floor: TEXT,
  },
  {
    recipe: "node",
    slot: "framed reason mark",
    fg: "ds:feedback.warning.fg",
    bg: "ds:feedback.warning.surface",
    floor: UI,
  },
  {
    recipe: "node",
    slot: "framed failed tray",
    fg: "node.fg",
    bg: "ds:feedback.danger.surface",
    floor: TEXT,
  },
  {
    recipe: "node",
    slot: "framed failed mark",
    fg: "ds:feedback.danger.fg",
    bg: "ds:feedback.danger.surface",
    floor: UI,
  },
  { recipe: "node", slot: "framed changed edge", fg: "node.fg-stale", bg: "node.bg", floor: UI },
  {
    recipe: "node",
    slot: "far mark whose turn it is",
    fg: "node.turn-fg",
    bg: "node.turn-bg",
    floor: UI,
  },
  {
    recipe: "node-quotes",
    slot: "field name",
    fg: "node-quotes.label",
    bg: "node.tray-bg",
    floor: TEXT,
  },
  {
    recipe: "node-parts",
    slot: "part name",
    fg: "node-parts.label",
    bg: "node.tray-bg",
    floor: TEXT,
  },
  {
    recipe: "node-parts",
    slot: "message number",
    fg: "node-parts.number",
    bg: "node.tray-bg",
    floor: TEXT,
  },
  {
    recipe: "node-parts",
    slot: "waiting mark",
    fg: "node-parts.mark-waiting",
    bg: "node.tray-bg",
    floor: UI,
  },
  {
    recipe: "node-parts",
    slot: "done mark",
    fg: "node-parts.mark-done",
    bg: "node.tray-bg",
    floor: UI,
  },
  {
    recipe: "node-parts",
    slot: "out of date mark",
    fg: "node-parts.mark-changed",
    bg: "node.tray-bg",
    floor: UI,
  },
  {
    recipe: "node-statement",
    slot: "own words underline",
    fg: "node-statement.underline",
    bg: "node.tray-bg",
    floor: UI,
  },
  {
    recipe: "node-statement",
    slot: "legend",
    fg: "node-statement.label",
    bg: "node.tray-bg",
    floor: TEXT,
  },
  {
    recipe: "node-scales",
    slot: "three words",
    fg: "tag.fg",
    bg: "node-scales.tag-bg",
    floor: TEXT,
  },
  { recipe: "node-scales", slot: "stop", fg: "node-scales.stop", bg: "node.tray-bg", floor: UI },
  { recipe: "node-scales", slot: "point", fg: "node-scales.point", bg: "node.tray-bg", floor: UI },
  {
    recipe: "node-scales",
    slot: "end words and avoid label",
    fg: "node.kind-fg",
    bg: "node.tray-bg",
    floor: TEXT,
  },
  // From far the spinner stands alone on the neutral pill, with no word.
  {
    recipe: "node",
    slot: "spinner start on the neutral pill",
    fg: "node.ring-start",
    bg: "badge.neutral.bg",
    floor: UI,
  },
  {
    recipe: "node",
    slot: "spinner end on the neutral pill",
    fg: "node.ring-end",
    bg: "badge.neutral.bg",
    floor: UI,
  },
  { recipe: "port", slot: "text", fg: "port.text", bg: "node.bg", floor: UI },
  { recipe: "port", slot: "image", fg: "port.image", bg: "node.bg", floor: UI },
  { recipe: "port", slot: "palette", fg: "port.palette", bg: "node.bg", floor: UI },
  { recipe: "port", slot: "type", fg: "port.type", bg: "node.bg", floor: UI },
  { recipe: "port", slot: "profile", fg: "port.profile", bg: "node.bg", floor: UI },
  {
    recipe: "port",
    slot: "text on present ground",
    fg: "port.text",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  {
    recipe: "port",
    slot: "image on present ground",
    fg: "port.image",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  {
    recipe: "port",
    slot: "palette on present ground",
    fg: "port.palette",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  {
    recipe: "port",
    slot: "type on present ground",
    fg: "port.type",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  {
    recipe: "port",
    slot: "profile on present ground",
    fg: "port.profile",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  {
    recipe: "port",
    slot: "name pill",
    fg: "ds:text.secondary",
    bg: "ds:surface.card",
    floor: TEXT,
  },
  { recipe: "port", slot: "valid target", fg: "port.fg-valid", bg: "node.bg", floor: UI },
  { recipe: "port", slot: "valid target word", fg: "port.fg-valid", bg: "node.bg", floor: TEXT },
  { recipe: "edge", slot: "rest", fg: "edge.stroke", bg: "board.bg", floor: UI },
  { recipe: "edge", slot: "hover", fg: "edge.stroke-hover", bg: "board.bg", floor: UI },
  { recipe: "edge", slot: "selected", fg: "edge.stroke-selected", bg: "board.bg", floor: UI },
  { recipe: "edge", slot: "invalid", fg: "edge.stroke-invalid", bg: "board.bg", floor: UI },
  { recipe: "edge", slot: "stale", fg: "edge.stroke-stale", bg: "board.bg", floor: UI },
  { recipe: "edge", slot: "present rest", fg: "edge.stroke", bg: "ds:surface.canvas", floor: UI },
  {
    recipe: "edge",
    slot: "present hover",
    fg: "edge.stroke-hover",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  {
    recipe: "edge",
    slot: "present selected",
    fg: "edge.stroke-selected",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  {
    recipe: "edge",
    slot: "present invalid",
    fg: "edge.stroke-invalid",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  {
    recipe: "edge",
    slot: "present stale",
    fg: "edge.stroke-stale",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  {
    recipe: "edge",
    slot: "present image hue",
    fg: "port.image",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  {
    recipe: "edge",
    slot: "present palette hue",
    fg: "port.palette",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  { recipe: "edge", slot: "present type hue", fg: "port.type", bg: "ds:surface.canvas", floor: UI },
  {
    recipe: "edge",
    slot: "present profile hue",
    fg: "port.profile",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  { recipe: "edge", slot: "label", fg: "edge.label-fg", bg: "edge.label-bg", floor: TEXT },
  {
    recipe: "edge",
    slot: "stale label",
    fg: "edge.stroke-stale",
    bg: "edge.label-bg",
    floor: TEXT,
  },
  {
    recipe: "edge",
    slot: "invalid label",
    fg: "edge.stroke-invalid",
    bg: "edge.label-bg",
    floor: TEXT,
  },
  { recipe: "edge", slot: "focus line", fg: "ds:focus.ring", bg: "board.bg", floor: UI },
  {
    recipe: "edge",
    slot: "present focus line",
    fg: "ds:focus.ring",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  { recipe: "board", slot: "status line", fg: "ds:text.secondary", bg: "toolbar.bg", floor: TEXT },
  {
    recipe: "controls",
    slot: "read-only word",
    fg: "ds:text.secondary",
    bg: "toolbar.bg",
    floor: TEXT,
  },
  // Kbd, menus, toggle, toolbar, command menu, minimap, group (E4-3)
  { recipe: "kbd", slot: "key", fg: "kbd.fg", bg: "kbd.bg", floor: TEXT },
  { recipe: "kbd", slot: "key on menu", fg: "kbd.fg", bg: "menu.bg", floor: TEXT },
  { recipe: "menu", slot: "label", fg: "menu.label-fg", bg: "menu.bg", floor: TEXT },
  {
    recipe: "menu",
    slot: "disabled option",
    fg: "menu.option.fg-disabled",
    bg: "menu.bg",
    floor: UI,
  },
  { recipe: "menu", slot: "shortcut", fg: "menu.shortcut-fg", bg: "kbd.bg", floor: TEXT },
  {
    recipe: "menu",
    slot: "destructive",
    fg: "menu.option.fg-destructive",
    bg: "menu.bg",
    floor: TEXT,
  },
  {
    recipe: "menu",
    slot: "destructive highlighted",
    fg: "menu.option.fg-destructive",
    bg: "menu.option.bg-hover-destructive",
    floor: TEXT,
  },
  { recipe: "toggle", slot: "item", fg: "toggle.fg", bg: "toggle.bg", floor: TEXT },
  // Hover mixes the card colour into the track, so the text must hold on both ends.
  {
    recipe: "toggle",
    slot: "item hover",
    fg: "toggle.fg-hover",
    bg: "toggle.bg-hover",
    floor: TEXT,
  },
  {
    recipe: "toggle",
    slot: "item hover (track)",
    fg: "toggle.fg-hover",
    bg: "toggle.bg",
    floor: TEXT,
  },
  {
    recipe: "toggle",
    slot: "pressed",
    fg: "toggle.fg-pressed",
    bg: "toggle.bg-pressed",
    floor: TEXT,
  },
  { recipe: "toggle", slot: "disabled", fg: "toggle.fg-disabled", bg: "toggle.bg", floor: UI },
  { recipe: "toggle", slot: "focus line", fg: "ds:focus.ring", bg: "toggle.bg", floor: UI },
  { recipe: "toolbar", slot: "text", fg: "toolbar.fg", bg: "toolbar.bg", floor: TEXT },
  { recipe: "toolbar", slot: "glyph", fg: "button.ghost.fg", bg: "toolbar.bg", floor: TEXT },
  { recipe: "command", slot: "option", fg: "command.fg", bg: "command.bg", floor: TEXT },
  {
    recipe: "command",
    slot: "option active",
    fg: "command.fg",
    bg: "menu.option.bg-hover",
    floor: TEXT,
  },
  { recipe: "command", slot: "input", fg: "command.input-fg", bg: "command.bg", floor: TEXT },
  {
    recipe: "command",
    slot: "placeholder",
    fg: "command.placeholder",
    bg: "command.bg",
    floor: TEXT,
  },
  { recipe: "command", slot: "group", fg: "command.group-fg", bg: "command.bg", floor: TEXT },
  { recipe: "command", slot: "empty", fg: "command.empty", bg: "command.bg", floor: TEXT },
  { recipe: "minimap", slot: "node", fg: "minimap.node", bg: "minimap.bg", floor: UI },
  {
    recipe: "minimap",
    slot: "selected node",
    fg: "minimap.node-selected",
    bg: "minimap.bg",
    floor: UI,
  },
  { recipe: "minimap", slot: "group", fg: "minimap.group", bg: "minimap.bg", floor: UI },
  { recipe: "minimap", slot: "viewport", fg: "minimap.viewport", bg: "minimap.bg", floor: UI },
  { recipe: "group", slot: "label", fg: "group.label-fg", bg: "group.bg", floor: TEXT },
  { recipe: "group", slot: "meta", fg: "ds:text.tertiary", bg: "group.bg", floor: TEXT },
  {
    recipe: "group",
    slot: "selected edge",
    fg: "group.border-selected",
    bg: "ds:surface.board",
    floor: UI,
  },
  { recipe: "sheet", slot: "later", fg: "ds:text.tertiary", bg: "dialog.bg", floor: TEXT },
  // The shortcut sheet's rows are tiles on the dialog's card (ORV-322 round 3).
  {
    recipe: "sheet",
    slot: "command on a row tile",
    fg: "dialog.fg",
    bg: "row.bg-on-card",
    floor: TEXT,
  },
  {
    recipe: "sheet",
    slot: "unavailable command on a row tile",
    fg: "dialog.description",
    bg: "row.bg-on-card",
    floor: TEXT,
  },
  {
    recipe: "sheet",
    slot: "later and none on a row tile",
    fg: "ds:text.tertiary",
    bg: "row.bg-on-card",
    floor: TEXT,
  },
  {
    recipe: "sheet",
    slot: "key on a row tile",
    fg: "kbd.fg",
    bg: "row.control-fill-on-card",
    floor: TEXT,
  },
  // Slider (E4-4): the value text, and the range, thumb edge and track against the card.
  { recipe: "slider", slot: "value", fg: "slider.value-fg", bg: "ds:surface.card", floor: TEXT },
  { recipe: "slider", slot: "range", fg: "slider.range", bg: "ds:surface.card", floor: UI },
  {
    recipe: "slider",
    slot: "thumb edge",
    fg: "slider.thumb-border",
    bg: "slider.thumb-bg",
    floor: UI,
  },
  // Resizable (E4-4): the handle while dragged or focused; at rest it is a border.subtle divider.
  {
    recipe: "resizable",
    slot: "handle active",
    fg: "resizable.handle-active",
    bg: "ds:surface.card",
    floor: UI,
  },
  // Sheet (E4-4)
  { recipe: "side-sheet", slot: "body", fg: "side-sheet.fg", bg: "side-sheet.bg", floor: TEXT },
  {
    recipe: "side-sheet",
    slot: "description",
    fg: "side-sheet.description",
    bg: "side-sheet.bg",
    floor: TEXT,
  },
  { recipe: "side-sheet", slot: "error", fg: "side-sheet.error", bg: "side-sheet.bg", floor: TEXT },
  // Block nodes, prompt and shelf (ORV-44 part 2). The shelf is glass, checked on its solid base
  // as the toolbar is. The empty node's dashed frame and the absent tile's dashed edge are listed
  // although the fill word carries the state, so the edge itself still reads.
  { recipe: "node", slot: "question", fg: "node.kind-fg", bg: "node.bg", floor: TEXT },
  { recipe: "node", slot: "fill word", fg: "node.kind-fg", bg: "node.header-bg", floor: TEXT },
  { recipe: "prompt", slot: "question", fg: "prompt.fg", bg: "prompt.bg", floor: TEXT },
  { recipe: "prompt", slot: "progress", fg: "prompt.progress-fg", bg: "prompt.bg", floor: TEXT },
  { recipe: "prompt", slot: "done", fg: "prompt.done-fg", bg: "prompt.bg", floor: TEXT },
  { recipe: "shelf", slot: "title", fg: "shelf.fg", bg: "shelf.bg", floor: TEXT },
  { recipe: "shelf", slot: "module", fg: "shelf.module-fg", bg: "shelf.bg", floor: TEXT },
  { recipe: "shelf", slot: "tile name", fg: "shelf.fg", bg: "shelf.tile-bg", floor: TEXT },
  {
    recipe: "shelf",
    slot: "tile state",
    fg: "shelf.tile-state-fg",
    bg: "shelf.tile-bg",
    floor: TEXT,
  },
  {
    recipe: "shelf",
    slot: "tile name hover",
    fg: "shelf.fg",
    bg: "shelf.tile-bg-hover",
    floor: TEXT,
  },
  {
    recipe: "shelf",
    slot: "tile state hover",
    fg: "shelf.tile-state-fg",
    bg: "shelf.tile-bg-hover",
    floor: TEXT,
  },
  {
    recipe: "shelf",
    slot: "tile ring start",
    fg: "shelf.tile-ring-start",
    bg: "shelf.tile-bg",
    floor: UI,
  },
  {
    recipe: "shelf",
    slot: "tile ring end",
    fg: "shelf.tile-ring-end",
    bg: "shelf.tile-bg",
    floor: UI,
  },
  // Inspector (ORV-44 part 3)
  { recipe: "inspector", slot: "text", fg: "inspector.fg", bg: "inspector.bg", floor: TEXT },
  { recipe: "inspector", slot: "muted", fg: "inspector.muted-fg", bg: "inspector.bg", floor: TEXT },
  // Direction studio (ORV-34 part 2): page text, and the reasons inside a direction card
  { recipe: "direction", slot: "text", fg: "direction.fg", bg: "direction.sample-bg", floor: TEXT },
  {
    recipe: "direction",
    slot: "muted",
    fg: "direction.muted-fg",
    bg: "direction.sample-bg",
    floor: TEXT,
  },
  {
    recipe: "direction",
    slot: "muted on card",
    fg: "direction.muted-fg",
    bg: "card.bg",
    floor: TEXT,
  },
  {
    recipe: "direction",
    slot: "muted on selected card",
    fg: "direction.muted-fg",
    bg: "card.bg-selected",
    floor: TEXT,
  },
  // Toast (E4-5): text, icons and edges on the inverse ground; the action and close take the same text.
  { recipe: "toast", slot: "title", fg: "toast.fg", bg: "toast.bg", floor: TEXT },
  { recipe: "toast", slot: "description", fg: "toast.description", bg: "toast.bg", floor: TEXT },
  { recipe: "toast", slot: "success icon", fg: "toast.success-icon", bg: "toast.bg", floor: UI },
  { recipe: "toast", slot: "danger icon", fg: "toast.danger-icon", bg: "toast.bg", floor: UI },
  { recipe: "toast", slot: "success edge", fg: "toast.success-edge", bg: "toast.bg", floor: UI },
  { recipe: "toast", slot: "danger edge", fg: "toast.danger-edge", bg: "toast.bg", floor: UI },
  // Spinner (ORV-201): the ring and its label read one token, so both pairs sit at the text floor.
  {
    recipe: "spinner",
    slot: "ring and label",
    fg: "spinner.fg",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "spinner",
    slot: "ring and label",
    fg: "spinner.fg",
    bg: "ds:surface.card",
    floor: TEXT,
  },
  // LoadingState on the board's overlay (ORV-223, load-live-1), in the place of the board's old "overlay text" pair.
  {
    recipe: "spinner",
    slot: "ring and label on board",
    fg: "spinner.fg",
    bg: "board.bg",
    floor: TEXT,
  },
  // The plate the board puts under the wait (ORV-250 D17): the same ring and words on the toolbar's solid ground.
  {
    recipe: "spinner",
    slot: "ring and label on the board's plate",
    fg: "spinner.fg",
    bg: "toolbar.bg",
    floor: TEXT,
  },
  // FeaturedIcon (ORV-222): the glyph on its tile, the graphic of the tile. The tile's own edge against the
  // page is not listed: the tile ground is decoration and the glyph carries the kind (see "Not listed" above).
  {
    recipe: "featured-icon",
    slot: "success glyph",
    fg: "featured-icon.success.fg",
    bg: "featured-icon.success.bg",
    floor: UI,
  },
  {
    recipe: "featured-icon",
    slot: "warning glyph",
    fg: "featured-icon.warning.fg",
    bg: "featured-icon.warning.bg",
    floor: UI,
  },
  {
    recipe: "featured-icon",
    slot: "danger glyph",
    fg: "featured-icon.danger.fg",
    bg: "featured-icon.danger.bg",
    floor: UI,
  },
  {
    recipe: "featured-icon",
    slot: "info glyph",
    fg: "featured-icon.info.fg",
    bg: "featured-icon.info.bg",
    floor: UI,
  },
  {
    recipe: "featured-icon",
    slot: "neutral glyph",
    fg: "featured-icon.neutral.fg",
    bg: "featured-icon.neutral.bg",
    floor: UI,
  },
  // EmptyState (ORV-223): title and description on the three grounds the form sits on.
  {
    recipe: "empty-state",
    slot: "title on canvas",
    fg: "empty-state.title",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "empty-state",
    slot: "title on card",
    fg: "empty-state.title",
    bg: "ds:surface.card",
    floor: TEXT,
  },
  {
    recipe: "empty-state",
    slot: "title on board",
    fg: "empty-state.title",
    bg: "board.bg",
    floor: TEXT,
  },
  {
    recipe: "empty-state",
    slot: "description on canvas",
    fg: "empty-state.description",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "empty-state",
    slot: "description on card",
    fg: "empty-state.description",
    bg: "ds:surface.card",
    floor: TEXT,
  },
  {
    recipe: "empty-state",
    slot: "description on board",
    fg: "empty-state.description",
    bg: "board.bg",
    floor: TEXT,
  },
  // Breadcrumb (ORV-229): the nav item inks on the page grounds, and the ellipsis ink on the ghost Button's hover and press grounds.
  // The current crumb reads text.primary, never nav-item.fg-active (a selection ink), so a current place is no selection (ORV-252, crumb-look-1).
  {
    recipe: "breadcrumb",
    slot: "link on canvas",
    fg: "nav-item.fg",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "breadcrumb",
    slot: "link on card",
    fg: "nav-item.fg",
    bg: "ds:surface.card",
    floor: TEXT,
  },
  {
    recipe: "breadcrumb",
    slot: "link hover on canvas",
    fg: "nav-item.fg-hover",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "breadcrumb",
    slot: "link hover on card",
    fg: "nav-item.fg-hover",
    bg: "ds:surface.card",
    floor: TEXT,
  },
  {
    recipe: "breadcrumb",
    slot: "current on canvas",
    fg: "ds:text.primary",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "breadcrumb",
    slot: "current on card",
    fg: "ds:text.primary",
    bg: "ds:surface.card",
    floor: TEXT,
  },
  {
    recipe: "breadcrumb",
    slot: "ellipsis hover",
    fg: "nav-item.fg-hover",
    bg: "button.ghost.bg-hover",
    floor: TEXT,
  },
  {
    recipe: "breadcrumb",
    slot: "ellipsis press",
    fg: "nav-item.fg-hover",
    bg: "button.ghost.bg-press",
    floor: TEXT,
  },
  // Alert (ORV-222, alert-look-1): the title and description on the card ground, and the danger edge.
  { recipe: "alert", slot: "title", fg: "alert.title", bg: "alert.bg", floor: TEXT },
  { recipe: "alert", slot: "description", fg: "alert.description", bg: "alert.bg", floor: TEXT },
  { recipe: "alert", slot: "danger edge", fg: "alert.danger-edge", bg: "alert.bg", floor: UI },
  // Progress (E4-5): the value text, the bar against its track, the track against the card.
  {
    recipe: "progress",
    slot: "value",
    fg: "progress.value-fg",
    bg: "ds:surface.card",
    floor: TEXT,
  },
  { recipe: "progress", slot: "fill", fg: "progress.fill", bg: "progress.track", floor: UI },
  { recipe: "progress", slot: "done fill", fg: "progress.done", bg: "progress.track", floor: UI },
  {
    recipe: "progress",
    slot: "failed fill",
    fg: "progress.failed",
    bg: "progress.track",
    floor: UI,
  },
  {
    recipe: "progress",
    slot: "done word",
    fg: "progress.done",
    bg: "ds:surface.card",
    floor: TEXT,
  },
  {
    recipe: "progress",
    slot: "failed word",
    fg: "progress.failed",
    bg: "ds:surface.card",
    floor: TEXT,
  },
  // FileUpload (ORV-227): the zone's edge and its invalid edge on the canvas and on a card (UI floor),
  // and the done and failed words on the canvas, where a row sits (the card pairs are under `progress`).
  // The limits line and the hint read `field.description`, whose card pair was not listed before.
  // Not listed: see "Not listed" above for `file-upload.zone-border-disabled` and `file-upload.item-border`.
  {
    recipe: "file-upload",
    slot: "invalid edge",
    fg: "file-upload.zone-border-invalid",
    bg: "ds:surface.canvas",
    floor: UI,
  },
  {
    recipe: "file-upload",
    slot: "invalid edge on card",
    fg: "file-upload.zone-border-invalid",
    bg: "ds:surface.card",
    floor: UI,
  },
  {
    recipe: "file-upload",
    slot: "done word",
    fg: "progress.done",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "file-upload",
    slot: "failed word",
    fg: "progress.failed",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "file-upload",
    slot: "limits line on card",
    fg: "field.description",
    bg: "ds:surface.card",
    floor: TEXT,
  },
  // Tag (E4-5): the label on its ground in each state, the edge against the card, the remove glyph.
  { recipe: "tag", slot: "label", fg: "tag.fg", bg: "tag.bg", floor: TEXT },
  { recipe: "tag", slot: "label selected", fg: "tag.fg", bg: "tag.bg-selected", floor: TEXT },
  // The disabled label on the tag's rest fill (ORV-322 C14), at the UI floor as every disabled label is.
  { recipe: "tag", slot: "disabled", fg: "tag.fg-disabled", bg: "tag.bg-disabled", floor: UI },
  // The resting hairline is decorative; hover and focus carry the edge (ORV-192 row 13).
  {
    recipe: "tag",
    slot: "selected edge",
    fg: "tag.border-selected",
    bg: "ds:surface.card",
    floor: UI,
  },
  { recipe: "tag", slot: "remove", fg: "tag.remove-fg", bg: "tag.bg", floor: TEXT },
  { recipe: "tag", slot: "remove focus", fg: "ds:focus.ring", bg: "tag.bg", floor: UI },
  {
    recipe: "tag",
    slot: "remove hover",
    fg: "tag.remove-fg-hover",
    bg: "tag.remove-bg-hover",
    floor: TEXT,
  },
  // TaskBar (ORV-100): text and marks on the bar's ground, the row focus line (focus.ring, the brand) against it. Not listed:
  // `taskbar.border` is a `border.subtle` line (the bar is identified by its
  // ground and, on the board, its shadow). Progress and Button inside the bar sit on `taskbar.bg`,
  // which reads `surface.card`; their pairs exist on `ds:surface.card`. If `taskbar.bg` stops
  // reading `surface.card`, repeat those pairs on `taskbar.bg`. The rows are tiles on `row.bg-on-card`
  // (ORV-322 round 3); the running row is the current row, whose inks are the `row` pairs.
  { recipe: "taskbar", slot: "label and name", fg: "taskbar.fg", bg: "taskbar.bg", floor: TEXT },
  { recipe: "taskbar", slot: "muted", fg: "taskbar.muted-fg", bg: "taskbar.bg", floor: TEXT },
  { recipe: "taskbar", slot: "queued", fg: "taskbar.queued-fg", bg: "taskbar.bg", floor: TEXT },
  { recipe: "taskbar", slot: "done", fg: "taskbar.done-fg", bg: "taskbar.bg", floor: TEXT },
  { recipe: "taskbar", slot: "failed", fg: "taskbar.failed-fg", bg: "taskbar.bg", floor: TEXT },
  { recipe: "taskbar", slot: "reason", fg: "taskbar.reason-fg", bg: "taskbar.bg", floor: TEXT },
  { recipe: "taskbar", slot: "row focus", fg: "ds:focus.ring", bg: "taskbar.bg", floor: UI },
  {
    recipe: "taskbar",
    slot: "name on a row tile",
    fg: "taskbar.fg",
    bg: "row.bg-on-card",
    floor: TEXT,
  },
  {
    recipe: "taskbar",
    slot: "muted on a row tile",
    fg: "taskbar.muted-fg",
    bg: "row.bg-on-card",
    floor: TEXT,
  },
  {
    recipe: "taskbar",
    slot: "queued on a row tile",
    fg: "taskbar.queued-fg",
    bg: "row.bg-on-card",
    floor: TEXT,
  },
  {
    recipe: "taskbar",
    slot: "done on a row tile",
    fg: "taskbar.done-fg",
    bg: "row.bg-on-card",
    floor: TEXT,
  },
  {
    recipe: "taskbar",
    slot: "failed on a row tile",
    fg: "taskbar.failed-fg",
    bg: "row.bg-on-card",
    floor: TEXT,
  },
  {
    recipe: "taskbar",
    slot: "reason on a row tile",
    fg: "taskbar.reason-fg",
    bg: "row.bg-on-card",
    floor: TEXT,
  },
  {
    recipe: "taskbar",
    slot: "retry label on a row tile",
    fg: "button.secondary.fg",
    bg: "row.control-fill-on-card",
    floor: TEXT,
  },
  // CanvasChat (ORV-105): text and marks on the panel ground and on the question well, the
  // transcript focus line (focus.ring, the brand) against the panel. Not listed: the panel edge (`chat.border`) and
  // shadow, which the content does not depend on (WCAG 1.4.11 does not apply), and the question well's edge is not a
  // boundary anyone must perceive to operate anything. Textarea, Button and ScrollArea inside sit
  // on `chat.bg`, which reads `surface.card`, where their pairs exist. If `chat.bg` stops reading
  // `surface.card`, repeat those pairs on `chat.bg`. The lime Send has no floor against the card,
  // as `action.intent` has none in DESIGN.md §3.1: its label pair (`button intent`) is 4.5.
  { recipe: "chat", slot: "title and reply", fg: "chat.fg", bg: "chat.bg", floor: TEXT },
  { recipe: "chat", slot: "muted", fg: "chat.muted-fg", bg: "chat.bg", floor: TEXT },
  { recipe: "chat", slot: "question", fg: "chat.question-fg", bg: "chat.question-bg", floor: TEXT },
  {
    recipe: "chat",
    slot: "speaker on well",
    fg: "chat.muted-fg",
    bg: "chat.question-bg",
    floor: TEXT,
  },
  { recipe: "chat", slot: "streaming", fg: "chat.streaming-fg", bg: "chat.bg", floor: TEXT },
  { recipe: "chat", slot: "failed", fg: "chat.failed-fg", bg: "chat.bg", floor: TEXT },
  { recipe: "chat", slot: "transcript focus", fg: "ds:focus.ring", bg: "chat.bg", floor: UI },
  // The composer box's focus line is its 1 px border in focus.ring, the brand (ORV-107 comment 10154), on the chat ground and on the box fill.
  { recipe: "chat", slot: "composer focus", fg: "input.border-focus", bg: "chat.bg", floor: UI },
  {
    recipe: "chat",
    slot: "composer focus on field",
    fg: "input.border-focus",
    bg: "input.bg",
    floor: UI,
  },
  // ORV-385: the box's field has no ground of its own, so its placeholder lies on the card, as a
  // starter's words do. The chip's picture, and on the button that opens a folded chat the number, the
  // bead of a new answer and the triangle of a failure.
  { recipe: "chat", slot: "box placeholder", fg: "input.placeholder", bg: "chat.bg", floor: TEXT },
  { recipe: "chat", slot: "box starter", fg: "button.secondary.fg", bg: "chat.bg", floor: TEXT },
  {
    recipe: "chat",
    slot: "box folded number",
    fg: "chat.muted-fg",
    bg: "button.secondary.bg",
    floor: TEXT,
  },
  { recipe: "chat", slot: "box chip picture", fg: "chat.muted-fg", bg: "tag.bg", floor: UI },
  {
    recipe: "chat",
    slot: "box new answer bead",
    fg: "ds:feedback.info.fg",
    bg: "button.secondary.bg",
    floor: UI,
  },
  {
    recipe: "chat",
    slot: "box failure mark",
    fg: "chat.failed-fg",
    bg: "button.secondary.bg",
    floor: UI,
  },
  // Slice C: the gone chip's caution mark. The picker's text pairs are the `menu` ones (it reads
  // `menu.*`); the question line is `muted` on the question well, listed above as "speaker on well".
  { recipe: "chat", slot: "gone mark", fg: "ds:feedback.warning.fg", bg: "chat.bg", floor: UI },
  // v1.6: the gone message under the chip row reads in the warning ink on the composer box.
  {
    recipe: "chat",
    slot: "gone message",
    fg: "ds:feedback.warning.fg",
    bg: "input.bg",
    floor: TEXT,
  },
  // v1.3 (ORV-107): the composer box draws its own edge on the panel, so the field is findable
  // without its placeholder (UI 3.0); over the limit the edge turns to the error colour.
  {
    recipe: "chat",
    slot: "composer error edge",
    fg: "input.border-error",
    bg: "chat.bg",
    floor: UI,
  },
  // Logo (ORV-118)
  { recipe: "logo", slot: "ink", fg: "logo.ink", bg: "ds:surface.canvas", floor: UI },
  { recipe: "logo", slot: "small dot", fg: "logo.dot-small", bg: "ds:surface.canvas", floor: UI },
  // EvidenceSpan and EvidenceList (ORV-211): the source line in the card, and the secondary text
  // on the page (the two missing texts and the list's source line).
  {
    recipe: "evidence",
    slot: "source line",
    fg: "ds:text.secondary",
    bg: "popover.bg",
    floor: TEXT,
  },
  {
    recipe: "evidence",
    slot: "secondary text on the page",
    fg: "ds:text.secondary",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  // The list's items are row tiles (ORV-322 round 3): the source line on a card tile and on a white one.
  {
    recipe: "evidence",
    slot: "source line on a row tile",
    fg: "ds:text.secondary",
    bg: "row.bg-on-card",
    floor: TEXT,
  },
  {
    recipe: "evidence",
    slot: "source line on a white tile",
    fg: "ds:text.secondary",
    bg: "row.bg",
    floor: TEXT,
  },
  // Page header (ORV-225): the title and the description and meta row on the page ground.
  {
    recipe: "page-header",
    slot: "title",
    fg: "ds:text.primary",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "page-header",
    slot: "description and meta",
    fg: "ds:text.secondary",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "page-header",
    slot: "title rest",
    fg: "ds:text.secondary",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  // Nav item (ORV-252, nav-look-1): the rest ink on the page and on the drawer, the hover pair, the
  // marked row (ink on the selected ground, bead on it at the UI floor), and the active ink where
  // an open marked group shows it with no fill: on the page, on the drawer and on hover. A marked
  // row under the pointer takes the link hover ink and keeps its active ground (ORV-322 C11).
  {
    recipe: "nav-item",
    slot: "rest on canvas",
    fg: "nav-item.fg",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "nav-item",
    slot: "rest on drawer",
    fg: "nav-item.fg",
    bg: "side-sheet.bg",
    floor: TEXT,
  },
  {
    recipe: "nav-item",
    slot: "hover",
    fg: "nav-item.fg-hover",
    bg: "nav-item.bg-hover",
    floor: TEXT,
  },
  {
    recipe: "nav-item",
    slot: "current",
    fg: "nav-item.fg-active",
    bg: "nav-item.bg-active",
    floor: TEXT,
  },
  { recipe: "nav-item", slot: "bead", fg: "nav-item.bead", bg: "nav-item.bg-active", floor: UI },
  {
    recipe: "nav-item",
    slot: "active ink on canvas",
    fg: "nav-item.fg-active",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "nav-item",
    slot: "active ink on drawer",
    fg: "nav-item.fg-active",
    bg: "side-sheet.bg",
    floor: TEXT,
  },
  {
    recipe: "nav-item",
    slot: "active ink on hover",
    fg: "nav-item.fg-active-hover",
    bg: "nav-item.bg-hover",
    floor: TEXT,
  },
  {
    recipe: "nav-item",
    slot: "current on hover",
    fg: "nav-item.fg-active-hover",
    bg: "nav-item.bg-active",
    floor: TEXT,
  },
  // Top navigation (ORV-252, top-skip-1): the skip link is an opaque card-ground bar over the header.
  {
    recipe: "top-nav",
    slot: "skip link",
    fg: "ds:text.primary",
    bg: "ds:surface.card",
    floor: TEXT,
  },
  // Section header (ORV-251): the title and the description on the page ground. The divider is a
  // decorative line under the block, so it lists no pair, as the Separator does.
  {
    recipe: "section-header",
    slot: "title",
    fg: "ds:text.primary",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "section-header",
    slot: "description",
    fg: "ds:text.secondary",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  {
    recipe: "section-header",
    slot: "title rest",
    fg: "ds:text.secondary",
    bg: "ds:surface.canvas",
    floor: TEXT,
  },
  // Avatar (ORV-224): the initials and the glyph share one ink on the disc. TEXT also covers the
  // glyph, which needs only the UI floor.
  { recipe: "avatar", slot: "fallback", fg: "avatar.fg", bg: "avatar.bg", floor: TEXT },
  // Calendar (ORV-231, cal-look-1): the text pairs at 4.5, then every edge, line and ring a day state
  // draws against the ground it sits on, at 3.0. The refused pairs (the selected ground on the card,
  // the selected ink against the card ink) are no state's only carrier, so they are not listed.
  { recipe: "calendar", slot: "day", fg: "calendar.fg", bg: "calendar.bg", floor: TEXT },
  {
    recipe: "calendar",
    slot: "weekday",
    fg: "calendar.weekday-fg",
    bg: "calendar.bg",
    floor: TEXT,
  },
  {
    recipe: "calendar",
    slot: "hover",
    fg: "calendar.fg",
    bg: "calendar.day-hover-bg",
    floor: TEXT,
  },
  {
    recipe: "calendar",
    slot: "selected",
    fg: "calendar.day-selected-fg",
    bg: "calendar.day-selected-bg",
    floor: TEXT,
  },
  {
    recipe: "calendar",
    slot: "selected edge",
    fg: "calendar.day-selected-edge",
    bg: "calendar.bg",
    floor: UI,
  },
  {
    recipe: "calendar",
    slot: "disabled",
    fg: "calendar.day-disabled-fg",
    bg: "calendar.bg",
    floor: UI,
  },
  {
    recipe: "calendar",
    slot: "selected edge on selected",
    fg: "calendar.day-selected-edge",
    bg: "calendar.day-selected-bg",
    floor: UI,
  },
  {
    recipe: "calendar",
    slot: "disabled on selected",
    fg: "calendar.day-disabled-fg",
    bg: "calendar.day-selected-bg",
    floor: UI,
  },
  { recipe: "calendar", slot: "focus", fg: "ds:focus.ring", bg: "calendar.bg", floor: UI },
  {
    recipe: "calendar",
    slot: "focus on selected",
    fg: "ds:focus.ring",
    bg: "calendar.day-selected-bg",
    floor: UI,
  },
  // ORV-379: the canvas screen. A floating part is the card value; the line's words and the list's
  // rows sit on it (the selected row's word and a settled count are the row's and the badge's own
  // pairs), and the library's name on a patch of the board's ground.
  {
    recipe: "card float",
    slot: "words",
    fg: "card.fg",
    bg: "card.float-bg",
    floor: TEXT,
  },
  {
    recipe: "card float",
    slot: "quiet words",
    fg: "ds:text.secondary",
    bg: "card.float-bg",
    floor: TEXT,
  },
  {
    recipe: "card float",
    slot: "current part",
    fg: "ds:selection.fg",
    bg: "ds:selection.bg",
    floor: TEXT,
  },
  {
    recipe: "card float",
    slot: "live ring",
    fg: "card.float-live-start",
    bg: "card.float-bg",
    floor: UI,
  },
  {
    recipe: "board window",
    slot: "library name",
    fg: "ds:text.secondary",
    bg: "board.bg",
    floor: TEXT,
  },
  {
    recipe: "minimap",
    slot: "node running",
    fg: "minimap.node-running",
    bg: "minimap.bg",
    floor: UI,
  },
  { recipe: "minimap", slot: "node stale", fg: "minimap.node-stale", bg: "minimap.bg", floor: UI },
  {
    recipe: "minimap",
    slot: "node failed",
    fg: "minimap.node-failed",
    bg: "minimap.bg",
    floor: UI,
  },
];

/**
 * A pair of the boundary list: no floor, since ADR 0024 relaxes it. The slot says what draws the
 * boundary now; where the old foreground is an outline that is none in the Studio sets, the pair is
 * the fill that finds the control against its ground. From round 2 of ORV-322 the checkbox and the
 * radio read `border.control`, which is none in the Studio sets: their slots (and the table's
 * checkbox on a hover or selected row) are the fill besides the check rim (`RIM_RULES`).
 */
export type BoundaryRecipePair = Omit<RecipePair, "floor">;

export const BOUNDARY_RECIPE_PAIRS: readonly BoundaryRecipePair[] = [
  {
    recipe: "button",
    slot: "secondary fill on card",
    fg: "button.secondary.bg",
    bg: "ds:surface.card",
  },
  { recipe: "control", slot: "fill on card", fg: "input.bg", bg: "ds:surface.card" },
  { recipe: "control", slot: "fill on canvas", fg: "input.bg", bg: "ds:surface.canvas" },
  { recipe: "control", slot: "edge hover", fg: "input.border-hover", bg: "input.bg" },
  { recipe: "popover", slot: "control in popover", fg: "input.bg", bg: "popover.bg" },
  { recipe: "dialog", slot: "control in dialog", fg: "input.bg", bg: "dialog.bg" },
  { recipe: "checkbox", slot: "fill on card", fg: "checkbox.bg", bg: "ds:surface.card" },
  { recipe: "checkbox", slot: "fill on canvas", fg: "checkbox.bg", bg: "ds:surface.canvas" },
  { recipe: "radio", slot: "fill on card", fg: "radio.bg", bg: "ds:surface.card" },
  { recipe: "radio", slot: "fill on canvas", fg: "radio.bg", bg: "ds:surface.canvas" },
  { recipe: "switch", slot: "track on canvas", fg: "switch.track", bg: "ds:surface.canvas" },
  { recipe: "switch", slot: "track on card", fg: "switch.track", bg: "ds:surface.card" },
  { recipe: "switch", slot: "thumb", fg: "switch.thumb", bg: "switch.track" },
  { recipe: "card", slot: "hover edge", fg: "card.border-hover", bg: "card.bg" },
  {
    recipe: "table",
    slot: "checkbox fill on a row tile",
    fg: "row.control-fill-on-card",
    bg: "row.bg-on-card",
  },
  {
    recipe: "table",
    slot: "checkbox fill on selected row",
    fg: "row.control-fill-on-card",
    bg: "table.row-selected",
  },
  { recipe: "slider", slot: "track", fg: "slider.track", bg: "ds:surface.card" },
  { recipe: "shelf", slot: "tile fill", fg: "shelf.tile-bg", bg: "shelf.bg" },
  { recipe: "tag", slot: "hover edge", fg: "tag.border-hover", bg: "ds:surface.card" },
  { recipe: "chat", slot: "composer fill", fg: "input.bg", bg: "chat.bg" },
  {
    recipe: "file-upload",
    slot: "zone edge",
    fg: "file-upload.zone-border",
    bg: "ds:surface.canvas",
  },
  {
    recipe: "file-upload",
    slot: "zone edge on card",
    fg: "file-upload.zone-border",
    bg: "ds:surface.card",
  },
  { recipe: "node", slot: "empty frame", fg: "node.border-empty", bg: "board.bg" },
  {
    recipe: "calendar",
    slot: "hover edge",
    fg: "calendar.day-hover-edge",
    bg: "calendar.bg",
  },
  {
    recipe: "calendar",
    slot: "hover edge on hover",
    fg: "calendar.day-hover-edge",
    bg: "calendar.day-hover-bg",
  },
  {
    recipe: "calendar",
    slot: "hover edge on selected",
    fg: "calendar.day-hover-edge",
    bg: "calendar.day-selected-bg",
  },
  {
    recipe: "shelf",
    slot: "tile hover edge",
    fg: "shelf.tile-border-hover",
    bg: "shelf.tile-bg-hover",
  },
  { recipe: "row", slot: "hover edge", fg: "row.border-hover", bg: "row.bg-on-card" },
  { recipe: "row", slot: "hover edge on a white tile", fg: "row.border-hover", bg: "row.bg" },
];

/**
 * The colour a pair's path resolves to under one set and mode: a component token, or a semantic
 * token prefixed `ds:`. Throws when the token is missing or is not a colour.
 */
export function recipeColour(set: TokenSet, ref: string, mode: Mode): string {
  const [layer, path] = ref.startsWith("ds:")
    ? (["semantic", ref.slice(3)] as const)
    : (["component", ref] as const);
  const token = set.get(layer, path);
  if (!token) throw new Error(`${ref}: no ${layer} token`);
  const value = set.resolve(token, mode).value;
  if (typeof value !== "string") throw new Error(`${ref}: not a colour`);
  return value;
}

export interface RecipePairResult {
  profile: string;
  mode: Mode;
  pair: RecipePair | BoundaryRecipePair;
  fgValue: string;
  bgValue: string;
  /** null when a value is not a hex colour (`transparent`), which a floored pair treats as a failure. */
  ratio: number | null;
}

/** Every pair of a list under every set in both modes, for `pnpm contrast`. */
export function recipePairResults(
  sets: readonly { id: string; set: TokenSet }[],
  pairs: readonly (RecipePair | BoundaryRecipePair)[],
  modes: readonly Mode[],
): RecipePairResult[] {
  const out: RecipePairResult[] = [];
  for (const { id, set } of sets) {
    for (const mode of modes) {
      for (const pair of pairs) {
        const fgValue = recipeColour(set, pair.fg, mode);
        const bgValue = recipeColour(set, pair.bg, mode);
        out.push({
          profile: id,
          mode,
          pair,
          fgValue,
          bgValue,
          ratio: contrastRatio(fgValue, bgValue),
        });
      }
    }
  }
  return out;
}
