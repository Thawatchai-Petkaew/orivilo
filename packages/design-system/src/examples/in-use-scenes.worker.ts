import { paintScene, type SceneAsk, type SceneShades } from "./in-use-paint";

/**
 * Paints one blank scene off the page's thread (ORV-371 design section 8). It answers with the
 * picture and its shades, or with nothing when the file cannot be read or painted.
 */
export type SceneAnswer = { picture: Blob; shades: SceneShades } | null;

/** A file that never comes must not hold the scenes behind it. */
const READ_MS = 20_000;
/** Lower, and three black pixels beside the strap of a badge turn violet. */
const QUALITY = 0.96;

async function painted(ask: SceneAsk): Promise<SceneAnswer> {
  const file = await fetch(ask.src, { signal: AbortSignal.timeout(READ_MS) });
  if (!file.ok) return null;
  const bitmap = await createImageBitmap(await file.blob());
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (context === null) return null;
  context.drawImage(bitmap, 0, 0);
  const image = { w: bitmap.width, h: bitmap.height };
  bitmap.close();
  const { data } = context.getImageData(0, 0, image.w, image.h);
  const { rgba, shades } = paintScene(data, image, ask);
  context.putImageData(new ImageData(rgba, image.w, image.h), 0, 0);
  const picture = await canvas.convertToBlob({ type: "image/jpeg", quality: QUALITY });
  return { picture, shades };
}

const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<SceneAsk>) => void) | null;
  postMessage: (answer: SceneAnswer) => void;
};
scope.onmessage = ({ data }) => {
  void painted(data)
    .catch((): SceneAnswer => null)
    .then((answer) => scope.postMessage(answer));
};
