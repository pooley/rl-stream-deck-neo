/**
 * Builds dist/rl-neo-example.streamDeckProfile: the Infobar, a page of stream keys and a page of sounds, to adapt.
 * It uses the icons shipped with the plugin, by paths relative to its folder: the profile works on any computer.
 * Same format as the profiles exported by Stream Deck 8.0: a ZIP of JSON files.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { crc32 } from "node:zlib";

const NEO = "20GBJ9901";
const COLUMNS = 4;
const manifest = JSON.parse(readFileSync(new URL("../com.pooley.rl-stream-deck-neo.sdPlugin/manifest.json", import.meta.url), "utf8"));
const PLUGIN = { Name: manifest.Name, UUID: manifest.UUID, Version: manifest.Version };

interface Key {
  action: "button" | "microphone" | "sfx" | "mmr";
  name: string;
  settings: Record<string, string>;
}

const icons = (path: string) => ({ offImage: `icons/labeled/${path}-off.svg`, onImage: `icons/labeled/${path}-on.svg` });

/** The address is only an example: see docs/profile.md. */
const scene = (id: string): Key => ({
  action: "button",
  name: "Request Button",
  settings: {
    url: "http://127.0.0.1:3000/scene",
    method: "POST",
    body: JSON.stringify({ scene: id }),
    statusUrl: "http://127.0.0.1:3000/scene",
    statusField: `scenes.${id}`,
    ...icons(`scenes/${id}`),
  },
});

const clip: Key = {
  action: "button",
  name: "Request Button",
  settings: { url: "http://127.0.0.1:3000/clip", method: "POST", ...icons("stream/clip") },
};

/** No address: the key shows NO MIC until there is one. */
const microphone: Key = { action: "microphone", name: "Microphone", settings: {} };

/** No folder: the key asks for one when pressed. */
const sound = (id: string): Key => ({ action: "sfx", name: "SFX", settings: icons(`sounds/${id}`) });

const infobar: Key = { action: "mmr", name: "MMR", settings: {} };

export const PAGES = [
  {
    name: "Stream",
    keys: [
      scene("pre-intro"), scene("starting-soon"), scene("live"), scene("brb"),
      scene("outro"), scene("empty"), clip, microphone,
    ],
  },
  {
    name: "Sounds",
    keys: [
      sound("open-net"), sound("fail"), sound("cheer"), sound("lucky"),
      sound("demo"), sound("smash"), sound("shame"), sound("shush"),
    ],
  },
];

/** Always the same for the same seed: building again only changes what changed. */
function uuid(seed: string): string {
  const h = createHash("sha1").update(`rl-neo-example/${seed}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Path in the archive, and content. */
export function profileFiles(): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  const json = (path: string, value: object) => files.set(path, Buffer.from(JSON.stringify(value)));
  const root = `Profiles/${uuid("profile").toUpperCase()}.sdProfile`;

  const action = (key: Key, id: string) => ({
    ActionID: uuid(id),
    LinkedTitle: true,
    Name: key.name,
    Plugin: PLUGIN,
    Resources: null,
    Settings: key.settings,
    State: 0,
    UUID: `${PLUGIN.UUID}.${key.action}`,
    States: Array.from({ length: key.action === "mmr" ? 1 : 2 }, () => ({ ShowTitle: false })),
  });

  const ids = PAGES.map(({ name }) => uuid(name));
  PAGES.forEach(({ name, keys }, page) => {
    const id = ids[page]!;
    json(`${root}/Profiles/${id.toUpperCase()}/manifest.json`, {
      Controllers: [
        {
          Type: "Keypad",
          Actions: Object.fromEntries(
            keys.map((key, i) => {
              const place = `${i % COLUMNS},${Math.floor(i / COLUMNS)}`;
              return [place, action(key, `${id}/${place}`)];
            }),
          ),
        },
        { Type: "Neo", Actions: { "1,0": action(infobar, `${id}/infobar`) } },
      ],
      Icon: "",
      Name: name,
    });
  });
  json(`${root}/Profiles/${uuid("default").toUpperCase()}/manifest.json`, {
    Controllers: [{ Type: "Keypad", Actions: null }, { Type: "Neo", Actions: null }],
    Icon: "",
    Name: "",
  });
  json(`${root}/manifest.json`, {
    Device: { Model: NEO, UUID: "" },
    Name: "RL Neo example",
    Pages: { Current: ids[0], Default: uuid("default"), Pages: ids },
    Version: "3.0",
  });
  json("Resources/manifest.json", { resources: null });
  json("package.json", {
    AppVersion: "8.0.0.24582",
    DeviceModel: NEO,
    DeviceSettings: null,
    FormatVersion: 1,
    OSType: "Windows",
    OSVersion: "10.0.26100",
    RequiredPlugins: [PLUGIN.UUID],
  });
  return files;
}

/** A ZIP without compression: a few kilobytes are not worth a dependency. */
function zip(files: Map<string, Buffer>): Buffer {
  const parts: Buffer[] = [];
  const index: Buffer[] = [];
  let offset = 0;
  for (const [path, content] of files) {
    const name = Buffer.from(path);
    // Version, options, method, time, date (1980-01-01), CRC, sizes, lengths.
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0);
    common.writeUInt16LE(0x21, 8);
    common.writeUInt32LE(crc32(content), 10);
    common.writeUInt32LE(content.length, 14);
    common.writeUInt32LE(content.length, 18);
    common.writeUInt16LE(name.length, 22);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    index.push(Buffer.from("PK\x01\x02\x14\x00", "latin1"), common, tail, name);
    parts.push(Buffer.from("PK\x03\x04", "latin1"), common, name, content);
    offset += 30 + name.length + content.length;
  }
  const directory = Buffer.concat(index);
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06", "latin1");
  end.writeUInt16LE(files.size, 8);
  end.writeUInt16LE(files.size, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, directory, end]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const output = new URL("../dist/rl-neo-example.streamDeckProfile", import.meta.url);
  mkdirSync(new URL(".", output), { recursive: true });
  writeFileSync(output, zip(profileFiles()));
  console.log(fileURLToPath(output));
}
