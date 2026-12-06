import { describe, expect, it } from "vitest";
import { parseMessage, findRoads } from "../src/lib/parser";
import { FUYAO } from "./fixtures";



describe("Fuyao acceptance example", () => {
  const p = parseMessage(FUYAO);
  it("keeps origin, 12 checkpoints in order, and the destination", () => {
    expect(p.stops.map((s) => s.name)).toEqual([
      "Irun", "Bordeaux", "Angouleme", "Confolens", "Bellac", "Gueret", "Montlucon", "Digoin", "Beaune",
      "Besancon", "Mulhouse", "Strasbourg", "Heilbronn", "Fuyao Europe GmbH",
    ]);
    expect(p.stops[0].kind).toBe("origin");
    expect(p.stops.slice(1, 13).every((s) => s.kind === "checkpoint")).toBe(true);
  });
  it("keeps the destination address and exact coordinates", () => {
    const d = p.stops[p.stops.length - 1];
    expect(d.kind).toBe("destination");
    expect(d.company).toBe("Fuyao Europe GmbH");
    expect(d.address).toBe("Ohmstraße 1, 74211 Leingarten, Germany");
    expect(d.coords).toEqual({ lat: 49.152969, lng: 9.13513 });
    expect(d.geoStatus).toBe("given");
  });
  it("separates roads from places", () => {
    expect(p.roads).toEqual(["A63", "N10", "D951", "N145", "A79", "A36", "A35"]);
    expect(p.stops[1].roads).toEqual(["A63"]);
    expect(p.stops[12].roads).toEqual([]);
    expect(p.stops.some((s) => /^[A-Z]\d+$/.test(s.name))).toBe(false);
  });
});

describe("other message shapes", () => {
  it("does not read coordinates as roads", () => {
    expect(findRoads("N49.152969 E9.135130")).toEqual([]);
    expect(findRoads("A-63 then AP-8, E 5")).toEqual(["A63", "AP8", "E5"]);
  });
  it("reads an arrow route with loading and unloading", () => {
    const p = parseMessage(`Incarcare: Ford Otosan, 41680 Kocaeli, Turkey
Route: Kocaeli -> A1 Edirne -> Sofia -> E79 Vidin
Descarcare: Dacia SRL, Str. Uzinei 1, 115400 Mioveni, Romania 44.9563, 24.9442`);
    expect(p.stops.map((s) => s.kind)).toEqual(["origin", "loading", "checkpoint", "checkpoint", "checkpoint", "destination"]);
    expect(p.stops[2].name).toBe("Edirne");
    expect(p.stops[2].roads).toEqual(["A1"]);
    expect(p.stops[5].coords).toEqual({ lat: 44.9563, lng: 24.9442 });
  });
});
