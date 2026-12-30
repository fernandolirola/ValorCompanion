// Sorteia contas, aplica os conselhos e confere com o Poder e o simulador de fases do próprio jogo.
// node tools/simulate.mjs [contas] [semente] [arquivo.json]
// SO_ITENS=1 compara só os itens com o botão do jogo, sem trocar herói, pet nem habilidade.
// SO_TUDO=1 pula os conselhos um a um e só mede o resultado de aplicar tudo.
import { build } from "esbuild";
import { writeFileSync } from "node:fs";
import { openGame } from "./game.mjs";

const COUNT = +(process.argv[2] ?? 20), FIRST = +(process.argv[3] ?? 1), LIMIT = 75000, PAGES = +(process.env.PAGINAS ?? 4), ONLY_ITEMS = !!process.env.SO_ITENS, ONLY_ALL = ONLY_ITEMS || !!process.env.SO_TUDO;
const { outputFiles } = await build({ stdin: { contents: 'export { advise } from "./src/advice"; export { planAdvice } from "./src/apply";', resolveDir: ".", loader: "ts" }, bundle: true, format: "iife", globalName: "__vc", write: false, target: "chrome120" });
async function batch(count, first) {
 const { ctx, page } = await openGame();
 try {
  await page.evaluate(outputFiles[0].text + ";window.__vc=__vc;");
  return await page.evaluate(async ([count, first, limit, onlyAll, onlyItems]) => {
    const V = window.__vi, S = V.S, C = window.__vc, out = [], from = Date.now(), real = Math.random;
    const FIELDS = ["items", "heroes", "party", "pets"];
    const load = (s) => { for (const k of FIELDS) S[k] = structuredClone(s[k]); V.rebuildMaps(); };
    const copy = () => structuredClone(Object.fromEntries([...FIELDS, "prog", "frag", "rend", "set"].map((k) => [k, S[k]])));
    const party = () => S.party.map((id) => S.heroes.find((h) => h.id === id));
    const power = (s) => { load(s); return party().reduce((a, h) => a + V.heroCalc(h).power, 0); };
    /** Quantas fases da faixa a equipe vence, em média. Mesmas fases e sementes para todas as versões da conta. */
    const reach = (s, lo) => { load(s); const team = V.formationOrder(party()).map((h) => V.tpSnap(h)); let wins = 0; for (let i = 0; i < 16; i++) for (let k = 0; k < 3; k++) wins += V.campSim(team, 100 + i * 7 + k, lo + i * 3).win; return wins; };
    const front = (s) => { load(s); const team = V.formationOrder(party()).map((h) => V.tpSnap(h)); let lo = 0, hi = V.CAL.N - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; (V.campSim(team, 5, m).win + V.campSim(team, 6, m).win + V.campSim(team, 7, m).win) >= 2 ? lo = m : hi = m - 1; } return lo; };
    const wear = (s, hid, it) => { const h = s.heroes.find((x) => x.id === hid), item = s.items.find((x) => x.id === it.id), old = s.items.find((x) => x.id === h.eq[item.s]), was = s.heroes.find((x) => x.id === item.eq); if (was) delete was.eq[item.s]; if (old) old.eq = 0; h.eq[item.s] = item.id; item.eq = h.id; };
    for (let c = 0; c < count && Date.now() - from < limit; c++) {
      let n = (first + c) * 7919; Math.random = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
      const rich = (first + c) % 3, lv = [30, 80, 160][rich], pick = () => Math.max(0, Math.min(6, rich + 1 + Math.floor(Math.random() * 3)));
      S.items = []; S.heroes = []; S.pets = {}; S.prog.max = 1999; S.frag = 1e5; S.gold = 1e6;
      const roles = [0, 1, 2, 3, 4].map(() => 0), all = V.AGENTS.map((a, i) => i).sort(() => Math.random() - 0.5), first5 = [];
      for (const r of ["tank", "healer", "dps", "dps", "debuffer"]) { const a = all.find((i) => V.AGENTS[i].role === r && !first5.includes(i)); if (a != null) first5.push(a); }
      while (first5.length < 5) first5.push(all.find((i) => !first5.includes(i)));
      for (const a of [...first5, ...all.slice(0, 9)]) { const h = V.genHero(a, pick()); h.lv = Math.round(lv * (0.7 + Math.random() * 0.4)); S.heroes.push(h); }
      S.party = S.heroes.slice(0, 5).map((h) => h.id);
      for (let i = 0; i < 72; i++) { const it = V.genItem(V.SLOTS[i % 6], pick()); it.rf = Math.random() < 0.25 ? 1 + Math.floor(Math.random() * 3) : 0; S.items.push(it); }
      for (const h of party()) for (const s of V.SLOTS) { const it = S.items.find((x) => x.s === s && !x.eq); it.eq = h.id; h.eq[s] = it.id; }
      for (let i = 0; i < 4; i++) S.pets[`p${i}`] = V.petMake(["foice", "casco", "axo", "batuque"][i], pick(), Math.random);
      if (onlyItems) { S.heroes = party(); S.pets = {}; }
      Math.random = real; V.rebuildMaps();
      const base = copy(), p0 = power(base), F = front(base), lo = Math.max(0, F - 12), r0 = onlyAll ? 0 : reach(base, lo), a = C.advise(base);
      const one = (kind, label, promised, change) => { const s = structuredClone(base); change(s); out.push({ c: first + c, kind, label, promised, real: (power(s) - p0) / p0, stages: (reach(s, lo) - r0) }); };
      if (a && !onlyAll) {
        for (const w of a.swaps) one("herói", `${V.AGENTS[w.in.a].role}<-${V.AGENTS[w.out.a].role}`, w.gain, (s) => { const gear = Object.values(w.out.eq); s.party = s.party.map((id) => (id === w.out.id ? w.in.id : id)); if (w.gear) for (const id of gear) wear(s, w.in.id, { id }); });
        for (const o of a.outfits) one("conjunto", o.family, o.gain, (s) => { for (const it of o.swaps) wear(s, o.hero.id, it); });
        for (const e of a.equips.slice(0, 1)) one("item", e.item.s, e.gain, (s) => wear(s, e.hero.id, e.item));
        for (const e of a.pets) one("pet", e.pet.sp, e.gain, (s) => { s.heroes.find((h) => h.id === e.hero.id).pt = e.id; });
        for (const e of a.refines.slice(0, 1)) one("refino", e.item.s, e.gain, (s) => { const it = s.items.find((x) => x.id === e.item.id); it.rf = (it.rf || 0) + 1; });
      }
      const t = performance.now(), plan = await C.planAdvice(base, onlyItems ? Object.fromEntries(base.heroes.map((h) => [h.id, h.ab])) : {}), ms = performance.now() - t, p1 = power(plan.end);
      load(base); V.bestItemsFor(V.partyHeroes(), new Set(S.party)); const game = copy(), pg = power(game);
      // O mesmo botão com a build de mapa ligada em cada herói.
      load(base); S.set.bld = Object.fromEntries(S.party.map((id) => [id, "map"])); V.bestItemsFor(V.partyHeroes(), new Set(S.party)); const built = copy(); S.set.bld = {};
     
      const f1 = front(plan.end), fg = front(game);
      // As mesmas peças com as habilidades de antes, para separar o efeito das builds.
      const plain = structuredClone(plan.end);
      for (const h of plain.heroes) h.ab = base.heroes.find((x) => x.id === h.id).ab;
      const f0 = front(plain), from = Math.max(0, Math.min(f1, f0, fg) - 30);
      const wins = (s) => { load(s); const team = V.formationOrder(party()).map((h) => V.tpSnap(h)); let n = 0; for (let i = 0; i < 24; i++) for (let k = 0; k < 3; k++) n += V.campSim(team, 100 + k, from + i * 5).win; return n; };
      const wa = wins(plan.end), wb = wins(plain), wg = wins(game), wh = wins(built), fh = front(built);
      const rec = (p) => { let i = V.CAL.N - 1; while (i > 0 && V.recPow(i) > p) i--; return i; };
      out.push({ c: first + c, kind: "tudo", steps: plan.steps.length, ms: Math.round(ms), p0, p1, pg, F, f1, fg, f0, wa, wb, wg, wh, fh, rec0: rec(p0), rec1: rec(p1) });
      await new Promise((r) => setTimeout(r));
    }
    return out;
  }, [count, first, LIMIT, ONLY_ALL, ONLY_ITEMS]);
 } finally { await ctx.close(); }
}
const each = Math.ceil(COUNT / PAGES);
const rows = (await Promise.all(Array.from({ length: PAGES }, (_, i) => batch(each, FIRST + i * each)))).flat();
if (process.argv[4]) writeFileSync(process.argv[4], JSON.stringify(rows));
const mean = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1), num = (v) => v.toFixed(1).replace(".", ",");
const all = rows.filter((r) => r.kind === "tudo"), single = rows.filter((r) => r.kind !== "tudo");
if (single.length) console.log(`${all.length} contas, ${single.length} conselhos. Maior erro do ganho prometido: ${Math.max(...single.map((r) => Math.abs(r.promised - r.real))).toExponential(1)}`);
for (const kind of [...new Set(single.map((r) => r.kind))]) {
  const l = single.filter((r) => r.kind === kind);
  console.log(`${kind}: ${l.length}, Poder +${num(mean(l.map((r) => r.real)) * 100)}%, vitórias a mais em 48 lutas ${num(mean(l.map((r) => r.stages)))}, pioraram ${l.filter((r) => r.stages < 0).length}`);
}
const step = (k) => `${num(mean(all.map((r) => r[k] - r.F)))} fases`;
console.log(`Aplicar tudo: ${step("f1")}; Equipar melhores itens do jogo: ${step("fg")}; contas que pioraram: ${all.filter((r) => r.f1 < r.F).length}; cliques ${num(mean(all.map((r) => r.steps)))}; conta em ${Math.max(...all.map((r) => r.ms))} ms no pior caso`);
console.log(`Habilidades da build: ${step("f1")} contra ${step("f0")} sem elas; vitórias em 72 lutas ${num(mean(all.map((r) => r.wa)))} contra ${num(mean(all.map((r) => r.wb)))}; contas em que pioraram: ${all.filter((r) => r.wa < r.wb).length} de ${all.length}`);
const versus = (k) => `nossa melhor em ${all.filter((r) => r.wa > r[k]).length}, igual em ${all.filter((r) => r.wa === r[k]).length}, pior em ${all.filter((r) => r.wa < r[k]).length}`;
console.log(`Vitórias em 72 lutas: nossa ${num(mean(all.map((r) => r.wa)))}; botão do jogo ${num(mean(all.map((r) => r.wg)))} (${versus("wg")}); botão com build ${num(mean(all.map((r) => r.wh)))} (${versus("wh")}). Fases: ${step("f1")}, ${step("fg")}, ${step("fh")}. Poder: ${num(mean(all.map((r) => r.p1 / r.pg - 1)) * 100)}% sobre o botão`);
