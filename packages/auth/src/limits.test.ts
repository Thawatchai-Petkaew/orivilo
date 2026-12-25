import { describe, expect, it } from "vitest";
import { assertNested, LIMITS } from "./rate-limit.ts";

// The numbers decided at G1 (spec ORV-112 v1.3). A change is a spec bump, so it is a test change.
describe("LIMITS", () => {
  it("sign-in is 10 per 10 minutes", () => {
    expect(LIMITS["sign-in"].windows).toEqual([{ seconds: 600, max: 10 }]);
  });
  it("ai-read is 50 per Bangkok day and 10 per hour", () => {
    expect(LIMITS["ai-read"].windows).toEqual([
      { seconds: 86_400, max: 50, offsetSeconds: 25_200 },
      { seconds: 3_600, max: 10 },
    ]);
  });
  // page-read-limit-1: the numbers of ai-read, because one call can make dozens of outbound requests.
  it("page-read-limit-1: page-read is 50 per Bangkok day and 10 per hour", () => {
    expect(LIMITS["page-read"].windows).toEqual([
      { seconds: 86_400, max: 50, offsetSeconds: 25_200 },
      { seconds: 3_600, max: 10 },
    ]);
  });
  // logo-limit-1 (ORV-339 row 16): 5 rounds a Bangkok day and 2 an hour, one unit a round.
  it("logo-limit-1: logo-image is 5 per Bangkok day and 2 per hour", () => {
    expect(LIMITS["logo-image"].windows).toEqual([
      { seconds: 86_400, max: 5, offsetSeconds: 25_200 },
      { seconds: 3_600, max: 2 },
    ]);
  });
  // logo-limit-1 (ORV-341 row 35): 600 reads an hour and 120 per 10 minutes, per person.
  it("logo-limit-1: logo-draft-read is 600 per hour and 120 per 10 minutes", () => {
    expect(LIMITS["logo-draft-read"].windows).toEqual([
      { seconds: 3_600, max: 600 },
      { seconds: 600, max: 120 },
    ]);
    expect(() => assertNested(LIMITS["logo-draft-read"])).not.toThrow();
  });
  // ORV-369 tech notes section 7: 10 questions in 10 minutes, 30 an hour and 100 a Bangkok day.
  it("chat is 100 per Bangkok day, 30 per hour and 10 per 10 minutes", () => {
    expect(LIMITS.chat.windows).toEqual([
      { seconds: 86_400, max: 100, offsetSeconds: 25_200 },
      { seconds: 3_600, max: 30 },
      { seconds: 600, max: 10 },
    ]);
    expect(() => assertNested(LIMITS.chat)).not.toThrow();
  });
  it("write is 60 per 10 minutes", () => {
    expect(LIMITS.write.windows).toEqual([{ seconds: 600, max: 60 }]);
  });
  // ORV-382 tech notes section 3: arranging by hand, at most one save every 2 seconds.
  it("board-save is 300 per 10 minutes", () => {
    expect(LIMITS["board-save"].windows).toEqual([{ seconds: 600, max: 300 }]);
  });
  // ORV-383 tech notes section 4: 40 pictures an hour and 100 a Bangkok day.
  it("board-upload is 100 per Bangkok day and 40 per hour", () => {
    expect(LIMITS["board-upload"].windows).toEqual([
      { seconds: 86_400, max: 100, offsetSeconds: 25_200 },
      { seconds: 3_600, max: 40 },
    ]);
  });
  it("board-picture-read is 1,200 per hour and 300 per 10 minutes", () => {
    expect(LIMITS["board-picture-read"].windows).toEqual([
      { seconds: 3_600, max: 1_200 },
      { seconds: 600, max: 300 },
    ]);
  });
  it("import is 10 per hour", () => {
    expect(LIMITS.import.windows).toEqual([{ seconds: 3_600, max: 10 }]);
  });
  it("signed-out is 30 per 10 minutes", () => {
    expect(LIMITS["signed-out"].windows).toEqual([{ seconds: 600, max: 30 }]);
  });
  it("every limit nests its windows and names itself", () => {
    for (const [name, limit] of Object.entries(LIMITS)) {
      expect(limit.name).toBe(name);
      expect(() => assertNested(limit)).not.toThrow();
    }
  });
});
