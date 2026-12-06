"use client";
import Link from "next/link";
import { useRoutes, useProfiles } from "@/lib/storage";

export default function SavedRoutes() {
  const { routes, remove, duplicate, ready } = useRoutes();
  const { profiles } = useProfiles();
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Saved routes</h1>
      {ready && routes.length === 0 && (
        <p className="panel text-muted">
          No routes yet. <Link className="text-accent underline" href="/">Create one</Link>.
        </p>
      )}
      {routes.map((r) => {
        const warns = r.warnings.length + (r.summary?.roadChecks.filter((c) => c.status === "not-found").length ?? 0);
        return (
          <div key={r.id} className="panel space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate text-lg font-semibold">{r.title}</div>
                <div className="text-xs text-muted">
                  {new Date(r.createdAt).toLocaleString()} · {r.edited.length} stops
                  {r.summary && ` · ${Math.round(r.summary.distanceKm)} km`} ·{" "}
                  {profiles.find((p) => p.id === r.truckProfileId)?.name ?? "truck profile"}
                  {warns > 0 && <span className="text-warn"> · {warns} warning(s)</span>}
                </div>
              </div>
            </div>
            <p className="line-clamp-2 font-mono text-xs text-muted">{r.edited.map((s) => s.name).join(" → ")}</p>
            <div className="grid grid-cols-3 gap-2">
              <Link className="btn btn-primary min-h-10 text-sm" href={`/?id=${r.id}`}>
                Open
              </Link>
              <button className="btn btn-ghost min-h-10 text-sm" onClick={() => duplicate(r.id)}>
                Duplicate
              </button>
              <button className="btn btn-ghost min-h-10 text-sm text-red-300" onClick={() => remove(r.id)}>
                Delete
              </button>
            </div>
          </div>
        );
      })}
      <p className="text-xs text-muted">Routes are saved on this phone (in the browser) for now.</p>
    </div>
  );
}
