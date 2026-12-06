import { describe, expect, it } from "vitest";
import { parseMessage } from "../src/lib/parser";
import { googleLegs, wazeUrl } from "../src/lib/navlinks";
import { FUYAO } from "./fixtures";

// Fixed coordinates for the example so link tests do not depend on a geocoder.
const COORDS: Record<string, [number, number]> = {
  Irun: [43.3381, -1.7889], Bordeaux: [44.8378, -0.5792], Angouleme: [45.6484, 0.1562], Confolens: [46.0136, 0.6719],
  Bellac: [46.1222, 1.0489], Gueret: [46.1714, 1.8714], Montlucon: [46.3401, 2.6033], Digoin: [46.4813, 3.9797],
  Beaune: [47.0260, 4.8400], Besancon: [47.2378, 6.0241], Mulhouse: [47.7508, 7.3359], Strasbourg: [48.5734, 7.7521],
  Heilbronn: [49.1427, 9.2109],
};

function stops() {
  const s = parseMessage(FUYAO).stops;
  for (const x of s) if (!x.coords) x.coords = { lat: COORDS[x.name][0], lng: COORDS[x.name][1] };
  return s;
}

function decode(url: string) {
  const u = new URL(url);
  return {
    origin: u.searchParams.get("origin"),
    destination: u.searchParams.get("destination")!,
    waypoints: u.searchParams.get("waypoints")?.split("|") ?? [],
  };
}

describe("Google Maps legs", () => {
  it("covers all 14 points in order with connected legs (9 waypoints per link)", () => {
    const s = stops();
    const legs = googleLegs(s, 9);
    expect(legs.length).toBe(2);
    const visited: string[] = [];
    legs.forEach((l, k) => {
      const d = decode(l.url);
      if (k === 0) visited.push(d.origin!);
      else expect(d.origin).toBe(visited[visited.length - 1]); // connected
      expect(d.waypoints.length).toBeLessThanOrEqual(9);
      visited.push(...d.waypoints, d.destination);
    });
    const expected = s.map((x) => `${x.coords!.lat.toFixed(6)},${x.coords!.lng.toFixed(6)}`);
    expect(visited).toEqual(expected);
    expect(visited[visited.length - 1]).toBe("49.152969,9.135130");
  });
  it("respects the 3-waypoint browser limit", () => {
    const s = stops();
    const legs = googleLegs(s, 3);
    expect(legs.length).toBe(4);
    for (const l of legs) expect(decode(l.url).waypoints.length).toBeLessThanOrEqual(3);
    expect(decode(legs[3].url).destination).toBe("49.152969,9.135130");
  });
  it("can start from the current position", () => {
    const s = stops();
    const legs = googleLegs(s, 9, true);
    const d = decode(legs[0].url);
    expect(d.origin).toBeNull();
    expect(d.waypoints[0]).toBe("43.338100,-1.788900");
  });
});

describe("Waze", () => {
  it("links the exact destination coordinates", () => {
    const s = stops();
    expect(wazeUrl(s[s.length - 1])).toBe("https://waze.com/ul?ll=49.152969,9.135130&navigate=yes");
  });
});
