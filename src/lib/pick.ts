// Chooses the right geocoding result for a checkpoint, without guessing silently.
import type { Candidate, LatLng, Stop } from "./types";
import { haversineKm, norm } from "./text";

type C = Candidate & { name?: string; type?: string };

// Real towns first, then administrative areas (whose centre may be far from the town), then anything else.
const TIER: Record<string, number> = { city: 0, town: 0, village: 0, hamlet: 1, suburb: 1, locality: 1, municipality: 2, administrative: 2 };
const tier = (c: C) => (c.type ? (TIER[c.type] ?? 3) : 0);

/**
 * Pick the candidate whose name matches the checkpoint; when several places share the name,
 * prefer the one closest to the previous stop (routes are written in driving order) and mark it
 * "ambiguous" so the driver confirms it.
 */
export function pickCandidate(stop: Stop, cands: C[], prev?: LatLng): { chosen?: C; ambiguous: boolean; alternatives: C[] } {
  if (!cands.length) return { ambiguous: false, alternatives: [] };
  const want = norm(stop.raw);
  let matches = cands.filter((c) => c.name && norm(c.name) === want);
  if (!matches.length) matches = cands.filter((c) => c.name && (norm(c.name).startsWith(want) || want.startsWith(norm(c.name))));
  const pool = matches.length ? matches : cands;
  const ranked = pool.slice().sort((a, b) => tier(a) - tier(b) || (prev ? haversineKm(prev, a) - haversineKm(prev, b) : 0));
  const chosen = ranked[0];
  // Same kind of place, same name, far apart. It is only a doubt when the nearest one is not also the
  // best-known one (the geocoder lists the best-known first), or when there is no previous stop to compare.
  const sameTier = pool.filter((c) => tier(c) === tier(chosen));
  const distinct = sameTier.filter((c) => haversineKm(c, chosen) > 40);
  const prominent = sameTier[0];
  const doubt = distinct.length > 0 && (!prev || prominent !== chosen);
  return { chosen, ambiguous: !matches.length || doubt, alternatives: ranked.slice(0, 5) };
}
