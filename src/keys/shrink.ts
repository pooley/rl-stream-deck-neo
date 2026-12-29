/** What the time already gone leaves behind the color. */
const GONE_BACKGROUND = "#000000";
const GONE_INK = "#E4E4EA";

const COLOR = /^#(?:[\da-f]{3}|[\da-f]{6})$/i;
/** Colors written elsewhere than in `fill` and `stroke`, or shapes placed elsewhere than where they are written. */
const UNSUPPORTED = /<(?:style|defs|use|image|linearGradient|radialGradient|clipPath|mask|svg)\b|\s(?:style|class)=|url\(/;

/** From the units of an element to those of the image, horizontally: x × scale + shift. */
interface Space { scale: number; shift: number }
interface Paints { fill: string; stroke: string }

/**
 * An icon on a plain background whose color shrinks to the left: on the right of the limit, the background is black and the
 * icon light. Made of gradients only, because the Stream Deck app may ignore clipPath and nested images.
 *
 * @param left from 1, everything is still there, to 0
 * @returns null when the image is not a flat icon: SVG, first shape = background, then colors in `fill` and `stroke`,
 * moved and resized at most
 */
export function shrinkBackground(svg: string, left: number): string | null {
  const parts = /^([^]*?<svg[^>]*>)\s*<rect([^>]*)\/>([^]*)<\/svg>$/.exec(svg);
  const box = /\sviewBox="([^"]+)"/.exec(parts?.[1] ?? "")?.[1]?.trim().split(/[\s,]+/).map(Number);
  if (!parts || !box || UNSUPPORTED.test(parts[3]!)) return null;
  const [x, y, width, height] = box as [number, number, number, number];
  const rect = parts[2]!;
  const color = attribute(rect, "fill");
  const covers = Number(attribute(rect, "width")) === width && Number(attribute(rect, "height")) === height &&
    Number(attribute(rect, "x") ?? 0) === x && Number(attribute(rect, "y") ?? 0) === y;
  if (!covers || !color || !COLOR.test(color) || attribute(rect, "transform")) return null;

  const limit = x + width * Math.min(1, Math.max(0, left));
  const gradients = new Map<string, string>();
  /** A gradient is read in the units of the element that wears it: the limit is converted into them. */
  const paint = (ink: string, { scale, shift }: Space): string => {
    if (!COLOR.test(ink)) return ink;
    const at = (limit - shift) / scale;
    const key = `${ink} ${at}`;
    const id = `ink${[...gradients.keys(), key].indexOf(key)}`;
    gradients.set(
      key,
      `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${at - 0.01}" y1="0" x2="${at}" y2="0">` +
        `<stop offset="0" stop-color="${ink}"/><stop offset="1" stop-color="${GONE_INK}"/></linearGradient>`,
    );
    return `url(#${id})`;
  };

  const root: Space & Paints = { scale: 1, shift: 0, fill: "#000000", stroke: "none" };
  const stack = [root];
  let supported = true;
  const icon = parts[3]!.replace(/<(\/?)([\w:]+)([^>]*?)(\/?)>/g, (tag, closing: string, name: string, attributes: string, single: string) => {
    if (closing) {
      stack.pop();
      return tag;
    }
    const parent = stack.at(-1) ?? root;
    const transform = attribute(attributes, "transform");
    const space = transform === undefined ? parent : inside(parent, transform);
    if (!space) {
      supported = false;
      return tag;
    }
    const paints = { fill: attribute(attributes, "fill") ?? parent.fill, stroke: attribute(attributes, "stroke") ?? parent.stroke };
    if (!single) stack.push({ scale: space.scale, shift: space.shift, ...paints });
    if (![paints.fill, paints.stroke].every((ink) => ink === "none" || COLOR.test(ink))) supported = false;
    let rest = attributes;
    for (const key of ["fill", "stroke"] as const) {
      const own = attribute(attributes, key) !== undefined;
      // An inherited gradient would be read in the units of this element: a moved element needs its own.
      if (!own && transform === undefined) continue;
      if (own) rest = rest.replace(new RegExp(`\\s${key}="[^"]*"`), "");
      rest += ` ${key}="${paint(paints[key], space)}"`;
    }
    return `<${name}${rest}${single}>`;
  });
  if (!supported) return null;

  const base = paint(root.fill, root);
  const area = `x="${x}" y="${y}" height="${height}"`;
  return (
    `${parts[1]}<defs>${[...gradients.values()].join("")}</defs>` +
    `<rect ${area} width="${width}" fill="${GONE_BACKGROUND}"/><rect ${area} width="${limit - x}" fill="${color}"/>` +
    `<g fill="${base}">${icon}</g></svg>`
  );
}

function attribute(attributes: string, name: string): string | undefined {
  return new RegExp(`\\s${name}="([^"]*)"`).exec(attributes)?.[1];
}

/** Only moves and sizes: a turned icon would need a turned limit. */
function inside(parent: Space, transform: string): Space | null {
  let { scale, shift } = parent;
  const rest = transform.replace(/(translate|scale)\(\s*(-?[\d.]+)[^)]*\)/g, (_, kind: string, value: string) => {
    if (kind === "translate") shift += scale * Number(value);
    else scale *= Number(value);
    return "";
  });
  return rest.trim() || !(scale > 0) ? null : { scale, shift };
}
