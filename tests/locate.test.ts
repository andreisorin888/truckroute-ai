import { describe, expect, it } from "vitest";
import { parseMessage } from "../src/lib/parser";
import { pickCandidate } from "../src/lib/pick";
import { FUYAO } from "./fixtures";
import { PHOTON } from "./data/photon-fuyao";
import type { LatLng } from "../src/lib/types";

describe("locating the Fuyao checkpoints with real OpenStreetMap answers", () => {
  it("picks the right town for every checkpoint, with no doubts", () => {
    const stops = parseMessage(FUYAO).stops;
    let prev: LatLng | undefined;
    const picked: string[] = [];
    for (const s of stops) {
      if (s.coords) {
        prev = s.coords;
        picked.push(`${s.name}=given`);
        continue;
      }
      const cands = PHOTON[s.raw].map(([name, type, country, lng, lat]) => ({ name, type, country, lat, lng, label: name }));
      const r = pickCandidate(s, cands, prev);
      expect(r.ambiguous, s.raw).toBe(false);
      prev = r.chosen!;
      picked.push(`${r.chosen!.name}(${r.chosen!.type})`);
    }
    expect(picked).toEqual([
      "Irun(town)", "Bordeaux(city)", "Angoulême(city)", "Confolens(village)", "Bellac(town)", "Guéret(town)",
      "Montluçon(town)", "Digoin(village)", "Beaune(town)", "Besançon(city)", "Mulhouse(city)", "Strasbourg(city)",
      "Heilbronn(city)", "Fuyao Europe GmbH=given",
    ]);
  });
});
