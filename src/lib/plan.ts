"use client";
import type { Candidate, RouteSummary, Stop } from "./types";
import { pickCandidate } from "./pick";
import { norm } from "./text";

async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j as T;
}

export function geocodeQuery(s: Stop): string {
  if (s.address) return s.address;
  return [s.raw, s.country].filter(Boolean).join(", ");
}

/** Locate one stop. Given coordinates are never replaced. */
export async function locateStop(s: Stop, prev?: { lat: number; lng: number }): Promise<Stop> {
  if (s.geoStatus === "given" || s.geoStatus === "manual") return s;
  try {
    const { candidates } = await post<{ candidates: Candidate[] }>("/api/geocode", { query: geocodeQuery(s), near: prev });
    // Addresses: take the first result. Place names: match the name and prefer the one nearest the previous stop.
    const res = s.address
      ? { chosen: candidates[0], ambiguous: false, alternatives: candidates.slice(0, 5) }
      : pickCandidate(s, candidates, prev);
    if (!res.chosen) return { ...s, geoStatus: "missing", geoLabel: "Negăsit. Introdu locul sau coordonatele.", candidates: [] };
    const c = res.chosen;
    const nameMatches = c.name && norm(c.name) === norm(s.raw);
    return {
      ...s,
      name: !s.company && nameMatches ? c.name! : s.name,
      coords: { lat: c.lat, lng: c.lng },
      geoStatus: res.ambiguous ? "ambiguous" : "found",
      geoLabel: c.label,
      country: c.country ?? s.country,
      countryCode: c.countryCode,
      candidates: res.alternatives,
    };
  } catch (e) {
    return { ...s, geoStatus: "missing", geoLabel: (e as Error).message };
  }
}

export async function locateAll(stops: Stop[], onProgress: (stops: Stop[]) => void): Promise<Stop[]> {
  const out = [...stops];
  for (let i = 0; i < out.length; i++) {
    const prev = out.slice(0, i).reverse().find((x) => x.coords)?.coords;
    out[i] = await locateStop(out[i], prev);
    onProgress([...out]);
  }
  return out;
}

export async function computeRoute(stops: Stop[]): Promise<RouteSummary> {
  if (stops.some((s) => !s.coords)) throw new Error("Unele opriri nu sunt găsite încă pe hartă.");
  return post<RouteSummary>("/api/route", {
    points: stops.map((s) => s.coords),
    roadsPerLeg: stops.slice(1).map((s) => s.roads),
  });
}
