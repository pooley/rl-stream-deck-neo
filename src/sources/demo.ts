import type { Source, SourceListener } from "./source.ts";

const START = 1220;
/** One thing at a time, over ten steps: a match and the session that follows, an alert, a voice effect. */
const STEP = 4_000;
const [MATCH, ALERT, VOICE, CYCLE] = [0, 4, 6, 10];
const ALERT_LIFE = 30_000;
const ACTIVITY_TIME = 12_000;

const ACTIVITY = {
  en: { title: "Points / Voice effect", detail: "STREAMER → Robot voice" },
  fr: { title: "Points / Effet de voix", detail: "STREAMER → Voix de robot" },
};
const ALERTS = [
  { type: "follow", user: "Viewer_34", seconds: 6 },
  { type: "tip", user: "Viewer_56", amount: 12.5, currency: "€", seconds: 6 },
  { type: "raid", user: "StreamerRL_1", amount: 42, seconds: 8 },
];

/** An invented session, to see the Infobar move without any provider. Sends the same messages as a real one. */
export class DemoSource implements Source {
  readonly #language: "en" | "fr";
  readonly #interval: number;
  #timer: NodeJS.Timeout | undefined;
  #steps = 0;
  #wins = 0;
  #losses = 0;
  readonly #history = [START];
  #activity: object | null = null;
  #alerts: { id: string; sentAt: number }[] = [];

  constructor(language: "en" | "fr" = "en", interval = STEP) {
    this.#language = language;
    this.#interval = interval;
    // A session already under way: there is a graph to look at right from the start.
    for (const won of [true, false, true, true, false, true, true]) this.#play(won);
  }

  start(listener: SourceListener): void {
    listener.onMessage(this.#message());
    this.#timer = setInterval(() => {
      const step = this.#steps++ % CYCLE;
      if (step === MATCH) this.#play(Math.random() < 0.55);
      if (step === ALERT) this.#alert();
      if (step === VOICE) this.#startActivity();
      listener.onMessage(this.#message());
    }, this.#interval);
  }

  stop(): void {
    clearInterval(this.#timer);
  }

  #play(won: boolean): void {
    if (won) this.#wins++;
    else this.#losses++;
    this.#history.push(this.#history.at(-1)! + (won ? 9 : -9));
    if (this.#history.length > 100) this.#history.shift();
  }

  #alert(): void {
    const sample = ALERTS[Math.floor(this.#steps / CYCLE) % ALERTS.length]!;
    this.#alerts.push({ id: `demo-${this.#steps}`, sentAt: Date.now(), ...sample });
  }

  #startActivity(): void {
    const now = Date.now();
    this.#activity = {
      ...ACTIVITY[this.#language],
      label: "VIEWER_34",
      color: "#fd33ca",
      startedAt: new Date(now).toISOString(),
      endsAt: new Date(now + ACTIVITY_TIME).toISOString(),
    };
  }

  #message(): string {
    const mmr = this.#history.at(-1)!;
    this.#alerts = this.#alerts.filter(({ sentAt }) => Date.now() - sentAt < ALERT_LIFE);
    return JSON.stringify({
      protocol: "rl-mmr",
      version: "1.2",
      account: "DEMO",
      playlist: "2s",
      rank: { id: "champion_1", division: 2 },
      mmr,
      session: {
        delta: mmr - START,
        lastDelta: mmr - this.#history.at(-2)!,
        wins: this.#wins,
        losses: this.#losses,
        history: this.#history,
      },
      activity: this.#activity,
      alerts: this.#alerts.map(({ sentAt, ...alert }) => alert),
    });
  }
}
