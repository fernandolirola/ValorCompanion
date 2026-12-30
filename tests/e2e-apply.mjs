import assert from "node:assert/strict";
import { openGame } from "../tools/game.mjs";
import { seed } from "../tools/fixtures.mjs";

const { ctx, page, errors } = await openGame({ extension: true, viewport: { width: 1400, height: 1000 } });
page.setDefaultTimeout(9000);
await page.addStyleTag({ content: "#nhOv { display: none !important; }" }); await seed(page);
const setup = () => page.evaluate(() => {
  const V = window.__vi, S = V.S;
  let n = 23; const rnd = Math.random; Math.random = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  for (let i = 0; i < 60; i++) S.items.push(V.genItem(V.SLOTS[i % 6], i % 7));
  for (let i = 0; i < 24; i++) { const h = V.genHero(i % V.AGENTS.length, i % 6); h.lv = 60; S.heroes.push(h); }
  S.pets = { p1: { ...V.petMake("foice", 6, Math.random), ln: ["dano", "critDmg", "bossDmg"] } };
  for (const id of S.party) S.heroes.find((h) => h.id === id).ab = [2, 0];
  Math.random = rnd; S.prog.auto = false; S.frag = 1e6;
  V.rebuildMaps(); V.UI.dirty.add("party"); V.UI.pbar = true; V.saveLocal();
});
const look = () => page.evaluate(() => {
  const V = window.__vi, S = V.S, party = S.party.map((id) => S.heroes.find((h) => h.id === id));
  return { party: [...S.party], power: party.reduce((a, h) => a + V.heroCalc(h).power, 0), items: S.items.length, heroes: S.heroes.length, frag: S.frag, rf: S.items.reduce((a, i) => a + (i.rf || 0), 0), pets: party.filter((h) => h.pt).length, wear: party.map((h) => JSON.stringify([h.id, Object.entries(h.eq).filter((x) => x[1]).sort(), h.pt ?? "", h.ab])), lv: party.map((h) => h.lv) };
});
await setup(); await page.waitForTimeout(1500); await page.evaluate(() => window.__vi.closeModal());
const ext = page.locator("#valorcompanion"), panel = ext.locator(".panel"), status = panel.locator(".apply p");
const go = ext.getByRole("button", { name: "Aplicar conselhos" }), stop = ext.getByRole("button", { name: "Parar" });
await page.keyboard.press("Alt+KeyQ"); await ext.getByRole("tab", { name: "Conselhos" }).click();
await go.waitFor(); await page.screenshot({ path: "dist-preview/aplicar.png" });

await page.evaluate(() => window.__vi.openModal("<p>Aberta</p>")); await go.click();
assert.match(await status.innerText(), /Feche a janela/); await page.evaluate(() => window.__vi.closeModal());
console.log("ok não atropela janela aberta");

const start = await look();
await go.click(); await status.getByText(/^1 de \d+/).waitFor({ timeout: 70000 }); await page.screenshot({ path: "dist-preview/aplicar-andando.png" });
await status.getByText(/^2 de \d+/).waitFor(); await stop.click();
await status.getByText(/^Parado\. \d+ de \d+ feitos\.$/).waitFor();
await page.evaluate(() => window.__vi.saveLocal()); await go.waitFor({ timeout: 50000 });
const half = await look(); await page.waitForTimeout(1500);
assert.deepEqual((await look()).party, half.party); assert.ok(half.power > start.power);
console.log("ok parar:", await status.innerText());

await go.click(); await status.getByText("Conferindo").waitFor({ timeout: 110000 });
await page.evaluate(() => window.__vi.saveLocal());
await status.getByText(/^(\d+) de \1 aplicados\.$/).waitFor({ timeout: 50000 });
const end = await look();
assert.ok(end.power > half.power);
assert.deepEqual([end.items, end.heroes, end.frag, end.rf], [start.items, start.heroes, start.frag, start.rf], "não vende, combina nem refina");
const wrong = await page.evaluate(() => { const V = window.__vi; return V.S.party.map((id) => V.S.heroes.find((h) => h.id === id)).filter((h) => [...h.ab].sort().join() !== [...V.bldTab(h).map.ab].sort().join()).length; });
assert.equal(wrong, 0, "habilidades da build em todos");
const rest = await panel.innerText(); await page.screenshot({ path: "dist-preview/aplicar-fim.png" });
assert.equal(await go.isVisible(), false, `nada mais para aplicar: ${rest}`);
assert.doesNotMatch(await panel.innerText(), /Equipar\n|Equipe\s*poder/);
await page.screenshot({ path: "dist-preview/aplicar-fim.png" });
console.log(`ok aplicar: ${await status.innerText()} Poder ${Math.round(start.power)} -> ${Math.round(end.power)}, pets ${end.pets}`);

const undo = ext.getByRole("button", { name: "Desfazer" }); await undo.waitFor(); await page.screenshot({ path: "dist-preview/desfazer.png" });
await undo.click(); await status.getByText("Conferindo").waitFor({ timeout: 90000 });
await page.evaluate(() => window.__vi.saveLocal()); await status.getByText("Desfeito.").waitFor({ timeout: 50000 });
const back = await look();
assert.deepEqual([back.party, back.items, back.heroes, back.frag], [half.party, start.items, start.heroes, start.frag]);
assert.deepEqual(back.wear, half.wear);
// A equipe continua lutando durante o teste e pode subir de nível.
if (back.lv.join() === half.lv.join()) assert.ok(Math.abs(back.power / half.power - 1) < 1e-9, `Poder ${back.power} no lugar de ${half.power}`);
else console.log(`níveis ${half.lv} -> ${back.lv}`);
assert.equal(await undo.isVisible(), false); await go.waitFor();
console.log(`ok desfazer: Poder ${Math.round(end.power)} -> ${Math.round(back.power)}`);
assert.deepEqual(errors, []);
await ctx.close();
