"use client";
import { useState } from "react";
import type { TruckProfile } from "@/lib/types";
import { useProfiles } from "@/lib/storage";

const FIELDS: { key: keyof TruckProfile; label: string; type: "text" | "number"; step?: string }[] = [
  { key: "name", label: "Profile name", type: "text" },
  { key: "vehicleType", label: "Vehicle type", type: "text" },
  { key: "lengthM", label: "Length (m)", type: "number", step: "0.01" },
  { key: "heightM", label: "Height (m)", type: "number", step: "0.01" },
  { key: "widthM", label: "Width (m)", type: "number", step: "0.01" },
  { key: "weightT", label: "Max gross weight (t)", type: "number", step: "0.1" },
  { key: "axles", label: "Axles", type: "number", step: "1" },
  { key: "trailer", label: "Trailer configuration", type: "text" },
  { key: "adr", label: "ADR class (No if none)", type: "text" },
  { key: "euroClass", label: "Euro emission class", type: "text" },
];

export default function TruckPage() {
  const { profiles, active, setActive, save, remove, create } = useProfiles();

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Truck profile</h1>
      <div className="flex flex-wrap gap-2">
        {profiles.map((p) => (
          <button
            key={p.id}
            className={`btn min-h-10 text-sm ${p.id === active.id ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setActive(p.id)}
          >
            {p.name}
          </button>
        ))}
        <button
          className="btn btn-ghost min-h-10 text-sm"
          onClick={() => {
            const p = create();
            save(p);
            setActive(p.id);
          }}
        >
          + New truck
        </button>
      </div>
      <ProfileForm key={active.id} profile={active} onSave={save} onRemove={profiles.length > 1 ? () => remove(active.id) : undefined} />
      <p className="text-xs text-muted">
        The selected profile is stored with each route. Checking the route against these dimensions needs a truck routing
        provider (HERE or TomTom), which is the next step.
      </p>
    </div>
  );
}

function ProfileForm({ profile, onSave, onRemove }: { profile: TruckProfile; onSave: (p: TruckProfile) => void; onRemove?: () => void }) {
  const [draft, setDraft] = useState<TruckProfile>(profile);
  const [saved, setSaved] = useState(false);
  return (
      <form
        className="panel grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(draft);
          setSaved(true);
          setTimeout(() => setSaved(false), 1500);
        }}
      >
        {FIELDS.map((f) => (
          <label key={f.key} className="block space-y-1">
            <span className="label">{f.label}</span>
            <input
              className="input"
              type={f.type}
              step={f.step}
              value={String(draft[f.key])}
              onChange={(e) => setDraft({ ...draft, [f.key]: f.type === "number" ? +e.target.value : e.target.value })}
            />
          </label>
        ))}
        <div className="flex gap-2 sm:col-span-2">
          <button className="btn btn-primary flex-1" type="submit">
            {saved ? "Saved ✓" : "Save profile"}
          </button>
          {onRemove && (
            <button type="button" className="btn btn-ghost text-red-300" onClick={onRemove}>
              Delete
            </button>
          )}
        </div>
      </form>
  );
}
