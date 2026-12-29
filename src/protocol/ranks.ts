/** Standard rank ids, lowest to highest. They also name the emblem files. */
export const RANK_IDS = [
  "unranked",
  "bronze_1", "bronze_2", "bronze_3",
  "silver_1", "silver_2", "silver_3",
  "gold_1", "gold_2", "gold_3",
  "platinum_1", "platinum_2", "platinum_3",
  "diamond_1", "diamond_2", "diamond_3",
  "champion_1", "champion_2", "champion_3",
  "grand_champion_1", "grand_champion_2", "grand_champion_3",
  "supersonic_legend",
] as const;

export type RankId = (typeof RANK_IDS)[number];
export type Tier = RankId extends infer Id ? (Id extends `${infer T}_${1 | 2 | 3}` ? T : Id) : never;

const KNOWN: ReadonlySet<unknown> = new Set(RANK_IDS);

const TIER_INITIALS: Record<Tier, string> = {
  unranked: "NA",
  bronze: "B",
  silver: "S",
  gold: "G",
  platinum: "P",
  diamond: "D",
  champion: "C",
  grand_champion: "GC",
  supersonic_legend: "SSL",
};

const TIER_NAMES: Record<Tier, string> = {
  unranked: "UNRANKED",
  bronze: "BRONZE",
  silver: "SILVER",
  gold: "GOLD",
  platinum: "PLAT",
  diamond: "DIAM",
  champion: "CHAMP",
  grand_champion: "GC",
  supersonic_legend: "SSL",
};

export function isRankId(value: unknown): value is RankId {
  return KNOWN.has(value);
}

export function tierOf(id: RankId): Tier {
  return id.replace(/_[123]$/, "") as Tier;
}

/** Short name: "D2", "GC1", "SSL". */
export function shortName(id: RankId): string {
  return TIER_INITIALS[tierOf(id)] + (/_([123])$/.exec(id)?.[1] ?? "");
}

/** Name for the Infobar: "DIAM 2", "GC 1", "SSL". */
export function rankName(id: RankId): string {
  return [TIER_NAMES[tierOf(id)], /_([123])$/.exec(id)?.[1] ?? []].flat().join(" ");
}
