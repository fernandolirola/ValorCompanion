import assert from "node:assert/strict";
import { test } from "node:test";
import { advise, farmAdvice, itemName, refineCost, type Save } from "../src/advice";
import type { Item } from "../src/item";
import { outlook } from "../src/future";
import { AGENTS } from "../src/gamedata";
import { heroPower, stageName, stagePower, type Hero } from "../src/power";

const hero = (id: number, a: number, over: Partial<Hero> = {}): Hero => ({ id, a, r: 4, b: [60, 60, 60, 60, 60, 60], lv: 50, eq: {}, ...over });
const sword = (id: number, atk: number, over: object = {}): Item => ({ id, s: "arma", r: 4, nm: "Adagas Sombrias", st: { atk, as: 22, crit: 22 }, eq: 0, ...over }) as Item;
const team = () => [hero(1, 5), hero(2, 2), hero(3, 3), hero(4, 0), hero(5, 8)];
const save = (over: Partial<Save> = {}): Save => ({ items: [], heroes: team(), party: [1, 2, 3, 4, 5], prog: { max: 30, cur: 10 }, rend: {}, ...over });

test("nome da fase igual ao do Registro", () => {
  assert.equal(stageName(0), "Normal · M1-F1");
  assert.equal(stageName(399), "Difícil · M20-F10");
});

test("farmar: melhor fase medida, sem fase curta demais nem bloqueada", () => {
  const log = (g: number, x: number, t = 60, p = 1e12) => ({ t, g, x, c: [0, 0, 0, 0], p });
  const f = farmAdvice(save({ rend: { 10: log(100, 50), 20: log(200, 40), 25: log(900, 900, 10), 31: log(999, 999) } }), 1);
  assert.deepEqual([f.gold, f.xp, f.now], [{ stage: 20, perMin: 200 }, { stage: 10, perMin: 50 }, { stage: 10, gold: 100, xp: 50 }]);
});

test("farmar: sugere testar a fase mais alta que o poder alcança, até medir com o poder atual", () => {
  const p = stagePower(25) * 1.0001, log = (power: number) => ({ t: 60, g: 1, x: 1, c: [0, 0, 0, 0], p: power });
  assert.equal(farmAdvice(save(), p).tryStage, 25);
  assert.equal(farmAdvice(save({ rend: { 25: log(p) } }), p).tryStage, null);
  assert.equal(farmAdvice(save({ rend: { 28: log(p) } }), p).tryStage, null);
  assert.equal(farmAdvice(save(), 1).tryStage, null);
});

test("trocar herói: mesmo personagem não entra duas vezes e a equipe mantém o tanque", () => {
  const strong = { r: 6, b: [100, 100, 100, 100, 100, 100], lv: 80 };
  const tankOut = advise(save({ heroes: [...team(), hero(9, 4, strong)] }))!.swaps[0];
  assert.equal(tankOut.in.id, 9);
  assert.notEqual(tankOut.out.id, 1);
  assert.notEqual(tankOut.out.id, 4);
  const twin = advise(save({ heroes: [...team(), hero(9, 2, strong)] }))!.swaps[0];
  assert.equal(twin.out.id, 2);
  assert.deepEqual(advise(save({ heroes: [...team(), hero(9, 4, { ...strong, ex: 1 })] }))!.swaps, []);
});

test("treinar: herói melhor que ainda está em nível baixo", () => {
  const a = advise(save({ heroes: [...team(), hero(9, 4, { b: [100, 100, 100, 100, 100, 100], lv: 1 })] }))!;
  assert.equal(a.swaps.length, 0);
  assert.equal(a.trains[0].hero.id, 9);
  assert.ok(a.trains[0].level > 1 && a.trains[0].level <= 50 && a.trains[0].gain > 0);
  assert.equal(a.trains[0].hours, null);
});

test("treinar: estima o tempo pela EXP da fase atual e desiste do que levaria mais de um mês", () => {
  const log = (x: number) => ({ 10: { t: 60, g: 1, x, c: [0, 0, 0, 0], p: 1 } }), heroes = [...team(), hero(9, 4, { b: [100, 100, 100, 100, 100, 100], lv: 1 })];
  const fast = advise(save({ heroes, rend: log(1e7) }))!.trains[0], half = advise(save({ heroes, rend: log(5e6) }))!.trains[0];
  assert.ok(fast.hours! > 0 && Math.abs(half.hours! / fast.hours! - 2) < 1e-6);
  assert.deepEqual(advise(save({ heroes, rend: log(0.001) }))!.trains, []);
});

test("trocar herói: não tira o que tem mais futuro por um que só está em nível mais alto", () => {
  const good = hero(2, 2, { b: [95, 95, 95, 95, 95, 95], lv: 20 }), old = hero(9, 4, { b: [40, 40, 40, 40, 40, 40], lv: 50 });
  const a = advise(save({ heroes: [...team().map((h) => (h.id === 2 ? good : h)), old] }))!;
  assert.deepEqual(a.swaps.filter((w) => w.out.id === 2), []);
});

test("trocar herói: item que combina não faz um herói igual de outra função entrar", () => {
  const worn = [1, 2, 3, 4, 5].map((id) => ({ ...sword(id, 25), eq: id })), heroes = [...team().map((h) => ({ ...h, eq: { arma: h.id } })), hero(9, 4)];
  assert.deepEqual(advise(save({ items: worn, heroes }))!.swaps.filter((w) => w.out.id === 5), []);
});

test("treinar: itens não mudam quem tem mais futuro", () => {
  const heroes = [...team(), hero(9, 4, { b: [80, 80, 80, 80, 80, 80], lv: 1 })], worn = [1, 2, 3, 4, 5].map((id) => ({ ...sword(id, 25), eq: id }));
  const look = (items: Item[], hs: Hero[]) => advise(save({ items, heroes: hs }))!.trains.map((t) => [t.hero.id, t.over.id, t.gain, t.level]);
  const bare = look([], heroes); assert.ok(bare.length > 0);
  assert.deepEqual(look(worn, heroes.map((h) => (h.id < 9 ? { ...h, eq: { arma: h.id } } : h))), bare);
});

test("treinar: um herói por vaga, sem repetir personagem", () => {
  const best = { b: [100, 100, 100, 100, 100, 100], lv: 1 };
  const t = advise(save({ heroes: [...team(), hero(9, 4, best), hero(10, 4, best), hero(11, 6, best), hero(12, 7, best), hero(13, 1, best)] }))!.trains;
  assert.ok(t.length > 1 && t.length <= 3);
  assert.equal(new Set(t.map((x) => x.over.id)).size, t.length); assert.equal(new Set(t.map((x) => x.hero.a)).size, t.length);
});

test("equipar: só usa item solto, uma vez, e respeita item fixado", () => {
  const a = advise(save({ items: [sword(1, 25), sword(2, 21, { eq: 99 })] }))!;
  assert.deepEqual(a.equips.map((e) => e.item.id), [1]);
  const pin = team(); for (const h of pin) h.eq = { arma: 10 + h.id };
  const fixed = pin.map((h) => sword(10 + h.id, 21, { eq: h.id, pn: 1 }));
  assert.deepEqual(advise(save({ heroes: pin, items: [...fixed, sword(1, 25, { r: 6 })] }))!.equips, []);
});

test("equipar: o ganho anunciado é o que o poder da equipe sobe", () => {
  const s = save({ items: [sword(1, 25)] }), a = advise(s)!, e = a.equips[0];
  const want = (heroPower(e.hero, [e.item]) - heroPower(e.hero, [])) / a.power;
  assert.ok(Math.abs(e.gain - want) < 1e-12);
});

test("custo do refino conta falha, nível perdido e bônus guardado", () => {
  assert.equal(refineCost(sword(1, 25)), 10);
  assert.equal(refineCost(sword(1, 25, { rf: 2 })), 30);
  // +3 para +4: 80%, depois 85, 90, 95 e 100%; cada falha volta ao +2 e custa mais 30.
  const want = 40 + 0.2 * (30 + 40 + 0.15 * (30 + 40 + 0.1 * (30 + 40 + 0.05 * (30 + 40))));
  assert.ok(Math.abs(refineCost(sword(1, 25, { rf: 3 })) - want) < 1e-9);
  assert.ok(refineCost(sword(1, 25, { rf: 5, rpf: { 5: 4 } }) as Item) < refineCost(sword(1, 25, { rf: 5 })));
});

test("refinar: ordena por ganho por fragmento e avisa do que falta", () => {
  const h = team(); h[1].eq = { arma: 1 }; h[2].eq = { arma: 2 };
  const a = advise(save({ heroes: h, frag: 4, items: [sword(1, 25, { eq: 2 }), sword(2, 25, { eq: 3, rf: 8 })] }))!;
  assert.equal(a.refines[0].item.id, 1);
  assert.equal(a.refines[0].missing, 6);
  assert.equal(advise(save({ heroes: h, items: [sword(1, 25, { eq: 2, rf: 9 })] }))!.refines.length, 0);
});

test("equipe vazia ou herói que a extensão não conhece: sem conselho", () => {
  assert.equal(advise(save({ party: [null, null, null, null, null] })), null);
  assert.equal(advise(save({ heroes: [hero(1, 999)], party: [1] })), null);
});

test("nome do item como o jogo mostra", () => assert.equal(itemName(sword(1, 25, { nm: "Anel Lunar", rf: 4 })), "Anel Rúnico +4"));

test("futuro: função com Poder maior não conta como herói melhor", () => {
  const same = AGENTS.map((_, a) => hero(a, a));
  for (const x of same) for (const y of same) assert.ok(Math.abs(outlook(x, y)) < 0.06, `${AGENTS[x.a]} x ${AGENTS[y.a]}: ${outlook(x, y)}`);
  assert.ok(outlook(hero(1, 0, { b: [90, 90, 90, 90, 90, 90], lv: 1 }), hero(2, 0)) > 0.2);
});
