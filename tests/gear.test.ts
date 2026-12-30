import assert from "node:assert/strict";
import { test } from "node:test";
import { advise, type Save } from "../src/advice";
import { planAdvice } from "../src/apply";
import { byPower, fought, lastItem, missing, type Tested } from "../src/gear";
import type { Item } from "../src/item";
import type { Hero } from "../src/power";

const hero = (id: number, a: number, eq = {}): Hero => ({ id, a, r: 4, b: [60, 60, 60, 60, 60, 60], lv: 50, eq, ab: [0, 1] });
const sword = (id: number, v: number, eq = 0) => ({ id, s: "arma", r: 4, nm: "Cajado Rúnico", st: { atk: v, def: v, crit: v, sup: v }, eq }) as Item;
const save = (): Save => ({ items: [sword(10, 21, 1), sword(11, 25), sword(12, 23)], heroes: [hero(1, 2, { arma: 10 }), hero(2, 0)], party: [1, 2], set: { bld: { 1: "pvp", 2: "pvp" } } });
const result = (over: Partial<Tested> = {}): Tested => ({ party: [1, 2], upTo: 12, gain: 0.1, gear: { 1: { arma: 11 }, 2: { arma: 12 } }, ...over });

test("item que só parece melhor espera o teste em batalha", () => {
  const s = save(), f = fought(advise(s)!, s, null);
  assert.ok(f.waiting > 0); assert.deepEqual([f.advice.equips, f.advice.outfits], [[], []]);
});

test("depois do teste, só aparece o que venceu, e item novo volta a pedir teste", () => {
  const s = save(), a = advise(s)!;
  assert.deepEqual(fought(a, s, result()).advice.equips.map((e) => [e.hero.id, e.item.id]), [[1, 11], [2, 12]]);
  assert.deepEqual([fought(a, s, result({ gear: {}, gain: 0 })).waiting, fought(a, s, result({ gear: {}, gain: 0 })).advice.equips.length], [0, 0]);
  assert.ok(fought(a, s, result({ gear: {}, upTo: 10 })).waiting > 0);
  assert.ok(fought(a, s, result({ party: [1, 3] })).waiting > 0, "outra equipe");
});

test("item vendido ou espaço fixado sai da lista", () => {
  const s = save();
  s.items = s.items.filter((it) => it.id !== 12); (s.items[0] as { pn?: number }).pn = 1;
  assert.deepEqual(missing(s, result()), []);
});

test("a conta do Poder não muda o save, e o plano segue o teste em vez dela", async () => {
  const s = save(), copy = structuredClone(s);
  assert.equal(Object.keys(byPower(s)).length, 2); assert.deepEqual(s, copy); assert.equal(lastItem(s), 12);
  const none = await planAdvice(s, {}, async () => result({ gear: {}, gain: 0 }));
  assert.equal(none.steps.length, 0);
  const all = await planAdvice(s, {}, async () => result());
  assert.deepEqual(all.end.heroes.map((h) => h.eq.arma), [11, 12]); assert.equal(all.steps.length, 2);
});
