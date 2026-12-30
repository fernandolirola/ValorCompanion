import assert from "node:assert/strict";
import { openGame } from "../tools/game.mjs";
import { seed } from "../tools/fixtures.mjs";

// node tests/e2e-sim.mjs [parte]: map, modes ou apply. Sem parte, roda as três.
const part = process.argv[2] ?? "";
const { ctx, page, errors } = await openGame({ extension: true, viewport: { width: 1400, height: 1000 } });
page.setDefaultTimeout(20000);
page.on("console", (m) => { if (m.type() === "error" && m.text().includes("ValorCompanion")) console.log("erro da extensão:", m.text().slice(0, 600)); });
await page.addStyleTag({ content: "#nhOv { display: none !important; }" }); await seed(page);
await page.evaluate((seedNo) => {
  const V = window.__vi, S = V.S;
  let n = seedNo; const rnd = Math.random; Math.random = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  for (const h of S.heroes) { h.lv = 90; for (const s of V.SLOTS) if (!h.eq[s]) { const it = V.genItem(s, 4); S.items.push(it); it.eq = h.id; h.eq[s] = it.id; } }
  for (let i = 0; i < 60; i++) S.items.push(V.genItem(V.SLOTS[i % 6], 3 + (i % 4)));
  for (let i = 0; i < 9; i++) { const h = V.genHero(i % V.AGENTS.length, 3 + (i % 3)); h.lv = 85; S.heroes.push(h); }
  Math.random = rnd; S.prog.auto = false; S.prog.max = 150; S.prog.cur = 60;
  V.rebuildMaps(); V.UI.dirty.add("party"); V.UI.pbar = true; V.saveLocal();
}, Number(process.argv[3] ?? 23));
await page.waitForTimeout(1500); await page.evaluate(() => window.__vi.closeModal());
const ext = page.locator("#valorcompanion"), sim = ext.locator(".sim");
await page.keyboard.press("Alt+KeyQ"); await ext.getByRole("tab", { name: "Conselhos" }).click();
const state = () => page.evaluate(() => { const S = window.__vi.S; return JSON.stringify([S.party, S.gold, S.items.length, S.heroes.map((h) => [h.id, h.eq, h.ab, h.lv, h.xp]), S.stats.kills, S.prog]); });
const run = async (name) => {
  const t = Date.now(); await sim.getByRole("button", { name, exact: true }).click();
  await sim.locator(".simrun").waitFor(); await sim.locator(".simrun").waitFor({ state: "hidden", timeout: 170000 });
  const text = (await sim.innerText()).split("Travessia\n")[1] ?? ""; console.log(`${name} (${((Date.now() - t) / 1000).toFixed(1)} s): ${text.replaceAll("\n", " | ")}`);
  await page.screenshot({ path: `dist-preview/simular-${name.toLowerCase()}.png` });
  return text;
};

if (!part || part === "map") {
  const before = await state();
  await sim.getByRole("button", { name: "Habilidades" }).click(); await sim.getByRole("button", { name: "Parar" }).click();
  await sim.locator(".simrun").waitFor({ state: "hidden" }); assert.equal(await ext.locator("iframe").count(), 0);
  const text = await run("Fases");
  assert.match(text, /Vence até\n\S+ · M\d+-F\d+/); assert.match(text, /Mais ouro\n[\s\S]*Mais EXP/);
  // O jogo aberto continua lutando; a simulação não mexe em equipe, itens nem heróis dele.
  const [a, b] = [before, await state()].map((x) => JSON.parse(x)); assert.deepEqual([b[0], b[2], b[3].map((x) => x.slice(0, 3))], [a[0], a[2], a[3].map((x) => x.slice(0, 3))]);
  const real = await page.evaluate(() => { const V = window.__vi, team = V.formationOrder(V.partyHeroes()).map((h) => V.tpSnap(h)); return Array.from({ length: 60 }, (_, i) => 150 + i).map((s) => [1, 2, 3, 4, 5].filter((k) => V.campSim(team, k * 977, s).win).length); });
  const limit = 149 + real.findIndex((w) => w < 3), m = /Vence até\n(\S+) · M(\d+)-F(\d+)/.exec(text), got = ["Normal", "Difícil"].indexOf(m[1]) * 200 + (m[2] - 1) * 10 + (m[3] - 1);
  assert.ok(Math.abs(got - limit) <= 6, `limite ${got}, jogo ${limit}`);
  console.log(`ok fases: limite ${got}, conferido no jogo ${limit}`);
}
if (!part || part === "modes") {
  assert.match(await run("Torre"), /Andar\n/);
  assert.match(await run("Masmorras"), /Nível médio\n/);
}
if (!part || part === "cross") { const text = await run("Travessia"); assert.equal(text.match(/Kit /g).length, 3); assert.match(text, /Lutas vencidas no teste\n\d/); }
if (!part || part === "apply") {
  // Habilidades ruins de propósito, para haver o que melhorar.
  await page.evaluate(() => { const V = window.__vi; for (const h of V.partyHeroes()) h.ab = [3, 4]; V.saveLocal(); }); await page.waitForTimeout(6000);
  const text = await run("Habilidades"), was = await state(); assert.match(text, /Força em batalha\n\+/);
  await sim.getByRole("button", { name: "Aplicar habilidades" }).click();
  const status = ext.locator(".apply p"); await status.getByText("Conferindo").waitFor({ timeout: 60000 }); await page.evaluate(() => window.__vi.saveLocal());
  await status.getByText("Habilidades trocadas.").waitFor({ timeout: 50000 });
  assert.notEqual(JSON.stringify(JSON.parse(await state())[3].map((h) => h[2])), JSON.stringify(JSON.parse(was)[3].map((h) => h[2])));
  await ext.getByRole("button", { name: "Desfazer" }).click(); await status.getByText("Conferindo").waitFor({ timeout: 60000 }); await page.evaluate(() => window.__vi.saveLocal());
  await status.getByText("Desfeito.").waitFor({ timeout: 50000 });
  assert.deepEqual(JSON.parse(await state())[3].map((h) => h[2]), JSON.parse(was)[3].map((h) => h[2]));
  console.log("ok aplicar habilidades e desfazer");
}
if (!part || part === "team") assert.match(await run("Equipe"), /Força em batalha|Não achei/);
if (!part || part === "items") {
  const text = await run("Itens");
  const list = await ext.locator("section", { hasText: "Equipar" }).last().innerText().catch(() => "");
  console.log(list.replaceAll("\n", " | ").slice(0, 400));
  if (/Nenhuma troca/.test(text)) console.log("ok itens: nada venceu");
  else {
    // Mede no motor do jogo, com sementes que o teste não usou, antes e depois de aplicar.
    const reach = () => page.evaluate(() => { const V = window.__vi, team = V.formationOrder(V.partyHeroes()); const l = [];
      for (let k = 1; k <= 12; k++) { let lo = 0, hi = 60; while (hi - lo > 1) { const m = (lo + hi) >> 1, t = team.map((h) => V.tpSnap(h, Math.exp((m - 30) * 0.05))); if (V.campSim(t, k * 7919 + 13, 330).win) hi = m; else lo = m; } l.push(-(hi - 30) * 0.05); }
      return l.reduce((a, b) => a + b, 0) / l.length; });
    const was = await reach();
    await ext.getByRole("button", { name: "Aplicar conselhos" }).click(); const status = ext.locator(".apply p");
    await status.getByText("Conferindo").waitFor({ timeout: 110000 }); await page.evaluate(() => window.__vi.saveLocal()); await status.getByText(/aplicados/).waitFor({ timeout: 50000 });
    const now = await reach(); console.log(`ok itens: força no motor do jogo ${((Math.exp(now - was) - 1) * 100).toFixed(1)}% maior depois de aplicar`);
    assert.ok(now > was);
  }
}
assert.deepEqual(errors, []);
await ctx.close();
