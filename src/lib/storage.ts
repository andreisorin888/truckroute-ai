"use client";
// v1 storage: the phone's browser (localStorage). Swap for the server database (PostgreSQL + Prisma)
// once the app is hosted; keep these function signatures.
import { useCallback, useSyncExternalStore } from "react";
import type { SavedRoute, TruckProfile } from "./types";
import { uid } from "./text";

export type Settings = {
  googleMaxWaypoints: 9 | 3;
  startFromCurrentPosition: boolean;
  autoAdvanceKm: number;
};

export const DEFAULT_SETTINGS: Settings = { googleMaxWaypoints: 9, startFromCurrentPosition: false, autoAdvanceKm: 2 };

export const DEFAULT_PROFILE: TruckProfile = {
  id: "default",
  name: "Cap tractor + semiremorcă",
  vehicleType: "Cap tractor + semiremorcă",
  lengthM: 16.5,
  heightM: 4.0,
  widthM: 2.55,
  weightT: 40,
  axles: 5,
  trailer: "Semiremorcă",
  adr: "Nu",
  euroClass: "Euro 6",
};

const K = { routes: "tr.routes", profiles: "tr.profiles", activeProfile: "tr.activeProfile", settings: "tr.settings" };

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, v: unknown) {
  localStorage.setItem(key, JSON.stringify(v));
  window.dispatchEvent(new Event("tr-storage"));
}

const parsedCache = new Map<string, { raw: string | null; val: unknown }>();
function subscribe(cb: () => void) {
  window.addEventListener("tr-storage", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("tr-storage", cb);
    window.removeEventListener("storage", cb);
  };
}

function useStored<T>(key: string, fallback: T): [T, (v: T) => void, boolean] {
  const val = useSyncExternalStore(
    subscribe,
    () => {
      const raw = localStorage.getItem(key);
      const c = parsedCache.get(key);
      if (c && c.raw === raw) return c.val as T;
      const v = read(key, fallback);
      parsedCache.set(key, { raw, val: v });
      return v;
    },
    () => fallback,
  );
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const set = useCallback((v: T) => write(key, v), [key]);
  return [val, set, ready];
}

export function useSettings() {
  const [s, set, ready] = useStored<Settings>(K.settings, DEFAULT_SETTINGS);
  return { settings: { ...DEFAULT_SETTINGS, ...s }, setSettings: set, ready };
}

export function useProfiles() {
  const [profiles, setProfiles, ready] = useStored<TruckProfile[]>(K.profiles, [DEFAULT_PROFILE]);
  const [activeId, setActiveId] = useStored<string>(K.activeProfile, "default");
  const list = profiles.length ? profiles : [DEFAULT_PROFILE];
  const active = list.find((p) => p.id === activeId) ?? list[0];
  return {
    profiles: list,
    active,
    ready,
    setActive: (id: string) => setActiveId(id),
    save: (p: TruckProfile) => setProfiles(list.some((x) => x.id === p.id) ? list.map((x) => (x.id === p.id ? p : x)) : [...list, p]),
    remove: (id: string) => setProfiles(list.filter((x) => x.id !== id)),
    create: (): TruckProfile => ({ ...DEFAULT_PROFILE, id: uid(), name: "Camion nou" }),
  };
}

export function useRoutes() {
  const [routes, setRoutes, ready] = useStored<SavedRoute[]>(K.routes, []);
  return {
    routes,
    ready,
    upsert: (r: SavedRoute) => {
      const all = read<SavedRoute[]>(K.routes, []);
      const i = all.findIndex((x) => x.id === r.id);
      if (i >= 0) all[i] = r;
      else all.unshift(r);
      write(K.routes, all.slice(0, 200));
    },
    remove: (id: string) => setRoutes(routes.filter((r) => r.id !== id)),
    duplicate: (id: string) => {
      const r = routes.find((x) => x.id === id);
      if (!r) return;
      const now = new Date().toISOString();
      setRoutes([{ ...structuredClone(r), id: uid(), title: `${r.title} (copie)`, createdAt: now, updatedAt: now }, ...routes]);
    },
  };
}

export function getRoute(id: string): SavedRoute | undefined {
  return read<SavedRoute[]>(K.routes, []).find((r) => r.id === id);
}
