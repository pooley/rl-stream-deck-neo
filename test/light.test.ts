import assert from "node:assert/strict";
import { test } from "node:test";
import { crc32, deflateSync, inflateSync } from "node:zlib";
import { lightEmblem } from "../src/emblems/light.ts";

const PREFIX = "data:image/png;base64,";
const chunk = (name: string, content: Buffer): Buffer => {
  const body = Buffer.concat([Buffer.from(name), content]);
  const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
  size.writeUInt32BE(content.length);
  sum.writeUInt32BE(crc32(body));
  return Buffer.concat([size, body, sum]);
};
/** 320 × 320, left half red, right half transparent. Each line uses another of the five filters. */
function picture(type: 3 | 6): string {
  const [size, channels] = [320, type === 6 ? 4 : 1];
  const pixel = (x: number): number[] => (type === 6 ? (x < 160 ? [255, 0, 0, 255] : [0, 255, 0, 0]) : [x < 160 ? 0 : 1]);
  const row = Array.from({ length: size }, (_, x) => pixel(x)).flat();
  const lines = Array.from({ length: size }, (_, y) => {
    const filter = y % 5;
    return [filter, ...row.map((value, i) => {
      const left = i >= channels ? row[i - channels]! : 0;
      const up = y > 0 ? value : 0;
      const corner = y > 0 ? left : 0;
      const [a, b, c] = [Math.abs(up - corner), Math.abs(left - corner), Math.abs(left + up - 2 * corner)];
      const paeth = a <= b && a <= c ? left : b <= c ? up : corner;
      return (value - [0, left, up, (left + up) >> 1, paeth][filter]!) & 255;
    })];
  }).flat();
  const header = Buffer.from([0, 0, 1, 64, 0, 0, 1, 64, 8, type, 0, 0, 0]);
  const palette = type === 3 ? [chunk("PLTE", Buffer.from([255, 0, 0, 0, 255, 0])), chunk("tRNS", Buffer.from([255, 0]))] : [];
  const file = [Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), chunk("IHDR", header), ...palette, chunk("IDAT", deflateSync(Buffer.from(lines))), chunk("IEND", Buffer.alloc(0))];
  return PREFIX + Buffer.concat(file).toString("base64");
}

for (const type of [3, 6] as const) {
  test(`makes an emblem small, colors and transparency included (type ${type})`, () => {
    const png = Buffer.from(lightEmblem(picture(type)).slice(PREFIX.length), "base64");
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [160, 160]);
    // First line: no line above, so its values are the pixels.
    const line = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33))).subarray(1, 641);
    assert.deepEqual([...line.subarray(79 * 4, 81 * 4)], [255, 0, 0, 255, 0, 0, 0, 0]);
  });
}

test("leaves alone what it cannot read", () => {
  for (const image of [`${PREFIX}AA==`, "data:image/svg+xml;base64,PHN2Zy8+", "data:image/jpeg;base64,/9j/"]) assert.equal(lightEmblem(image), image);
});
