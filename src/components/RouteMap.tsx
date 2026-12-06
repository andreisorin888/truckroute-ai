"use client";
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { RouteSummary, Stop } from "@/lib/types";

export const KIND_COLOR = { origin: "#22c55e", checkpoint: "#3b82f6", destination: "#ef4444", warn: "#f59e0b" };

export function stopColor(s: Stop, i: number, last: number, warn: boolean) {
  if (warn) return KIND_COLOR.warn;
  if (i === 0 && s.kind === "origin") return KIND_COLOR.origin;
  if (i === last) return KIND_COLOR.destination;
  if (s.kind === "loading" || s.kind === "unloading") return "#a855f7";
  return KIND_COLOR.checkpoint;
}

export default function RouteMap({
  stops,
  summary,
  warnIndexes,
  selected,
  onSelect,
}: {
  stops: Stop[];
  summary?: RouteSummary;
  warnIndexes: Set<number>;
  selected?: number | null;
  onSelect?: (i: number) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!el.current || map.current) return;
    map.current = L.map(el.current, { zoomControl: true }).setView([46.5, 4], 5);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    const located = stops.map((s, i) => ({ s, i })).filter((x) => x.s.coords);
    const bounds: L.LatLngExpression[] = [];
    if (summary?.geometry?.length) {
      L.polyline(summary.geometry, { color: "#22e07a", weight: 5, opacity: 0.9 }).addTo(g);
      bounds.push(...summary.geometry);
    } else if (located.length > 1) {
      // Straight dashed lines only show the ORDER; they are not the road geometry.
      L.polyline(
        located.map((x) => [x.s.coords!.lat, x.s.coords!.lng] as [number, number]),
        { color: "#94a3b8", weight: 2, dashArray: "6 8" },
      ).addTo(g);
    }
    const last = stops.length - 1;
    for (const { s, i } of located) {
      const color = stopColor(s, i, last, warnIndexes.has(i));
      const size = i === 0 || i === last ? 30 : 24;
      const label = i === 0 && s.kind === "origin" ? "S" : i === last ? "D" : String(i);
      const icon = L.divIcon({
        className: "",
        html: `<div class="stop-pin" style="width:${size}px;height:${size}px;background:${color};${selected === i ? "outline:3px solid #fff;" : ""}">${label}</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });
      const mk = L.marker([s.coords!.lat, s.coords!.lng], { icon }).addTo(g);
      const roads = s.roads.length ? `<br/>prin ${s.roads.join(", ")}` : "";
      mk.bindPopup(`<b>${i}. ${escapeHtml(s.name)}</b>${roads}<br/><small>${s.coords!.lat.toFixed(6)}, ${s.coords!.lng.toFixed(6)}</small>`);
      mk.on("click", () => onSelect?.(i));
      bounds.push([s.coords!.lat, s.coords!.lng]);
    }
    if (bounds.length) m.fitBounds(L.latLngBounds(bounds), { padding: [30, 30], maxZoom: 12 });
  }, [stops, summary, warnIndexes, selected, onSelect]);

  useEffect(() => {
    const s = selected != null ? stops[selected] : undefined;
    if (s?.coords && map.current) map.current.setView([s.coords.lat, s.coords.lng], 11);
  }, [selected, stops]);

  return <div ref={el} className="h-[340px] w-full overflow-hidden rounded-2xl border border-line md:h-[460px]" />;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
