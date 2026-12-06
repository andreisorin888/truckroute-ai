"use client";
import { useState } from "react";
import type { TruckProfile } from "@/lib/types";
import { useProfiles } from "@/lib/storage";

const FIELDS: { key: keyof TruckProfile; label: string; type: "text" | "number"; step?: string }[] = [
  { key: "name", label: "Numele profilului", type: "text" },
  { key: "vehicleType", label: "Tip vehicul", type: "text" },
  { key: "lengthM", label: "Lungime (m)", type: "number", step: "0.01" },
  { key: "heightM", label: "Înălțime (m)", type: "number", step: "0.01" },
  { key: "widthM", label: "Lățime (m)", type: "number", step: "0.01" },
  { key: "weightT", label: "Masă totală maximă (t)", type: "number", step: "0.1" },
  { key: "axles", label: "Axe", type: "number", step: "1" },
  { key: "trailer", label: "Configurație remorcă", type: "text" },
  { key: "adr", label: "Clasă ADR (Nu dacă nu e cazul)", type: "text" },
  { key: "euroClass", label: "Normă de poluare Euro", type: "text" },
];

export default function TruckPage() {
  const { profiles, active, setActive, save, remove, create } = useProfiles();

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Profil camion</h1>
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
          + Camion nou
        </button>
      </div>
      <ProfileForm key={active.id} profile={active} onSave={save} onRemove={profiles.length > 1 ? () => remove(active.id) : undefined} />
      <p className="text-xs text-muted">
        Profilul ales se salvează cu fiecare rută. Verificarea rutei după aceste dimensiuni necesită un serviciu de rutare
        pentru camioane (HERE sau TomTom), care este pasul următor.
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
            {saved ? "Salvat ✓" : "Salvează profilul"}
          </button>
          {onRemove && (
            <button type="button" className="btn btn-ghost text-red-300" onClick={onRemove}>
              Șterge
            </button>
          )}
        </div>
      </form>
  );
}
