import assert from "node:assert/strict";
import { openGame } from "../tools/game.mjs";
import { quietSeed, tab } from "../tools/fixtures.mjs";

const { ctx, page, errors } = await openGame({ extension: true, viewport: { width: 1400, height: 1000 } });
page.setDefaultTimeout(8000);
await quietSeed(page);
await page.waitForFunction(() => window.__vi.MKT.loaded && !window.__vi.MKT.busy);
await page.evaluate(async () => {
  const V = window.__vi; V.MK.REI_LV = 1; V.S.gold = 1e9;
  for (let i = 0; i < 6 && !(V.MKT.rows?.length > 10); i++) { delete V.S.mkl; await V.mkSync(true); }
  const db = V.MKL.data.market, now = Date.now(), like = Object.fromEntries(["item", "hero"].map((k) => [k, Object.values(db).find((e) => e.kind === k)]));
  for (const id in db) delete db[id];
  const put = (id, kind, o, price) => { db[id] = { ...structuredClone(like[kind]), id, mode: "fix", bids: [], top: 0, at: now - Math.random() * 1e6, exp: now + 36e5, seller: "bot1", cur: "gold", price: Math.round(price), r: o.r, obj: o, nm: o.nm, ...(kind === "item" ? { slot: o.s } : { nm: V.AGENTS[V.AGENTS.findIndex((a) => a.id === o.aid)].name, role: V.AGENTS.find((a) => a.id === o.aid).role }) }; };
  for (let i = 0; i < 300; i++) { const it = V.genItem(V.SLOTS[i % 6], 3 + (i % 3)); delete it.id; it.c = { o: "obj" + i }; put("it" + i, "item", it, 1000 * 4 ** (it.r - 2) * (0.8 + Math.random() * 0.4)); }
  for (let i = 0; i < 60; i++) { const h = V.genHero(i % V.AGENTS.length, 4); put("he" + i, "hero", { aid: V.AGENTS[h.a].id, r: h.r, b: h.b, lv: 1 + i, c: { o: "her" + i } }, 5e4 * (0.8 + Math.random() * 0.4)); }
  const lines = ["dano", "vida", "dmgRed", "healPow", "critDmg", "xp"], kinds = ["fagulha", "oraculo", "lume"];
  for (let i = 0; i < 60; i++) { const pet = { sp: kinds[i % 3], r: 4, ln: [0, 1, 2].map((n) => lines[(i + n * (1 + (i % 2))) % 6]), ...(i % 10 ? {} : { br: 1 }) }; db["pe" + i] = { ...structuredClone(like.item), id: "pe" + i, kind: "pet", pet, obj: null, nm: "Fagulha", mode: "fix", bids: [], top: 0, at: now, exp: now + 36e5, seller: "bot1", cur: "gold", price: Math.round((pet.ln.includes("dano") ? 9e4 : 3e4) * (0.9 + Math.random() * 0.2)), r: 4 }; }
  V.S.pets = { ...V.S.pets, meu: { sp: "fagulha", r: 4, ln: ["dano", "vida", "xp"] } };
  await V.mkSync(true);
});
const act = (a, d = {}) => page.evaluate(([a, d]) => { const b = document.createElement("button"); b.dataset.act = a; Object.assign(b.dataset, d); document.body.append(b); b.click(); b.remove(); }, [a, d]);
const close = () => page.evaluate(() => window.__vi.closeModal()), shot = async (n) => { await page.waitForTimeout(700); await page.screenshot({ path: `dist-preview/valor-${n}.png` }); };
const count = () => page.locator('#panel .mkc[data-act="mkOpen"]').count(), more = page.locator(".vc-more");
await page.evaluate(() => { window.__vi.MKT.show = 12; }); await tab(page, "mercado");

await more.waitFor(); await page.waitForTimeout(500);
const before = await count(); await shot("faltam");
await page.waitForTimeout(2500); assert.equal(await count(), before, "não carrega sem clique");
await close(); await more.click();
await page.waitForFunction((n) => document.querySelectorAll('#panel .mkc[data-act="mkOpen"]').length > n, before);
await more.waitFor({ state: "detached", timeout: 20000 });
console.log(`ok carrega páginas depois do clique: de ${before} para ${await count()}`);

await page.waitForFunction(() => document.querySelectorAll(".mkc-p[data-vcu]").length > 50); await shot("mercado");
for (const [name, id] of [["item", "it10"], ["heroi", "he3"]]) {
  await act("mkOpen", { id }); const box = page.locator("#modal .vc-m"); await box.waitFor();
  assert.match(await box.innerText(), /Preço estimado\s*[\d,.]+K \([\d,.]+K a [\d,.]+K\)/); await shot(`compra-${name}`);
  const price = await page.locator("#modal .mkm-buy .mk-cur").innerText(), buy = page.locator('#modal [data-act="mkBuy"]');
  await buy.click(); await page.waitForTimeout(400); if (await buy.count()) await buy.click();
  await page.waitForFunction((n) => window.__vi.S[n === "item" ? "items" : "heroes"].at(-1).nw && !window.__vi.MKT.busy, name); await close();
  const own = await page.evaluate((n) => { const V = window.__vi; V.saveLocal(); return V.S[n === "item" ? "items" : "heroes"].at(-1).id; }, name);
  await page.waitForTimeout(6500);
  await act("mkTab", { v: "sell" }); await act("mkSell", { kind: name === "item" ? "item" : "hero", id: String(own) });
  await page.locator("#modal .vc-m", { hasText: "Você pagou" }).waitFor();
  const t = await page.locator("#modal .vc-m").innerText(); assert.ok(t.includes(`${price.trim()} ouro`), `${t} deveria ter ${price}`); assert.match(t, /Preço estimado/); await shot(`venda-${name}`); await close();
  await act("mkTab", { v: "buy" });
  console.log(`ok ${name}: estimativa na compra, e quanto pagou na venda`);
}
await act("mkOpen", { id: "pe0" }); await page.locator("#modal .vc-m", { hasText: "Preço estimado" }).waitFor(); await shot("compra-pet"); await close();
await page.evaluate(() => { window.__vi.S.pets = { meu: { sp: "fagulha", r: 4, ln: ["dano", "vida", "xp"] } }; }); await act("ptSell", { id: "meu" }); await page.locator("#modal .vc-m", { hasText: "Preço estimado" }).waitFor(); await shot("venda-pet");
assert.match(await page.locator("#modal .vc-m").innerText(), /[6-9]\d,?\d*K \(/, "pet com Dano vale mais"); await close(); console.log("ok pet: estimativa na compra e na venda");
await act("mkTab", { v: "hist" }); await act("mkHist"); await page.locator(".mkh").first().waitFor(); await page.waitForTimeout(1500); await shot("historico");
await tab(page, "itens"); await page.waitForTimeout(800);
await page.evaluate(() => { const V = window.__vi; V.itemModal(V.S.items.at(-1).id); });
await page.locator("#modal .vc-m", { hasText: "Você pagou" }).waitFor(); assert.match(await page.locator("#modal .vc-m").innerText(), /Preço estimado/); await shot("janela"); console.log("ok janela do item");
// O servidor de mentira não tem vendas, então o teste responde no lugar dele: vendas pela metade do preço pedido.
await close(); await tab(page, "mercado"); await act("mkTab", { v: "sell" });
const mine = await page.evaluate(() => window.__vi.S.items.filter((i) => i.r === 4 && i.s !== "idolo" && !i.eq && !i.lk && !i.vs).slice(0, 2).map((i) => String(i.id)));
const asked = async (id) => { await act("mkSell", { kind: "item", id }); const box = page.locator("#modal .vc-m", { hasText: "Preço estimado" }); await box.waitFor(); const t = await box.innerText(); return Number(/Preço estimado\s*([\d,.]+)K/.exec(t)[1].replace(",", ".")) * 1000; };
const first = await asked(mine[1]); await close(); const raw = await asked(mine[0]);
await page.evaluate((med) => { const V = window.__vi, e = V.MKT.sell; for (const k in V.MKT.sug) delete V.MKT.sug[k]; V.MKT.sug[`${e.kind}:${e.id}:${e.cur}`] = { sold: { ok: true, med, n: 12, sellers: 6, lo: med * 0.8, hi: med * 1.3, lvl: 1 } }; }, Math.round(raw / 2));
await act("mkSell", { kind: "item", id: mine[0] }); await page.locator("#modal .mk-sug-h", { hasText: "Preço sugerido" }).waitFor(); await page.waitForTimeout(1800); await shot("vendas"); await close();
const later = await asked(mine[1]); assert.ok(later < first * 0.9 && later > first * 0.5, `outro item: ${first} para ${later}`);
await page.waitForTimeout(500); console.log(`ok vendas do jogo corrigem os outros itens: ${first} para ${later}`);
assert.deepEqual(errors, []);
await ctx.close();
