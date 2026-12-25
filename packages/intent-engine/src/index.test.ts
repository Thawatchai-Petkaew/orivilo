import { describe, expect, it } from "vitest";
import * as engine from "./index";

// ORV-339 row 32 (`logo-round-1`): the engine's index keeps the image request inside the engine, so
// the app reaches the model only through `runLogoRound`, which builds its own prompts. This holds
// by the API and not only by a text scan of the app.
describe("no image request in the exports", () => {
  const names = Object.keys(engine);

  it.each(["requestImage", "imageRequestBody", "OPENROUTER_IMAGES_URL"])(
    "does not export %s",
    (name) => {
      expect(names).not.toContain(name);
    },
  );

  it.each([
    "runLogoRound",
    "logoPromptsOf",
    "mediaTypeOf",
    "checkImageAnswer",
    "decodeBase64Strict",
    "IMAGE_BODY_MAX_BYTES",
    "IMAGE_MAX_BYTES",
  ])("still exports %s", (name) => {
    expect(names).toContain(name);
  });
});

// ORV-369: the app's chat route and its browser client read these through the engine's index.
describe("the chat exports", () => {
  it.each([
    "chatBoardOf",
    "chatRequestOf",
    "chatEvents",
    "chatChangesOf",
    "chatInputSchema",
    "chatEventSchema",
    "CHAT_NODE_IDS",
    "CHAT_MODEL",
    "CHAT_MAX_TOKENS",
    "CHAT_TIMEOUT_MS",
  ])("exports %s", (name) => {
    expect(Object.keys(engine)).toContain(name);
  });
});

// ORV-362: the app's door calls the job through the engine's index.
describe("the brand-draft exports", () => {
  it.each(["draftBrand", "brandDraftSchema", "checkBrandDraftAgainst", "BrandDraftRefused"])(
    "exports %s",
    (name) => {
      expect(Object.keys(engine)).toContain(name);
    },
  );
});

// ORV-368 (`run-steps-1`): the app reads the run through the index.
describe("the run in the exports", () => {
  it.each([
    "RUN_STEPS",
    "runStepStateOf",
    "runViewOf",
    "runEstimate",
    "draftValuesOf",
    "standingsOf",
    "carriedLogoOf",
    "colourCarryOf",
    "stepOffered",
    "runStepHeld",
    "brandDraftRestsOn",
  ])("exports %s", (name) => {
    expect(Object.keys(engine)).toContain(name);
  });
});

// ORV-388: the app's doors and its page ask the same rules of what the chat can change.
describe("the change exports", () => {
  it.each([
    "CHANGE_NODES",
    "CHANGE_TEXT_NODES",
    "CHANGE_ESTIMATE",
    "changeInputSchema",
    "changeValueSchema",
    "changeValueOf",
    "changeKindOf",
    "pictureHoldOf",
    "pictureWishOf",
    "shownOf",
    "boardDiff",
    "previewOf",
    "draftChange",
    "storedChangeSchema",
    "NodeChangeRefused",
    "CHANGE_MAX_TOKENS",
  ])("exports %s", (name) => {
    expect(Object.keys(engine)).toContain(name);
  });
});
