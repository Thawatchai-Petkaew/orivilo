import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const guidebook = await import("./not-found");
const app = await import("../../../not-found");

// ORV-379 design section 21, 4: the guidebook follows the device and keeps the shell's header.
describe("the guidebook's not-found page", () => {
  it("is the app's 404 as it is, with no header and no viewport of its own", () => {
    expect(Object.keys(guidebook)).toEqual(["default"]);
    expect(guidebook.default).toBe(app.default);
  });
});
