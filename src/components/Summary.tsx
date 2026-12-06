"use client";
import type { SavedRoute } from "@/lib/types";

function fmtDuration(min: number) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return `${h} h ${m.toString().padStart(2, "0")} min`;
}

export function Summary({ route, profileName }: { route: SavedRoute; profileName: string }) {
  const stops = route.edited;
  const s = route.summary;
  const origin = stops[0];
  const dest = stops[stops.length - 1];
  const countries = [...new Set(stops.map((x) => x.country).filter(Boolean))];
  const checks = s?.roadChecks ?? [];
  const bad = checks.filter((c) => c.status === "not-found");
  const checkpoints = stops.filter((x) => x.kind !== "origin" && x !== dest).length;

  const tiles: [string, string][] = [
    ["Origin", origin ? origin.name : "Your position"],
    ["Destination", dest ? dest.company || dest.name : "-"],
    ["Distance", s ? `${Math.round(s.distanceKm)} km` : "—"],
    ["Driving time (car estimate)", s ? fmtDuration(s.durationMin) : "—"],
    ["Checkpoints", String(checkpoints)],
    ["Countries (from stops)", countries.join(" → ") || "—"],
  ];
  return (
    <section className="panel space-y-4">
      <h2 className="label">Route information</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {tiles.map(([k, v]) => (
          <div key={k} className="rounded-xl bg-panel2 p-3">
            <div className="text-[11px] uppercase tracking-wider text-muted">{k}</div>
            <div className="mt-1 font-semibold">{v}</div>
          </div>
        ))}
      </div>
      <div className="space-y-1 text-sm">
        <div>
          <span className="text-muted">Roads requested:</span> {route.roads.join(", ") || "none"}
        </div>
        <div>
          <span className="text-muted">Truck profile:</span> {profileName}
        </div>
        <div>
          <span className="text-muted">Validation:</span>{" "}
          {s ? (
            <span className={s.truckVerified ? "text-accent" : "text-amber-300"}>
              {s.truckVerified ? "Truck-verified" : `Not truck-verified · ${s.provider}`}
            </span>
          ) : (
            <span className="text-muted">Road route not calculated yet</span>
          )}
        </div>
        <div className="text-muted">Tolls: not available yet (needs a truck routing provider).</div>
        <p className="text-xs text-muted">
          Driving time is a road estimate only. It does not include legal driving limits and rest periods (EU 561/2006: 45 min
          break after 4.5 h, max 9 h per day).
        </p>
      </div>
      {checks.length > 0 && (
        <div>
          <h3 className="label mb-2">Roads check ({checks.length - bad.length} of {checks.length} found on the calculated route)</h3>
          <ul className="grid gap-1 text-sm sm:grid-cols-2">
            {checks.map((c, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className={c.status === "used" ? "text-accent" : c.status === "not-found" ? "text-warn" : "text-muted"}>
                  {c.status === "used" ? "✓" : c.status === "not-found" ? "⚠" : "?"}
                </span>
                <b>{c.road}</b> to {stops[c.toIndex]?.name}
                {c.status === "not-found" && <span className="text-xs text-amber-300">not on calculated route</span>}
              </li>
            ))}
          </ul>
          {bad.length > 0 && (
            <p className="mt-2 text-xs text-muted">
              ⚠ means the road calculator went another way between those checkpoints. Google Maps and Waze may do the same:
              follow the road signs for the coordinator&apos;s road, or add an extra checkpoint on that road.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
