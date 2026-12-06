"use client";
import { useState } from "react";
import type { RouteSummary, Stop } from "@/lib/types";
import { uid } from "@/lib/text";

const STATUS: Record<Stop["geoStatus"], [string, string]> = {
  given: ["GPS din mesaj", "text-accent"],
  found: ["Găsit", "text-muted"],
  ambiguous: ["Verifică: sunt mai multe locuri cu acest nume", "text-warn"],
  manual: ["Setat de tine", "text-cp"],
  missing: ["Negăsit", "text-bad"],
};

export function StopEditor({
  stops,
  summary,
  selected,
  onSelect,
  onChange,
  canReset,
  onReset,
}: {
  stops: Stop[];
  summary?: RouteSummary;
  selected: number | null;
  onSelect: (i: number | null) => void;
  onChange: (stops: Stop[], relocateIndex?: number) => void;
  canReset: boolean;
  onReset: () => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= stops.length) return;
    const n = [...stops];
    [n[i], n[j]] = [n[j], n[i]];
    onChange(fixKinds(n));
  };
  const remove = (i: number) => onChange(fixKinds(stops.filter((_, k) => k !== i)));
  const insertAfter = (i: number) => {
    const s: Stop = { id: uid(), kind: "checkpoint", raw: "", name: "Punct nou", roads: [], geoStatus: "missing" };
    const n = [...stops];
    n.splice(i + 1, 0, s);
    onChange(fixKinds(n));
    setOpen(s.id);
  };

  return (
    <section className="panel space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="label">Ordinea rutei ({stops.length} opriri)</h2>
        <button className="btn btn-ghost min-h-10 text-sm" disabled={!canReset} onClick={onReset}>
          REVINO LA RUTA COORDONATORULUI
        </button>
      </div>
      <ol className="space-y-2">
        {stops.map((s, i) => {
          const leg = summary?.legs[i - 1];
          const checks = summary?.roadChecks.filter((c) => c.toIndex === i) ?? [];
          const isOpen = open === s.id;
          return (
            <li key={s.id} className={`rounded-xl border bg-panel2 ${selected === i ? "border-accent" : "border-line"}`}>
              <div className="flex items-center gap-3 p-3">
                <button
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold"
                  style={{ background: i === 0 && s.kind === "origin" ? "#22c55e" : i === stops.length - 1 ? "#ef4444" : "#3b82f6" }}
                  onClick={() => onSelect(selected === i ? null : i)}
                  title="Arată pe hartă"
                >
                  {i === 0 && s.kind === "origin" ? "S" : i === stops.length - 1 ? "D" : i}
                </button>
                <button className="min-w-0 flex-1 text-left" onClick={() => setOpen(isOpen ? null : s.id)}>
                  <div className="truncate font-semibold">
                    {s.company || s.name}
                    {s.roads.length > 0 && <span className="ml-2 text-xs font-normal text-muted">prin {s.roads.join(", ")}</span>}
                  </div>
                  <div className="truncate text-xs">
                    <span className={STATUS[s.geoStatus][1]}>{STATUS[s.geoStatus][0]}</span>
                    {s.address && <span className="text-muted"> · {s.address}</span>}
                    {!s.address && s.geoLabel && <span className="text-muted"> · {s.geoLabel}</span>}
                    {leg && <span className="text-muted"> · {Math.round(leg.distanceKm)} km</span>}
                    {checks.some((c) => c.status === "not-found") && <span className="text-warn"> · drum neconfirmat</span>}
                  </div>
                </button>
                <div className="flex shrink-0 flex-col">
                  <button className="px-2 text-muted hover:text-white" aria-label="Mută în sus" onClick={() => move(i, -1)}>
                    ▲
                  </button>
                  <button className="px-2 text-muted hover:text-white" aria-label="Mută în jos" onClick={() => move(i, 1)}>
                    ▼
                  </button>
                </div>
              </div>
              {isOpen && (
                <StopForm
                  stop={s}
                  onSave={(ns, relocate) => {
                    const n = [...stops];
                    n[i] = ns;
                    onChange(n, relocate ? i : undefined);
                    setOpen(null);
                  }}
                  onRemove={() => remove(i)}
                  onInsertAfter={() => insertAfter(i)}
                />
              )}
            </li>
          );
        })}
      </ol>
      <button className="btn btn-ghost w-full" onClick={() => insertAfter(stops.length - 2)}>
        + Adaugă punct înainte de destinație
      </button>
    </section>
  );
}

function StopForm({
  stop,
  onSave,
  onRemove,
  onInsertAfter,
}: {
  stop: Stop;
  onSave: (s: Stop, relocate: boolean) => void;
  onRemove: () => void;
  onInsertAfter: () => void;
}) {
  const [name, setName] = useState(stop.raw || "");
  const [coords, setCoords] = useState(stop.coords ? `${stop.coords.lat}, ${stop.coords.lng}` : "");
  const [roads, setRoads] = useState(stop.roads.join(", "));
  const [note, setNote] = useState(stop.note ?? "");
  const [err, setErr] = useState<string | null>(null);

  function submit() {
    const base: Stop = {
      ...stop,
      roads: roads.split(/[,\s]+/).map((r) => r.trim().toUpperCase()).filter(Boolean),
      note: note || undefined,
    };
    const origCoords = stop.coords ? `${stop.coords.lat}, ${stop.coords.lng}` : "";
    if (coords.trim() !== origCoords) {
      const m = coords.match(/(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)/);
      if (!m) return setErr("Coordonatele trebuie să arate așa: 49.152969, 9.135130");
      return onSave({ ...base, coords: { lat: +m[1], lng: +m[2] }, geoStatus: "manual", geoLabel: "Coordonate setate de tine" }, false);
    }
    if (name.trim() && name.trim() !== stop.raw) {
      return onSave(
        { ...base, raw: name.trim(), name: name.trim(), address: undefined, coords: undefined, geoStatus: "missing", candidates: [] },
        true,
      );
    }
    onSave(base, false);
  }

  return (
    <div className="space-y-3 border-t border-line p-3">
      {stop.candidates && stop.candidates.length > 1 && stop.geoStatus !== "given" && (
        <div>
          <div className="label mb-1">Care {stop.raw}?</div>
          <div className="space-y-1">
            {stop.candidates.map((c, k) => (
              <button
                key={k}
                className={`block w-full rounded-lg border px-3 py-2 text-left text-sm ${
                  stop.coords && Math.abs(stop.coords.lat - c.lat) < 1e-6 ? "border-accent" : "border-line"
                }`}
                onClick={() =>
                  onSave({ ...stop, coords: { lat: c.lat, lng: c.lng }, geoStatus: "manual", geoLabel: c.label, country: c.country }, false)
                }
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {stop.address && <p className="text-sm text-muted">Adresa din mesaj: {stop.address}</p>}
      <label className="block space-y-1">
        <span className="label">Numele locului</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Oraș, adresă sau firmă" />
      </label>
      <label className="block space-y-1">
        <span className="label">Coordonate (lat, lng)</span>
        <input className="input font-mono" value={coords} onChange={(e) => setCoords(e.target.value)} placeholder="49.152969, 9.135130" />
      </label>
      <label className="block space-y-1">
        <span className="label">Drum(uri) până aici</span>
        <input className="input" value={roads} onChange={(e) => setRoads(e.target.value)} placeholder="A63" />
      </label>
      <label className="block space-y-1">
        <span className="label">Notă</span>
        <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      {err && <p className="text-sm text-red-300">{err}</p>}
      <div className="grid grid-cols-3 gap-2">
        <button className="btn btn-primary" onClick={submit}>
          Salvează
        </button>
        <button className="btn btn-ghost text-sm" onClick={onInsertAfter}>
          + După
        </button>
        <button className="btn btn-ghost text-sm text-red-300" onClick={onRemove}>
          Șterge
        </button>
      </div>
    </div>
  );
}

/** First stop stays origin (if it was), last stop is the destination, the rest keep their kind. */
function fixKinds(stops: Stop[]): Stop[] {
  return stops.map((s, i) => {
    if (i === stops.length - 1) return { ...s, kind: "destination" };
    if (s.kind === "destination") return { ...s, kind: s.company ? "unloading" : "checkpoint" };
    if (s.kind === "origin" && i !== 0) return { ...s, kind: "checkpoint" };
    return s;
  });
}
