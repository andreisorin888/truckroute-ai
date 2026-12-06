# TruckRoute AI (first version)

Paste a coordinator message → the app extracts origin, checkpoints (in exact order), roads, destination and GPS →
shows them on a map → opens **Google Maps** (all checkpoints as stops, split into connected legs) or **Waze**
(checkpoint by checkpoint).

## Run

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # parser, link and place-lookup tests (Fuyao example)
```

Optional keys: copy `.env.example` to `.env.local`.

## How navigation stays on the coordinator's route

- **Google Maps**: a Maps link takes origin + destination + up to 9 stops (3 if it opens in a phone browser instead
  of the app). TruckRoute puts every checkpoint in as a stop, in order, and splits longer routes into legs where each
  leg starts at the previous leg's last stop. Fuyao example: leg 1 Irun → 9 stops → Mulhouse, leg 2 Mulhouse →
  Strasbourg, Heilbronn → Fuyao (49.152969, 9.135130).
- **Waze**: Waze links take one destination only (no stops). The app shows "Next checkpoint" with a big Navigate
  button; after each checkpoint the driver taps "Reached, next" (or turns on auto-next, which uses the phone's GPS
  while the page is open).
- Between checkpoints, Google and Waze choose their own roads with car routing. The "Roads check" compares each
  requested road (A63, N10...) with a calculated route and marks the ones not found.

## Not done yet (next steps)

- Truck routing (HERE or TomTom): needs an API key. Until then every route says "not truck-verified".
- Database (PostgreSQL + Prisma) and accounts: routes and truck profiles are saved in the phone's browser for now.
- Locking route segments, tolls.

## Code map

- `src/lib/parser.ts` rule-based extraction (never invents data) · `src/lib/providers/ai.ts` optional OpenAI extraction + validation
- `src/lib/navlinks.ts` Google legs and Waze links · `src/lib/pick.ts` choosing the right town among same-name places
- `src/lib/providers/geocode.ts`, `routing.ts` swappable providers (server side)
- `src/components/*` screens · `tests/` Vitest · `scripts/e2e.mjs` browser test against `scripts/mock-upstream.ts`
