// Deterministic parser for coordinator messages.
// It never invents data: every stop, road and coordinate it returns is copied from the message.
import type { LatLng, ParsedMessage, Stop, StopKind } from "./types";
import { norm, normRoad, titleCase, uid } from "./text";

const ROAD_PREFIX = "(?:AP|AE|AG|RN|RD|DN|SS|SR|CN|CM|BAB|A|N|D|E|M|B|R|L|C|S|I)";
// Road numbers such as A63, A-63, A 63, N10, D951, AP-8, E5. Not followed by a decimal (to skip N49.15 coordinates).
const ROAD_RE = new RegExp(`(?<![\\p{L}\\d])${ROAD_PREFIX}\\s?-?\\s?\\d{1,4}[A-Z]?(?![\\d.,]\\d)(?![\\p{L}\\d])`, "giu");

const HEADER = {
  loading: /^(?:[iî]nc[aă]rcare|loading|load|pick[\s-]?up|carga|chargement|beladung|ladestelle|carico|za[łl]adunek|incarcare)\b/i,
  unloading:
    /^(?:desc[aă]rcare|unloading|unload|delivery|deliver|drop|descarga|d[ée]chargement|livraison|entladung|entladestelle|abladen|scarico|roz[łl]adunek|consignee|destina[țt]ie|destination)\b/i,
  coords: /^(?:coordinate|coordinates|coordonate|coords?|gps|koordinaten|coordonn[ée]es|coordenadas|wsp[oó][łl]rz[eę]dne|location)\b/i,
  route: /^(?:route|ruta|rut[aă]|traseu|traseul|itinerariu|itin[ée]raire|itinerary|percorso|trasa|road|roads|drum)\b/i,
  origin: /^(?:origin|start|from|plecare|departure|salida|d[ée]part|abfahrt|pornire)\b/i,
  notes: /^(?:note|notes|obs|observa[țt]ii|info|remarks?|bemerkung|attention|aten[țt]ie|important)\b/i,
};

const COMPANY_RE =
  /\b(?:gmbh|ag|kg|srl|s\.r\.l\.|sa|s\.a\.|sas|sarl|sl|s\.l\.|spa|s\.p\.a\.|ltd|llc|inc|bv|b\.v\.|nv|sp\.?\s?z\s?o\.?o\.?|oy|ab|as|a\/s|kft|s\.r\.o\.|d\.o\.o\.|co\.?|company|logistics|transport|warehouse|depot|plant|europe)\b/i;

const COUNTRIES = [
  "germany", "deutschland", "france", "spain", "espana", "españa", "italy", "italia", "romania", "românia",
  "poland", "polska", "portugal", "belgium", "netherlands", "austria", "österreich", "switzerland", "schweiz",
  "czech republic", "czechia", "hungary", "slovakia", "slovenia", "croatia", "bulgaria", "luxembourg", "denmark",
  "sweden", "norway", "finland", "united kingdom", "uk", "ireland", "lithuania", "latvia", "estonia", "greece",
];

const FILLER = /\b(?:via|dir|direction|directia|direcția|spre|catre|către|to|towards|richtung|direccion|dirección|vers|exit|iesire|ieșire|then|apoi|si|și|and|until|pana la|până la)\b/giu;

type Coord = LatLng & { text: string };

export function findCoords(text: string): Coord[] {
  const out: Coord[] = [];
  const num = (s: string) => parseFloat(s.replace(",", "."));
  const seen = new Set<string>();
  const push = (lat: number, lng: number, t: string) => {
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return;
    const k = `${lat.toFixed(6)},${lng.toFixed(6)}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ lat, lng, text: t });
  };
  // N49.152969 E9.135130 / N 49,152969, E 9,135130
  for (const m of text.matchAll(/([NS])\s*(\d{1,2}[.,]\d+)°?\s*[,;/]?\s*([EW])\s*(\d{1,3}[.,]\d+)°?/gi)) {
    push((m[1].toUpperCase() === "S" ? -1 : 1) * num(m[2]), (m[3].toUpperCase() === "W" ? -1 : 1) * num(m[4]), m[0]);
  }
  // 49.152969 N, 9.135130 E
  for (const m of text.matchAll(/(\d{1,2}\.\d+)°?\s*([NS])\s*[,;/]?\s*(\d{1,3}\.\d+)°?\s*([EW])/gi)) {
    push((m[2].toUpperCase() === "S" ? -1 : 1) * num(m[1]), (m[4].toUpperCase() === "W" ? -1 : 1) * num(m[3]), m[0]);
  }
  // 49.152969, 9.135130 (also inside Google Maps links)
  for (const m of text.matchAll(/(?<![\d.])(-?\d{1,2}\.\d{4,})\s*,\s*(-?\d{1,3}\.\d{4,})(?![\d])/g)) {
    push(num(m[1]), num(m[2]), m[0]);
  }
  return out;
}

export function findRoads(text: string): string[] {
  return [...text.matchAll(ROAD_RE)].map((m) => normRoad(m[0]));
}

function headerOf(line: string): keyof typeof HEADER | null {
  const l = line.trim();
  for (const k of Object.keys(HEADER) as (keyof typeof HEADER)[]) {
    if (HEADER[k].test(l)) {
      // A header is a short line, or "HEADER: content". "Route A63 Bordeaux" counts as route content.
      if (k === "route" && !/^[^:]{0,25}:/.test(l) && l.split(/\s+/).length > 2) continue;
      return k;
    }
  }
  return null;
}

function afterColon(line: string): string {
  const i = line.indexOf(":");
  if (i < 0) {
    // "DESCARCARE 1" -> nothing after header
    return "";
  }
  return line.slice(i + 1).trim();
}

function makeStop(kind: StopKind, raw: string, extra: Partial<Stop> = {}): Stop {
  return {
    id: uid(),
    kind,
    raw,
    name: titleCase(raw),
    roads: [],
    geoStatus: "missing",
    ...extra,
  };
}

/** Parse "Fuyao Europe GmbH, Ohmstraße 1, 74211 Leingarten, Germany" (one or more lines). */
export function parseAddressBlock(lines: string[]): { company?: string; address: string; city?: string; country?: string } {
  const parts = lines
    .flatMap((l) => l.split(/\s*[,;]\s*/))
    .map((p) => p.trim())
    .filter(Boolean);
  let company: string | undefined;
  if (parts.length > 1 && (COMPANY_RE.test(parts[0]) || (!/\d/.test(parts[0]) && parts.slice(1).some((p) => /\d/.test(p))))) {
    company = parts.shift();
  }
  const address = parts.join(", ");
  let city: string | undefined;
  const pc = address.match(/\b(?:[A-Z]{1,2}-?)?\d{4,5}\s+([\p{L}][\p{L}\s.\-']+?)(?:,|$)/u);
  if (pc) city = pc[1].trim();
  let country: string | undefined;
  for (const p of parts) if (COUNTRIES.includes(p.toLowerCase())) country = p;
  if (!city) {
    const nonCountry = parts.filter((p) => !COUNTRIES.includes(p.toLowerCase()) && !/\d/.test(p));
    city = nonCountry[nonCountry.length - 1];
  }
  return { company, address, city, country };
}

/** Split one route line into place pieces with their roads. */
export function parseRouteLine(line: string): { place?: string; roads: string[] }[] {
  const pieces = line
    .split(/\s*(?:->|→|=>|➡|>|–|—|\s-\s|,|;|\||\/)\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  return pieces.map((p) => {
    const roads = findRoads(p);
    let rest = p.replace(ROAD_RE, " ").replace(/[()\[\]]/g, " ").replace(FILLER, " ");
    rest = rest.replace(/^\s*\d+[.)]\s*/, "").replace(/[:.]+$/, "").replace(/\s+/g, " ").trim();
    // Ignore leftovers that are not place names (single letters, numbers).
    if (rest.length < 2 || /^\d+$/.test(rest)) return { roads };
    return { place: rest, roads };
  });
}

export function parseMessage(message: string): ParsedMessage {
  const lines = message.replace(/\r/g, "").split("\n").map((l) => l.trim());
  const warnings: string[] = [];
  const notes: string[] = [];

  type Block = { kind: "loading" | "unloading"; lines: string[]; coords?: Coord; label: string };
  const blocks: Block[] = [];
  const routeLines: string[] = [];
  const looseCoords: Coord[] = [];
  let originRaw: string | undefined;
  let section: keyof typeof HEADER | null = null;
  let current: Block | null = null;

  for (const line of lines) {
    if (!line) continue;
    const h = headerOf(line);
    let content = line;
    if (h) {
      section = h;
      content = afterColon(line);
      if (h === "loading" || h === "unloading") {
        current = { kind: h, lines: [], label: line.replace(/:.*$/, "").trim() };
        blocks.push(current);
      }
      if (h === "origin" && content) {
        originRaw = content;
        continue;
      }
      if (!content) continue;
    }
    const coords = findCoords(content);
    if (coords.length) {
      const target = section === "coords" || section === "loading" || section === "unloading" ? blocks[blocks.length - 1] : undefined;
      if (target && !target.coords) target.coords = coords[0];
      else looseCoords.push(...coords);
      const rest = coords.reduce((s, c) => s.replace(c.text, ""), content).replace(/https?:\S+/g, "").trim();
      if (!rest || rest.length < 3) continue;
      content = rest;
    }
    switch (section) {
      case "loading":
      case "unloading":
        current?.lines.push(content);
        break;
      case "route":
        routeLines.push(content);
        break;
      case "origin":
        if (!originRaw) originRaw = content;
        break;
      case "coords":
        notes.push(content);
        break;
      default:
        // Outside any section: a line made of places/roads joined by arrows is a route line.
        if (/->|→|=>|>/.test(content) || (findRoads(content).length && content.split(/\s+/).length <= 4)) routeLines.push(content);
        else notes.push(content);
    }
  }

  // Route checkpoints, in the exact order written.
  const routeStops: Stop[] = [];
  let pendingRoads: string[] = [];
  for (const rl of routeLines) {
    for (const piece of parseRouteLine(rl)) {
      if (!piece.place) {
        pendingRoads.push(...piece.roads);
        continue;
      }
      const s = makeStop("checkpoint", piece.place, { roads: dedupe([...pendingRoads, ...piece.roads]) });
      pendingRoads = [];
      routeStops.push(s);
    }
  }
  if (pendingRoads.length) warnings.push(`Drumul/drumurile ${pendingRoads.join(", ")} de la finalul rutei nu au niciun loc după ele.`);

  // Origin: explicit, else the first place of the route list.
  let origin: Stop | undefined;
  if (originRaw) {
    origin = makeStop("origin", originRaw);
  } else if (routeStops.length > 1) {
    origin = routeStops.shift()!;
    origin.kind = "origin";
    if (origin.roads.length) {
      // A road before the first place belongs to the leg leaving it.
      if (routeStops[0]) routeStops[0].roads = dedupe([...origin.roads, ...routeStops[0].roads]);
      origin.roads = [];
    }
  }

  const loadStops: Stop[] = [];
  const unloadStops: Stop[] = [];
  for (const b of blocks) {
    if (!b.lines.length && !b.coords) continue;
    const a = parseAddressBlock(b.lines);
    const raw = b.lines.join(", ");
    const s = makeStop(b.kind, a.company || a.city || raw || b.label, {
      company: a.company,
      address: a.address || undefined,
      note: b.label,
    });
    s.name = a.company ? a.company : titleCase(a.city || raw);
    if (a.country) s.country = a.country;
    if (b.coords) {
      s.coords = { lat: b.coords.lat, lng: b.coords.lng };
      s.geoStatus = "given";
      s.geoLabel = `Coordonate din mesaj (${b.coords.text.trim()})`;
    }
    (b.kind === "loading" ? loadStops : unloadStops).push(s);
  }

  // A lone coordinate pair with no unloading block becomes the destination.
  if (!unloadStops.length && looseCoords.length) {
    const c = looseCoords[looseCoords.length - 1];
    unloadStops.push(
      makeStop("destination", `${c.lat}, ${c.lng}`, {
        name: "Destinație (GPS)",
        coords: { lat: c.lat, lng: c.lng },
        geoStatus: "given",
        geoLabel: "Coordonate din mesaj",
      }),
    );
  } else if (looseCoords.length) {
    warnings.push(`Am găsit ${looseCoords.length} pereche/perechi de coordonate fără oprire asociată: ${looseCoords.map((c) => c.text.trim()).join("; ")}`);
  }

  const stops: Stop[] = [];
  if (origin) stops.push(origin);
  stops.push(...loadStops, ...routeStops, ...unloadStops);
  // The last stop is the final destination.
  if (stops.length) {
    const last = stops[stops.length - 1];
    if (last.kind !== "origin") last.kind = "destination";
  }
  if (!origin && stops.length) warnings.push("Nu am găsit punctul de plecare: navigația va porni de la poziția ta.");
  if (!stops.some((s) => s.kind === "destination")) warnings.push("Nu am găsit destinația. Adaug-o manual.");
  if (unloadStops.length > 1) warnings.push("Am găsit mai multe locuri de descărcare: sunt păstrate în ordinea din mesaj. Verifică ordinea.");
  if (loadStops.length && routeStops.length)
    warnings.push("Locul de încărcare a fost pus înaintea punctelor de control (presupunere). Verifică ordinea.");

  const roads = dedupe(stops.flatMap((s) => s.roads));
  return { stops, roads, notes, warnings, parser: "rules" };
}

function dedupe<T>(a: T[]): T[] {
  return [...new Set(a)];
}

/** True if `name` (a place the AI returned) really appears in the message. */
export function appearsIn(message: string, name: string): boolean {
  const m = ` ${norm(message)} `;
  const n = norm(name);
  return !!n && m.includes(` ${n} `);
}
