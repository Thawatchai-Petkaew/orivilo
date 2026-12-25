import { describe, expect, it } from "vitest";
import { websiteLineOf } from "./website-line";

// ORV-371 design section 5, `website-line-1`.
describe("website-line-1", () => {
  it.each([
    ["https://www.mokchao.example/", "mokchao.example"],
    ["http://kaopodee.example", "kaopodee.example"],
    ["nightdesk.example/books", "nightdesk.example/books"],
    ["https://shop.example/books/?ref=a#top", "shop.example/books"],
  ])("writes %s as people do", (site, line) => {
    expect(websiteLineOf(site)).toBe(line);
  });

  it("keeps a path of 20 letters, its slash included, and drops a longer one", () => {
    expect(websiteLineOf(`https://a.example/${"x".repeat(19)}`)).toBe(
      `a.example/${"x".repeat(19)}`,
    );
    expect(websiteLineOf(`https://a.example/${"x".repeat(20)}`)).toBe("a.example");
  });

  it("writes Thai letters as Thai, in the host and in the path", () => {
    expect(websiteLineOf("https://ร้านชา.ไทย/เมนู")).toBe("ร้านชา.ไทย/เมนู");
    expect(websiteLineOf(new URL("https://www.หมอกเช้า.ไทย").href)).toBe("หมอกเช้า.ไทย");
    expect(websiteLineOf("https://münchen.example")).toBe("münchen.example");
  });

  it.each([
    "facebook.com",
    "www.instagram.com",
    "tiktok.com",
    "line.me",
    "lin.ee",
    "shopee.co.th",
    "lazada.co.th",
    "linktr.ee",
    "m.facebook.com",
  ])("on %s names the shop's path or says nothing", (host) => {
    expect(websiteLineOf(`https://${host}`)).toBeNull();
    expect(websiteLineOf(`https://${host}/`)).toBeNull();
    expect(websiteLineOf(`https://${host}/${"x".repeat(20)}`)).toBeNull();
    expect(websiteLineOf(`https://${host}/mokchao`)).toBe(`${host.replace(/^www\./, "")}/mokchao`);
  });

  it("takes no shop whose name only looks like a platform", () => {
    expect(websiteLineOf("https://line.example")).toBe("line.example");
    expect(websiteLineOf("https://myfacebook.com")).toBe("myfacebook.com");
  });

  it("says nothing with no website, or with text that is none", () => {
    expect(websiteLineOf(null)).toBeNull();
    expect(websiteLineOf("  ")).toBeNull();
    expect(websiteLineOf("ftp://a.example")).toBeNull();
    expect(websiteLineOf("https://user:pass@a.example")).toBeNull();
  });
});
