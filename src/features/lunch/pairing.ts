// This week's tables, from the people on the list and the tables of the weeks before.
//
//   - Two people at a table. No pair comes twice before everybody has been in a
//     pair with everybody (see rounds.ts). When people join or leave in between,
//     as few pairs as possible come again.
//   - With an odd number one person a week is the guest at another pair's table,
//     each person once before anybody is it twice. That table has three people,
//     so two of them can meet again sooner; the table is chosen so that this
//     happens as little as possible.
//   - `seed` only chooses between tables that are equally good, so every phone
//     finds the same answer for the same list, weeks and seed.

import { nextRounds, type Round } from "./rounds";

export type Pairing = {
  pairs: [string, string][];
  /** The guest is the last of the three. */
  triples?: [string, string, string][];
  /** The order the people sit in, so that next week can go on from there. */
  seats?: string[];
};

export type History = Record<string, Pairing>;

export function pairWeek(
  roster: string[],
  history: History,
  currentWeek: string,
  seed: number,
): Pairing {
  const people = roster.filter((name) => name.trim().length > 0);
  const past = Object.keys(history)
    .filter((week) => week < currentWeek) // ISO weeks sort as text
    .sort()
    .map((week) => history[week]!);

  const shared = new Map<string, number>();
  for (const { pairs, triples = [] } of past) {
    const trios = triples.flatMap(([a, b, c]) => [
      [a, b] as const,
      [a, c] as const,
      [b, c] as const,
    ]);
    for (const [a, b] of [...pairs, ...trios]) {
      shared.set(pairKey(a, b), timesShared(shared, a, b) + 1);
    }
  }

  const tables = nextRounds(people, past.map(asRound)).map((round) => seatGuest(round, shared));
  const least = Math.min(...tables.map((table) => table.again));
  const good = tables.filter((table) => table.again === least);
  return good[Math.abs(seed) % good.length]?.pairing ?? { pairs: [] };
}

function asRound({ pairs, triples = [], seats }: Pairing): Round {
  const guest = triples[0]?.[2];
  const all = [...pairs, ...triples.map(([a, b]): [string, string] => [a, b])];
  return { pairs: all, ...(guest ? { rest: guest } : {}), ...(seats ? { seats } : {}) };
}

/** Puts the odd person at the table where they have met the two others least often. */
function seatGuest({ pairs, rest, seats = [] }: Round, shared: Map<string, number>) {
  const again = pairs.reduce((sum, [a, b]) => sum + timesShared(shared, a, b), 0);
  if (!rest) return { again, pairing: { pairs, seats } };
  const met = pairs.map(([a, b]) => timesShared(shared, a, rest) + timesShared(shared, b, rest));
  const table = met.indexOf(Math.min(...met));
  const [a, b] = pairs[table]!;
  const triples: [string, string, string][] = [[a, b, rest]];
  const pairing = { pairs: pairs.filter((_, index) => index !== table), triples, seats };
  return { again: again + met[table]!, pairing };
}

function pairKey(a: string, b: string): string {
  return a < b ? `${a}\n${b}` : `${b}\n${a}`;
}

function timesShared(shared: Map<string, number>, a: string, b: string): number {
  return shared.get(pairKey(a, b)) ?? 0;
}

// ISO week of a given date in local time (rough). Returns e.g. "2026-W19".
export function isoWeek(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNum = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}
