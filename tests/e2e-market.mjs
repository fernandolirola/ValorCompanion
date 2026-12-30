import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { openGame } from "../tools/game.mjs";
import { seed, tab } from "../tools/fixtures.mjs";

mkdirSync("dist-preview", { recursive: true });
const { ctx, page, errors } = await openGame({ extension: true, viewport: { width: 1400, height: 1000 } });
page.setDefaultTimeout(6000);
await page.addLocatorHandler(page.locator("#nhOv"), () => page.evaluate(() => document.querySelector("#nhOv")?.remove()), { noWaitAfter: true });
await page.addLocatorHandler(page.locator("#modal:not(.hidden)"), () => page.evaluate(() => window.__vi.closeModal()), { noWaitAfter: true });
const shot = async (n) => { await page.evaluate(() => { document.querySelector("#nhOv")?.remove(); document.querySelector("#modal").style.visibility = "hidden"; }); await page.waitForTimeout(250); await page.screenshot({ path: `dist-preview/${n}.png` }); await page.evaluate(() => { document.querySelector("#modal").style.visibility = ""; }); };
await seed(page);
await page.waitForFunction(() => window.__vi.MKT.loaded && !window.__vi.MKT.busy);
await page.evaluate(async () => { const V = window.__vi;
  V.MK.REI_LV = 1;
  // O sorteio dos vendedores de mentira às vezes para no meio.
  for (let i = 0; i < 6 && !(V.MKT.rows?.length > 10); i++) { delete V.S.mkl; await V.mkSync(true); }
});
await tab(page, "mercado");
await page.waitForFunction(() => document.querySelectorAll("#panel .mkc").length > 10);
await page.evaluate(() => { window.__clicks = []; document.addEventListener("click", (e) => window.__clicks.push([e.isTrusted, e.target.closest("[data-act]")?.dataset.act ?? "?"]), true); });
const ext = page.locator("#valorcompanion"), box = ext.locator(".snipes"), refresh = page.locator('#panel [data-act="mkRefresh"]');

const list = (id, kind, over) => page.evaluate(([id, kind, over]) => {
  const V = window.__vi, db = V.MKL.data.market, now = Date.now(), like = Object.values(db).find((e) => e.kind === kind);
  const src = kind === "item" ? V.S.items.find((x) => x.nm === "Cajado Rúnico" || (x.s === "arma" && x.r === 4)) : null;
  db[id] = { ...structuredClone(like), id, mode: "fix", bids: [], top: 0, at: now, exp: now + 36e5, seller: "bot1", ...(src ? { obj: JSON.parse(JSON.stringify(src)), nm: src.nm, r: src.r, slot: src.s } : {}), ...over };
  return { r: db[id].r, nm: db[id].nm };
}, [id, kind, over]);

await ext.locator(".open").click();
await ext.getByRole("tab", { name: "Sniper" }).click();
await ext.getByRole("button", { name: "Novo alvo" }).click();
assert.match(await ext.locator(".sum").innerText(), /Falta o preço/);
await ext.getByLabel("Nome", { exact: true }).fill("Arma lendária");
await ext.getByLabel("Raridade mínima").selectOption({ label: "Lendário" });
await ext.getByLabel(/^Tipo/).selectOption({ label: "Arma" });
await ext.getByLabel("Ouro até").fill("banana");
assert.match(await ext.locator(".form").innerText(), /valor inválido/);
await ext.getByLabel("Ouro até").fill("13");
assert.match(await ext.locator(".sum").innerText(), /Até 13 de ouro/);
await shot("sniper-alvo");
await ext.getByRole("button", { name: "Pronto" }).click();
assert.equal(await box.isVisible(), false, "não avisa sem anúncio que sirva");

await list("caro", "item", { cur: "gold", price: 14 });
await list("dia", "item", { cur: "dia", price: 5 });
await list("leilao", "item", { cur: "gold", price: 11, mode: "auc" });
await list("meu", "item", { cur: "gold", price: 11, seller: "local" });
await list("bom", "item", { cur: "gold", price: 11 });
assert.equal(await box.isVisible(), false, "não avisa antes de o jogo carregar");
await refresh.click(); await box.waitFor({ state: "visible" });
assert.match(await box.innerText(), /1 achado[\s\S]*Lendário[\s\S]*11[\s\S]*ouro[\s\S]*15% abaixo/);
assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('[data-vc="snipe"]')].map((e) => e.dataset.id)), ["bom"]);
assert.match(await ext.locator(".sum").innerText(), /1 na tela/);
await ext.getByRole("button", { name: /^Ver / }).click(); await page.waitForTimeout(400); await shot("sniper-achado");
assert.ok(await page.evaluate(() => { const r = document.querySelector('#panel [data-id="bom"]').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), "Ver leva até o anúncio");
console.log("ok alvo de item: avisa só do anúncio certo");

await ext.getByRole("button", { name: "Dispensar achados" }).click();
await refresh.click(); await page.waitForTimeout(1500);
assert.equal(await box.isVisible(), false, "não repete aviso do mesmo anúncio");
await list("bom2", "item", { cur: "gold", price: 12 }); await refresh.click(); await box.waitFor({ state: "visible" });
await page.evaluate(() => { delete window.__vi.MKL.data.market.bom2; }); await refresh.click(); await page.waitForTimeout(1500);
assert.equal(await box.isVisible(), false, "some quando o anúncio sai");
console.log("ok não repete, e some quando vende");

await ext.getByRole("button", { name: "Novo alvo" }).click();
await ext.getByLabel("Procurar").selectOption({ label: "Heróis" });
await ext.getByLabel("Nome", { exact: true }).fill("Herói barato");
await ext.getByLabel("Diamante até").fill("3");
await ext.getByRole("button", { name: "Pronto" }).click();
const hero = await list("heroi", "hero", { cur: "dia", price: 2 }); await refresh.click();
await ext.getByRole("button", { name: `Ver ${hero.nm}` }).first().waitFor();
assert.match(await box.innerText(), /potencial \d+/);
assert.equal(await page.evaluate(() => document.querySelector('#panel [data-id="heroi"]').dataset.vc), "snipe"); await shot("sniper-heroi");
console.log("ok alvo de herói");

await ext.getByRole("button", { name: "Editar Herói barato" }).click();
await ext.getByLabel("Moeda").selectOption({ label: "Ouro" });
assert.equal(await ext.getByLabel("Diamante até").count(), 0); assert.match(await ext.locator(".sum").last().innerText(), /Falta o preço/); await shot("sniper-moeda");
await ext.getByLabel("Moeda").selectOption({ label: "Diamante" });
assert.equal(await ext.getByLabel("Ouro até").count(), 0); assert.match(await ext.locator(".sum").last().innerText(), /Até 3 diamantes/);
await ext.getByRole("button", { name: "Pronto" }).click();
console.log("ok filtro de moeda");

const scripted = await page.evaluate(() => window.__clicks.filter(([trusted]) => !trusted));
assert.deepEqual(scripted, []);
await tab(page, "itens"); await page.waitForTimeout(1500);
assert.equal(await box.isVisible(), false, "some fora do mercado");
await page.waitForTimeout(400); await page.reload(); await page.waitForFunction(() => window.__vi?.S && document.querySelector("#valorcompanion"), null, { timeout: 20000 }); await page.waitForTimeout(800);
await page.keyboard.press("Alt+KeyQ"); await ext.getByRole("tab", { name: "Sniper" }).click();
assert.equal(await ext.locator(".rule").count(), 2);
console.log("ok alvos salvos");
assert.deepEqual(errors, []);
await ctx.close();
