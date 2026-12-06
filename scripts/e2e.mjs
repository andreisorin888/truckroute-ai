import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--no-proxy-server"] });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errs = [];
p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
p.on("pageerror", (e) => errs.push(String(e)));
await p.goto("http://localhost:3000/");
await p.getByText("Încarcă exemplul").click();
await p.getByRole("button", { name: "GENEREAZĂ RUTA" }).click();
await p.getByText(/Verificare drumuri/).waitFor({ timeout: 60000 });
await p.screenshot({ path: "/tmp/shot-top.png" });
const legs = await p.locator('a[href^="https://www.google.com/maps/dir/"]').evaluateAll((as) => as.map((a) => a.href));
console.log("GOOGLE LEGS", legs.length);
for (const l of legs) {
  const u = new URL(l);
  console.log(" origin:", u.searchParams.get("origin"), "\n waypoints:", u.searchParams.get("waypoints"), "\n destination:", u.searchParams.get("destination"));
}
console.log("ROADS", await p.locator("h3", { hasText: "Verificare drumuri" }).innerText());
console.log("CHECKS", (await p.locator("section:has(h3:has-text('Verificare drumuri')) li").allInnerTexts()).join(" | "));
console.log("TILES", (await p.locator("section:has-text('Informații rută') .rounded-xl.bg-panel2").allInnerTexts()).join(" | ").replace(/\n/g, ": "));
console.log("SEQ", (await p.locator("section:has-text('Ordinea rutei') ol > li").allInnerTexts()).map((t) => t.split("\n")[1]).join(" → "));
await p.screenshot({ path: "/tmp/shot-full.png", fullPage: true });
await p.getByRole("button", { name: "DESCHIDE ÎN WAZE" }).click();
const w1 = await p.locator('a[href^="https://waze.com"]').getAttribute("href");
const next1 = await p.locator("div.border-accent\\/60").innerText();
await p.getByRole("button", { name: /Am ajuns, punctul/ }).click();
const w2 = await p.locator('a[href^="https://waze.com"]').getAttribute("href");
console.log("WAZE 1:", next1.replace(/\n/g, " / "), w1, "\nWAZE 2:", w2);
await p.screenshot({ path: "/tmp/shot-waze.png" });
// edit: remove Bellac then reset
await p.goto("http://localhost:3000/routes");
console.log("SAVED", (await p.locator(".panel").first().innerText()).slice(0, 120).replace(/\n/g, " / "));
await p.goto("http://localhost:3000/truck");
await p.screenshot({ path: "/tmp/shot-truck.png" });
console.log("ERRORS", errs.filter((e) => !/tile|openstreetmap|ERR_|Failed to load resource/i.test(e)));
await b.close();
