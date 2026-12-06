// Geocoding providers (server side). Google is used when GOOGLE_MAPS_API_KEY is set,
// otherwise OpenStreetMap (Photon, then Nominatim). Swap or add providers here.
import type { Candidate, LatLng } from "../types";

const UA = "TruckRouteAI/0.1 (route planning app)";

export interface GeocodeProvider {
  name: string;
  search(query: string, near?: LatLng): Promise<Candidate[]>;
}

const cache = new Map<string, Candidate[]>();

const photon: GeocodeProvider = {
  name: "OpenStreetMap (Photon)",
  async search(q, near) {
    const p = new URLSearchParams({ q, limit: "6" });
    if (near) {
      p.set("lat", String(near.lat));
      p.set("lon", String(near.lng));
    }
    const r = await fetch(`${process.env.PHOTON_URL || "https://photon.komoot.io"}/api/?${p}`, { headers: { "User-Agent": UA } });
    if (!r.ok) throw new Error(`Photon ${r.status}`);
    const j = (await r.json()) as {
      features: { geometry: { coordinates: [number, number] }; properties: Record<string, string> }[];
    };
    return j.features.map((f) => {
      const pr = f.properties;
      return {
        lat: f.geometry.coordinates[1],
        lng: f.geometry.coordinates[0],
        label: [pr.name, pr.state, pr.country].filter(Boolean).join(", "),
        name: pr.name,
        type: pr.osm_value,
        country: pr.country,
        countryCode: pr.countrycode?.toUpperCase(),
      } as Candidate;
    });
  },
};

let lastNominatim = 0;
const nominatim: GeocodeProvider = {
  name: "OpenStreetMap (Nominatim)",
  async search(q) {
    // Nominatim usage policy: at most 1 request per second.
    const wait = lastNominatim + 1100 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastNominatim = Date.now();
    const p = new URLSearchParams({ q, format: "jsonv2", limit: "6", addressdetails: "1", "accept-language": "ro" });
    const r = await fetch(`https://nominatim.openstreetmap.org/search?${p}`, { headers: { "User-Agent": UA } });
    if (!r.ok) throw new Error(`Nominatim ${r.status}`);
    const j = (await r.json()) as {
      lat: string; lon: string; display_name: string; name: string; type: string;
      address?: { country?: string; country_code?: string };
    }[];
    return j.map((x) => ({
      lat: +x.lat,
      lng: +x.lon,
      label: x.display_name,
      name: x.name,
      type: x.type,
      country: x.address?.country,
      countryCode: x.address?.country_code?.toUpperCase(),
    })) as Candidate[];
  },
};

const google: GeocodeProvider = {
  name: "Google Geocoding",
  async search(q) {
    const p = new URLSearchParams({ address: q, key: process.env.GOOGLE_MAPS_API_KEY!, language: "ro" });
    const r = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?${p}`);
    const j = (await r.json()) as {
      status: string;
      results: {
        formatted_address: string;
        geometry: { location: { lat: number; lng: number } };
        address_components: { long_name: string; short_name: string; types: string[] }[];
      }[];
    };
    if (j.status !== "OK" && j.status !== "ZERO_RESULTS") throw new Error(`Google ${j.status}`);
    return j.results.map((x) => {
      const c = x.address_components.find((a) => a.types.includes("country"));
      const loc = x.address_components.find((a) => a.types.includes("locality"));
      return {
        lat: x.geometry.location.lat,
        lng: x.geometry.location.lng,
        label: x.formatted_address,
        name: loc?.long_name,
        country: c?.long_name,
        countryCode: c?.short_name,
      } as Candidate;
    });
  },
};

export function geocodeProviders(): GeocodeProvider[] {
  return process.env.GOOGLE_MAPS_API_KEY ? [google, photon, nominatim] : [photon, nominatim];
}

export async function geocode(q: string, near?: LatLng): Promise<{ provider: string; candidates: Candidate[] }> {
  const key = `${q}|${near ? `${near.lat.toFixed(1)},${near.lng.toFixed(1)}` : ""}`;
  const hit = cache.get(key);
  if (hit) return { provider: "cache", candidates: hit };
  let lastErr: unknown;
  for (const p of geocodeProviders()) {
    try {
      const c = await p.search(q, near);
      cache.set(key, c);
      return { provider: p.name, candidates: c };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr ?? new Error("No geocoder available");
}
