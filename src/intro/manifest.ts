import { existsSync, readFileSync } from "node:fs";

/** Stream Deck starts the plugin in its own folder. */
const FORMATS = { ".svg": "image/svg+xml", ".png": "image/png", ".gif": "image/gif" };

interface Manifest {
  Actions: { UUID: string; States: { Image: string }[] }[];
}

const cache = new Map<string, (string | undefined)[]>();

/** Images of the manifest for each state of an action, as data URIs. */
export function defaultImages(uuid: string): (string | undefined)[] {
  let images = cache.get(uuid);
  if (!images) {
    const manifest = JSON.parse(readFileSync("manifest.json", "utf8")) as Manifest;
    images = (manifest.Actions.find(({ UUID }) => UUID === uuid)?.States ?? []).map(({ Image }) => {
      for (const [extension, mime] of Object.entries(FORMATS)) {
        const file = Image + extension;
        if (existsSync(file)) return `data:${mime};base64,${readFileSync(file).toString("base64")}`;
      }
      return undefined;
    });
    cache.set(uuid, images);
  }
  return images;
}
