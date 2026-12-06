"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ParsedMessage, SavedRoute, Stop } from "@/lib/types";
import { computeRoute, locateAll, locateStop } from "@/lib/plan";
import { getRoute, useProfiles, useRoutes } from "@/lib/storage";
import { uid } from "@/lib/text";
import { StopEditor } from "./StopEditor";
import { NavPanel } from "./NavPanel";
import { Summary } from "./Summary";

const RouteMap = dynamic(() => import("./RouteMap"), {
  ssr: false,
  loading: () => <div className="h-[340px] animate-pulse rounded-2xl bg-panel md:h-[460px]" />,
});

const EXAMPLE = `DESCARCARE 1:

Fuyao Europe GmbH, Ohmstraße 1, 74211 Leingarten, Germany

COORDINATE:
N49.152969 E9.135130

ROUTE:

Irun
A63 BORDEAUX
N10 ANGOULEME
D951 CONFOLENS
D951 BELLAC
N145 GUERET
N145 MONTLUCON
A79 DIGOIN
A79 BEAUNE
A36 BESANCON
A36 MULHOUSE
A35 STRASBOURG
HEILBRONN`;

export function Planner() {
  const [message, setMessage] = useState("");
  const [route, setRoute] = useState<SavedRoute | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const { upsert } = useRoutes();
  const { active: profile } = useProfiles();
  const routeSeq = useRef(0);
  const resultRef = useRef<HTMLDivElement>(null);

  // Open a saved route: /?id=...
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    if (!id) return;
    const r = getRoute(id);
    if (r) {
      // Reading the URL is only possible after mount.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRoute(r);
      setMessage(r.message);
    }
  }, []);

  const save = useCallback(
    (r: SavedRoute) => {
      const next = { ...r, updatedAt: new Date().toISOString() };
      setRoute(next);
      upsert(next);
      return next;
    },
    [upsert],
  );

  const recalc = useCallback(
    async (r: SavedRoute) => {
      const seq = ++routeSeq.current;
      if (r.edited.length < 2 || r.edited.some((s) => !s.coords)) {
        save({ ...r, summary: undefined });
        return;
      }
      setBusy("Calculez ruta pe drumuri reale…");
      try {
        const summary = await computeRoute(r.edited);
        if (seq === routeSeq.current) save({ ...r, summary });
      } catch (e) {
        if (seq === routeSeq.current) {
          setError(`Nu am putut calcula ruta pe drum: ${(e as Error).message}. Linkurile de navigație funcționează în continuare.`);
          save({ ...r, summary: undefined });
        }
      } finally {
        if (seq === routeSeq.current) setBusy(null);
      }
    },
    [save],
  );

  async function generate() {
    setError(null);
    setSelected(null);
    if (!message.trim()) return;
    setBusy("Citesc mesajul coordonatorului…");
    try {
      const res = await fetch("/api/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      const parsed = (await res.json()) as ParsedMessage & { error?: string };
      if (!res.ok) throw new Error(parsed.error);
      const now = new Date().toISOString();
      const dest = parsed.stops[parsed.stops.length - 1];
      let r: SavedRoute = {
        id: uid(),
        title: parsed.stops.length ? `${parsed.stops[0].name} → ${dest.company || dest.name}` : "Rută fără nume",
        createdAt: now,
        updatedAt: now,
        message,
        original: parsed.stops,
        edited: parsed.stops,
        roads: parsed.roads,
        notes: parsed.notes,
        warnings: parsed.warnings,
        parser: parsed.parser,
        truckProfileId: profile.id,
        wazeIndex: 0,
      };
      r = save(r);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
      setBusy(`Caut ${parsed.stops.length} locuri pe hartă…`);
      const located = await locateAll(parsed.stops, (stops) => setRoute((cur) => (cur ? { ...cur, edited: stops } : cur)));
      r = save({ ...r, original: located, edited: located });
      await recalc(r);
    } catch (e) {
      setError((e as Error).message || "Ceva nu a mers");
    } finally {
      setBusy(null);
    }
  }

  const updateStops = useCallback(
    async (stops: Stop[], relocateIndex?: number) => {
      if (!route) return;
      let next = stops;
      if (relocateIndex != null) {
        setBusy("Caut locul…");
        const prev = next.slice(0, relocateIndex).reverse().find((x) => x.coords)?.coords;
        next = [...next];
        next[relocateIndex] = await locateStop(next[relocateIndex], prev);
        setBusy(null);
      }
      const r = save({ ...route, edited: next, summary: undefined, wazeIndex: 0 });
      await recalc(r);
    },
    [route, save, recalc],
  );

  const warnIndexes = useMemo(() => {
    const w = new Set<number>();
    route?.edited.forEach((s, i) => {
      if (s.geoStatus === "ambiguous" || s.geoStatus === "missing") w.add(i);
    });
    route?.summary?.roadChecks.forEach((c) => c.status === "not-found" && w.add(c.toIndex));
    return w;
  }, [route]);

  const edited = route ? JSON.stringify(route.edited.map((s) => [s.name, s.coords, s.roads])) !== JSON.stringify(route.original.map((s) => [s.name, s.coords, s.roads])) : false;

  return (
    <div className="space-y-5">
      <section className="panel space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold tracking-wide">LIPEȘTE MESAJUL COORDONATORULUI</h1>
          <button className="text-sm text-accent underline-offset-2 hover:underline" onClick={() => setMessage(EXAMPLE)}>
            Încarcă exemplul
          </button>
        </div>
        <textarea
          className="input min-h-48 font-mono text-sm leading-relaxed"
          placeholder="Lipește aici instrucțiunile coordonatorului…"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-primary w-full text-lg md:w-auto md:px-10" disabled={!!busy || !message.trim()} onClick={generate}>
            {busy ? "Se lucrează…" : "GENEREAZĂ RUTA"}
          </button>
          <span className="text-sm text-muted">
            Camion: <b className="text-white">{profile.name}</b> · {profile.heightM} m · {profile.weightT} t
          </span>
        </div>
        {busy && <p className="text-sm text-accent">{busy}</p>}
        {error && <p className="rounded-xl bg-bad/15 p-3 text-sm text-red-200">{error}</p>}
      </section>

      {route && (
        <div ref={resultRef} className="space-y-5">
          <div className="rounded-2xl border border-warn/50 bg-warn/10 p-3 text-sm text-amber-100">
            <b>Compatibilitatea pentru camion nu este verificată.</b> Ruta urmează punctele de control ale coordonatorului, dar
            înălțimile, greutățile, ADR și restricțiile pentru camioane nu sunt încă verificate. Nici Google Maps, nici Waze nu
            folosesc dimensiunile camionului tău.
          </div>

          {route.warnings.length > 0 && (
            <ul className="space-y-1 rounded-2xl border border-line bg-panel p-3 text-sm text-amber-200">
              {route.warnings.map((w, i) => (
                <li key={i}>⚠ {w}</li>
              ))}
            </ul>
          )}

          <RouteMap stops={route.edited} summary={route.summary} warnIndexes={warnIndexes} selected={selected} onSelect={setSelected} />
          <Legend />

          <NavPanel route={route} onWazeIndex={(i) => save({ ...route, wazeIndex: i })} />

          <Summary route={route} profileName={profile.name} />

          <StopEditor
            stops={route.edited}
            summary={route.summary}
            selected={selected}
            onSelect={setSelected}
            onChange={updateStops}
            canReset={edited}
            onReset={() => updateStops(structuredClone(route.original))}
          />

          {route.notes.length > 0 && (
            <section className="panel">
              <h2 className="label mb-2">Alte instrucțiuni din mesaj</h2>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {route.notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </section>
          )}
          <p className="text-center text-xs text-muted">
            Extras cu {route.parser === "ai" ? "AI (verificat față de mesaj)" : "reguli integrate"} · salvat în Rute salvate
          </p>
        </div>
      )}
    </div>
  );
}

function Legend() {
  const items = [
    ["#22c55e", "Plecare"],
    ["#3b82f6", "Punct de control"],
    ["#a855f7", "Încărcare / descărcare"],
    ["#ef4444", "Destinație"],
    ["#f59e0b", "De verificat"],
  ];
  return (
    <div className="-mt-3 flex flex-wrap gap-3 text-xs text-muted">
      {items.map(([c, l]) => (
        <span key={l} className="flex items-center gap-1">
          <span className="h-3 w-3 rounded-full" style={{ background: c }} />
          {l}
        </span>
      ))}
    </div>
  );
}
