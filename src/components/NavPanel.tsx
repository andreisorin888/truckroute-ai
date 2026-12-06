"use client";
import { useEffect, useRef, useState } from "react";
import type { SavedRoute } from "@/lib/types";
import { googleLegs, wazeUrl } from "@/lib/navlinks";
import { useSettings } from "@/lib/storage";
import { haversineKm } from "@/lib/text";

export function NavPanel({ route, onWazeIndex }: { route: SavedRoute; onWazeIndex: (i: number) => void }) {
  const { settings } = useSettings();
  const stops = route.edited;
  const [tab, setTab] = useState<"google" | "waze">("google");
  if (stops.length === 0) return null;
  const missing = stops.filter((s) => !s.coords).length;

  return (
    <section className="panel space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <button
          className={`btn text-base ${tab === "google" ? "btn-primary" : "btn-ghost"}`}
          onClick={() => setTab("google")}
        >
          OPEN IN GOOGLE MAPS
        </button>
        <button className={`btn text-base ${tab === "waze" ? "btn-primary" : "btn-ghost"}`} onClick={() => setTab("waze")}>
          OPEN IN WAZE
        </button>
      </div>
      {missing > 0 && (
        <p className="rounded-xl bg-warn/10 p-3 text-sm text-amber-200">
          {missing} place(s) are not located yet. Their names are sent as text, so the navigation app may pick a different
          place. Fix them in the list below.
        </p>
      )}
      {tab === "google" ? (
        <GoogleLegs route={route} max={settings.googleMaxWaypoints} fromCurrent={settings.startFromCurrentPosition} />
      ) : (
        <WazeSteps route={route} onIndex={onWazeIndex} radiusKm={settings.autoAdvanceKm} />
      )}
    </section>
  );
}

function GoogleLegs({ route, max, fromCurrent }: { route: SavedRoute; max: number; fromCurrent: boolean }) {
  const stops = route.edited;
  const legs = googleLegs(stops, max, fromCurrent);
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        Google Maps opens with every checkpoint as a stop, in the coordinator&apos;s order.
        {legs.length > 1 &&
          ` A Google link holds at most ${max} stops, so the route is split into ${legs.length} connected legs: start the next leg when you reach the last stop of the current one.`}
      </p>
      {legs.map((l) => {
        const from = l.fromIndex < 0 ? "Your position" : stops[l.fromIndex].name;
        const to = stops[l.toIndex];
        const via = l.stopIndexes.filter((i) => i !== l.fromIndex && i !== l.toIndex);
        return (
          <a
            key={l.index}
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-xl border border-line bg-panel2 p-4 transition hover:border-accent active:scale-[0.99]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-accent">
                {legs.length > 1 ? `Leg ${l.index + 1} of ${legs.length}` : "Full route"}
              </span>
              <span className="text-xs text-muted">{via.length} stops in between</span>
            </div>
            <div className="mt-1 text-lg font-semibold">
              {from} → {to.company || to.name}
            </div>
            <div className="mt-1 text-xs text-muted">via {via.map((i) => stops[i].name).join(" · ") || "direct"}</div>
          </a>
        );
      })}
      <p className="text-xs text-muted">
        Between checkpoints Google chooses its own roads (car routing). The roads check below shows where that may differ
        from the coordinator&apos;s roads. On a phone, these links open in the Google Maps app; if they open in a browser
        instead, set Settings → Google stops per link to 3.
      </p>
    </div>
  );
}

function WazeSteps({ route, onIndex, radiusKm }: { route: SavedRoute; onIndex: (i: number) => void; radiusKm: number }) {
  const stops = route.edited;
  const first = stops[0]?.kind === "origin" && stops.length > 1 ? 1 : 0;
  const idx = Math.min(Math.max(route.wazeIndex ?? first, first), stops.length - 1);
  const target = stops[idx];
  const [follow, setFollow] = useState(false);
  const [distKm, setDistKm] = useState<number | null>(null);
  const idxRef = useRef(idx);
  useEffect(() => {
    idxRef.current = idx;
  }, [idx]);

  useEffect(() => {
    if (!follow || !("geolocation" in navigator)) return;
    const w = navigator.geolocation.watchPosition(
      (p) => {
        const t = stops[idxRef.current];
        if (!t?.coords) return;
        const d = haversineKm({ lat: p.coords.latitude, lng: p.coords.longitude }, t.coords);
        setDistKm(d);
        if (d <= radiusKm && idxRef.current < stops.length - 1) {
          onIndex(idxRef.current + 1);
          navigator.vibrate?.(300);
        }
      },
      () => setFollow(false),
      { enableHighAccuracy: true, maximumAge: 15000 },
    );
    return () => navigator.geolocation.clearWatch(w);
  }, [follow, stops, radiusKm, onIndex]);

  const done = idx >= stops.length - 1 && route.wazeIndex === stops.length;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        Waze takes one destination per link, so TruckRoute sends you checkpoint by checkpoint, in order. When you reach
        a checkpoint, come back here and open the next one (or turn on auto-next).
      </p>
      {!done && target && (
        <div className="rounded-xl border border-accent/60 bg-panel2 p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-accent">
            Next checkpoint {idx - first + 1} of {stops.length - first}
          </div>
          <div className="mt-1 text-xl font-bold">{target.company || target.name}</div>
          {target.roads.length > 0 && <div className="text-sm text-muted">Coordinator road: {target.roads.join(", ")}</div>}
          {distKm != null && <div className="text-sm text-muted">{distKm.toFixed(1)} km away (straight line)</div>}
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <a className="btn btn-primary text-lg" href={wazeUrl(target)} target="_blank" rel="noopener noreferrer">
              NAVIGATE WITH WAZE
            </a>
            <button className="btn btn-ghost" onClick={() => onIndex(idx < stops.length - 1 ? idx + 1 : stops.length)}>
              {idx < stops.length - 1 ? "✓ Reached, next checkpoint" : "✓ Arrived at destination"}
            </button>
          </div>
        </div>
      )}
      {done && <p className="rounded-xl bg-accent/15 p-3 text-accent">Destination reached. Drive safe.</p>}
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" className="h-5 w-5 accent-[#22e07a]" checked={follow} onChange={(e) => setFollow(e.target.checked)} />
        Auto-next: when this page is open and you are within {radiusKm} km of the checkpoint, move to the next one
      </label>
      <ol className="space-y-1">
        {stops.map((s, i) => (
          <li key={s.id}>
            <button
              onClick={() => onIndex(i)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm ${
                i === idx && !done ? "bg-accent/15 text-white" : i < idx || done ? "text-muted line-through" : "text-white"
              }`}
            >
              <span className="w-6 text-right font-mono text-xs text-muted">{i === 0 && s.kind === "origin" ? "S" : i}</span>
              {s.company || s.name}
              {s.roads.length > 0 && <span className="text-xs text-muted">({s.roads.join(", ")})</span>}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
