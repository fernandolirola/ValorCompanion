import { build } from "esbuild";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { openGame } from "./game.mjs";

mkdirSync("dist-test", { recursive: true });
const out = resolve("dist-test/_lib.mjs");
await build({ stdin: { contents: 'export * from "./src/rules"; export * from "./src/item"; export * from "./src/parse"; export * from "./src/market"; export * from "./src/gamedata"; export * from "./src/power"; export * from "./src/advice"; export * from "./src/team"; export * from "./src/alerts";', resolveDir: ".", loader: "ts" }, bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error" });
const L = await import(pathToFileURL(out).href);

const { ctx, page } = await openGame();
const g = await page.evaluate(() => {
  const V = window.__vi, items = [], boosted = [];
  for (let r = 0; r < V.RAR.length; r++) for (const s of V.SLOTS) for (let i = 0; i < 1000; i++) {
    const it = V.genItem(s, r);
    it.rf = i % 10;
    if (it.rf >= V.RF_XLV) it.x = V.rfExtraRoll(it);
    items.push({ it: JSON.parse(JSON.stringify(it)), q: V.itemQual(it).p, lines: V.itemLines(it), name: V.itemNm(it), scores: it.md ? null : Object.fromEntries(Object.keys(V.ROLE_W).map((k) => [k, V.itemScoreFor(it, k)])) });
  }
  // A nota do jogo não conhece o aumento destes conjuntos, então a conferência usa a da peça antes dele.
  for (const [make, k] of [[V.genHydraItem, V.HY_K], [V.genInfItem, V.IN_K], [V.genTvItem, V.TV_K]]) for (let r = 0; r < V.RAR.length; r++) for (const s of V.SLOTS) for (let i = 0; i < 100; i++) {
    const it = make(s, r), plain = structuredClone(it);
    it.rf = i % 10;
    if (it.rf >= V.RF_XLV) it.x = V.rfExtraRoll(it);
    for (const key in plain.st) plain.st[key] = Math.round(plain.st[key] / k);
    for (const key in plain.md) if (key !== "extraHits") plain.md[key] /= k;
    for (const e of plain.idl ?? []) e.v /= k;
    boosted.push({ it: JSON.parse(JSON.stringify(it)), q: V.itemQual(plain).p, lines: V.itemLines(it), name: V.itemNm(it), scores: it.md ? null : {} });
  }
  const byslot = V.SLOTS.map((s) => items.filter((x) => x.it.s === s).map((x) => x.it)), any = (l) => l[Math.floor(Math.random() * l.length)];
  const heroes = Array.from({ length: 4000 }, (_, i) => {
    const h = V.genHero(i % V.AGENTS.length, i % V.RAR.length), names = Object.values(V.ITEM_NAMES).map((l) => any(l)), one = i % 3;
    h.lv = 1 + Math.floor(Math.random() ** 2 * 600);
    // Um terço dos heróis usa peças do mesmo conjunto, para passar por todos os bônus.
    const fam = any(Object.keys(V.SETS)), gear = V.SLOTS.flatMap((s, j) => {
      if (Math.random() < 0.15) return [];
      const it = { ...structuredClone(any(byslot[j])), id: 1e6 + i * 10 + j };
      it.nm = one === 0 ? V.ITEM_NAMES[s].find((n) => V.ITEM_FAM[n] === fam) ?? it.nm : names[j];
      V.itemMap.set(it.id, it); h.eq[s] = it.id;
      return [it];
    });
    let pet = null;
    if (i % 2) { pet = V.petMake(any([...Object.keys(V.PETF.SP), V.PET.SPECIES?.[0] ?? "casco"]), i % V.RAR.length, Math.random); V.S.pets ??= {}; V.S.pets["p" + i] = pet; h.pt = "p" + i; }
    return { h: JSON.parse(JSON.stringify(h)), gear: JSON.parse(JSON.stringify(gear)), pet, p: V.heroCalc(h).power };
  });
  const stages = Array.from({ length: V.diffsOpen() * 200 }, (_, s) => [V.recPow(s), V.rendShort(s)]);
  const levels = V.RAR.flatMap((_, r) => Array.from({ length: 520 }, (_, i) => [i + 1, r, V.xpReq({ lv: i + 1, r })]));
  const prices = Array.from({ length: 3000 }, (_, i) => Math.round(10 ** (i / 330)));
  return {
    levels, heroes, stages, towers: Array.from({ length: 300 }, (_, i) => V.twRec(V.twFloor(i + 1))), dungeons: V.DUNGEON_STAGE.map((d) => V.CAL.refPow[d] * V.mapMul(d, "dungeon")), nextDungeon: [0, 4, 9].map((n) => V.dunNextLvC(n)),
    fuse: [V.FUSE.P, V.FUSE.N, V.FUSE.SERVER_R], pets: V.PET_NAMES, chests: [V.CHESTS.dourado.name, V.CHESTS.vermelho.name], exclusive: Object.values(V.ITEM_NAMES).flat().filter((n) => V.isExclSet({ nm: n })).map((n) => V.ITEM_FAM[n]).filter((k, i, l) => l.indexOf(k) === i).sort(),
    sets: Object.entries(V.SETS).map(([k, x]) => [k, x.t]), shown: Object.values(V.ITEM_NAMES).flat().map((n) => [n, V.inm(n)]), agents: V.AGENTS.map((a) => [a.name, a.role]), builds: V.AGENTS.map((a, i) => { const t = V.bldTab({ a: i }).map; return [a.name, { ab: t.ab, names: t.ab.map((k) => a.abil[k].n), st: t.st, set: t.set, rel: t.rel, idol: t.idol, note: t.base ? "" : t.m }]; }), forge: { frag: V.RF.FRAG, chance: V.RF.P, pity: V.RF.PITY, gold: V.RF.GOLD, goldRarity: V.RF.GOLDR },
    items: [...items, ...boosted], prices: prices.map((p) => [p, V.fmt(p)]), roles: Object.entries(V.ROLES).map(([k, r]) => [k, r.name]),
    names: Object.entries(V.ITEM_NAMES).flatMap(([s, l]) => l.map((n) => [s, V.inm(n)])),
    tables: {
      rarities: V.RAR.map((r) => ({ name: r.name, color: r.color, min: r.imin, max: r.imax, lines: r.lines })),
      stats: V.STATS, statNames: V.STATS.map((k) => V.STAT_NAME[k]), slots: V.SLOTS.map((k) => V.SLOT_NAME[k]),
      refine: V.RF.BON, extraAt: V.RF_XLV, extraEffect: V.RF_XEFF,
      mods: Object.entries(V.ABIL_MODS).map(([k, m]) => [k, m.name, m.vals, !!m.neg]),
      effects: V.IDOL_GEN.map((k) => [k, V.IDOLS[k].d, V.IDOLS[k].base]), scale: V.IDOL_SCALE, count: V.RAR.map((_, r) => V.idolN(r)),
      tiers: V.POT_TIERS, roleStats: V.ROLE_W, roleEffects: V.IDOL_W,
    },
  };
});
await ctx.close();

const mine = {
  rarities: L.RARITIES, stats: [...L.STATS], statNames: L.STATS.map((k) => L.STAT_NAME[k]), slots: L.SLOTS.map((k) => L.SLOT_NAME[k]),
  refine: L.REFINE, extraAt: L.EXTRA_AT, extraEffect: L.EXTRA_EFFECT,
  mods: Object.entries(L.MODS).map(([k, m]) => [k, m.name, m.vals, !!m.neg]),
  effects: Object.entries(L.EFFECTS).map(([k, e]) => [k, e.text, e.base]), scale: L.EFFECT_SCALE, count: L.RARITIES.map((_, r) => L.effectCount(r)),
  tiers: L.TIERS.map((t) => [t.min, t.name, t.color]), roleStats: L.ROLE_STATS, roleEffects: L.ROLE_EFFECTS,
};
const bad = [];
for (const k in mine) if (!isDeepStrictEqual(mine[k], g.tables[k])) bad.push(`tabela ${k}: ${JSON.stringify(g.tables[k])}`);
for (const [s, n] of g.names) if (L.slotOfName(n) !== s) bad.push(`nome sem tipo: ${n}`);
for (const [n, s] of g.prices) if (Math.abs(L.parsePrice(s) / n - 1) > 0.0051) bad.push(`preço ${s} lido como ${L.parsePrice(s)}`);
if (!isDeepStrictEqual(g.roles, Object.entries(L.ROLE_NAME))) bad.push(`funções: ${JSON.stringify(g.roles)}`);
if (!isDeepStrictEqual(g.agents, L.AGENTS)) bad.push(`heróis: ${JSON.stringify(g.agents)}`);
if (!isDeepStrictEqual(g.builds, Object.entries(L.BUILDS))) bad.push(`builds: ${JSON.stringify(g.builds)}`);
if (!isDeepStrictEqual(g.forge, L.FORGE)) bad.push(`refino: ${JSON.stringify(g.forge)}`);
if (!isDeepStrictEqual(g.sets, Object.entries(L.SETS).map(([k, x]) => [k, JSON.parse(JSON.stringify(x.t))]))) bad.push(`conjuntos: ${JSON.stringify(g.sets)}`);
for (const [k, n] of g.shown) if ((L.SHOWN_NAME[k] ?? k) !== n) bad.push(`nome ${k}: ${n}`);
const off = (a, b) => !(Math.abs(a / b - 1) < 1e-9);
for (const { h, gear, pet, p } of g.heroes) if (off(L.heroPower(h, gear, pet), p)) bad.push(`poder ${L.heroPower(h, gear, pet)} no lugar de ${p}: ${JSON.stringify({ h, pet, gear: gear.map((x) => x.nm) })}`);
g.stages.forEach(([p, n], s) => { if (off(L.stagePower(s), p) || L.stageName(s) !== n) bad.push(`fase ${s}: ${L.stagePower(s)} ${L.stageName(s)} no lugar de ${p} ${n}`); });
for (const [lv, r, xp] of g.levels) if (Math.abs(L.levelXp(lv, r) - xp) > 1) bad.push(`EXP do nível ${lv} raridade ${r}: ${L.levelXp(lv, r)} no lugar de ${xp}`);
g.towers.forEach((p, i) => { if (off(L.towerPower(i + 1), p)) bad.push(`andar ${i + 1}: ${L.towerPower(i + 1)} no lugar de ${p}`); });
g.dungeons.forEach((p, i) => { if (off(L.dungeonPower(i + 1), p)) bad.push(`masmorra ${i + 1}: ${L.dungeonPower(i + 1)} no lugar de ${p}`); });
if (!isDeepStrictEqual(g.nextDungeon, [1, 5, 10])) bad.push(`próximo nível de masmorra: ${g.nextDungeon}`);
if (!isDeepStrictEqual(g.fuse, [L.FUSE_CHANCE, L.FUSE_SIZE, L.FUSE_TOP])) bad.push(`combinar: ${JSON.stringify(g.fuse)}`);
if (!isDeepStrictEqual(g.pets, L.PET_NAME)) bad.push(`pets: ${JSON.stringify(g.pets)}`);
if (!isDeepStrictEqual(g.chests, Object.values(L.CHEST_ALERTS))) bad.push(`baús: ${g.chests}`);
if (!isDeepStrictEqual(g.exclusive, L.EXCLUSIVE)) bad.push(`conjuntos que não combinam: ${g.exclusive}`);
const core = (i) => [i.st, i.md, i.idl, i.x];
for (const { it, q, lines, name, scores } of g.items) {
  const id = `${name} r${it.r} ${JSON.stringify(core(it))}`, p = L.parseItem(name, it.r, lines);
  if (L.boostOf(it.nm) > 1 ? L.quality(it) == null || Math.abs(L.quality(it) - q) > 1 : L.quality(it) !== q) bad.push(`qualidade ${L.quality(it)} no lugar de ${q}: ${id}`);
  if (!isDeepStrictEqual(L.itemLines(it), lines)) bad.push(`linhas ${JSON.stringify(L.itemLines(it))} no lugar de ${JSON.stringify(lines)}`);
  if (!p || !isDeepStrictEqual(core(p), core(it))) bad.push(`leitura da tela: ${id} virou ${JSON.stringify(p && core(p))}`);
  if (scores && Object.values(L.roleScores(it)).some((v) => !(v > 0 && v <= 100))) bad.push(`nota por função: ${id}`);
}
if (bad.length) { console.error(`${bad.length} diferenças:\n${bad.slice(0, 20).join("\n")}`); process.exit(1); }
console.log(`Tudo igual ao jogo: ${Object.keys(mine).length} tabelas, ${g.names.length} nomes, ${g.items.length} itens, ${g.prices.length} preços, ${g.heroes.length} heróis, ${g.stages.length} fases, ${g.levels.length} níveis de herói, ${g.towers.length} andares e ${g.dungeons.length} níveis de masmorra.`);
