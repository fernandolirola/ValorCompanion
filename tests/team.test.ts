import assert from "node:assert/strict";
import { test } from "node:test";
import { advise, modesAdvice, type Save } from "../src/advice";
import { SETS } from "../src/gamedata";
import { quality, type Item } from "../src/item";
import { dungeonPower, heroPower, towerPower, type Hero, type Pet } from "../src/power";
import { SLOTS } from "../src/rules";
import { bestGain, dress, gainFor, spareItems, teamOf } from "../src/team";

const hero = (id: number, a: number, over: Partial<Hero> = {}): Hero => ({ id, a, r: 4, b: [60, 60, 60, 60, 60, 60], lv: 50, eq: {}, ...over });
const team = () => [hero(1, 5), hero(2, 2), hero(3, 3), hero(4, 0), hero(5, 8)];
const save = (over: Partial<Save> = {}): Save => ({ items: [], heroes: team(), party: [1, 2, 3, 4, 5], prog: { max: 30, cur: 10 }, rend: {}, ...over });
const sword = (id: number, atk: number, over: object = {}): Item => ({ id, s: "arma", r: 4, nm: "Adagas Gêmeas", st: { atk, as: 22, crit: 22 }, eq: 0, ...over }) as Item;
/** Equipe em que todos usam a mesma arma forte, para sobrar item. */
const armed = (extra: Item[] = [], over: Partial<Save> = {}) => {
  const heroes = team().map((h) => ({ ...h, eq: { arma: 100 + h.id } }));
  return save({ heroes, items: [...heroes.map((h) => sword(100 + h.id, 25, { eq: h.id, r: 6, st: { atk: 40, def: 40, as: 40, sup: 40 } })), ...extra], ...over });
};
const weak = (id: number, r: number, over: object = {}) => sword(id, 1, { r, st: { ms: 1 }, ...over });

test("ganho do item: herói que mais aproveita, em relação ao poder da equipe", () => {
  const s = save({ items: [sword(1, 25)] }), t = teamOf(s)!, g = bestGain(t, s.items[0])!;
  assert.ok(Math.abs(g.gain - (heroPower(g.hero, [s.items[0]]) - heroPower(g.hero, [])) / t.power) < 1e-12);
  for (const h of t.party) assert.ok(gainFor(t, s.items[0], h)! <= g.gain);
});

test("ganho não aparece no lugar de item fixado nem para item pior", () => {
  assert.equal(bestGain(teamOf(armed())!, weak(1, 0)), null);
  const pinned = armed(); for (const it of pinned.items) (it as { pn?: number }).pn = 1;
  assert.equal(bestGain(teamOf(pinned)!, sword(1, 75, { r: 8, st: { atk: 75, as: 75, crit: 75, sup: 75, def: 75 } })), null);
});

test("sobras: vende, combina a partir de quatro e anuncia o que vale", () => {
  const kind = (extra: Item[]) => { const s = armed(extra); return Object.fromEntries(spareItems(teamOf(s)!, s, quality)); };
  assert.deepEqual(kind([weak(1, 2), weak(2, 2)]), { 1: "sell", 2: "sell" });
  assert.deepEqual(kind([1, 2, 3, 4].map((i) => weak(i, 2))), { 1: "fuse", 2: "fuse", 3: "fuse", 4: "fuse" });
  assert.deepEqual(kind([weak(1, 6)]), { 1: "list" });
  assert.deepEqual(kind([sword(1, 21, { st: { ms: 25, def: 25, crit: 25 } })]), { 1: "list" });
});

test("sobras: bloqueado, refinado, exclusivo, da Torre e melhor no mesmo refino ficam de fora", () => {
  const none = (extra: Item[], over: Partial<Save> = {}) => { const s = armed(extra, over); return spareItems(teamOf(s)!, s, quality).size; };
  assert.equal(none([weak(1, 2, { lk: 1 })]), 0);
  assert.equal(none([weak(1, 2, { rf: 3 })]), 0);
  assert.equal(none([weak(1, 2, { nm: "Presa da Hidra" })]), 0);
  assert.equal(none([weak(1, 2)], { twEq: { 1: { arma: 1 } } }), 0);
  assert.equal(none([{ id: 1, s: "idolo", r: 0, nm: "Anel Rúnico", idl: [{ k: "gold", v: 0.02 }], eq: 0 } as unknown as Item]), 0);
  const s = armed([sword(1, 40, { r: 6, st: { atk: 40, crit: 40, as: 40, sup: 40 } })]);
  for (const it of s.items) if (it.id! > 100) it.rf = 9;
  assert.equal(bestGain(teamOf(s)!, s.items[5]), null);
  assert.equal(spareItems(teamOf(s)!, s, quality).size, 0);
});

test("sobras: guarda o que serve para a equipe de PvP", () => {
  const good = sword(1, 25, { st: { atk: 25, as: 25, crit: 25 } }), s = armed([good, weak(2, 2)]);
  assert.equal(spareItems(teamOf(s)!, s, quality).get(1), "list");
  const pvp = { ...s, heroes: [...s.heroes, hero(9, 4)], pvp: { atk: [9], def: [] } } as Save;
  assert.equal(spareItems(teamOf(pvp)!, pvp, quality).has(1), false);
});

test("conjunto: acha o bônus que nenhuma peça sozinha compensa", () => {
  const h = hero(2, 2), set = SETS.sombrio.items;
  const now = SLOTS.map((s, i) => ({ id: 10 + i, s, r: 4, nm: "?", st: { atk: 20 }, eq: 2 }) as unknown as Item);
  const piece = SLOTS.map((s, i) => ({ id: 20 + i, s, r: 4, nm: set[["arma", "habilidade", "mouse", "mousepad", "teclado", "idolo"].indexOf(s)], st: { atk: 19 }, eq: 0 }) as unknown as Item);
  for (const it of piece) assert.ok(heroPower(h, [...now.filter((x) => x.s !== it.s), it]) < heroPower(h, now));
  const d = dress(h, now, piece, null);
  assert.ok(d.p > d.plain);
  assert.ok(d.best.filter((it) => it.id! >= 20).length >= 4);
  const party = team(); party[1].eq = Object.fromEntries(now.map((it) => [it.s, it.id!]));
  const a = advise(save({ heroes: party, items: [...now, ...piece] }))!, o = a.outfits.find((x) => x.hero.id === 2);
  assert.equal(o?.family, "sombrio");
  assert.ok(a.equips.every((e) => e.hero.id !== 2 && !o!.gear.includes(e.item)));
});

test("melhor equipamento nunca perde para testar todas as combinações por mais de 1%", () => {
  let n = 11; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  const fams = Object.values(SETS).slice(0, 3), stats = ["atk", "def", "as", "ms", "crit", "sup"];
  for (let run = 0; run < 12; run++) {
    const pool = SLOTS.flatMap((s, i) => [0, 1, 2].map((k) => ({ id: i * 10 + k, s, r: 4 + (k % 2), nm: fams[Math.floor(rnd() * 3)].items[i], st: { [stats[Math.floor(rnd() * 6)]]: 15 + Math.floor(rnd() * 15) } }) as unknown as Item));
    const h = hero(1, [2, 5, 0, 8][run % 4]), got = dress(h, [], pool, null).p;
    let best = 0;
    for (let c = 0; c < 729; c++) best = Math.max(best, heroPower(h, SLOTS.map((_, i) => pool[i * 3 + Math.floor(c / 3 ** i) % 3])));
    assert.ok(got >= best * 0.99, `${run}: ${got} de ${best}`);
  }
});

test("pets: cada um em um herói, sem tirar de quem já usa", () => {
  const pet = (over: Partial<Pet> = {}): Pet => ({ sp: "fagulha", r: 5, ln: ["dano", "critDmg"], ...over }), heroes = team(); heroes[1].pt = "b";
  const a = advise(save({ heroes, pets: { a: pet(), b: pet({ r: 1 }), c: pet({ r: 0, ln: ["xp"] }) } }))!;
  assert.equal(a.pets.length, 1);
  assert.equal(a.pets[0].pet.r, 5);
});

test("modos: andar da Torre e próximo nível de masmorra que o poder alcança", () => {
  const p = dungeonPower(2) * 1.001, s = save({ dung: { lv: { arma: 1, mouse: 2, teclado: 10 } } });
  assert.deepEqual(modesAdvice(s, p).dungeons, [{ slot: "arma", level: 2 }]);
  assert.equal(modesAdvice(s, p).tower, 0);
  const strong = save({ prog: { max: 100, cur: 10 }, heroes: team().map((h) => ({ ...h, lv: 200 })) }), t = teamOf(strong)!, m = modesAdvice(strong, t.power).tower;
  assert.ok(m > 0 && towerPower(m) <= t.power && towerPower(m + 1) > t.power);
});
