import assert from "node:assert/strict";
import { openGame } from "../tools/game.mjs";
import { seed } from "../tools/fixtures.mjs";

const { ctx, page, errors } = await openGame({ extension: true, viewport: { width: 1400, height: 1000 } });
page.setDefaultTimeout(20000);
await page.addStyleTag({ content: "#nhOv { display: none !important; }" }); await seed(page);
await page.evaluate(() => {
  const V = window.__vi;
  for (let i = 0; i < 27; i++) { const h = V.genHero(i % V.AGENTS.length, i % 9); h.lv = 120 + i; h.nw = false; if (i % 5 === 4 && h.r >= 3) { h.br = 1; h.b = h.b.map((v) => Math.round(v * 1.2)); } V.S.heroes.push(h); }
  V.S.heroes.at(-1).b = V.S.heroes.at(-1).b.map(() => 150);
  V.rebuildMaps(); V.saveLocal();
});
await page.waitForTimeout(1500); await page.evaluate(() => window.__vi.closeModal());
const check = async (name, sel, attr, least, full = true) => {
  const rows = await page.evaluate(([s, a]) => [...document.querySelectorAll(s)].map((e) => {
    const h = window.__vi.S.heroes.find((x) => x.id === Number(e.dataset[a].replace(/\D+/, ""))), b = e.querySelector(".vc-p"), c = e.getBoundingClientRect(), r = b?.getBoundingClientRect(), lv = e.querySelector(".agc .lvb")?.getBoundingClientRect() ?? (e.matches(".agc") ? e.querySelector(".lvb")?.getBoundingClientRect() : null);
    return { want: h && window.__vi.heroPot(h), got: b?.textContent ?? "", out: !r || r.left < c.left || r.right > c.right + 1 || r.bottom > c.bottom + 1, over: !!lv && !!r && lv.right > r.left && lv.left < r.right && lv.bottom > r.top && lv.top < r.bottom, w: lv && r && [Math.round(lv.right - c.left), Math.round(r.left - c.left)] };
  }), [sel, attr]);
  await page.screenshot({ path: `dist-preview/heroi-${name}.png` });
  assert.ok(rows.length >= least, `${name}: ${rows.length}`);
  assert.deepEqual(rows.filter((r) => parseInt(r.got) !== r.want || full !== / /.test(r.got)), [], `${name}: nota diferente do jogo`);
  assert.deepEqual(rows.filter((r) => r.out || r.over), [], `${name}: selo fora do lugar`);
  console.log(`ok ${name}: ${rows.length} heróis`);
};
// Nestas telas o Potencial é do próprio jogo: na barra da equipe, ao passar o mouse; na reserva, no cartão.
const theirs = async (name, card, chip, least) => {
  const l = await page.evaluate(([a, b]) => [...document.querySelectorAll(a)].map((e) => { const c = e.querySelector(b), r = c?.getBoundingClientRect(), v = c && getComputedStyle(c); return (/Potencial \d+/.test(e.title) || (!!r && r.width > 0 && v.visibility === "visible" && v.opacity !== "0")) && !e.querySelector(".vc-p"); }), [card, chip]);
  await page.screenshot({ path: `dist-preview/heroi-${name}.png` });
  assert.ok(l.length >= least && l.every(Boolean), `${name}: ${l}`); console.log(`ok ${name}: só o número do jogo`);
};
await theirs("equipe", ".pcard[data-id]:not(.empty)", ".pc-pot", 5);
await page.locator("[data-act=tab][data-tab=agentes]").first().click(); await page.waitForTimeout(900);
await check("equipe-herois", ".tmc[data-id]", "id", 5);
await theirs("reserva", ".agc", ".agc-pot", 20);
await page.evaluate(() => { const V = window.__vi; document.querySelector("#modalBox, #modal .box, #modal")?.id; V.openModal(V.S.heroes.slice(-12).map((h) => `<button class="fg-ic r${h.r}" data-tip="pot:${h.id}"><img alt=""><span>x</span></button>`).join("")); }); await page.waitForTimeout(1200);
await check("forja", '.fg-ic[data-tip^="pot:"]', "tip", 12, false);
await page.evaluate(() => window.__vi.openModal('<div class="im-top r4"><img alt=""><div><h2>Kael</h2><div class="chips"><span class="rchip">Lendário</span></div><ul class="lines"><li>Nível 11</li><li>Potencial 78</li><li>Poder (sem itens) 981</li></ul></div></div>')); await page.waitForTimeout(1200);
assert.equal(await page.locator(".im-top .vc-q").count(), 0);
await page.screenshot({ path: "dist-preview/heroi-chat.png" }); console.log("ok link do chat");
assert.deepEqual(errors, []);
await ctx.close();
