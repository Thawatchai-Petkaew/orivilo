// MOCK images for the stories of the image control (ORV-338, `image-local-1`). Each is a small PNG
// painted by code in the browser at run time: flat bands of colour, no photograph, no third party's
// picture, nothing fetched and nothing stored. They stand for an app icon; no brand's real icon is
// meant. A story picks one through the control, exactly as a person picks a file.

/** One band of a fixture: its colour and its width in pixels (the image is as tall as it is wide). */
type Band = { hex: string; width: number };

/** A PNG `File` of vertical bands, painted on a canvas and encoded by the browser. */
async function bandsPng(name: string, bands: readonly Band[]): Promise<File> {
  const size = bands.reduce((sum, band) => sum + band.width, 0);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("no 2d context for a fixture");
  let x = 0;
  for (const band of bands) {
    context.fillStyle = band.hex;
    context.fillRect(x, 0, band.width, size);
    x += band.width;
  }
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (blob === null) throw new Error("a fixture did not encode");
  return new File([blob], name, { type: "image/png" });
}

/**
 * The 512 by 512 fixture of rows 25, 26 and 28: the family shares of W1's Canva row, cyan 53 percent,
 * violet 22, blue 16, and a paper area of 9 for the rest. Band widths are multiples of 16, so the
 * edges fall on whole pixels of the 128 pixel raster.
 */
export const ICON_FIXTURE = {
  name: "app-icon.png",
  size: 512,
  bands: [
    { hex: "#00C8E0", width: 272 },
    { hex: "#7B3FD9", width: 112 },
    { hex: "#1F5FE0", width: 80 },
    { hex: "#F4F4F4", width: 48 },
  ],
} as const;

export const iconFixture = () => bandsPng(ICON_FIXTURE.name, ICON_FIXTURE.bands);

/**
 * The fixture of row 29: red, orange, lime, cyan and violet, about a fifth each (104, 100, 104, 100
 * and 104 of 512 pixels), and no near-black or near-white area, so no family reaches a quarter and
 * there is no ink or paper to fall back on.
 */
export const FIVE_FAMILIES_FIXTURE = {
  name: "five-families.png",
  bands: [
    { hex: "#E02020", width: 104 },
    { hex: "#FF7A00", width: 100 },
    { hex: "#9FD400", width: 104 },
    { hex: "#00BCD4", width: 100 },
    { hex: "#7B3FD9", width: 104 },
  ],
} as const;

export const fiveFamiliesFixture = () =>
  bandsPng(FIVE_FAMILIES_FIXTURE.name, FIVE_FAMILIES_FIXTURE.bands);

/** The three files of row 27, none of which becomes a colour. */
export const REFUSED_FIXTURES = {
  /** An SVG: the type the control does not accept. */
  svg: () =>
    new File(['<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>'], "logo.svg", {
      type: "image/svg+xml",
    }),
  /** A PNG one byte over the 4,000,000 the control allows; the bytes are zeros, never decoded. */
  large: () => new File([new Uint8Array(4_000_001)], "large.png", { type: "image/png" }),
  /** Text under an image name and type: the control takes it, the browser cannot decode it. */
  text: () => new File(["this is not an image"], "icon.png", { type: "image/png" }),
} as const;
