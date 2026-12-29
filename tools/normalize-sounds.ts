/**
 * Copies the sounds of a folder, and of its subfolders, as WAV files at the same perceived level.
 * Usage: node tools/normalize-sounds.ts <originals> <ready>. Needs FFmpeg. The originals are only read.
 */
import { execFile } from "node:child_process";
import { mkdir, readdir } from "node:fs/promises";
import { dirname, extname, join, relative, resolve } from "node:path";
import { promisify } from "node:util";

/** Loudest 400 ms, in LUFS: for short sounds, closer to what the ear compares than the average of the file. */
const TARGET = -17;
const PEAK_LIMIT = -1.5;
const RATE = 48_000;
/** Below this level, once leveled, an end of the sound counts as silence. */
const SILENCE = 10 ** (-50 / 20);
const MARGIN = 0.02;
/** A shorter silence is left alone. */
const MIN_CUT = 0.05;
const EXTENSIONS = new Set([".wav", ".mp3", ".ogg", ".flac", ".m4a", ".aac", ".opus", ".mp4", ".webm"]);

const run = promisify(execFile);
const ffmpeg = (args: string[]) =>
  run("ffmpeg", ["-hide_banner", "-nostdin", ...args], { encoding: "buffer", maxBuffer: 1 << 30 });

/** dualmono: a mono sound comes out of both speakers, so it is as loud as the same sound in stereo. */
async function measure(file: string): Promise<{ loudness: number; peak: number }> {
  const filter = "adelay=500:all=1,apad=pad_dur=0.5,ebur128=dualmono=true:peak=true";
  const { stderr } = await ffmpeg(["-i", file, "-vn", "-af", filter, "-f", "null", "-"]);
  const log = stderr.toString();
  const levels = [...log.matchAll(/ M:\s*(-?[\d.]+)/g)].map((match) => Number(match[1]));
  return { loudness: Math.max(...levels), peak: Number(/Peak:\s*(-?[\d.]+) dBFS/.exec(log)?.[1] ?? Number.NaN) };
}

/** Seconds of sound to keep, from the first to the last audible sample. */
async function audible(file: string, gain: number): Promise<{ start: number; end: number; length: number }> {
  const { stdout } = await ffmpeg(["-i", file, "-vn", "-ac", "1", "-ar", String(RATE), "-f", "f32le", "-"]);
  const samples = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length));
  const threshold = SILENCE / 10 ** (gain / 20);
  const heard = (sample: number) => Math.abs(sample) > threshold;
  const length = samples.length / RATE;
  const start = samples.findIndex(heard) / RATE - MARGIN;
  const end = (samples.findLastIndex(heard) + 1) / RATE + MARGIN;
  return { start: start > MIN_CUT ? start : 0, end: length - end > MIN_CUT ? end : length, length };
}

async function level(source: string, target: string): Promise<string> {
  const before = await measure(source);
  if (!(before.loudness > -70)) throw new Error("silent, or no audio");
  let gain = TARGET - before.loudness;
  const { start, end, length } = await audible(source, gain);
  await mkdir(dirname(target), { recursive: true });

  let after = before;
  // The limiter takes some level away from sounds with high peaks: other passes make up for it.
  for (let pass = 0; pass < 6; pass++) {
    const filters = [`aresample=${RATE}`, `atrim=${start.toFixed(4)}:${end.toFixed(4)}`, "asetpts=PTS-STARTPTS", `volume=${gain.toFixed(2)}dB`];
    if (!(before.peak + gain <= PEAK_LIMIT)) {
      filters.push(`alimiter=limit=${(10 ** (PEAK_LIMIT / 20)).toFixed(4)}:level=disabled:attack=1:release=50`);
    }
    if (start > 0) filters.push("afade=t=in:d=0.005");
    if (end < length) filters.push(`afade=t=out:st=${(end - start - 0.015).toFixed(4)}:d=0.015`);
    await ffmpeg(["-y", "-i", source, "-vn", "-map_metadata", "-1", "-af", filters.join(","), "-c:a", "pcm_s16le", target]);
    after = await measure(target);
    if (Math.abs(TARGET - after.loudness) <= 0.3) break;
    gain += TARGET - after.loudness;
  }
  const cuts = [start && `${start.toFixed(2)} s cut at the start`, length - end && `${(length - end).toFixed(2)} s cut at the end`];
  return [`${before.loudness.toFixed(1)} → ${after.loudness.toFixed(1)} LUFS`, `${(end - start).toFixed(2)} s`, ...cuts.filter(Boolean)].join(", ");
}

const [originals, ready] = process.argv.slice(2).map((path) => resolve(path));
if (!originals || !ready) throw new Error("Usage: node tools/normalize-sounds.ts <originals> <ready>");
if (!relative(originals, ready).startsWith("..") && !relative(originals, ready).includes(":")) {
  throw new Error("The two folders must be separate.");
}
const files = (await readdir(originals, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && EXTENSIONS.has(extname(entry.name).toLowerCase()))
  .map((entry) => join(entry.parentPath, entry.name));

const taken = new Map<string, string>();
for (const file of files) {
  const name = relative(originals, file);
  const target = join(ready, name.slice(0, -extname(name).length) + ".wav");
  try {
    const twin = taken.get(target.toLowerCase());
    if (twin) throw new Error(`same name as ${twin}`);
    taken.set(target.toLowerCase(), name);
    console.log(`${name}: ${await level(file, target)}`);
  } catch (error) {
    process.exitCode = 1;
    console.error(`${name}: FAILED, ${(error as Error).message.split("\n")[0]}`);
  }
}
