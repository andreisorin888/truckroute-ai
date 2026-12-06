"use client";
import { useSettings } from "@/lib/storage";

export default function SettingsPage() {
  const { settings, setSettings } = useSettings();
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Setări</h1>
      <section className="panel space-y-3">
        <h2 className="label">Opriri Google pe link</h2>
        <div className="grid grid-cols-2 gap-2">
          {([9, 3] as const).map((n) => (
            <button
              key={n}
              className={`btn ${settings.googleMaxWaypoints === n ? "btn-primary" : "btn-ghost"}`}
              onClick={() => setSettings({ ...settings, googleMaxWaypoints: n })}
            >
              {n} opriri {n === 9 ? "(aplicația Maps)" : "(browser)"}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted">
          Google permite 9 opriri pe link când se deschide în aplicația Google Maps, dar doar 3 în browserul telefonului.
          Rutele mai lungi sunt împărțite în etape legate.
        </p>
      </section>
      <section className="panel space-y-2">
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            className="h-5 w-5 accent-[#22e07a]"
            checked={settings.startFromCurrentPosition}
            onChange={(e) => setSettings({ ...settings, startFromCurrentPosition: e.target.checked })}
          />
          <span>Pornește Google Maps de la poziția mea (plecarea devine prima oprire)</span>
        </label>
      </section>
      <section className="panel space-y-2">
        <label className="block space-y-1">
          <span className="label">Distanța pentru trecerea automată în Waze (km)</span>
          <input
            className="input"
            type="number"
            min={0.5}
            step={0.5}
            value={settings.autoAdvanceKm}
            onChange={(e) => setSettings({ ...settings, autoAdvanceKm: Math.max(0.5, +e.target.value) })}
          />
        </label>
      </section>
    </div>
  );
}
