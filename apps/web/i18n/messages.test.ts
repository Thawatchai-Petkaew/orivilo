import { describe, expect, it } from "vitest";
import { webMessages } from "./messages";

/** Every string of a catalog with its path; arrays use their index in the path. */
function walk(value: unknown, path: string[] = []): Array<[string, unknown]> {
  if (typeof value === "string") return [[path.join("."), value]];
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) => walk(child, [...path, key]));
  }
  return [[path.join("."), value]];
}

// ORV-144 row 20. No check reads apps/web/i18n for the owner's copy rules (the design system's
// copy checks scan packages/design-system only), so this test does. A key in one language only
// also fails `pnpm typecheck`, because WebMessages is typeof th.
describe("the web catalog", () => {
  const th = walk(webMessages.th);
  const en = walk(webMessages.en);

  it("has the same key paths in Thai and English", () => {
    expect(th.map(([path]) => path)).toStrictEqual(en.map(([path]) => path));
  });

  it("every catalog string is in Thai and English, without a middot or an em dash", () => {
    for (const [locale, entries] of [
      ["th", th],
      ["en", en],
    ] as const) {
      for (const [path, text] of entries) {
        expect(typeof text, `${locale} ${path}`).toBe("string");
        expect((text as string).trim(), `${locale} ${path}`).not.toBe("");
        expect(text, `${locale} ${path}`).not.toMatch(/[·—]/);
      }
    }
  });

  it("carries the failure lines of orv144-ui", () => {
    expect(webMessages.en.failure).toStrictEqual({
      reference: "Reference: {requestId}",
      network: "Could not reach ORIVILO. Check your connection, then try again.",
    });
    expect(webMessages.th.failure).toStrictEqual({
      reference: "รหัสอ้างอิง: {requestId}",
      network: "ติดต่อ ORIVILO ไม่ได้ ตรวจการเชื่อมต่อแล้วลองอีกครั้ง",
    });
  });

  // ORV-347 (tech notes 10): the account page's words are the design system's `account` group; the
  // app keeps only `wait`, `failure` and `app`, which the sign-in line and the shell still read.
  it("holds no account group: the account copy is the design system's", () => {
    expect(Object.keys(webMessages.th)).not.toContain("account");
    expect(Object.keys(webMessages.en)).not.toContain("account");
    expect(Object.keys(webMessages.th)).toEqual(expect.arrayContaining(["app", "wait", "failure"]));
  });

  // ORV-267 "Strings": the three keys the parent places in this catalog, word for word.
  it("carries the brand report keys of ORV-266 'Strings'", () => {
    expect(webMessages.en.home.openBrandReport).toBe(
      "Paste a website address and see a brand evidence report",
    );
    expect(webMessages.th.home.openBrandReport).toBe(
      "วางที่อยู่เว็บไซต์ แล้วดูรายงานหลักฐานแบรนด์",
    );
    expect(webMessages.en.brandReport).toStrictEqual({
      title: "Brand evidence report, ORIVILO",
      description:
        "Paste a website address and see what its page declares and says, read by rules.",
    });
    expect(webMessages.th.brandReport).toStrictEqual({
      title: "รายงานหลักฐานแบรนด์, ORIVILO",
      description:
        "วางที่อยู่เว็บไซต์ แล้วดูสิ่งที่หน้านั้นประกาศและเขียนไว้ อ่านตามกฎ ยังไม่ใช้ AI",
    });
  });

  // ORV-281 "Strings": the one key the story places in this catalog, word for word.
  it("carries home.openBusiness of ORV-281 'Strings'", () => {
    expect(webMessages.en.home.openBusiness).toBe("Your businesses");
    expect(webMessages.th.home.openBusiness).toBe("ธุรกิจของคุณ");
  });

  // ORV-365 "Bounds": `home` and `app` hold only the keys something reads. Closed lists.
  it.each(["th", "en"] as const)("keeps only the read keys of home and app in %s", (locale) => {
    expect(Object.keys(webMessages[locale].home)).toStrictEqual([
      "headline",
      "tagline",
      "start",
      "openBrandReport",
      "openBusiness",
    ]);
    expect(Object.keys(webMessages[locale].app)).toStrictEqual([
      "title",
      "description",
      "languageSwitch",
      "nav",
      "home",
      "brands",
      "account",
    ]);
  });
});
