import { crc32, deflateSync, inflateSync } from "node:zlib";

/** A little more than the size of the emblem on the Infobar, in pixels. */
const SIZE = 160;
const MAX_PIXELS = 4096 * 4096;
const PREFIX = "data:image/png;base64,";
/** Bytes per pixel for each color type of a PNG. */
const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

const done = new Map<string, string>();

/**
 * The same emblem in small, light enough to be sent at each frame of an animation. Made once for each emblem.
 * @returns the image itself when it is small already, or in a format that is not read here
 */
export function lightEmblem(dataUri: string): string {
  let light = done.get(dataUri);
  if (light === undefined) {
    try {
      light = (dataUri.startsWith(PREFIX) && reduce(Buffer.from(dataUri.slice(PREFIX.length), "base64"))) || dataUri;
    } catch {
      // An image that the app may still be able to draw.
      light = dataUri;
    }
    done.set(dataUri, light);
  }
  return light;
}

function reduce(png: Buffer): string | null {
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const [depth, type, , , interlaced] = png.subarray(24, 29);
  const channels = CHANNELS[type!];
  if (depth !== 8 || interlaced || !channels || width * height > MAX_PIXELS || Math.max(width, height) <= SIZE) return null;

  const data: Buffer[] = [];
  let palette: Buffer | undefined;
  let alphas: Buffer | undefined;
  for (let at = 8; at + 12 <= png.length; at += 12 + png.readUInt32BE(at)) {
    const name = png.toString("latin1", at + 4, at + 8);
    const content = png.subarray(at + 8, at + 8 + png.readUInt32BE(at));
    if (name === "IDAT") data.push(content);
    if (name === "PLTE") palette = content;
    // Elsewhere than in a palette, this chunk names one transparent color: rare, left to the app.
    if (name === "tRNS") alphas = content;
  }
  if (type === 3 ? !palette : alphas) return null;

  const stride = width * channels;
  const pixels = unfilter(inflateSync(Buffer.concat(data)), stride, height, channels);
  const ratio = SIZE / Math.max(width, height);
  const [toWidth, toHeight] = [Math.max(1, Math.round(width * ratio)), Math.max(1, Math.round(height * ratio))];
  // Sums of each small pixel. Colors count according to their opacity, so that the edges stay clean.
  const sums = new Float64Array(toWidth * toHeight * 5);
  for (let y = 0; y < height; y++) {
    const row = Math.floor((y * toHeight) / height) * toWidth;
    for (let x = 0; x < width; x++) {
      const from = y * stride + x * channels;
      const to = (row + Math.floor((x * toWidth) / width)) * 5;
      const value = pixels[from]!;
      const color = type === 3 ? palette! : pixels;
      const first = type === 3 ? value * 3 : from;
      const gray = channels <= 2 && type !== 3;
      const alpha = type === 3 ? (alphas?.[value] ?? 255) : type! >= 4 ? pixels[from + channels - 1]! : 255;
      for (let i = 0; i < 3; i++) sums[to + i]! += (gray ? value : color[first + i]!) * alpha;
      sums[to + 3]! += alpha;
      sums[to + 4]!++;
    }
  }
  const line = toWidth * 4 + 1;
  const small = Buffer.alloc(line * toHeight);
  for (let i = 0; i < toWidth * toHeight; i++) {
    const alpha = sums[i * 5 + 3]!;
    const to = Math.floor(i / toWidth) * line + 1 + (i % toWidth) * 4;
    for (let c = 0; c < 3; c++) small[to + c] = alpha ? Math.round(sums[i * 5 + c]! / alpha) : 0;
    small[to + 3] = Math.round(alpha / sums[i * 5 + 4]!);
  }
  // Each line keeps its difference with the one above: easier to compress.
  for (let at = small.length - 1; at >= 0; at--) {
    if (at % line === 0) small[at] = 2;
    else if (at >= line) small[at] = small[at]! - small[at - line]!;
  }

  const header = Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 8, 6, 0, 0, 0]);
  header.writeUInt32BE(toWidth, 0);
  header.writeUInt32BE(toHeight, 4);
  const file = [png.subarray(0, 8), chunk("IHDR", header), chunk("IDAT", deflateSync(small, { level: 9 })), chunk("IEND", Buffer.alloc(0))];
  return PREFIX + Buffer.concat(file).toString("base64");
}

/** Each line of a PNG starts with the way it was predicted from its neighbours. */
function unfilter(raw: Buffer, stride: number, height: number, channels: number): Buffer {
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const at = y * stride + x;
      const left = x >= channels ? pixels[at - channels]! : 0;
      const up = y > 0 ? pixels[at - stride]! : 0;
      const corner = x >= channels && y > 0 ? pixels[at - stride - channels]! : 0;
      let predicted = 0;
      if (filter === 1) predicted = left;
      else if (filter === 2) predicted = up;
      else if (filter === 3) predicted = (left + up) >> 1;
      else if (filter === 4) {
        const [a, b, c] = [Math.abs(up - corner), Math.abs(left - corner), Math.abs(left + up - 2 * corner)];
        predicted = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      pixels[at] = raw[y * (stride + 1) + 1 + x]! + predicted;
    }
  }
  return pixels;
}

function chunk(name: string, content: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(name, "latin1"), content]);
  const file = Buffer.alloc(body.length + 8);
  file.writeUInt32BE(content.length, 0);
  body.copy(file, 4);
  file.writeUInt32BE(crc32(body), body.length + 4);
  return file;
}
