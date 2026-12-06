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
  const names = new Intl.DisplayNames(["ro"], { type: "region" });
  const countries = [...new Set(stops.map((x) => (x.countryCode ? names.of(x.countryCode) : x.country)).filter(Boolean))];
  const checks = s?.roadChecks ?? [];
  const bad = checks.filter((c) => c.status === "not-found");
  const checkpoints = stops.filter((x) => x.kind !== "origin" && x !== dest).length;

  const tiles: [string, string][] = [
    ["Plecare", origin ? origin.name : "Poziția ta"],
    ["Destinație", dest ? dest.company || dest.name : "-"],
    ["Distanță", s ? `${Math.round(s.distanceKm)} km` : "—"],
    ["Timp de condus (estimare mașină)", s ? fmtDuration(s.durationMin) : "—"],
    ["Puncte de control", String(checkpoints)],
    ["Țări (după opriri)", countries.join(" → ") || "—"],
  ];
  return (
    <section className="panel space-y-4">
      <h2 className="label">Informații rută</h2>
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
          <span className="text-muted">Drumuri cerute:</span> {route.roads.join(", ") || "niciunul"}
        </div>
        <div>
          <span className="text-muted">Profil camion:</span> {profileName}
        </div>
        <div>
          <span className="text-muted">Validare:</span>{" "}
          {s ? (
            <span className={s.truckVerified ? "text-accent" : "text-amber-300"}>
              {s.truckVerified ? "Verificat pentru camion" : `Neverificat pentru camion · ${s.provider}`}
            </span>
          ) : (
            <span className="text-muted">Ruta pe drum nu e calculată încă</span>
          )}
        </div>
        <div className="text-muted">Taxe de drum: încă indisponibile (necesită un serviciu de rutare pentru camioane).</div>
        <p className="text-xs text-muted">
          Timpul de condus este doar o estimare pe drum. Nu include limitele legale de condus și pauzele (UE 561/2006: pauză de
          45 min după 4,5 h, maxim 9 h pe zi).
        </p>
      </div>
      {checks.length > 0 && (
        <div>
          <h3 className="label mb-2">Verificare drumuri ({checks.length - bad.length} din {checks.length} găsite pe ruta calculată)</h3>
          <ul className="grid gap-1 text-sm sm:grid-cols-2">
            {checks.map((c, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className={c.status === "used" ? "text-accent" : c.status === "not-found" ? "text-warn" : "text-muted"}>
                  {c.status === "used" ? "✓" : c.status === "not-found" ? "⚠" : "?"}
                </span>
                <b>{c.road}</b> spre {stops[c.toIndex]?.name}
                {c.status === "not-found" && <span className="text-xs text-amber-300">nu apare pe ruta calculată</span>}
              </li>
            ))}
          </ul>
          {bad.length > 0 && (
            <p className="mt-2 text-xs text-muted">
              ⚠ înseamnă că ruta calculată a mers pe alt drum între acele puncte. Google Maps și Waze pot face la fel: urmează
              indicatoarele pentru drumul coordonatorului sau adaugă un punct de control în plus pe acel drum.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
