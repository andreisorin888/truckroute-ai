// Core data model for TruckRoute AI.

export type LatLng = { lat: number; lng: number };

export type StopKind = "origin" | "checkpoint" | "loading" | "unloading" | "destination";

export type GeoStatus =
  | "given" // coordinates came from the coordinator message: never replaced
  | "found" // geocoded with one clear match
  | "ambiguous" // geocoded, but other places with the same name exist: driver should confirm
  | "manual" // set or corrected by the driver
  | "missing"; // not located yet

export type Candidate = LatLng & { label: string; name?: string; type?: string; country?: string; countryCode?: string };

export type Stop = {
  id: string;
  kind: StopKind;
  /** Name as written in the coordinator message (e.g. "BORDEAUX"). */
  raw: string;
  /** Clean display name (e.g. "Bordeaux"). */
  name: string;
  company?: string;
  address?: string;
  /** Road(s) the coordinator asked to use to reach this stop (e.g. ["A63"]). */
  roads: string[];
  coords?: LatLng;
  geoStatus: GeoStatus;
  geoLabel?: string;
  country?: string;
  countryCode?: string;
  candidates?: Candidate[];
  note?: string;
};

export type ParsedMessage = {
  stops: Stop[];
  roads: string[];
  notes: string[];
  warnings: string[];
  parser: "rules" | "ai";
};

export type RoadCheck = {
  /** index of the stop this leg arrives at */
  toIndex: number;
  road: string;
  status: "used" | "not-found" | "unknown";
};

export type RouteSummary = {
  provider: string;
  truckVerified: boolean;
  distanceKm: number;
  durationMin: number;
  geometry: [number, number][]; // [lat, lng]
  legs: { distanceKm: number; durationMin: number; refs: string[] }[];
  roadChecks: RoadCheck[];
  warnings: string[];
};

export type TruckProfile = {
  id: string;
  name: string;
  vehicleType: string;
  lengthM: number;
  heightM: number;
  widthM: number;
  weightT: number;
  axles: number;
  trailer: string;
  adr: string; // "No" or class
  euroClass: string;
};

export type SavedRoute = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  message: string;
  original: Stop[]; // as extracted from the coordinator message
  edited: Stop[]; // current, possibly edited by the driver
  roads: string[];
  notes: string[];
  warnings: string[];
  parser: "rules" | "ai";
  truckProfileId?: string;
  summary?: RouteSummary;
  /** Waze step-by-step progress: index of the stop currently being driven to. */
  wazeIndex?: number;
};
