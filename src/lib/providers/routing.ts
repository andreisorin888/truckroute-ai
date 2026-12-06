// Routing providers (server side). Default: OSRM public demo server (CAR profile, not truck).
// A truck provider (HERE Routing v8 or TomTom) plugs in here once an API key is available;
// only that provider may set truckVerified = true.
import type { LatLng, RouteSummary } from "../types";
import { normRoad } from "../text";

export interface RoutingProvider {
  name: string;
  truck: boolean;
  route(points: LatLng[], roadsPerLeg: string[][]): Promise<RouteSummary>;
}

const osrm: RoutingProvider = {
  name: "OSRM (OpenStreetMap, profil mașină)",
  truck: false,
  async route(points, roadsPerLeg) {
    const coords = points.map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(";");
    const base = process.env.OSRM_URL || "https://router.project-osrm.org";
    const r = await fetch(`${base}/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true&continue_straight=default`, {
      headers: { "User-Agent": "TruckRouteAI/0.1" },
    });
    if (!r.ok) throw new Error(`OSRM ${r.status}`);
    const j = (await r.json()) as {
      code: string;
      routes: {
        distance: number;
        duration: number;
        geometry: { coordinates: [number, number][] };
        legs: { distance: number; duration: number; steps: { ref?: string; name?: string; distance: number }[] }[];
      }[];
    };
    if (j.code !== "Ok" || !j.routes.length) throw new Error(`OSRM ${j.code}`);
    const rt = j.routes[0];
    const legs = rt.legs.map((l) => {
      const refs = new Set<string>();
      for (const s of l.steps) {
        if (s.distance < 200) continue;
        for (const ref of (s.ref || "").split(";")) if (ref.trim()) refs.add(normRoad(ref));
      }
      return { distanceKm: l.distance / 1000, durationMin: l.duration / 60, refs: [...refs] };
    });
    return {
      provider: this.name,
      truckVerified: false,
      distanceKm: rt.distance / 1000,
      durationMin: rt.duration / 60,
      geometry: rt.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
      legs,
      roadChecks: checkRoads(legs, roadsPerLeg),
      warnings: [
        "Distanța și timpul vin dintr-un profil de rutare pentru MAȘINI. Restricțiile pentru camioane (înălțime, greutate, ADR, interdicții) NU sunt încă verificate.",
      ],
    };
  },
};

/** For each stop, was the road the coordinator asked for actually used on the leg arriving there? */
export function checkRoads(legs: { refs: string[] }[], roadsPerLeg: string[][]) {
  const out: RouteSummary["roadChecks"] = [];
  roadsPerLeg.forEach((roads, legIdx) => {
    for (const road of roads) {
      const refs = legs[legIdx]?.refs;
      out.push({
        toIndex: legIdx + 1,
        road,
        status: !refs ? "unknown" : refs.includes(normRoad(road)) ? "used" : "not-found",
      });
    }
  });
  return out;
}

export function routingProvider(): RoutingProvider {
  return osrm;
}
