import { describe, expect, it } from "vitest";
import { pairWeek, isoWeek, type History } from "../../src/features/lunch/pairing";

/** Normalize a pairing to a sorted set of "a-b" / "a-b-c" strings for comparison. */
function asSet(p: { pairs: [string, string][]; triples?: [string, string, string][] }): string[] {
  const out = p.pairs.map(([a, b]) => [a, b].sort().join("-"));
  for (const t of p.triples ?? []) out.push([...t].sort().join("-"));
  return out.sort();
}

describe("pairWeek — shape", () => {
  it("pairs everyone on an even roster with no leftovers", () => {
    const { pairs, triples } = pairWeek(["A", "B", "C", "D"], {}, "2026-W01", 0);
    expect(pairs).toHaveLength(2);
    expect(triples ?? []).toHaveLength(0);
    expect(pairs.flat().sort()).toEqual(["A", "B", "C", "D"]);
  });

  it("handles an odd roster with exactly one wildcard triple, covering everyone", () => {
    const { pairs, triples } = pairWeek(["A", "B", "C", "D", "E"], {}, "2026-W01", 0);
    expect(triples ?? []).toHaveLength(1);
    const everyone = [...pairs.flat(), ...(triples ?? []).flat()].sort();
    expect(everyone).toEqual(["A", "B", "C", "D", "E"]);
  });

  it("returns no pairs when fewer than two people are on the roster", () => {
    expect(pairWeek(["A"], {}, "2026-W01", 0)).toEqual({ pairs: [] });
    expect(pairWeek([], {}, "2026-W01", 0)).toEqual({ pairs: [] });
  });

  it("ignores duplicate and blank names", () => {
    const { pairs } = pairWeek(["A", "A", "  ", "B"], {}, "2026-W01", 0);
    expect(pairs.flat().sort()).toEqual(["A", "B"]);
  });
});

describe("pairWeek — freshness (the advertised core behavior)", () => {
  it("prefers a never-met pairing over re-running a recent one", () => {
    // A+B met last week. With only A, B, C, D available, the fresh choice is to
    // keep A+B apart and pair across the previous arrangement.
    const history: History = {
      "2026-W01": {
        pairs: [
          ["A", "B"],
          ["C", "D"],
        ],
      },
    };
    const { pairs } = pairWeek(["A", "B", "C", "D"], history, "2026-W02", 0);
    const keys = asSet({ pairs });
    expect(keys).not.toContain("A-B");
    expect(keys).not.toContain("C-D");
  });

  it("cycles through every distinct pair of a 4-person team before any repeat", () => {
    // 4 people → 6 distinct pairs → 3 weeks of 2 pairs covers them all. The
    // matcher must produce 3 fully-fresh weeks before it is forced to repeat.
    const roster = ["A", "B", "C", "D"];
    const history: History = {};
    const seen = new Set<string>();
    for (const wk of ["2026-W01", "2026-W02", "2026-W03"]) {
      const p = pairWeek(roster, history, wk, 0);
      history[wk] = p;
      for (const key of asSet(p)) {
        expect(seen.has(key), `repeat ${key} in ${wk} before full coverage`).toBe(false);
        seen.add(key);
      }
    }
    // All 6 distinct pairs covered across the three fresh weeks.
    expect([...seen].sort()).toEqual(["A-B", "A-C", "A-D", "B-C", "B-D", "C-D"]);
  });
});

describe("pairWeek — nobody twice before everybody has met", () => {
  const week = (n: number) => `2026-W${String(n).padStart(2, "0")}`;
  const names = (n: number) => Array.from({ length: n }, (_, i) => `P${i}`);
  const seed = () => Math.floor(Math.random() * 1000);

  it("has no early repeat in 1,000 random runs with 4 to 9 people", () => {
    for (let run = 0; run < 1000; run++) {
      const roster = names(4 + (run % 6));
      const odd = roster.length % 2 === 1;
      const history: History = {};
      const seen = new Set<string>();
      const guests = new Set<string>();
      for (let w = 1; w <= (odd ? roster.length : roster.length - 1); w++) {
        const { pairs, triples = [] } = (history[week(w)] = pairWeek(
          roster,
          history,
          week(w),
          seed(),
        ));
        expect(triples).toHaveLength(odd ? 1 : 0);
        for (const [a, b] of [...pairs, ...triples]) {
          const key = [a, b].sort().join("-");
          expect(seen.has(key), `${key} again in week ${w} of ${roster.length}`).toBe(false);
          seen.add(key);
        }
        for (const [, , guest] of triples) {
          expect(guests.has(guest)).toBe(false);
          guests.add(guest);
        }
      }
      expect(seen.size).toBe((roster.length * (roster.length - 1)) / 2);
    }
  }, 30_000);

  it("goes on without a repeat when a sixth person takes the free seat", () => {
    const history: History = {};
    for (const w of [1, 2]) history[week(w)] = pairWeek(names(5), history, week(w), seed());
    const seen = new Set(
      Object.values(history).flatMap((p) =>
        [...p.pairs, ...(p.triples ?? [])].map(([a, b]) => [a, b].sort().join("-")),
      ),
    );
    for (const w of [3, 4, 5]) {
      const table = (history[week(w)] = pairWeek(names(6), history, week(w), seed()));
      for (const key of asSet(table)) {
        expect(seen.has(key)).toBe(false);
        seen.add(key);
      }
    }
  });

  it("does not look at this week or a later one", () => {
    const later: History = {
      "2026-W10": { pairs: [["A", "B"]] },
      "2026-W11": { pairs: [["A", "B"]] },
    };
    expect(pairWeek(["A", "B", "C", "D"], later, "2026-W10", 0)).toEqual(
      pairWeek(["A", "B", "C", "D"], {}, "2026-W10", 0),
    );
  });
});

describe("pairWeek — determinism (peers must agree)", () => {
  it("is identical for the same roster + history + seed (cross-peer guarantee)", () => {
    const roster = ["Ada", "Babbage", "Curie", "Darwin", "Euler", "Fermat"];
    const a = pairWeek(roster, {}, "2026-W10", 0);
    const b = pairWeek(roster, {}, "2026-W10", 0);
    expect(asSet(b)).toEqual(asSet(a));
  });

  it("is insertion-order independent — same set of names yields the same pairing", () => {
    const forward = pairWeek(["A", "B", "C", "D"], {}, "2026-W10", 7);
    const shuffled = pairWeek(["D", "B", "A", "C"], {}, "2026-W10", 7);
    expect(asSet(shuffled)).toEqual(asSet(forward));
  });

  it("re-pair (bumped seed) can produce a different arrangement", () => {
    // With many people and a fresh history, ties are broken by the seed, so a
    // different seed is allowed to reshuffle. We assert the seed actually
    // reaches the output for at least one of several seeds.
    const roster = ["A", "B", "C", "D", "E", "F", "G", "H"];
    const base = asSet(pairWeek(roster, {}, "2026-W10", 0)).join("|");
    const differs = [1, 2, 3, 4, 5].some(
      (s) => asSet(pairWeek(roster, {}, "2026-W10", s)).join("|") !== base,
    );
    expect(differs).toBe(true);
  });
});

describe("isoWeek", () => {
  it("formats ISO weeks as YYYY-Www", () => {
    expect(isoWeek(new Date("2026-01-05"))).toMatch(/^\d{4}-W\d{2}$/);
  });
});
