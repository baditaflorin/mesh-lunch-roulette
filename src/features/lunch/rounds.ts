/**
 * Who eats with whom, week after week: nobody meets the same person twice
 * before everybody has met everybody.
 *
 * This is the circle method. One person keeps the seat, all the others move one
 * seat on, so n people need n - 1 weeks. With an odd number one seat is empty,
 * and whoever sits across from it is the guest at another table. When people come or go, they keep their
 * seats where that is possible; other seatings are tried too, and the one with
 * the fewest repeats, as late as possible, wins.
 */
export type Pair = [string, string];
export type Round = { pairs: Pair[]; rest?: string; seats?: string[] };

const EMPTY = "";
const TRIES = 300;

const keyOf = ([a, b]: Pair) => (a < b ? `${a}\n${b}` : `${b}\n${a}`);

/** Who sits at place `i` of the table on this turn: the first one stays, the ring moves on. */
function at(seats: number[], turn: number, i: number): number {
  return seats[i === 0 ? 0 : 1 + ((i - 1 + turn) % (seats.length - 1))] ?? 0;
}

/** A newcomer takes a free seat; a seat that nobody takes is empty. */
function keepSeats(old: string[], people: string[]): string[] {
  const joined = people.filter((person) => !old.includes(person));
  let seats = old.map((person) => (people.includes(person) ? person : (joined.shift() ?? EMPTY)));
  seats = [...seats.filter((seat) => seat !== EMPTY || people.length % 2 === 1), ...joined];
  while (seats.indexOf(EMPTY) !== seats.lastIndexOf(EMPTY)) seats.splice(seats.indexOf(EMPTY), 1);
  if (seats.length % 2 === 1) seats.push(EMPTY);
  return seats;
}

function shuffle(seats: number[], random: () => number): void {
  for (let i = seats.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [seats[i], seats[j]] = [seats[j] ?? 0, seats[i] ?? 0];
  }
}

function numbers(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every next round that is as good as the best one. The order does not depend on the phone. */
export function nextRounds(group: string[], past: Round[]): Round[] {
  const people = [...new Set(group)].sort();
  if (people.length < 2) return [];

  const names = keepSeats(past[past.length - 1]?.seats ?? [], people);
  const size = names.length;
  const times = new Array<number>(size * size).fill(0);
  const latest = new Array<number>(size * size).fill(0);
  past.forEach((round, index) => {
    const all: Pair[] = round.rest ? [...round.pairs, [round.rest, EMPTY]] : round.pairs;
    for (const pair of all) {
      const [a, b] = [names.indexOf(pair[0]), names.indexOf(pair[1])];
      if (a < 0 || b < 0) continue;
      for (const cell of [a * size + b, b * size + a]) {
        times[cell] = (times[cell] ?? 0) + 1;
        latest[cell] = index + 1;
      }
    }
  });

  const random = numbers(1);
  const seats = names.map((_, i) => i);
  let best: number[] = [];
  const choices = new Map<string, Round>();
  for (let t = 0; t <= TRIES; t++) {
    if (t > 0) shuffle(seats, random);
    const plan = seats.slice(1).map((_, turn) => {
      let again = 0;
      let last = 0;
      for (let i = 0; i < size / 2; i++) {
        const cell = at(seats, turn, i) * size + at(seats, turn, size - 1 - i);
        again += times[cell] ?? 0;
        last = Math.max(last, latest[cell] ?? 0);
      }
      return { turn, again, last };
    });
    plan.sort((x, y) => x.again - y.again || x.last - y.last);
    const first = plan[0];
    if (!first) break;
    const score = [...plan.map((round) => round.again), first.last];
    const differs = score.findIndex((value, i) => value !== best[i]);
    if (differs >= 0 && t > 0 && (score[differs] ?? 0) > (best[differs] ?? 0)) continue;
    if (differs >= 0) {
      best = score;
      choices.clear();
    }
    const order = seats.map((seat) => names[seat] ?? EMPTY);
    for (const { turn, again, last } of plan) {
      if (again !== first.again || last !== first.last) break;
      const all = order
        .slice(0, size / 2)
        .map(
          (_, i): Pair => [
            names[at(seats, turn, i)] ?? EMPTY,
            names[at(seats, turn, size - 1 - i)] ?? EMPTY,
          ],
        );
      const pairs = all.filter((pair) => !pair.includes(EMPTY));
      const rest = all.find((pair) => pair.includes(EMPTY))?.find((name) => name !== EMPTY);
      const key = pairs.map(keyOf).sort().join("\n\n");
      if (!choices.has(key)) choices.set(key, { pairs, seats: order, ...(rest ? { rest } : {}) });
    }
  }
  return [...choices].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, round]) => round);
}
