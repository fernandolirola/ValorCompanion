import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { openGame } from "../tools/game.mjs";
import { drops, market, seed, tab } from "../tools/fixtures.mjs";

mkdirSync("dist-preview", { recursive: true });
const { ctx, page, errors } = await openGame({ extension: true, viewport: { width: 1400, height: 1000 } });
page.setDefaultTimeout(6000);
// O jogo de teste sorteia heróis enquanto roda e abre uma animação em tela cheia.
await page.addLocatorHandler(page.locator("#nhOv"), () => page.evaluate(() => document.querySelector("#nhOv")?.remove()), { noWaitAfter: true });
const settle = () => page.waitForTimeout(700);
const MODAL = ["troca", "ficha", "baus"];
const shot = async (n) => {
  await page.evaluate((keep) => { document.querySelector("#nhOv")?.remove(); if (!keep) document.querySelector("#modal").style.visibility = "hidden"; }, MODAL.includes(n));
  await page.waitForTimeout(150); await page.screenshot({ path: `dist-preview/${n}.png` });
  await page.evaluate(() => { document.querySelector("#modal").style.visibility = ""; });
};
await seed(page);
await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Pular"); b?.click(); });
const ids = await page.evaluate(() => window.__vi.S.items.length);
assert.equal(ids, 42);

const compare = (sel, attr) => page.evaluate(([s, a]) => [...document.querySelectorAll(s)].map((el) => {
  const id = Number(String(a.split(".").reduce((o, k) => o?.[k], el) ?? "").replace(/^\D+/, "")), it = window.__vi.itemMap.get(id);
  return { id, name: it?.nm, shown: el.querySelector(".vc-q")?.textContent ?? null, want: it ? window.__vi.itemQual(it).p : null };
}), [sel, attr]);
async function screen(name, sel, attr, atLeast) {
  await settle();
  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: "center" }), sel);
  await page.waitForTimeout(250);
  await shot(name);
  const rows = await compare(sel, attr), bad = rows.filter((r) => r.want == null || parseInt(r.shown) !== r.want);
  assert.ok(rows.length >= atLeast, `${name}: ${rows.length} itens`);
  const wide = await page.evaluate((s) => [...document.querySelectorAll(`:is(${s}) .vc-q`)].filter((b) => b.scrollWidth > b.clientWidth || b.offsetWidth > 260).map((b) => b.textContent), sel);
  assert.deepEqual(wide, [], `${name}: selo não cabe`);
  const uneven = await page.evaluate((s) => [...document.querySelectorAll(s)].flatMap((c) => {
    const bars = [...c.querySelectorAll("[data-vcr]")].map((l) => { const r = l.getBoundingClientRect(); return [Math.round(r.width), l.closest(".pick") ? 0 : Math.round(r.left)].join(); });
    return new Set(bars).size > 1 ? [bars] : [];
  }), sel);
  assert.deepEqual(uneven, [], `${name}: barras desalinhadas`);
  if (bad.length) console.log(name, await page.evaluate(() => ({ host: !!document.querySelector("#valorcompanion"), badges: document.querySelectorAll(".vc-q").length, ready: document.readyState, hidden: document.hidden, t: Math.round(performance.now()) })));
  assert.deepEqual(bad.slice(0, 5), [], `${name}: ${bad.length} de ${rows.length}`);
  console.log(`ok ${name}: ${rows.length} itens`);
}

await tab(page, "itens"); await screen("inventario", "#panel .icard", "dataset.id", 42);
// O jogo redesenha o painel sozinho: os selos têm que voltar antes do próximo quadro, senão piscam.
assert.equal(await page.evaluate(() => new Promise((ok) => { window.__vi.renderPanel(); requestAnimationFrame(() => ok(document.querySelectorAll("#panel .icard > .vc-q").length)); })), 42, "selos piscam ao redesenhar");
console.log("ok sem piscar");
for (const width of [1280, 1120, 960, 760]) {
  await page.setViewportSize({ width, height: 1000 }); await settle();
  const out = await page.evaluate(() => [...document.querySelectorAll("#panel .icard")].flatMap((c) => {
    const box = c.getBoundingClientRect(), q = c.querySelector(".vc-q").getBoundingClientRect(), n = c.querySelector(".in").getBoundingClientRect(), l = c.querySelector(".il").getBoundingClientRect();
    return q.right > box.right - 4 || q.top < n.bottom - 2 || q.bottom > l.top + 1 || l.bottom > box.bottom ? [`${Math.round(box.width)}px ${c.querySelector(".in").textContent} ${Math.round(q.right - box.right)}`] : [];
  }));
  const tops = await page.evaluate(() => [...new Set([...document.querySelectorAll("#panel .icard")].map((c) => { const y = c.getBoundingClientRect().top; return [".hr", ".vc-q", ".il"].map((s) => Math.round(c.querySelector(s).getBoundingClientRect().top - y)).join(); }))]);
  assert.equal(tops.length, 1, `cabeçalhos desalinhados em ${width}px: ${tops.join(" | ")}`);
  if (width === 1120) await shot("inventario-estreito");
  assert.deepEqual(out, [], `selo em ${width}px`);
}
await page.setViewportSize({ width: 1400, height: 1000 }); await settle();
console.log("ok larguras");
const fill = await page.evaluate(() => [...document.querySelectorAll("#panel .iln[data-vcr]")].flatMap((l) => {
  const [lo, hi] = l.dataset.vcr.split(" a ").map((x) => parseFloat(x.replace(",", "."))), v = parseFloat(/[\d,]+/.exec(l.textContent)[0].replace(",", ".")), want = ((v - lo) / (hi - lo)) * 100;
  // O refino e o arredondamento deslocam o valor mostrado em até uma unidade da escala.
  return Math.abs(parseFloat(l.style.getPropertyValue("--vcp")) - want) > Math.max(4, 101 * (l.textContent.includes("%") ? 0.1 : 1) / (hi - lo)) ? [`${l.textContent} ${l.dataset.vcr} ${l.style.getPropertyValue("--vcp")}`] : [];
}));
assert.deepEqual(fill, []); console.log("ok preenchimento");
await tab(page, "forja"); await screen("forja", "#panel .fg-ic", "dataset.tip", 40);
await page.evaluate(() => { const V = window.__vi; V.UI.agSel = V.UI.ag = window.__hero; });
await tab(page, "agentes");
await page.evaluate(() => document.querySelector(`#panel [data-act="agSel"][data-id="${window.__hero}"]`)?.click());
await screen("heroi", "#panel .eqs:not(.empty)", "dataset.tip", 6);
await page.evaluate(() => window.__vi.slotPicker(window.__hero, "arma")); await screen("troca", ".modal .pick, .m-pick .pick", "dataset.pid", 6);
await page.evaluate(() => window.__vi.itemModal(window.__vi.S.items[0].id)); await screen("ficha", ".im-top", "dataset.pid", 1);
await drops(page); await screen("baus", ".drop", "dataset.id", 6);
const bare = await page.evaluate(() => [...document.querySelectorAll(".drop")].filter((d) => !d.querySelector("[data-vcr]")).length); assert.equal(bare, 0, "baú sem faixa");
await tab(page, "mercado"); await market(page); await settle();
const mk = await page.evaluate(() => [...document.querySelectorAll("#panel .mkc")].map((el, i) => [parseInt(el.querySelector(".vc-q")?.textContent), window.__vi.itemQual(window.__vi.S.items[i]).p]));
assert.equal(mk.length, 10); for (const [a, b] of mk) assert.equal(a, b);
await shot("mercado"); console.log("ok mercado: 10 itens");
assert.equal(await page.evaluate(() => document.querySelectorAll(":is(.hcard,.agc,.pcard) .vc-q:not(.vc-p)").length), 0, "herói não ganha selo de item");

const tip = page.locator("#valorcompanion .float.on");
await tab(page, "itens"); await settle();
const card = page.locator("#panel .icard").filter({ hasText: "Cajado Rúnico +6" }).first();
await card.scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await card.hover(); await page.waitForTimeout(200);
assert.equal(await tip.count(), 0, "o cartão já mostra as faixas");
assert.deepEqual(await card.locator(".iln").evaluateAll((e) => e.map((x) => x.dataset.vcr)), ["26 a 31", "26 a 31", "26 a 31", "12,9% a 17,5%"]);
await tab(page, "forja"); await settle();
const icon = page.locator("#panel .fg-ic").filter({ has: page.locator(".vc-q", { hasText: "67" }) }).first();
await icon.scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await icon.hover(); await page.waitForTimeout(400); await shot("dica-dupla");
assert.match(await tip.innerText(), /Lendário · Arma \+6[\s\S]*67 Ótimo[\s\S]*26 a 31[\s\S]*★[\s\S]*Tanque/);
const overlap = await page.evaluate(() => {
  const g = document.querySelector(".stip.on")?.getBoundingClientRect(), t = document.querySelector("#valorcompanion").shadowRoot.querySelector(".float.on")?.getBoundingClientRect();
  return { both: !!g && !!t, hit: !!g && !!t && g.left < t.right && t.left < g.right && g.top < t.bottom && t.top < g.bottom };
});
assert.deepEqual(overlap, { both: true, hit: false });
console.log("ok dica");

// A dica do jogo pode abrir depois da nossa: a nossa tem de sair da frente dela.
const late = await page.evaluate(async () => {
  const el = [...document.querySelectorAll("#panel .fg-ic")].find((e) => e.querySelector(".vc-q")), game = document.querySelector(".stip"), root = document.querySelector("#valorcompanion").shadowRoot;
  document.dispatchEvent(new Event("scroll")); dispatchEvent(new Event("scroll"));
  game.classList.remove("on");
  el.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse", clientX: el.getBoundingClientRect().left + 5 }));
  const mine = root.querySelector(".float.on").getBoundingClientRect();
  game.style.left = `${mine.left}px`; game.style.top = `${mine.top}px`; game.classList.add("on");
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const a = game.getBoundingClientRect(), b = root.querySelector(".float.on").getBoundingClientRect();
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
});
assert.equal(late, false, "dica por cima da dica do jogo");

await page.mouse.move(5, 500); await tab(page, "itens"); await settle();
await page.locator("#valorcompanion .open").click();
await page.getByRole("button", { name: "Bons para DPS" }).click(); await settle(); await shot("filtro");
const f = await page.evaluate(() => ({ hit: document.querySelectorAll('[data-vc="hit"]').length, dim: document.querySelectorAll('[data-vc="dim"]').length }));
assert.ok(f.hit > 0 && f.dim > 0 && f.hit + f.dim === 42, JSON.stringify(f));
assert.match(await page.locator("#valorcompanion .sum").innerText(), new RegExp(`${f.hit} ite`));
await page.getByRole("button", { name: /^Editar/ }).click(); await page.getByRole("button", { name: "Crítico", exact: true }).click(); await settle(); await shot("filtro-editar");
const f2 = await page.evaluate(() => document.querySelectorAll('[data-vc="hit"]').length);
assert.ok(f2 <= f.hit);
await page.locator("#valorcompanion input[type=text]").fill("Críticos"); await page.waitForTimeout(500);
await page.getByRole("button", { name: "Excluir filtro" }).click(); await settle();
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-vc]").length), 0);
await page.getByRole("button", { name: "Desfazer" }).click(); await page.waitForTimeout(600);
await page.reload(); await page.waitForFunction(() => window.__vi?.S && document.querySelector("#valorcompanion"), null, { timeout: 20000 }); await page.waitForTimeout(800);
await page.keyboard.press("Alt+KeyQ"); await page.waitForTimeout(300);
assert.match(await page.locator("#valorcompanion .rule").innerText(), /Críticos/);
console.log(`ok filtro: ${f.hit} destacados, ${f.dim} apagados, salvo depois de recarregar`);
await page.keyboard.press("Alt+KeyQ"); await page.setViewportSize({ width: 390, height: 800 }); await tab(page, "itens"); await settle(); await page.evaluate(() => window.__vi.closeModal()); await settle();
await page.evaluate(() => document.querySelector("#panel .icard").scrollIntoView({ block: "center" })); await page.waitForTimeout(300); await shot("celular");
const nav = await page.evaluate(() => {
  const s = document.querySelector("#valorcompanion").shadowRoot.querySelector(".open").getBoundingClientRect();
  return [...document.querySelectorAll(".bottomnav button, .bottomnav [data-tab]")].filter((b) => { const r = b.getBoundingClientRect(); return r.width && r.left < s.right && s.left < r.right && r.top < s.bottom && s.top < r.bottom; }).length;
});
assert.equal(nav, 0, "a estrela cobre o menu do jogo");
console.log("ok janela estreita");
assert.deepEqual(errors, []);
await ctx.close();
