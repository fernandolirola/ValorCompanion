import assert from "node:assert/strict";
import { test } from "node:test";
import type { Save } from "../src/advice";
import { makeAlerts } from "../src/alerts";
import { cleanHistory, record } from "../src/history";
import { hits, newTarget, type Listing } from "../src/market";
import { quality } from "../src/item";
import { makePrices, type Ask } from "../src/prices";
import { RARITIES } from "../src/rules";

const item = (id: string, price: number, over: Partial<Listing> = {}): Listing => ({ id, kind: "item", name: "Cajado Rúnico", r: 4, cur: "gold", price, auction: false, mine: false, item: { s: "arma", r: 4, nm: "Cajado Rúnico", st: { atk: 25, as: 25, crit: 25 } }, ...over });

/** Um mercado de mentira em que o preço depende da raridade, da força e da moeda. */
const rng = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647;
function fair(n: number, seed = 7, over: Partial<Listing> = {}): Listing[] {
  const rnd = rng(seed);
  return Array.from({ length: n }, (_, i) => {
    const r = 3 + Math.floor(rnd() * 3), { min, max } = RARITIES[r], roll = () => Math.round(min + rnd() * (max - min)), st = { atk: roll(), as: roll(), crit: roll() };
    const it = { s: "arma" as const, r, nm: "Cajado Rúnico", st }, cur = rnd() < 0.5 ? "gold" as const : "dia" as const;
    return item(`m${seed}-${i}`, Math.max(1, Math.round((cur === "gold" ? 1e6 : 1000) * 4 ** (r - 3) * Math.exp(2 * (quality(it)! / 100 - 0.5)))), { r, cur, item: it, ...over });
  });
}

test("preço estimado: acerta anúncios que não viu, e só com anúncios suficientes", () => {
  const few = makePrices(null, () => {}), many = makePrices(null, () => {}), fresh = fair(60, 99);
  few.add(fair(20)); many.add(fair(300));
  assert.equal(few.estimate(fresh[0]), null);
  const off = fresh.map((l) => Math.abs(Math.log(l.price / many.estimate(l)!.price))).sort((a, b) => a - b);
  assert.ok(off[30] < 0.1, `erro do meio ${off[30]}`);
  const e = many.estimate(fresh[0])!;
  assert.ok(e.lo <= e.price && e.price <= e.hi);
});

test("preço estimado sobe com a nota e não é puxado por preço absurdo nem pelo próprio anúncio", () => {
  const p = makePrices(null, () => {}), l = fair(300);
  p.add(l.map((x, i) => (i % 10 ? x : { ...x, price: x.price * 50 })));
  const at = (v: number) => p.estimate(item("novo", 1, { item: { s: "arma", r: 4, nm: "Cajado Rúnico", st: { atk: v, as: v, crit: v } } }))!.price;
  assert.ok(at(RARITIES[4].max) > at(RARITIES[4].min) * 2);
  const wild = p.estimate({ ...l[0], price: l[0].price * 50 })!;
  assert.ok(wild.price < l[0].price * 2 && wild.price > l[0].price / 2, `${wild.price} para ${l[0].price}`);
});

test("preço estimado: raridade sem anúncios na moeda não tem estimativa, e leilão e anúncio próprio não contam", () => {
  const p = makePrices(null, () => {});
  const gold = fair(400).filter((l) => l.cur === "gold"), any = gold[0];
  p.add(gold);
  assert.ok(p.estimate({ ...any, cur: "gold" }));
  assert.equal(p.estimate({ ...any, cur: "dia" }), null);
  assert.equal(p.estimate({ ...any, cur: "gold", r: 7, item: { s: "arma", r: 7, nm: "Cajado Rúnico", st: { atk: RARITIES[7].min, as: RARITIES[7].min, crit: RARITIES[7].min } } }), null);
  const q = makePrices(null, () => {});
  q.add([...fair(4, 1, { mine: true }), ...fair(4, 2, { auction: true })]);
  assert.equal(q.size(), 0);
});

test("preços guardados: atualiza o repetido, esquece os velhos e só grava quando muda", () => {
  let saved: Ask[] = [], writes = 0;
  const keep = (r: Ask[]) => { saved = r; writes++; }, p = makePrices(null, keep, () => 0);
  p.add([item("a", 10)]); p.add([item("a", 10)]);
  assert.equal(writes, 1);
  p.add([item("a", 9)]);
  assert.deepEqual([writes, saved.length, saved[0][3]], [2, 1, 9]);
  assert.equal(makePrices(saved, keep, () => 14 * 864e5).size(), 1);
  assert.equal(makePrices(saved, keep, () => 15 * 864e5).size(), 0);
  assert.equal(makePrices("lixo", keep).size(), 0);
});

test("sniper por porcentagem abaixo do normal, sozinho ou junto com preço máximo", () => {
  const t = { ...newTarget("x"), under: 20 };
  assert.equal(hits(item("a", 800, { under: 0.2 }), t), true);
  assert.equal(hits(item("a", 810, { under: 0.19 }), t), false);
  assert.equal(hits(item("a", 1), t), false);
  assert.equal(hits(item("a", 800, { under: 0.5 }), { ...t, maxGold: 700 }), false);
  assert.equal(hits(item("a", 700, { under: 0.5 }), { ...t, maxGold: 700 }), true);
});

const save = (over: Partial<Save> = {}): Save => ({ items: [], heroes: [{ id: 1, a: 2, r: 4, b: [60, 60, 60, 60, 60, 60], lv: 50, eq: {} }], party: [1], prog: { max: 30, cur: 10 }, rend: { 10: { t: 60, g: 100, x: 50, c: [], p: 1 } }, ...over });

test("evolução: um ponto por dia, com o último valor", () => {
  const a = record([], save(), new Date(2026, 0, 1, 9))!;
  assert.deepEqual([a.length, a[0].d, a[0].gold, a[0].xp], [1, "2026-01-01", 100, 50]);
  assert.equal(record(a, save(), new Date(2026, 0, 1, 23)), null);
  const later = save({ prog: { max: 30, cur: 11 } }); later.heroes[0].lv = 60;
  const b = record(a, later, new Date(2026, 0, 1, 23))!;
  assert.equal(b.length, 1);
  assert.ok(b[0].power > a[0].power);
  assert.equal(b[0].gold, 100);
  assert.equal(record(b, save(), new Date(2026, 0, 2))!.length, 2);
  assert.deepEqual(cleanHistory({ a: [{ d: "x", power: 1 }, ...a], b: 3 }), { a, b: [] });
});

test("aviso de baú: só quando fica pronto depois da primeira leitura", () => {
  const ready = makeAlerts(), at = (play: number, cd: Record<string, number>) => ready(save({ play, cd })).map((x) => x.text);
  assert.deepEqual(at(100, { dourado: 50, vermelho: 200, branco: 101 }), []);
  assert.deepEqual(at(150, { dourado: 900, vermelho: 200, branco: 101 }), []);
  assert.deepEqual(at(210, { dourado: 900, vermelho: 200, branco: 101 }), ["Baú Vermelho pronto"]);
  assert.deepEqual(at(240, { dourado: 900, vermelho: 200, branco: 101 }), []);
  assert.deepEqual(at(900, { dourado: 900, vermelho: 2000, branco: 101 }), ["Baú Dourado pronto"]);
});

test("aviso de mochila: uma vez quando está acabando e outra quando enche", () => {
  const ready = makeAlerts(), bag = (n: number) => ready(save({ invCap: 20, items: Array.from({ length: n }, (_, i) => ({ id: i }) as Save["items"][number]) })).map((x) => x.text);
  assert.deepEqual([bag(3), bag(14), bag(15), bag(16), bag(20), bag(20)], [[], [], ["Mochila: só cabem mais 5"], [], ["Mochila: sem espaço"], []]);
  assert.deepEqual([bag(19), bag(2), bag(19)], [[], [], ["Mochila: só cabe mais 1"]]);
});

test("aviso de boost: dez minutos antes do fim, contando o boost que vem depois", () => {
  let t = 0; const min = 6e4, ready = makeAlerts(() => t), at = (m: number, bst: Record<string, number>) => { t = m * min; return ready(save({ bst })).map((x) => x.text); };
  assert.deepEqual(at(0, { xp: 60 * min }), []);
  assert.deepEqual(at(49, { xp: 60 * min }), []);
  assert.deepEqual(at(51, { xp: 60 * min }), ["Boost de EXP acaba em 9 min"]);
  assert.deepEqual(at(52, { xp: 60 * min }), []);
  assert.deepEqual(at(53, { xp3: 60 * min, xp: 120 * min }), []);
  assert.deepEqual(at(111, { xp3: 60 * min, xp: 120 * min }), ["Boost de EXP acaba em 9 min"]);
  assert.deepEqual(at(200, { xp: 120 * min }), []);
});
