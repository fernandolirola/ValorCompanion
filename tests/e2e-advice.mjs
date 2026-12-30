import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { openGame } from "../tools/game.mjs";
import { seed, tab } from "../tools/fixtures.mjs";

mkdirSync("dist-preview", { recursive: true });
const { ctx, page, errors } = await openGame({ extension: true, viewport: { width: 1400, height: 1000 } });
page.setDefaultTimeout(6000);
const clean = () => page.evaluate(() => { document.querySelector("#nhOv")?.remove(); document.querySelector("#modal").style.visibility = "hidden"; });
await seed(page);
const setup = () => page.evaluate(() => {
  const V = window.__vi, S = V.S, log = (t, g, x) => ({ t, g, x, k: 9, w: 1, l: 0, c: [1, 0, 0, 0], f: 0, p: 5000, at: Date.now() });
  S.prog.max = 60; S.prog.cur = 12; S.prog.auto = false; S.frag = 30; S.gold = 5000;
  S.rend = { 12: log(600, 4000, 900), 18: log(600, 5200, 800), 9: log(600, 3000, 1100) };
  S.party.forEach((id, i) => { S.heroes.find((h) => h.id === id).lv = 40 + i; });
  V.saveLocal();
});
await setup(); await tab(page, "itens"); await clean();
const ext = page.locator("#valorcompanion"), panel = ext.locator(".panel");
await page.keyboard.press("Alt+KeyQ"); await ext.getByRole("tab", { name: "Conselhos" }).click();
await page.waitForTimeout(300);
const text = await panel.innerText();
assert.match(text, /Normal · M2-F9\s+520 ouro\/min \(\+30%\)/);
assert.match(text, /Normal · M1-F10\s+110 EXP\/min \(\+22,2%\)/);
assert.match(text, /Equipar\s*\d+ trocas? para testar\s*Testar/);
assert.match(text, /Refinar[\s\S]*fragmentos em média/);
console.log("ok conselhos");

await panel.getByRole("button", { name: "Testar", exact: true }).click(); await panel.locator(".simrun").waitFor(); await panel.locator(".simrun").waitFor({ state: "hidden", timeout: 60000 });
const tried = await panel.innerText(); assert.doesNotMatch(tried, /para testar/);
const shown = [...(await panel.locator("section", { has: page.getByRole("heading", { name: /^Equipar$/ }) }).last().innerText()).matchAll(/^(.+) em (?!batalha)(\S+)$/gm)].map((m) => [m[1], m[2]]);
assert.ok(shown.length > 0, tried); assert.match(tried, /Força em batalha\n\+[\d,]+%/);
const owned = await page.evaluate((l) => { const V = window.__vi; return l.filter(([it, who]) => !V.S.items.some((i) => V.itemNm(i) === it) || !V.S.party.some((id) => V.AGENTS[V.S.heroes.find((h) => h.id === id).a].name === who)); }, shown);
assert.deepEqual(owned, []);
console.log(`ok teste em batalha: ${shown.length} trocas aprovadas`);
await page.screenshot({ path: "dist-preview/conselhos.png" });

const clicks = await page.evaluate(() => { const V = window.__vi; return { cur: V.S.prog.cur, party: V.S.party.length, eq: V.S.items.filter((i) => i.eq).length }; });
assert.deepEqual(clicks, { cur: 12, party: 5, eq: 6 }, "não muda nada no jogo");
await page.evaluate(() => { const V = window.__vi; V.S.rend[20] = { ...V.S.rend[18], g: 9000 }; V.saveLocal(); V.renderPanel(); });
await panel.getByText("900 ouro/min").waitFor();
console.log("ok acompanha o save");

await page.evaluate(() => {
  const V = window.__vi, S = V.S;
  for (let i = 0; i < 150; i++) { S.items.push(V.genItem(V.SLOTS[i % 6], i % 7)); S.heroes.push(V.genHero(i % V.AGENTS.length, i % 7)); }
  V.rebuildMaps(); V.saveLocal();
});
await panel.locator("section", { has: page.getByRole("heading", { name: /^Equipe/ }) }).getByText(/no lugar de/).waitFor();
assert.match(await panel.innerText(), /Equipe\s*poder\n\S+ no lugar de \S+\n\+[\d,]+%/);
await clean(); await page.screenshot({ path: "dist-preview/conselhos-equipe.png" });
console.log("ok troca de herói");

// O melhor herói ainda no nível 1: aparece para treinar, e o titular pior e mais treinado não volta no lugar dele.
await page.evaluate(() => {
  const V = window.__vi, S = V.S, keep = new Set(S.party), a = V.AGENTS.findIndex((x, i) => x.role === "dps" && !x.pre && !S.heroes.some((h) => keep.has(h.id) && h.a === i));
  S.heroes = S.heroes.filter((h) => keep.has(h.id)); for (const h of S.heroes) h.lv = 60;
  const h = V.genHero(a, 6); h.b = h.b.map(() => 100); h.lv = 1; S.heroes.push(h); S.rend[S.prog.cur] = { t: 600, g: 1e4, x: 1e8, f: 1, c: [0, 0, 0, 0], p: 1 };
  V.rebuildMaps(); V.saveLocal();
});
await panel.getByText("Treinar para o futuro").waitFor();
assert.match(await panel.innerText(), /Treinar para o futuro\s*mesmo nível, sem itens\n\S+ no lugar de \S+\n\+[\d,]+%[\s\S]*?Potencial \d+ contra \d+\. Passa no nível \d+, em /);
await clean(); await page.screenshot({ path: "dist-preview/conselhos-treinar.png" });
console.log("ok treinar para o futuro");
assert.deepEqual(errors, []);
await ctx.close();
