import assert from "node:assert/strict";
import { openGame } from "../tools/game.mjs";
import { seed } from "../tools/fixtures.mjs";

const { ctx, page, errors } = await openGame({ extension: true, viewport: { width: 390, height: 800 }, touch: true });
page.setDefaultTimeout(9000);
const clean = (modal = false) => page.evaluate((m) => { document.querySelector("#nhOv")?.remove(); document.querySelector("#modal").style.visibility = m ? "" : "hidden"; document.querySelectorAll("[class^=tut]").forEach((e) => e.remove()); }, modal);
await page.addStyleTag({ content: "#nhOv { display: none !important; }" }); await seed(page); await page.evaluate(() => { const V = window.__vi; V.S.prog.auto = false; V.saveLocal(); }); await page.waitForTimeout(1500); await page.evaluate(() => window.__vi.closeModal()); await clean();
const ext = page.locator("#valorcompanion"), see = page.locator("[data-vc-see]"), path = [];
await ext.locator(".open").click(); await ext.getByRole("tab", { name: "Conselhos" }).click();
await ext.locator(".adv.see button").first().waitFor(); await page.screenshot({ path: "dist-preview/celular-conselhos.png" });
const small = await ext.locator(".panel button").evaluateAll((l) => l.filter((b) => b.getClientRects().length && b.getBoundingClientRect().height < 44).map((b) => b.textContent));
assert.deepEqual(small, [], "botão pequeno para o dedo");
await ext.getByRole("button", { name: "Testar", exact: true }).click(); await ext.locator(".simrun").waitFor(); await ext.locator(".simrun").waitFor({ state: "hidden", timeout: 60000 });
await ext.locator(".panel section", { has: page.getByRole("heading", { name: /^Equipar/ }) }).locator('.adv.see button[aria-label*=" em "]').first().click();
for (let i = 0; i < 4; i++) {
  await page.waitForFunction((n) => { const e = document.querySelector("[data-vc-see]"); return e && `${e.className}${e.dataset.act}` !== n; }, path.at(-1) ?? "");
  await clean(true); await page.evaluate(() => { if (document.querySelector("#newsBox")) window.__vi.closeModal(); }); await page.waitForTimeout(300); path.push(await see.evaluate((e) => `${e.className}${e.dataset.act}`)); await page.screenshot({ path: `dist-preview/celular-ver-${i + 1}.png` });
  await see.click(); if (/equipTo$/.test(path.at(-1))) break;
}
assert.match(path.at(-1), /equipTo$/); assert.equal(await see.count(), 0);
console.log(`ok ver no jogo pelo celular: ${path.length} passos`);
assert.deepEqual(errors, []);
await ctx.close();
