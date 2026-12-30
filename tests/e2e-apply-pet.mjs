import assert from "node:assert/strict";
import { openGame } from "../tools/game.mjs";
import { seed } from "../tools/fixtures.mjs";

const { ctx, page, errors } = await openGame({ extension: true, viewport: { width: 390, height: 800 }, touch: true });
page.setDefaultTimeout(20000);
await page.addStyleTag({ content: "#nhOv { display: none !important; }" }); await seed(page);
// O jogo offline apaga os pets ao falar com o servidor, então o teste os repõe.
await page.evaluate(() => {
  const V = window.__vi, S = V.S, pet = { ...V.petMake("foice", 6, Math.random), ln: ["dano", "critDmg", "bossDmg"] };
  S.items = []; S.heroes.forEach((h) => { h.eq = {}; }); S.heroes = S.heroes.filter((h) => S.party.includes(h.id)); S.heroes.forEach((h) => { h.ab = [...V.bldTab(h).map.ab]; }); S.prog.auto = false; V.rebuildMaps(); V.UI.pbar = true;
  const put = () => { if (!S.pets?.p1) { S.pets = { ...S.pets, p1: pet }; V.UI.dirty.add("party"); V.saveLocal(); } };
  put(); setInterval(put, 50);
});
await page.waitForTimeout(1500); await page.evaluate(() => window.__vi.closeModal());
const ext = page.locator("#valorcompanion"), status = ext.locator(".apply p");
await ext.locator(".open").click(); await ext.getByRole("tab", { name: "Conselhos" }).click();
const go = ext.getByRole("button", { name: "Aplicar conselhos" }); await go.waitFor();
assert.ok((await go.boundingBox()).height >= 44); await page.screenshot({ path: "dist-preview/celular-aplicar.png" });
await go.click(); await status.getByText("Conferindo").waitFor();
const who = await page.evaluate(() => { const S = window.__vi.S; window.__vi.saveLocal(); return S.heroes.filter((h) => h.pt === "p1").map((h) => S.party.includes(h.id)); });
assert.deepEqual(who, [true]);
await status.getByText("1 de 1 aplicados.").waitFor({ timeout: 50000 });
console.log("ok aplicar pet pelo celular");
assert.deepEqual(errors, []);
await ctx.close();
