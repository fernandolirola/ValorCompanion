export async function seed(page) {
  await page.evaluate(() => {
    const V = window.__vi, S = V.S;
    V.closeModal();
    document.querySelectorAll(".tut,.tut-ov,[class^=tut]").forEach((e) => e.remove());
    S.tut2.done = 1;
    let n = 7; const rnd = Math.random;
    Math.random = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
    for (let i = 0; i < 42; i++) {
      const it = V.genItem(V.SLOTS[i % 6], [4, 5, 3, 6, 4, 2, 1][i % 7]);
      it.rf = i % 5 === 0 ? 6 : i % 3 === 0 ? 4 : 0;
      if (it.rf >= 6) it.x = V.rfExtraRoll(it);
      it.nw = i % 4 === 0; it.lk = i % 9 === 0;
      S.items.push(it);
    }
    for (let i = 0; i < 5; i++) { const h = V.genHero(i, 4); S.heroes.push(h); S.party[i] = h.id; }
    V.rebuildMaps();
    const h = S.heroes[S.heroes.length - 1];
    for (const s of V.SLOTS) { const it = S.items.find((x) => x.s === s && !x.eq); it.eq = h.id; h.eq[s] = it.id; }
    Math.random = rnd;
    window.__hero = h.id;
    V.saveLocal();
  });
}
export const tab = (page, t) => page.evaluate((x) => { const V = window.__vi; V.closeModal(); V.UI.tab = x; V.renderPanel(); }, t);
export const drops = (page) => page.evaluate(() => { const V = window.__vi; V.openModal(`<div class="drops">${V.S.items.slice(6, 12).map((obj, i) => V.dropCard({ type: "item", obj, kept: 1, i })).join("")}</div>`); });
export const market = (page) => page.evaluate(() => {
  const V = window.__vi;
  const rows = V.S.items.slice(0, 10).map((o, i) => ({ id: "a" + i, kind: "item", nm: o.nm, r: o.r, obj: o, seller: "x", sn: "Vendedor", mode: "fix", price: 1000 * (i + 1), cur: "gold", bids: [], exp: Date.now() + 9e6 }));
  document.querySelector("#panel").innerHTML = `<section class="sec"><div class="grid mk-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px">${rows.map(V.mkCard).join("")}</div></section>`;
});
/** Prepara a conta sem a janela de novidades por cima. */
export const quietSeed = async (page) => { await page.addStyleTag({ content: "#nhOv { display: none !important; }" }); await seed(page); };
/** Espera a janela que o jogo abre sozinho e fecha. */
export const settle = async (page) => { await page.waitForTimeout(1500); await page.evaluate(() => window.__vi.closeModal()); };
