// Builds Google Maps and Waze links from the planned stop list.
//
// Google Maps (Maps URLs): one link = origin + destination + waypoints, kept in order.
//   Google documents up to 9 waypoints when the link opens in the Maps app or on desktop,
//   but only 3 in a mobile web browser. Longer routes are split into connected legs:
//   each leg ends exactly where the next one starts.
// Waze (deep links): one destination per link, no waypoints. So Waze is driven
//   checkpoint by checkpoint from the app.
import type { Stop } from "./types";

export const GOOGLE_MAX_WAYPOINTS_APP = 9;
export const GOOGLE_MAX_WAYPOINTS_BROWSER = 3;

export type NavLeg = {
  index: number;
  fromIndex: number; // index into stops, -1 = current position
  toIndex: number;
  stopIndexes: number[]; // every stop this leg passes, in order (incl. start and end)
  url: string;
};

export function placeParam(s: Stop): string {
  if (s.coords) return `${s.coords.lat.toFixed(6)},${s.coords.lng.toFixed(6)}`;
  return [s.address || s.name, s.country].filter(Boolean).join(", ");
}

function googleUrl(origin: Stop | null, dest: Stop, waypoints: Stop[]): string {
  const p = new URLSearchParams({ api: "1" });
  if (origin) p.set("origin", placeParam(origin));
  p.set("destination", placeParam(dest));
  if (waypoints.length) p.set("waypoints", waypoints.map(placeParam).join("|"));
  p.set("travelmode", "driving");
  p.set("dir_action", "navigate");
  return `https://www.google.com/maps/dir/?${p.toString()}`;
}

/**
 * Split the route into connected Google Maps legs.
 * @param fromCurrentPosition leg 1 starts at the phone's position and passes through stop 0 first.
 */
export function googleLegs(stops: Stop[], maxWaypoints = GOOGLE_MAX_WAYPOINTS_APP, fromCurrentPosition = false): NavLeg[] {
  const legs: NavLeg[] = [];
  if (stops.length === 0) return legs;
  if (stops.length === 1) {
    return [{ index: 0, fromIndex: -1, toIndex: 0, stopIndexes: [0], url: googleUrl(null, stops[0], []) }];
  }
  let i = 0;
  if (fromCurrentPosition) {
    const end = Math.min(maxWaypoints, stops.length - 1);
    const wps = stops.slice(0, end);
    legs.push({ index: 0, fromIndex: -1, toIndex: end, stopIndexes: range(0, end), url: googleUrl(null, stops[end], wps) });
    i = end;
  }
  while (i < stops.length - 1) {
    const end = Math.min(i + maxWaypoints + 1, stops.length - 1);
    legs.push({
      index: legs.length,
      fromIndex: i,
      toIndex: end,
      stopIndexes: range(i, end),
      url: googleUrl(stops[i], stops[end], stops.slice(i + 1, end)),
    });
    i = end;
  }
  return legs;
}

export function wazeUrl(s: Stop): string {
  if (s.coords) return `https://waze.com/ul?ll=${s.coords.lat.toFixed(6)},${s.coords.lng.toFixed(6)}&navigate=yes`;
  return `https://waze.com/ul?q=${encodeURIComponent(placeParam(s))}&navigate=yes`;
}

function range(a: number, b: number): number[] {
  return Array.from({ length: b - a + 1 }, (_, k) => a + k);
}
