/**
 * The ten pictures of the sign-in stage and their provenance (ORV-347 `signin-stage-1` clause 4,
 * row 10, tech notes section 9). The files live once in `.storybook/static/orv-347/`, which
 * Storybook serves at `/orv-347/`; `STAGE_SAMPLES` names each, with its bytes and sha256 as
 * literals, and this test recomputes both from the committed files, so a re-encoded, swapped,
 * missing or extra picture fails the build. It reads only paths inside the repo: the brand book
 * folder the pictures were derived from is never read here.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { STAGE_SAMPLES } from "./orivilo-canvas.data";

const HOME = resolve(import.meta.dirname, "../../.storybook/static/orv-347");
const PROMPTS = resolve(import.meta.dirname, "../../.storybook/static/orv-274");

/** The ten files of design B11 in its order, with the sha256 and the size of its table. */
const B11 = [
  ["use-billboard", "fc6deb0722d031c0caa278aa115c86e4d57843e874cdc0b2ba8e547869bf2ad6", 11226],
  ["use-phone", "c63927df077ad8caf1021c1479fcae4985dac5928e9efe9a258595da9f9477ba", 9366],
  ["use-landing", "291adb775f3cc3bd0eeacfa08b826da5a23532baab7edafc29eeffa16b7abf11", 6064],
  ["use-badge", "a1aba97c4fd3c8bf2b0dc3f5d6387a330ed83bb0cc128692d42ead76cc0d575c", 1902],
  ["book-construction", "a42c112822a3670608a35bcbef9a09df448673cbc4ea000f63044e16962773f8", 7896],
  ["book-grounds", "db7fca88fc77158061c4dd0b1ac99396225a87310fbd9a754df182fb7105ac13", 1654],
  ["book-clearspace", "26a4d9374ea8fb895aa2870f6e8e916f18be9674b73a8e157a4455d24c7368ca", 3002],
  ["book-palette", "75d5069e4ff70d9c7c7015fbe00a56beebb89fcdb9b253cea4c060e49d0be1e0", 3032],
  ["book-contrast", "c0fae2d5c5fd61efc1b37c89f4bb2f39b188c12ecfceb192628c82b4dd67d9a0", 2626],
  ["book-type", "f1ad73c29a71944b665289100c3493218aee1134eecedebcbc634a1dc4316d42", 1526],
] as const;
/** The pixel sizes of design B11's table. */
const SIZES: Record<string, [number, number]> = {
  "use-billboard": [520, 289],
  "use-phone": [272, 508],
  "use-landing": [372, 201],
  "use-badge": [144, 205],
  "book-construction": [400, 250],
  "book-grounds": [200, 125],
  "book-clearspace": [200, 125],
  "book-palette": [400, 250],
  "book-contrast": [200, 125],
  "book-type": [200, 125],
};
/** The per-file bound of `signin-stage-1` clause 4 (W3): a file of 16384 bytes passes, 16385 fails. */
const FILE_BOUND = 16384;
const overBound = (file: { bytes: number }) => file.bytes > FILE_BOUND;
const AI_SCENES = ["use-billboard", "use-phone", "use-badge"];
/** The committed prompt record each AI scene's own prompt is, byte for byte (tech notes section 9). */
const PROMPT_OF: Record<string, string> = {
  "use-billboard": "scene-panel.prompt.md",
  "use-phone": "scene-two-phones.prompt.md",
  "use-badge": "scene-badge.prompt.md",
};
/** The five fields of clause 4, plus the licence line of the main session's ruling. */
const FIELDS = ["Source:", "Prompt:", "Maker:", "Date:", "Artwork:", "Licence:"] as const;

/** The pixel size from the RIFF header of a WebP: a VP8, VP8L or VP8X chunk. */
function webpSize(bytes: Buffer): [number, number] {
  expect(bytes.toString("ascii", 0, 4)).toBe("RIFF");
  expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
  const chunk = bytes.toString("ascii", 12, 16);
  if (chunk === "VP8 ") return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
  if (chunk === "VP8L") {
    const bits = bytes.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
  }
  if (chunk === "VP8X") return [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1];
  throw new Error(`unknown WebP chunk ${chunk}`);
}

const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

/** The value of a `Field: value` line of a maker record, or "" when the line is missing. */
const fieldOf = (record: string, field: string): string => {
  const line = record.split("\n").find((l) => l.startsWith(`${field} `));
  return line ? line.slice(field.length).trim() : "";
};
/** The body of the record's one `text` fence: the prompt, without the file's last newline. */
const fenceOf = (record: string): string => /```text\n([\s\S]*?)\n```/.exec(record)?.[1] ?? "";

describe("STAGE_SAMPLES, the ten records of design B11", () => {
  it("holds the ten ids in B11's order, each file at /orv-347/<id>.webp", () => {
    expect(STAGE_SAMPLES.map((s) => s.id)).toEqual(B11.map(([id]) => id));
    for (const s of STAGE_SAMPLES) expect(s.file).toBe(`/orv-347/${s.id}.webp`);
  });

  it("holds B11's sha256 and size for each name, as literals the files are then compared with", () => {
    for (const [id, hash, bytes] of B11) {
      const record = STAGE_SAMPLES.find((s) => s.id === id);
      expect(record?.sha256, id).toBe(hash);
      expect(record?.bytes, id).toBe(bytes);
    }
    expect(B11.reduce((sum, [, , bytes]) => sum + bytes, 0)).toBe(48294);
  });

  it("puts each picture on its node: the brand in use takes four, each book part three", () => {
    const nodes = (node: string) => STAGE_SAMPLES.filter((s) => s.node === node).map((s) => s.id);
    expect(nodes("u-board")).toEqual(["use-billboard", "use-phone", "use-landing", "use-badge"]);
    expect(nodes("bb-logo")).toEqual(["book-construction", "book-grounds", "book-clearspace"]);
    expect(nodes("bb-colour")).toEqual(["book-palette", "book-contrast", "book-type"]);
  });

  it("makes exactly the three AI scenes 'ai-scene', all on the brand in use, each naming its maker record", () => {
    expect(STAGE_SAMPLES.filter((s) => s.origin === "ai-scene").map((s) => s.id)).toEqual(
      AI_SCENES,
    );
    for (const s of STAGE_SAMPLES.filter((r) => r.origin === "ai-scene")) {
      expect(s.node, s.id).toBe("u-board");
      expect(s.provenance, s.id).toBe(`${s.id}.maker.md`);
    }
  });

  it("gives the landing screen and each page one non-empty line of provenance, with its origin", () => {
    for (const s of STAGE_SAMPLES.filter((r) => r.origin !== "ai-scene")) {
      expect(s.provenance.trim(), s.id).not.toBe("");
      expect(s.provenance, s.id).not.toContain("\n");
      expect(s.origin, s.id).toBe(s.id === "use-landing" ? "screen" : "page");
    }
  });
});

describe("the folder .storybook/static/orv-347 (the source of the pictures)", () => {
  it("holds exactly the ten WebP and the three maker records, nothing else", () => {
    const expected = [
      ...STAGE_SAMPLES.map((s) => `${s.id}.webp`),
      ...AI_SCENES.map((id) => `${id}.maker.md`),
    ].sort();
    expect(readdirSync(HOME).sort()).toEqual(expected);
  });

  it("holds each file at its record's size, sha256 and pixel size, within the per-file bound (W3)", () => {
    for (const s of STAGE_SAMPLES) {
      const bytes = readFileSync(resolve(HOME, `${s.id}.webp`));
      expect(bytes.length, `${s.id} bytes`).toBe(s.bytes);
      expect(sha256(bytes), `${s.id} sha256`).toBe(s.sha256);
      expect(overBound(s), `${s.id} bound`).toBe(false);
      expect([s.width, s.height], `${s.id} record size`).toEqual(SIZES[s.id]);
      expect(webpSize(bytes), `${s.id} file size`).toEqual([s.width, s.height]);
    }
  });

  it("holds the per-file bound at its edge: 16384 passes and 16385 fails (W3)", () => {
    expect(overBound({ bytes: 16384 })).toBe(false);
    expect(overBound({ bytes: 16385 })).toBe(true);
  });

  describe.each(AI_SCENES)("the maker record of %s", (id) => {
    let record = "";
    beforeAll(() => {
      record = readFileSync(resolve(HOME, `${id}.maker.md`), "utf8");
    });

    it("opens with its heading and holds the five fields of clause 4 and the licence line, none empty", () => {
      expect(record.startsWith(`# ORV-347 stage picture: ${id} (derived from an AI scene`)).toBe(
        true,
      );
      for (const field of FIELDS) expect(fieldOf(record, field), `${id} ${field}`).not.toBe("");
    });

    it("names the brand book file it was derived from, as its sample record does", () => {
      const source = STAGE_SAMPLES.find((s) => s.id === id)?.source ?? "";
      expect(source).not.toBe("");
      const file = /book-assets\/[a-z]+\.jpg/.exec(source)?.[0] ?? "";
      expect(file).not.toBe("");
      expect(fieldOf(record, "Source:")).toContain(file);
    });

    it("states that the artwork laid on the scene is real, in the brand book's own line", () => {
      expect(fieldOf(record, "Artwork:")).toMatch(/real/);
    });

    it("holds the prompt of the committed orv-274 prompt record it names, byte for byte", () => {
      const promptFile = PROMPT_OF[id] ?? "";
      expect(fieldOf(record, "Prompt:")).toContain(`orv-274/${promptFile}`);
      const prompt = readFileSync(resolve(PROMPTS, promptFile), "utf8").replace(/\n$/, "");
      expect(prompt.length).toBeGreaterThan(200);
      expect(fenceOf(record)).toBe(prompt);
    });
  });

  // The row 10 grep `grep -rn "<the folder>" packages/design-system/src` as a test: any form of the
  // name (a string, a template, a comment, an import path, a data field) in any file of src is red.
  it("names the brand book folder in no file of src (it is never read at build or run time)", () => {
    const folder = ["generated", "images"].join("-");
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? files(resolve(dir, entry.name)) : [resolve(dir, entry.name)],
      );
    const hits = files(resolve(import.meta.dirname, "..")).filter((file) =>
      readFileSync(file, "utf8").includes(folder),
    );
    expect(hits).toEqual([]);
  });
});
