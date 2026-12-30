import assert from "node:assert/strict";
import { openGame } from "../tools/game.mjs";
import { seed } from "../tools/fixtures.mjs";

const { ctx, page, errors } = await openGame({ extension: true });
page.setDefaultTimeout(9000);
const logs = []; page.on("console", (m) => { if (/ValorCompanion/.test(m.text())) logs.push(m.text()); });
await seed(page); await page.addStyleTag({ content: "#nhOv { display: none !important; }" });
const ext = page.locator("#valorcompanion"), go = ext.getByRole("button", { name: "Aplicar conselhos" });
await page.waitForTimeout(1500); await page.evaluate(() => window.__vi.closeModal());
await page.keyboard.press("Alt+KeyQ"); await ext.getByRole("tab", { name: "Conselhos" }).click();
await go.click(); await ext.getByText(/^1 de \d+/).waitFor({ timeout: 20000 });

// Recarrega a extensão no meio da aplicação, com o jogo aberto.
const admin = await ctx.newPage(); await admin.goto("chrome://extensions");
// Sem o Modo do desenvolvedor, o Chrome desativa a extensão ao recarregar.
await admin.evaluate(async () => { await chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true }); const x = (await chrome.developerPrivate.getExtensionsInfo()).find((e) => e.name === "ValorCompanion"); await chrome.developerPrivate.reload(x.id, { failQuietly: true }); });
await page.bringToFront();
await ext.getByText("ValorCompanion recarregado. Aperte F5 no jogo.").waitFor();
await page.waitForTimeout(1500); await page.screenshot({ path: "dist-preview/recarregada.png" });
const worn = () => page.evaluate(() => JSON.stringify(window.__vi.S.heroes.map((h) => [h.eq, h.ab]))), was = await worn();
await page.evaluate(() => { window.__vi.S.gold += 5; window.__vi.saveLocal(); }); await page.keyboard.press("Alt+KeyQ"); await page.waitForTimeout(6000);
assert.equal(await worn(), was, "a cópia antiga para de clicar");
assert.equal(await ext.locator(".open, .panel").count(), 0);
assert.deepEqual([errors, logs], [[], []]);
console.log("ok cópia antiga se desliga sem erro");

await page.reload(); await page.waitForFunction(() => window.__vi?.S); await ext.locator(".open").waitFor();
assert.equal(await ext.count(), 1); assert.deepEqual(errors, []);
console.log("ok volta depois do F5");
await ctx.close();
