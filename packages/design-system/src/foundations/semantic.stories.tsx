import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { contrastRatio } from "./contrast";
import { Cell, Page, Section, Swatch, Table, chainText, varOf } from "./shared";
import { BOUNDARY_RULES, RIM_RULES, exactRatio, mixOver, parseRgb } from "../tokens/contrast-pairs";
import { type Mode, type Token, tokens } from "../tokens/index";

const semantic = tokens.layer("semantic");
const groups = [...new Set(semantic.map((t) => t.path.split(".")[0] ?? ""))];

/** The grounds a relaxed boundary token is reported on: `BOUNDARY_RULES`, the closed list of ADR 0024. */
const boundaryGrounds = (path: string): readonly string[] =>
  BOUNDARY_RULES.filter((rule) => rule.fg.includes(path)).flatMap((rule) => rule.on);

/**
 * The relaxed pairs show their ratio on each ground and are reported only: no pass or fail, since
 * the owner's decision of 2 December 2026 (ADR 0024). A token with no hex in this mode (the resting
 * outline, none in the Studio sets) says so.
 */
function boundaryContrast(token: Token, grounds: readonly string[], mode: Mode): string {
  const own = String(tokens.resolve(token, mode).value);
  const readings = grounds.map((ground) => {
    const against = tokens.get("semantic", ground);
    const ratio = against ? contrastRatio(own, String(tokens.resolve(against, mode).value)) : null;
    return ratio === null ? `none on ${ground}` : `${ratio.toFixed(1)} on ${ground}`;
  });
  return `${readings.join(", ")}, reported, no floor`;
}

/**
 * A rim colour (`rim.<kind>.start` or `.end`) shows its ratio on each parent as `RIM_RULES` reports
 * it: the stop at its share mixed into the rule's ground, exact to two decimals, reported with no
 * floor (ADR 0024, ADR 0026). `null` for any other token. The share tokens have no colour: no ratio.
 */
function rimContrast(token: Token, mode: Mode): string | null {
  const match = /^rim\.([a-z]+)\.(start|end)$/.exec(token.path);
  if (!match) return null;
  const kind = match[1];
  const colour = parseRgb(String(tokens.resolve(token, mode).value));
  const shareToken = tokens.get("semantic", `${token.path}-opacity`);
  const share = shareToken ? Number(tokens.resolve(shareToken, mode).value) : Number.NaN;
  if (!colour || Number.isNaN(share)) return null;
  const readings = RIM_RULES.filter((rule) => rule.kind === kind).flatMap((rule) => {
    const groundToken = tokens.get("semantic", rule.ground);
    const ground = groundToken ? parseRgb(String(tokens.resolve(groundToken, mode).value)) : null;
    if (!ground) return [];
    return rule.on.flatMap((on) => {
      const parentToken = tokens.get("semantic", on);
      const parent = parentToken ? parseRgb(String(tokens.resolve(parentToken, mode).value)) : null;
      return parent
        ? [
            `${exactRatio(mixOver(colour, share, ground), parent).toFixed(2)} on ${on} over ${rule.ground}`,
          ]
        : [];
    });
  });
  return readings.length > 0 ? `${readings.join(", ")}, reported, no floor` : null;
}

function SemanticPage({ mode }: { mode: Mode }) {
  return (
    <Page
      title={`Semantic, ${mode} mode`}
      lead="Names with meaning, the contract components and pages use (DESIGN.md §3). Each row shows the reference chain down to the primitive for the current mode and for the other mode, and the contrast of its declared pair. Control edges and fills at rest and on hover are not held to the 3.0 non-text contrast floor, by the owner's decision of 2 December 2026 (ADR 0024). Text keeps its floor. A pair with a floor shows whether it passes; the two relaxed edge pairs, border.control and border.control-hover on the page and on a card, show their ratio and are only reported; so are the rim colours, each stop mixed into its ground (ADR 0026). Values come from src/tokens/source/semantic.json; the swatch is painted by the CSS the app ships, so a mismatch would be visible here."
    >
      {groups.map((g) => (
        <Section key={g} title={g}>
          <Table head={["Token", "Chain, light", "Chain, dark", "Contrast", "Use for"]}>
            {semantic
              .filter((t) => t.path.startsWith(`${g}.`))
              .map((t) => {
                let contrast = "";
                const grounds = boundaryGrounds(t.path);
                const rim = rimContrast(t, mode);
                if (grounds.length > 0) {
                  contrast = boundaryContrast(t, grounds, mode);
                } else if (rim !== null) {
                  contrast = rim;
                } else if (t.contrast) {
                  const against = tokens.get("semantic", t.contrast.against);
                  const ratio = against
                    ? contrastRatio(
                        String(tokens.resolve(t, mode).value),
                        String(tokens.resolve(against, mode).value),
                      )
                    : null;
                  contrast =
                    ratio === null
                      ? "not measured"
                      : `${ratio.toFixed(1)} on ${t.contrast.against}${t.contrast.floor ? (ratio >= t.contrast.floor ? `, passes ${t.contrast.floor}` : `, fails ${t.contrast.floor}`) : ""}`;
                }
                return (
                  <tr key={t.path}>
                    <Cell>
                      <span className="inline-flex items-center gap-2">
                        {t.type === "color" ? (
                          <Swatch cssVar={varOf(t)} label={`${t.path} in ${mode} mode`} />
                        ) : null}
                        <span className="font-mono">{t.path}</span>
                      </span>
                    </Cell>
                    <Cell mono>{chainText(t, "light")}</Cell>
                    <Cell mono>{chainText(t, "dark")}</Cell>
                    <Cell>{contrast}</Cell>
                    <Cell>{t.description ?? ""}</Cell>
                  </tr>
                );
              })}
          </Table>
        </Section>
      ))}
    </Page>
  );
}

const meta = {
  title: "Foundations/Semantic",
  component: SemanticPage,
  tags: ["autodocs"],
  args: { mode: "light" },
  render: (_args, { globals }) => <SemanticPage mode={globals["mode"] as Mode} />,
} satisfies Meta<typeof SemanticPage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Contract: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // The lead says the edge pairs are relaxed, by whose decision and which text keeps its floor,
    // and claims no standard.
    const lead = canvasElement.querySelector("h1 + p")?.textContent ?? "";
    await expect(lead).toContain(
      "Control edges and fills at rest and on hover are not held to the 3.0 non-text contrast floor, by the owner's decision of 2 December 2026 (ADR 0024). Text keeps its floor.",
    );
    await expect(lead).not.toMatch(/WCAG|meets|complies|conforms/i);
    // A relaxed pair shows a ratio (or none) and "reported", never a pass or a fail.
    for (const path of ["border.control", "border.control-hover"]) {
      const row = canvas.getByText(path, { selector: "span.font-mono" }).closest("tr");
      await expect(row, path).not.toBeNull();
      const contrast = row?.querySelectorAll("td")[3]?.textContent ?? "";
      await expect(contrast, path).toContain("reported, no floor");
      await expect(contrast, path).toContain("surface.canvas");
      await expect(contrast, path).toContain("surface.card");
      await expect(contrast, path).not.toMatch(/pass|fail/i);
    }
    // The rim colours (`uil-contrast-1`, `RIM_RULES`): each stop shows its ratio on each parent, with
    // the ground it is mixed into, reported with no floor and never a pass or a fail.
    for (const path of ["rim.container.start", "rim.container.end", "rim.float.start"]) {
      const row = canvas.getByText(path, { selector: "span.font-mono" }).closest("tr");
      await expect(row, path).not.toBeNull();
      const contrast = row?.querySelectorAll("td")[3]?.textContent ?? "";
      await expect(contrast, path).toContain("reported, no floor");
      await expect(contrast, path).toMatch(/\d\.\d\d on surface\./);
      await expect(contrast, path).not.toMatch(/pass|fail/i);
    }
    // A rim share has no colour, so it shows no ratio.
    const share = canvas
      .getByText("rim.container.start-opacity", { selector: "span.font-mono" })
      .closest("tr");
    await expect(share?.querySelectorAll("td")[3]?.textContent ?? "").toBe("");
    // A pair that keeps its floor still shows its verdict, as before.
    const strong = canvas.getByText("border.strong", { selector: "span.font-mono" }).closest("tr");
    await expect(strong?.querySelectorAll("td")[3]?.textContent ?? "").toMatch(/passes 3/);
  },
};
