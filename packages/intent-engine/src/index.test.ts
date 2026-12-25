import { describe, expect, it } from "vitest";
import * as engine from "./index";

// ORV-339 row 32 (`logo-round-1`): the engine's index keeps the image request inside the engine, so
// the app reaches the model only through `runLogoRound`, which builds its own prompts. This holds
// by the API and not only by a text scan of the app.
describe("no image request in the exports", () => {
  const names = Object.keys(engine);

  it.each(["requestImage", "requestImages", "imageRequestBody", "OPENROUTER_IMAGES_URL"])(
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

// ORV-363: the colour job, its rules and the texts from other nodes.
describe("the color-draft exports", () => {
  it.each([
    "draftColors",
    "readColorAnswer",
    "colorDraftSchema",
    "checkColorDraftAgainst",
    "colorDraftFits",
    "ColorDraftRefused",
    "keptOffers",
    "cautionsOf",
    "brandPaletteOf",
    "linkedTextsSchema",
    "colourCarryOf",
    "coreIdeaNow",
    "colourMoved",
    "colourBasisNow",
    "giveOwnOffered",
    "colorOnSchema",
    "swatchInkOf",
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

// ORV-364: the idea names of a round and the shape of the texts from other nodes.
describe("the logo prompt in the exports", () => {
  it.each(["logoIdeasOf", "linkedTextsSchema"])("exports %s", (name) => {
    expect(Object.keys(engine)).toContain(name);
  });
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

// ORV-376: the brand words job and its claims list, read by the app's door and the recorder.
describe("the verbal-draft exports", () => {
  it.each([
    "draftVerbal",
    "readVerbalAnswer",
    "verbalDraftSchema",
    "checkVerbalDraftAgainst",
    "verbalDraftFits",
    "VerbalDraftRefused",
    "claimsIn",
    "verbalOnSchema",
    "verbalBasisNow",
    "verbalNameNow",
    "verbalMoved",
    "verbalDraftMoved",
    "verbalRowRestsOn",
    "verbalPartsOf",
    "verbalTextsOf",
    "VERBAL_NODES",
    "isVerbalNode",
  ])("exports %s", (name) => {
    expect(Object.keys(engine)).toContain(name);
  });
});

// ORV-370: the mood board's words, job and tone reach the app; a picture only through the round.
describe("the mood board in the exports", () => {
  it.each([
    "LOOK_WORDS",
    "lookWordsOf",
    "moodFrameOf",
    "moodFrameSchema",
    "moodPromptsOf",
    "runMoodRound",
    "moodOutOfDate",
    "moodStandsOf",
    "moodToneOf",
    "paintOneTone",
  ])("exports %s", (name) => {
    expect(Object.keys(engine)).toContain(name);
  });
});
