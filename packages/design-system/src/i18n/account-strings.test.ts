import { describe, expect, it } from "vitest";
import { LOCALES, type Locale } from "./locale";
import { messagesFor } from "./messages/index";

/**
 * The account screen's words (ORV-347 spec "Copy", `account-copy-1`; tech notes 10). The table
 * below is the spec's, word for word, for every key that is not "Removed", with the two stage keys
 * of ORV-350 (`stageCaption`, `stageAlt`); the removed keys stay out of the catalog.
 */
const COPY: Record<string, Record<Locale, string>> = {
  title: { en: "Account, ORIVILO", th: "บัญชี, ORIVILO" },
  heading: { en: "Account and workspace", th: "บัญชีและเวิร์กสเปซ" },
  signInHeading: { en: "Sign in", th: "เข้าสู่ระบบ" },
  brandLine: { en: "Make intent tangible.", th: "Make intent tangible." },
  signInWithGoogle: { en: "Continue with Google", th: "ดำเนินการต่อด้วย Google" },
  signingIn: { en: "Opening Google sign-in", th: "กำลังไปหน้าเข้าสู่ระบบของ Google" },
  problem: { en: "Not done", th: "ทำไม่สำเร็จ" },
  callbackFailed: {
    en: 'Google sign-in did not finish. Press "Continue with Google" to try again.',
    th: 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ กด "ดำเนินการต่อด้วย Google" เพื่อลองอีกครั้ง',
  },
  failed: {
    en: "You cannot sign in right now. Try again.",
    th: "ตอนนี้ยังเข้าสู่ระบบไม่ได้ ลองใหม่อีกครั้ง",
  },
  limitReason: {
    en: "Too many sign-in attempts from this network.",
    th: "มีการเข้าสู่ระบบจากเครือข่ายนี้ถี่เกินไป",
  },
  limitRetry: { en: "Try again in {wait}.", th: "ลองใหม่ได้ในอีก {wait}" },
  stageCaption: {
    en: "Sample work from the ORIVILO brand. Some pictures are made with AI.",
    th: "ตัวอย่างงานของแบรนด์ ORIVILO บางภาพสร้างด้วย AI",
  },
  stageAlt: {
    en: "A board of sample work from the ORIVILO brand, its pieces joined in order; some pictures in it are made with AI.",
    th: "บอร์ดตัวอย่างงานของแบรนด์ ORIVILO ชิ้นงานเชื่อมกันตามลำดับ บางภาพในบอร์ดสร้างด้วย AI",
  },
  notConfigured: {
    en: "Sign-in is not available here yet: Google and the database are not set up.",
    th: "ยังเข้าสู่ระบบในสภาพแวดล้อมนี้ไม่ได้ เพราะยังไม่ได้ตั้งค่า Google และฐานข้อมูล",
  },
  signedInAs: { en: "Signed in as {email}", th: "เข้าสู่ระบบด้วยบัญชี {email}" },
  workspace: { en: "Your workspace: {name}", th: "เวิร์กสเปซของคุณ: {name}" },
  workspaceUnnamed: {
    en: "Your workspace has no name yet.",
    th: "เวิร์กสเปซของคุณยังไม่มีชื่อ",
  },
  openBusinesses: { en: "Go to your businesses", th: "ไปที่ธุรกิจของคุณ" },
  signOut: { en: "Sign out", th: "ออกจากระบบ" },
};

/** The spec's "Removed" keys and the design's own that are not keys (`home`, `startNode`, `intentPort`). */
const NOT_KEYS = [
  "signedOut",
  "access",
  "graphicLabel",
  "graphicAlt",
  "graphicAltAi",
  "home",
  "startNode",
  "intentPort",
];

/** A middot (U+00B7) or an em dash (U+2014), built from code points so this file holds neither. */
const FORBIDDEN = new RegExp(`[${String.fromCharCode(0xb7, 0x2014)}]`);

describe("the account copy group", () => {
  for (const locale of LOCALES) {
    const account: Record<string, string> = messagesFor(locale).account;

    it(`${locale}: holds exactly the keys of the spec's Copy table, closed`, () => {
      expect(Object.keys(account).sort()).toEqual(Object.keys(COPY).sort());
    });

    it(`${locale}: every value is the spec's, word for word`, () => {
      const wrong = Object.entries(COPY)
        .filter(([key, text]) => account[key] !== text[locale])
        .map(([key]) => `${key}: ${account[key]}`);
      expect(wrong).toEqual([]);
    });

    it(`${locale}: holds none of the removed keys`, () => {
      expect(NOT_KEYS.filter((key) => key in account)).toEqual([]);
    });
  }

  it("th: no value keeps the old word for sign-in", () => {
    const old = Object.entries(messagesFor("th").account).filter(([, v]) =>
      v.includes("ลงชื่อเข้าใช้"),
    );
    expect(old).toEqual([]);
  });

  // The ORV-286 case, moved from `apps/web/i18n/messages.test.ts`: the callback line names the
  // button as the button reads, in each language.
  it("callbackFailed names the button as it reads, in each language", () => {
    for (const locale of LOCALES) {
      const { callbackFailed, signInWithGoogle } = messagesFor(locale).account;
      expect(callbackFailed, locale).toContain(`"${signInWithGoogle}"`);
    }
  });

  it("the brand line is English in both catalogs, as the brand book sets it", () => {
    expect(messagesFor("th").account.brandLine).toBe(messagesFor("en").account.brandLine);
  });

  it("no value holds a middot or an em dash", () => {
    for (const locale of LOCALES)
      for (const [key, value] of Object.entries(messagesFor(locale).account))
        expect(value, `${locale}.${key}`).not.toMatch(FORBIDDEN);
  });
});
