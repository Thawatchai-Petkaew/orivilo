import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { STORE_TIMEOUT_MS } from "@orivilo/auth";
import {
  LOGO_ROUND_ABORT_MS,
  MOOD_ROUND_ABORT_MS,
  RUN_CLAIM_LIVE_MS,
} from "@orivilo/intent-engine";
import { STORAGE_TIMEOUT_MS } from "../../server/logo-storage";

vi.mock("server-only", () => ({}));

// ORV-364 tech notes section 8 (W-T2 of ORV-339; security SEC-1, review R1-3): the longest a round
// of logo pictures can take must fit the time the board page gives its actions. The limiter and the
// spend cap are cut off at `STORE_TIMEOUT_MS` by code. The project read, the claim, the claim's end,
// the save and the usage rows are not: each is allowed the same 2 s here.
const page = readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), "[projectId]/page.tsx"),
  "utf8",
);
const maxDurationMs = 1000 * Number(/^export const maxDuration = (\d+);$/m.exec(page)?.[1]);

// A press on Draw: the limiter, the cap and the project read; the four requests under one deadline;
// the four writes at once; the save and the usage rows.
const door = 3 * STORE_TIMEOUT_MS + LOGO_ROUND_ABORT_MS + STORAGE_TIMEOUT_MS + 2 * STORE_TIMEOUT_MS;
// A step the run starts works in `after()` of `runStep`, inside the same time: the step's own
// limiter, project read and claim before the door, and the claim's end after it.
const runStep = 4 * STORE_TIMEOUT_MS + door;

describe("the time a round of logo pictures has", () => {
  it("works out to 87.466 s at the door and 95.466 s when the run starts it", () => {
    expect([door, runStep]).toEqual([87_466, 95_466]);
  });

  it("fits the board page's maxDuration", () => {
    expect(runStep).toBeLessThanOrEqual(maxDurationMs);
  });

  it("ends before a claim of the run is taken as dead", () => {
    expect(maxDurationMs).toBeLessThan(RUN_CLAIM_LIVE_MS);
  });
});

// ORV-370 tech notes section 7: a press of mood pictures takes the same steps, with its own
// deadline, measured by `mood-eval-1`. The requests run at once, so one or three take as long.
const moodDoor =
  3 * STORE_TIMEOUT_MS + MOOD_ROUND_ABORT_MS + STORAGE_TIMEOUT_MS + 2 * STORE_TIMEOUT_MS;
const moodRunStep = 4 * STORE_TIMEOUT_MS + moodDoor;

describe("the time a press of mood pictures has", () => {
  it("works out to 96.2 s at the door and 104.2 s when the run starts it", () => {
    expect([MOOD_ROUND_ABORT_MS, moodDoor, moodRunStep]).toEqual([76_200, 96_200, 104_200]);
  });

  it("fits the board page's maxDuration", () => {
    expect(moodRunStep).toBeLessThanOrEqual(maxDurationMs);
  });
});
