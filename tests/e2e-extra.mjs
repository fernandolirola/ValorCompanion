import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { openGame } from "../tools/game.mjs";
import { drops, market, seed, tab } from "../tools/fixtures.mjs";

mkdirSync("dist-preview", { recursive: true });
const { ctx, page, errors } = await openGame({ extension: true, viewport: { width: 1400, height: 1000 } });
page.setDefaultTimeout(9000);
const clean = (modal = false) => page.evaluate((m) => { document.querySelector("#nhOv")?.remove(); document.querySelector("#modal").style.visibility = m ? "" : "hidden"; }, modal);
await page.addStyleTag({ content: "#nhOv { display: none !important; }" }); await seed(page);
await page.evaluate(() => {
  const V = window.__vi, S = V.S;
  let n = 11; const rnd = Math.random; Math.random = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  for (let i = 0; i < 24; i++) { const it = V.genItem(V.SLOTS[i % 6], i % 3); S.items.push(it); } Math.random = rnd;
  S.prog.max = 60; S.prog.cur = 12; S.prog.auto = false; S.frag = 30; S.gold = 5000;
  S.dung.lv = { ...S.dung.lv, arma: 0, mouse: 1 };
  S.party.forEach((id, i) => { S.heroes.find((h) => h.id === id).lv = 60 + i; });
  S.rend = { 12: { t: 600, g: 4000, x: 900, k: 9, w: 1, l: 0, c: [1, 0, 0, 0], f: 0, p: 5000, at: Date.now() } };
  V.rebuildMaps(); V.saveLocal();
});
const ext = page.locator("#valorcompanion"), panel = ext.locator(".panel");

await tab(page, "itens"); await clean();
await page.locator(".icard .vc-g.up").first().waitFor();
await page.locator(".icard .vc-g:not(.up)").first().waitFor();
const cards = await page.evaluate(() => {
  const V = window.__vi, S = V.S, party = S.party.map((id) => S.heroes.find((h) => h.id === id)), power = party.reduce((a, h) => a + V.heroCalc(h).power, 0);
  return [...document.querySelectorAll(".icard[data-id]")].map((el) => {
    const it = S.items.find((x) => x.id === +el.dataset.id), g = el.querySelector(".vc-g"), box = el.getBoundingClientRect(), r = g?.getBoundingClientRect();
    const real = it.eq ? 0 : Math.max(...party.map((h) => (V.heroCalc({ ...h, eq: { ...h.eq, [it.s]: it.id } }).power - V.heroCalc(h).power) / power));
    return { eq: !!it.eq, lk: !!it.lk, real: real * 100, who: g?.querySelector("span").textContent, value: g?.querySelector("span + span")?.textContent, side: r && Math.round(box.right - g.lastElementChild.getBoundingClientRect().right), bottom: r && Math.round(box.bottom - r.bottom), fits: !g || (g.scrollWidth <= g.clientWidth + 1 && r.right <= box.right) };
  });
});
assert.ok(cards.length > 40);
for (const c of cards) {
  assert.ok(c.fits, JSON.stringify(c));
  if (c.value) assert.ok(Math.abs(parseFloat(c.value.replace(",", ".")) - c.real) < 0.06, JSON.stringify(c));
  else if (c.who) assert.ok(!c.eq && !c.lk && c.real < 0.1 && /^(Vender|Combinar|Anunciar)$/.test(c.who), JSON.stringify(c));
  else assert.ok(c.eq || c.real < 0.11, JSON.stringify(c));
}
assert.equal(new Set(cards.filter((c) => c.value).map((c) => c.side)).size, 1, "ganho encostado à direita");
assert.equal(new Set(cards.filter((c) => c.who).map((c) => c.bottom)).size, 1, "rodapé na mesma altura");
await page.evaluate(() => document.querySelector(".grid.items").scrollIntoView()); await page.screenshot({ path: "dist-preview/ganho.png" });
await page.evaluate(() => { const c = [...document.querySelectorAll(".icard .vc-g:not(.up)")]; c[Math.floor(c.length / 2)]?.scrollIntoView({ block: "center" }); }); await page.screenshot({ path: "dist-preview/sobras.png" });
console.log(`ok ganho no cartão: ${cards.filter((c) => c.value).length} com ganho, ${cards.filter((c) => c.who && !c.value).length} sobrando`);

const moves = () => page.evaluate(async () => {
  let k = 0; const o = new MutationObserver((l) => { k += l.length; });
  o.observe(document.querySelector("#panel"), { subtree: true, childList: true, attributes: true }); await new Promise((r) => setTimeout(r, 2500)); o.disconnect(); return k;
});
// O próprio jogo às vezes refaz o painel no meio da medida; a extensão parada não mexe em nada.
let quiet = await moves(); for (let i = 0; quiet && i < 2; i++) quiet = await moves();
assert.equal(quiet, 0, "cartões parados");
await drops(page); await clean(true); await page.waitForTimeout(400); await page.screenshot({ path: "dist-preview/ganho-baus.png" });
await page.evaluate(() => { const V = window.__vi; V.closeModal(); V.slotPicker(V.S.heroes.find((h) => h.id === window.__hero).id, "arma"); });
await page.locator(".pick .vc-g").first().waitFor(); await page.waitForTimeout(300); await page.screenshot({ path: "dist-preview/ganho-troca.png" });
const names = await page.locator(".pick .vc-g span:first-child").allInnerTexts(), who = await page.evaluate(() => window.__vi.AGENTS[window.__vi.S.heroes.find((h) => h.id === window.__hero).a].name);
assert.ok(names.every((x) => x === who), "na troca, o ganho é do herói da tela");
const fixed = await page.evaluate(async () => {
  const V = window.__vi, it = V.genItem("habilidade", 4); Object.assign(it, { md: { extraHits: 2, abilPow: 0.327 }, rf: 0 }); delete it.uq; V.S.items.push(it);
  V.openModal(`<div class="cxg one" style="display:flex;justify-content:center">${V.cxgItemTile({ type: "item", obj: it, kept: 1 }, true)}</div>`);
  await new Promise((r) => setTimeout(r, 1500));
  return [...document.querySelectorAll(".cxi .vc-l")].map((l) => { const g = document.createRange(); g.selectNodeContents(l); return [Math.round(l.getBoundingClientRect().left), Math.round(g.getBoundingClientRect().left), getComputedStyle(l).textAlign].join(); });
});
await page.locator(".cxi").screenshot({ path: "dist-preview/bau-um.png" });
assert.ok(fixed.length >= 2, JSON.stringify(fixed)); assert.equal(new Set(fixed).size, 1, `linhas do baú desalinhadas: ${fixed.join(" | ")}`);
console.log("ok ganho nos baús e na troca");

await tab(page, "itens"); await clean(); await page.keyboard.press("Alt+KeyQ"); await ext.getByRole("tab", { name: "Conselhos" }).click();
await panel.getByText("Itens sobrando").waitFor();
// O jogo offline apaga os pets ao falar com o servidor, então eles entram logo antes da leitura.
await page.evaluate(() => { const V = window.__vi; V.S.pets = { p1: { ...V.petMake("foice", 6, Math.random), ln: ["dano", "critDmg", "bossDmg"] } }; V.saveLocal(); V.renderPanel(); });
await panel.getByText("Foice").waitFor();
const advice = await panel.innerText();
assert.match(advice, /Foice em \S+\n\+[\d,]+%/);
assert.match(advice, /Masmorras\nVale testar\n/);
await clean(); await page.screenshot({ path: "dist-preview/conselhos.png" });
await panel.evaluate((e) => { e.scrollTop = 1e4; }); await page.screenshot({ path: "dist-preview/conselhos-fim.png" });
console.log("ok conselhos novos");

// O Ver leva da aba ao herói pelos destaques.
await page.evaluate(() => { window.__fake = 0; document.addEventListener("click", (e) => { if (!e.isTrusted) window.__fake++; }, true); });
await page.locator('#tabs .nv[data-tab="jogar"]').click(); await clean();
await panel.getByRole("button", { name: "Testar", exact: true }).click(); await panel.locator(".simrun").waitFor(); await panel.locator(".simrun").waitFor({ state: "hidden", timeout: 60000 });
const goal = await panel.evaluate((e) => { e.scrollTop = 0; return [...e.querySelectorAll(".adv.see button")].filter((b) => /^Equipar/.test(b.closest("section").textContent)).map((b) => b.getAttribute("aria-label")).find((t) => / em /.test(t) && !/Conjunto|Pet /.test(t)); });
await ext.getByRole("button", { name: goal, exact: true }).click(); assert.equal(await panel.isVisible(), false);
const see = page.locator("[data-vc-see]"), path = [];
for (let i = 0; i < 3; i++) {
  await page.waitForFunction((n) => { const e = document.querySelector("[data-vc-see]"); return e && e.dataset.act !== n; }, path.at(-1) ?? "", { timeout: 6000 });
  await page.evaluate(() => { document.querySelector("#modal").style.visibility = ""; document.querySelectorAll("[class^=tut]").forEach((e) => e.remove()); });
  path.push(await see.getAttribute("data-act")); await page.waitForTimeout(300); await page.screenshot({ path: `dist-preview/ver-${i + 1}.png` });
  const id = await see.getAttribute("data-id"), hero = await see.getAttribute("data-h"); await see.click();
  if (hero) { await page.waitForTimeout(500); assert.equal(await page.evaluate((x) => window.__vi.S.items.find((o) => o.id === x).eq, +id), +hero, "item equipado"); }
}
assert.deepEqual(path, ["tab", "item", "equipTo"]); assert.equal(await see.count(), 0); assert.equal(await page.evaluate(() => window.__fake), 0);
console.log("ok ver no jogo"); await page.evaluate(() => window.__vi.closeModal()); await clean(); await page.keyboard.press("Alt+KeyQ");
await ext.getByRole("tab", { name: "Conselhos" }).focus(); await page.keyboard.press("ArrowRight");
const at = () => page.evaluate(() => { const e = document.querySelector("#valorcompanion").shadowRoot.activeElement; return `${e?.getAttribute("role")} ${e?.textContent} ${e?.getAttribute("aria-selected")}`; });
assert.equal(await at(), "tab Evolução true", "setas trocam de aba sem perder o foco"); await panel.getByText("a partir do segundo dia").waitFor();
assert.match(await panel.innerText(), /Poder\n[\d,]+K?[\s\S]*Ouro\/min\n400[\s\S]*EXP\/min\n90/);
await clean(); await page.screenshot({ path: "dist-preview/evolucao-1dia.png" });
const cdp = await ctx.newCDPSession(page), worlds = [];
cdp.on("Runtime.executionContextCreated", (e) => worlds.push(e.context)); await cdp.send("Runtime.enable"); await page.waitForTimeout(300);
const inside = worlds.find((w) => w.name === "ValorCompanion");
const run = async (expression) => (await cdp.send("Runtime.evaluate", { contextId: inside.id, expression, awaitPromise: true, returnByValue: true })).result.value;
await run(`(async () => { const { history } = await chrome.storage.local.get("history"), k = Object.keys(history)[0], now = history[k][0], days = [];
  for (let i = 24; i > 0; i--) if (i % 7) { const d = new Date(Date.now() - i * 864e5); days.push({ d: d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"), power: Math.round(now.power * (0.4 + 0.6 * ((24 - i) / 24) ** 1.6)), gold: 180 + (24 - i) * 9 + (i % 3) * 20, xp: i > 12 ? null : 60 + (12 - i) * 2 }); }
  history[k] = [...days, now]; await chrome.storage.local.set({ history }); })()`);
await page.reload(); await page.waitForFunction(() => window.__vi?.S && window.__vi.UI); await page.waitForTimeout(1500);
await page.addStyleTag({ content: "#nhOv { display: none !important; }" }); await seed(page); await clean(); await page.keyboard.press("Alt+KeyQ"); await ext.getByRole("tab", { name: "Evolução" }).click();
await panel.locator(".trend svg").nth(2).waitFor(); await clean(); await page.screenshot({ path: "dist-preview/evolucao.png" });
const box = await panel.locator(".trend svg").first().boundingBox(), rest = await panel.locator("output").first().innerText();
await page.mouse.move(box.x + 8, box.y + 30);
assert.match(await panel.locator("output").first().innerText(), /\d\d\/\d\d$/); await page.screenshot({ path: "dist-preview/evolucao-mouse.png" });
await page.mouse.move(box.x + 8, box.y - 200); assert.equal(await panel.locator("output").first().innerText(), rest);
await panel.locator(".trend svg").first().focus(); await page.keyboard.press("ArrowLeft");
assert.match(await panel.locator("output").first().innerText(), /\d\d\/\d\d$/);
console.log("ok evolução");

await ext.getByRole("tab", { name: "Sniper" }).click();
await ext.getByRole("button", { name: "Novo alvo" }).click();
await panel.getByText("Abaixo do preço estimado").waitFor();
await panel.locator("label", { hasText: "Abaixo do preço estimado" }).locator("input").fill("30");
await panel.getByText("Juntando preços do Mercado").first().waitFor();
await ext.getByRole("button", { name: "Pronto" }).click();
const sell = (first) => page.evaluate((p) => {
  const V = window.__vi, base = V.S.items.find((i) => i.r === 4 && i.s !== "idolo" && !i.rf);
  const rows = Array.from({ length: 36 }, (_, i) => ({ id: "b" + i, kind: "item", nm: base.nm, r: 4, obj: { ...base, id: 9e6 + i }, seller: "x", sn: "Vendedor", mode: "fix", price: i ? 10000 + i * 10 : p, cur: "gold", bids: [], exp: Date.now() + 9e6 }));
  document.querySelector("#panel").innerHTML = `<section class="sec"><div class="grid mk-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px">${rows.map(V.mkCard).join("")}</div></section>`;
}, first);
await sell(9000); await page.waitForTimeout(1500);
assert.equal(await page.locator(".vc-cheap").count(), 0, "10% abaixo não é destaque");
await sell(6000);
await page.locator('[data-id="b0"] [data-vcu^="41% abaixo de"]').waitFor();
await ext.locator(".snipes").getByText("1 achado").waitFor();
assert.equal(await page.locator(".vc-cheap").count(), 1);
await clean(); await page.evaluate(() => document.querySelector(".mk-grid").scrollIntoView({ block: "center" })); await page.screenshot({ path: "dist-preview/preco.png" });
console.log("ok preço normal e sniper por porcentagem");

await page.evaluate(() => { const V = window.__vi, S = V.S; S.cd.dourado = S.play + 1e5; S.cd.vermelho = S.play + 1e5; V.saveLocal(); });
await page.waitForTimeout(6000);
assert.equal(await ext.locator(".notice").isVisible(), false);
await page.evaluate(() => { const V = window.__vi, S = V.S; S.cd.dourado = 0; V.saveLocal(); });
await ext.getByText("Baú Dourado pronto").waitFor();
await clean(); await page.screenshot({ path: "dist-preview/aviso.png" });
console.log("ok aviso de baú");
assert.deepEqual(errors, []);
await ctx.close();
