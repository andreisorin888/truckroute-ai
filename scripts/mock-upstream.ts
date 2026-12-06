// Test-only stand-in for Photon and OSRM, serving the answers recorded for the Fuyao example.
// Run: npx tsx scripts/mock-upstream.ts, then start the app with PHOTON_URL / OSRM_URL pointing at it.
import http from "node:http";
import { photonResponse } from "../tests/data/photon-fuyao";

// Road refs per leg, as OSRM returned them on 2026-12-06 for the Fuyao route.
const LEG_REFS = [
  "N121A;AP1;AP8;A63;A630", "A630;A10;N10", "D939;N141;D951", "D952;D951", "D945;N145", "D942;N145",
  "A714;A71;A79", "N79;N70;N80;A6", "A6;A31;A36", "N57;A36", "A36;A35", "A5;A6;B27", "B39;B293",
];
const LEG_KM = [219, 118, 64, 36, 74, 65, 128, 118, 108, 137, 118, 170, 9];

http
  .createServer((req, res) => {
    const u = new URL(req.url!, "http://x");
    res.setHeader("Content-Type", "application/json");
    if (u.pathname === "/api/") return res.end(JSON.stringify(photonResponse(u.searchParams.get("q")!)));
    if (u.pathname.startsWith("/route/v1/driving/")) {
      const pts = u.pathname.split("/").pop()!.split(";").map((p) => p.split(",").map(Number));
      const legs = pts.slice(1).map((_, i) => ({
        distance: (LEG_KM[i] ?? 50) * 1000,
        duration: (LEG_KM[i] ?? 50) * 44,
        steps: (LEG_REFS[i] ?? "").split(";").map((ref) => ({ ref, distance: 5000 })),
      }));
      return res.end(
        JSON.stringify({
          code: "Ok",
          routes: [{
            distance: legs.reduce((a, l) => a + l.distance, 0),
            duration: legs.reduce((a, l) => a + l.duration, 0),
            geometry: { coordinates: pts },
            legs,
          }],
        }),
      );
    }
    res.statusCode = 404;
    res.end("{}");
  })
  .listen(4010, () => console.log("mock upstream on 4010"));
