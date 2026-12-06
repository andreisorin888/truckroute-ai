import { describe, expect, it } from "vitest";
import { pickCandidate } from "../src/lib/pick";
import type { Stop } from "../src/lib/types";

const stop = (raw: string): Stop => ({ id: "x", kind: "checkpoint", raw, name: raw, roads: [], geoStatus: "missing" });

describe("pickCandidate", () => {
  it("prefers the same-name place nearest the previous checkpoint and flags it", () => {
    const cands = [
      { lat: 10.16, lng: -68.0, label: "Valencia, Venezuela", name: "Valencia", type: "city" },
      { lat: 39.47, lng: -0.37, label: "Valencia, Spain", name: "Valencia", type: "city" },
    ];
    const r = pickCandidate(stop("VALENCIA"), cands, { lat: 41.4, lng: 2.17 });
    expect(r.chosen?.label).toBe("Valencia, Spain");
    expect(r.ambiguous).toBe(true);
  });
  it("accepts a unique match with accents", () => {
    const r = pickCandidate(stop("ANGOULEME"), [{ lat: 45.65, lng: 0.16, label: "Angoulême, France", name: "Angoulême", type: "city" }]);
    expect(r.chosen?.name).toBe("Angoulême");
    expect(r.ambiguous).toBe(false);
  });
});
