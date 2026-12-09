/**
 * Google's G on the sign-in button (ORV-347 `google-button-1`, row 28; tech notes section 12 and the
 * ruling of comment 11239). The mark is third-party: it is taken from one of the Web button files of
 * Google's asset bundle, kept unaltered as `google-g.source.svg`, and drawn inline from
 * `google-g.svg`, the same file with only the button's own face removed. Nothing here is redrawn,
 * recoloured or traced. The tests hold:
 *
 * 1. the record's fields (`GOOGLE_G`) are present, `fetched` is an ISO date, the sentences it quotes
 *    are on the page it names;
 * 2. `google-g.svg` differs from the source in exactly two shapes (the button's fill and its stroke)
 *    and in the root's size and view box, and in nothing else, character for character;
 * 3. `GoogleG` draws every element of `google-g.svg` with its own attributes, the ids prefixed so two
 *    on one page never share one, and no element or attribute the file does not hold;
 * 4. the label of each catalog is one of the approved labels the record lists, per language;
 * 5. the list of departures from Google's guidelines (ruling of comment 11240) is pinned: its length,
 *    each guideline sentence and the face's values, so a dropped or changed departure fails here.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { messagesFor } from "../i18n/messages/index";
import { GOOGLE_G } from "./google-g.data";
import { GoogleG } from "./google-g";

const here = import.meta.dirname;
const read = (file: string) => readFileSync(path.join(here, file), "utf8");

interface XmlNode {
  tag: string;
  attrs: Record<string, string>;
  children: XmlNode[];
}

const decode = (value: string) =>
  value
    .replaceAll("&#34;", '"')
    .replaceAll("&quot;", '"')
    .replaceAll("&#x27;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");

/**
 * A reader for the one shape both sides hold: elements with double-quoted attributes and no text.
 * It reads the file's markup and React's static markup into the same tree, so a tag, an attribute
 * or a nesting that differs shows as a difference of trees.
 */
function parse(markup: string): XmlNode {
  const root: XmlNode = { tag: "#root", attrs: {}, children: [] };
  const stack = [root];
  const token = /<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g;
  let last = 0;
  for (const match of markup.matchAll(token)) {
    const between = markup.slice(last, match.index).trim();
    if (between !== "") throw new Error(`text between elements: ${between.slice(0, 40)}`);
    last = match.index + match[0].length;
    const [, close, tag, attrText, self] = match;
    if (close) {
      const top = stack.pop();
      if (top?.tag !== tag) throw new Error(`</${tag}> closes ${top?.tag}`);
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const a of (attrText ?? "").matchAll(/\s+([\w:-]+)="([^"]*)"/g)) {
      attrs[a[1] ?? ""] = decode(a[2] ?? "");
    }
    const node: XmlNode = { tag: tag ?? "", attrs, children: [] };
    stack[stack.length - 1]?.children.push(node);
    if (!self) stack.push(node);
  }
  if (markup.slice(last).trim() !== "" || stack.length !== 1) throw new Error("unbalanced markup");
  return root.children[0] ?? root;
}

const SOURCE = read("google-g.source.svg");
const DRAWN = read("google-g.svg");

/** The lines of a file; Google's file is one element per line, ending in a newline. */
const lines = (text: string) => text.split("\n");

const FACE_LINES = [
  '<path d="M20 0.5C30.7696 0.5 39.5 9.23045 39.5 20C39.5 30.7696 30.7696 39.5 20 39.5C9.23045 39.5 0.5 30.7696 0.5 20C0.5 9.23045 9.23045 0.5 20 0.5Z" fill="white"/>',
  '<path d="M20 0.5C30.7696 0.5 39.5 9.23045 39.5 20C39.5 30.7696 30.7696 39.5 20 39.5C9.23045 39.5 0.5 30.7696 0.5 20C0.5 9.23045 9.23045 0.5 20 0.5Z" stroke="#747775"/>',
];
const SOURCE_ROOT =
  '<svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">';
const DRAWN_ROOT =
  '<svg width="20" height="20" viewBox="10 10 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">';

describe("the record of Google's G (row 28)", () => {
  it("names the page, the bundle, the file inside it, the terms and the date", () => {
    for (const field of [
      "file",
      "sourceFile",
      "bundleFile",
      "source",
      "bundle",
      "terms",
    ] as const) {
      expect(GOOGLE_G[field].trim(), field).not.toBe("");
    }
    expect(GOOGLE_G.file).toBe("google-g.svg");
    expect(GOOGLE_G.sourceFile).toBe("google-g.source.svg");
    expect(GOOGLE_G.source).toBe("https://developers.google.com/identity/branding-guidelines");
    expect(GOOGLE_G.bundle).toBe(
      "https://developers.google.com/static/identity/images/signin-assets.zip",
    );
    expect(GOOGLE_G.bundleFile).toBe(
      "Android + Web/SVG/Light/Theme=Light, Show text=No, Shape=Pill, Platform=Android+Web.svg",
    );
  });

  it("holds the date as an ISO date literal", () => {
    expect(GOOGLE_G.fetched).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(GOOGLE_G.fetched))).toBe(false);
    expect(GOOGLE_G.fetched).toBe("2026-12-09");
  });

  it("quotes the guideline sentences it relies on, each a non-empty line", () => {
    expect(GOOGLE_G.guidelines).toHaveLength(4);
    for (const sentence of GOOGLE_G.guidelines) expect(sentence.trim(), sentence).not.toBe("");
    expect(GOOGLE_G.guidelines.join("\n")).toContain("standard color version");
    expect(GOOGLE_G.guidelines.join("\n")).toContain("appear on a white background");
  });

  it("lists the approved labels of each language, in order, as Google's pages give them", () => {
    expect(GOOGLE_G.labels.en).toEqual([
      "Sign in with Google",
      "Sign up with Google",
      "Continue with Google",
    ]);
    expect(GOOGLE_G.labels.th).toEqual([
      "ลงชื่อเข้าใช้ด้วย Google",
      "ลงชื่อสมัครใช้ด้วย Google",
      "ดำเนินการต่อด้วย Google",
    ]);
  });

  it.each(["en", "th"] as const)(
    "the %s catalog's account.signInWithGoogle is one of the approved labels",
    (locale) => {
      expect(GOOGLE_G.labels[locale]).toContain(messagesFor(locale).account.signInWithGoogle);
    },
  );
});

describe("the departures from Google's guidelines (ruling of comment 11240, open for the owner)", () => {
  const [face, font, padding] = GOOGLE_G.departures;

  it("lists exactly three departures, in order: face, font, padding", () => {
    expect(GOOGLE_G.departures).toHaveLength(3);
    expect(GOOGLE_G.departures.map((d) => d.id)).toEqual(["face", "font", "padding"]);
  });

  it("quotes each guideline sentence as the page words it, and says what the button does instead", () => {
    expect(face.guideline).toBe(
      "It must be the standard color version (the standard color gradient super G logo) and appear on a white background.",
    );
    expect(font.guideline).toBe("The button font is Google Sans Medium.");
    expect(padding.guideline).toBe('Stick with the Google "G" with fixed padding and size.');
    for (const d of GOOGLE_G.departures) expect(d.instead.trim(), d.id).not.toBe("");
    // The face's sentence is one of the sentences the record quotes in `guidelines`.
    expect(GOOGLE_G.guidelines[0]).toContain(face.guideline);
  });

  it("holds the measured fill and Google's three faces as data", () => {
    expect(face.measuredFill).toBe("rgb(241, 241, 241)");
    expect(face.googleFaces).toEqual([
      { name: "Light", fill: "#FFFFFF", stroke: "#747775 | 1px | inside" },
      { name: "Neutral", fill: "#F2F2F2", stroke: "No stroke" },
      { name: "Dark", fill: "#131314", stroke: "#8E918F | 1px | inside" },
    ]);
  });

  it("claims no conformance to Google's guidelines anywhere in the record", () => {
    const words = JSON.stringify(GOOGLE_G.departures).toLowerCase();
    for (const claim of [
      "conform",
      "complies",
      "compliant",
      "approved by google",
      "follows google",
    ])
      expect(words, claim).not.toContain(claim);
  });
});

describe("google-g.svg against the file kept from Google's bundle (comment 11239)", () => {
  it("keeps the source file's first lines as the root and the two face shapes", () => {
    expect(lines(SOURCE)[0]).toBe(SOURCE_ROOT);
    expect(lines(SOURCE).slice(1, 3)).toEqual(FACE_LINES);
  });

  it("differs from the source in the root's size and view box and in the two face shapes only", () => {
    const source = lines(SOURCE);
    const drawn = lines(DRAWN);
    expect(drawn[0]).toBe(DRAWN_ROOT);
    // Everything after the face is the source's, line for line and character for character.
    expect(drawn.slice(1)).toEqual(source.slice(3));
    expect(drawn).toHaveLength(source.length - 2);
  });

  it("is the same parsed tree as the source with the face removed and the root's box set", () => {
    const source = parse(SOURCE);
    const drawn = parse(DRAWN);
    expect(source.children.map((c) => c.tag)).toEqual(["path", "path", "mask", "g", "defs"]);
    expect(drawn.children.map((c) => c.tag)).toEqual(["mask", "g", "defs"]);
    expect(drawn.children).toEqual(source.children.slice(2));
    expect(drawn.attrs).toEqual({
      ...source.attrs,
      width: "20",
      height: "20",
      viewBox: "10 10 20 20",
    });
  });

  it("sets the view box to the G's own box: the mask's 20 by 20 square", () => {
    const mask = parse(DRAWN).children.find((c) => c.tag === "mask");
    expect(mask?.attrs).toMatchObject({ x: "10", y: "10", width: "20", height: "20" });
    expect(parse(DRAWN).attrs["viewBox"]).toBe(`${mask?.attrs["x"]} ${mask?.attrs["y"]} 20 20`);
  });
});

describe("GoogleG draws the elements of google-g.svg (row 28)", () => {
  const markup = renderToStaticMarkup(createElement(GoogleG));
  const rendered = parse(markup);
  const file = parse(DRAWN);

  /** The tree with every id and every reference to an id taken back to the file's own form. */
  function unprefixed(node: XmlNode, prefix: string): XmlNode {
    const strip = (value: string) =>
      value.replaceAll(`#${prefix}`, "#").replace(new RegExp(`^${prefix}`), "");
    return {
      tag: node.tag,
      attrs: Object.fromEntries(
        Object.entries(node.attrs).map(([k, v]) => [
          k,
          k === "id" || v.includes("url(#") ? strip(v) : v,
        ]),
      ),
      children: node.children.map((c) => unprefixed(c, prefix)),
    };
  }

  const prefixOf = (tree: XmlNode) => {
    const id = tree.children.find((c) => c.tag === "mask")?.attrs["id"] ?? "";
    return id.slice(0, id.length - "mask0_1298_12507".length);
  };

  it("is aria-hidden at 20 px with the file's own root attributes", () => {
    expect(rendered.tag).toBe("svg");
    expect(rendered.attrs).toEqual({ ...file.attrs, "aria-hidden": "true" });
    expect(rendered.attrs["width"]).toBe("20");
    expect(rendered.attrs["height"]).toBe("20");
  });

  it("holds every element of the file, in order, with the file's own attributes and fills", () => {
    const tree = unprefixed(rendered, prefixOf(rendered));
    expect({ ...tree, attrs: {} }).toEqual({ ...file, attrs: {} });
  });

  it("holds the file's paths: each d and fill equals the file's", () => {
    const pathsOf = (node: XmlNode): XmlNode[] => [
      ...(node.tag === "path" ? [node] : []),
      ...node.children.flatMap(pathsOf),
    ];
    const ours = pathsOf(rendered).map((p) => [p.attrs["d"], p.attrs["fill"]]);
    const theirs = pathsOf(file).map((p) => [p.attrs["d"], p.attrs["fill"]]);
    expect(ours).toEqual(theirs);
    expect(ours.length).toBeGreaterThan(1);
  });

  it("keeps the file's colours: the six gradient and ellipse fills and the conic gradient", () => {
    expect(markup).toContain('fill="#3186FF"');
    expect(markup).toContain('fill="#FF4641"');
    expect(markup).toContain('fill="#FF5B8B"');
    expect(markup).toContain("conic-gradient(from 90deg,rgba(255, 70, 65, 1) 0deg");
  });

  it("holds nothing of the button's face: no white shape and no #747775 stroke", () => {
    expect(markup).not.toContain('fill="white"');
    expect(markup).not.toContain("#747775");
    expect(JSON.stringify(rendered)).not.toContain("M20 0.5C30.7696");
  });

  it("adds no element or attribute the file does not hold, beyond aria-hidden on the root", () => {
    const count = (node: XmlNode): number => 1 + node.children.reduce((n, c) => n + count(c), 0);
    expect(count(rendered)).toBe(count(file));
    const names = (node: XmlNode): string[] => [
      ...Object.keys(node.attrs),
      ...node.children.flatMap(names),
    ];
    expect(names(rendered).sort()).toEqual([...names(file), "aria-hidden"].sort());
  });

  it("prefixes every id, so two G's on one page share none, and every reference follows its id", () => {
    const both = renderToStaticMarkup(
      createElement("div", null, createElement(GoogleG), createElement(GoogleG)),
    );
    const ids = [...both.matchAll(/\sid="([^"]*)"/g)].map((m) => m[1]);
    expect(ids.length).toBe(2 * 9);
    expect(new Set(ids).size).toBe(ids.length);
    for (const ref of both.matchAll(/url\(#([^)]*)\)/g)) expect(ids).toContain(ref[1]);
    // Each id keeps the file's own name after the prefix.
    for (const id of ids) expect(id).toMatch(/(mask0|filter\d_f|paint0_angular)_.*1298_12507/);
  });
});
