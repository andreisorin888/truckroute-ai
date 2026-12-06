// Optional AI parsing (OpenAI, structured JSON output). Used only when OPENAI_API_KEY is set.
// Everything the model returns is checked against the original message: places that do not
// appear in the text and coordinates that are not written in it are dropped, never trusted.
import type { ParsedMessage, Stop, StopKind } from "../types";
import { appearsIn, findCoords, findRoads } from "../parser";
import { normRoad, titleCase, uid } from "../text";

const SCHEMA = {
  name: "route_extraction",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["stops", "notes"],
    properties: {
      notes: { type: "array", items: { type: "string" } },
      stops: {
        type: "array",
        description: "Every place in the exact order the driver must pass them. Road numbers are never places.",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["kind", "place_as_written", "company", "address", "lat", "lng", "roads_to_reach_it"],
          properties: {
            kind: { type: "string", enum: ["origin", "loading", "checkpoint", "unloading", "destination"] },
            place_as_written: { type: "string", description: "City or place name copied exactly from the message" },
            company: { type: ["string", "null"] },
            address: { type: ["string", "null"], description: "Full address copied from the message, or null" },
            lat: { type: ["number", "null"], description: "Only if written in the message" },
            lng: { type: ["number", "null"] },
            roads_to_reach_it: { type: "array", items: { type: "string" }, description: "Road numbers like A63, N10" },
          },
        },
      },
    },
  },
};

const PROMPT = `You extract truck routes from transport coordinators' messages (any language: Romanian, English, French, Spanish, German, Polish, Italian...).
Rules: keep the exact order of checkpoints. Road numbers (A63, N10, D951, E5, AP-8...) are roads, never places: attach them to the place they lead to.
The first place of the route list is the origin unless the message says otherwise. Loading/unloading addresses are stops.
Never invent addresses, cities or coordinates. Copy names as written. If coordinates are written (N49.15 E9.13, 49.15, 9.13), attach them to the stop they belong to.`;

export async function aiParse(message: string): Promise<ParsedMessage | null> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      temperature: 0,
      response_format: { type: "json_schema", json_schema: SCHEMA },
      messages: [
        { role: "system", content: PROMPT },
        { role: "user", content: message },
      ],
    }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  const out = JSON.parse(j.choices[0].message.content) as {
    notes: string[];
    stops: {
      kind: StopKind; place_as_written: string; company: string | null; address: string | null;
      lat: number | null; lng: number | null; roads_to_reach_it: string[];
    }[];
  };

  // Validation layer.
  const warnings: string[] = [];
  const writtenCoords = findCoords(message);
  const writtenRoads = new Set(findRoads(message));
  const stops: Stop[] = [];
  for (const s of out.stops) {
    const label = s.company || s.place_as_written;
    if (!appearsIn(message, s.place_as_written) && !(s.company && appearsIn(message, s.company))) {
      warnings.push(`AI suggested "${label}", which is not in the message. Ignored.`);
      continue;
    }
    const stop: Stop = {
      id: uid(),
      kind: s.kind,
      raw: s.place_as_written,
      name: s.company || titleCase(s.place_as_written),
      company: s.company || undefined,
      address: s.address && appearsIn(message, s.address) ? s.address : undefined,
      roads: s.roads_to_reach_it.map(normRoad).filter((r) => writtenRoads.has(r)),
      geoStatus: "missing",
    };
    if (s.lat != null && s.lng != null) {
      const real = writtenCoords.find((c) => Math.abs(c.lat - s.lat!) < 1e-5 && Math.abs(c.lng - s.lng!) < 1e-5);
      if (real) {
        stop.coords = { lat: real.lat, lng: real.lng };
        stop.geoStatus = "given";
        stop.geoLabel = `Coordinates from message (${real.text.trim()})`;
      } else warnings.push(`AI gave coordinates for "${label}" that are not in the message. Ignored.`);
    }
    stops.push(stop);
  }
  return { stops, roads: [...new Set(stops.flatMap((s) => s.roads))], notes: out.notes, warnings, parser: "ai" };
}
