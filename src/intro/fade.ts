/** Image of a key seen through a black veil, to make it appear little by little. */
export const BLACK = toDataUri('<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144"><rect width="144" height="144"/></svg>');

function toDataUri(svg: string): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** The text of an SVG image, or null for any other format. */
function svgOf(image: string): string | null {
  if (image.startsWith("<svg")) return image;
  const [, options, data] = /^data:image\/svg\+xml([^,]*),([\s\S]*)$/.exec(image) ?? [];
  if (data === undefined) return null;
  return options!.includes(";base64") ? Buffer.from(data, "base64").toString("utf8") : decodeURIComponent(data);
}

/** @param image data URI or SVG text  @param opacity from 0 (black) to 1 (the image alone) */
export function fadedImage(image: string, opacity: number): string {
  if (opacity >= 1) return image;
  if (opacity <= 0) return BLACK;
  const veil = (box: readonly number[]): string =>
    `<rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" fill="#000000" fill-opacity="${(1 - opacity).toFixed(2)}"/></svg>`;
  const svg = svgOf(image)?.trim();
  const box = svg && /<svg[^>]*\sviewBox="([^"]+)"/.exec(svg)?.[1]?.trim().split(/[\s,]+/).map(Number);
  if (svg?.endsWith("</svg>") && box && box.length === 4 && box.every(Number.isFinite)) {
    return toDataUri(svg.slice(0, -"</svg>".length) + veil(box));
  }
  // Any other image is placed in an SVG, under the same veil.
  return toDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="144" height="144" viewBox="0 0 144 144">` +
      `<image width="144" height="144" xlink:href="${svg ? toDataUri(svg) : image}"/>${veil([0, 0, 144, 144])}`,
  );
}
