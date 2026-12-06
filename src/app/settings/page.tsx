"use client";
import { useSettings } from "@/lib/storage";

export default function SettingsPage() {
  const { settings, setSettings } = useSettings();
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Settings</h1>
      <section className="panel space-y-3">
        <h2 className="label">Google stops per link</h2>
        <div className="grid grid-cols-2 gap-2">
          {([9, 3] as const).map((n) => (
            <button
              key={n}
              className={`btn ${settings.googleMaxWaypoints === n ? "btn-primary" : "btn-ghost"}`}
              onClick={() => setSettings({ ...settings, googleMaxWaypoints: n })}
            >
              {n} stops {n === 9 ? "(Maps app)" : "(browser)"}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted">
          Google allows 9 stops per link when it opens in the Google Maps app, but only 3 in a phone web browser. Longer
          routes are split into connected legs.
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
          <span>Start Google Maps from my current position (the origin becomes the first stop)</span>
        </label>
      </section>
      <section className="panel space-y-2">
        <label className="block space-y-1">
          <span className="label">Waze auto-next distance (km)</span>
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
