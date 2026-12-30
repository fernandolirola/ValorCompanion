import assert from "node:assert/strict";
import { test } from "node:test";
import type { Save } from "../src/advice";
import { makeAlerts } from "../src/alerts";
import { cleanHistory, record } from "../src/history";
import { hits, newTarget, type Listing } from "../src/market";
import { makePrices, type Seen } from "../src/prices";

const item = (id: string, price: number, over: Partial<Listing> = {}): Listing => ({ id, kind: "item", name: "Cajado Rúnico", r: 4, cur: "gold", price, auction: false, mine: false, item: { s: "arma", r: 4, nm: "Cajado Rúnico", st: { atk: 25, as: 25, crit: 25 } }, ...over });
const many = (n: number, price = 1000) => Array.from({ length: n }, (_, i) => item(`x${i}`, price + i));

test("preço normal: só com oito anúncios parecidos, sem contar o próprio", () => {
  const p = makePrices(null, () => {});
  p.add(many(7));
  assert.equal(p.normal(item("novo", 500)), null);
  p.add([item("x7", 1007)]);
  assert.equal(p.normal(item("novo", 500)), 1003.5);
  assert.equal(p.normal(item("x7", 1007)), null);
});

test("preço normal não mistura moeda, raridade, refino, leilão nem anúncio próprio", () => {
  const p = makePrices(null, () => {});
  p.add(many(8));
  assert.equal(p.normal(item("a", 5, { cur: "dia" })), null);
  assert.equal(p.normal(item("b", 5, { r: 5, item: { s: "arma", r: 5, nm: "x", st: { atk: 30, as: 30, crit: 30 } } })), null);
  assert.equal(p.normal(item("c", 5, { item: { ...item("", 0).item!, rf: 8 } })), null);
  const q = makePrices(null, () => {});
  q.add([...many(4).map((l) => ({ ...l, mine: true })), ...many(8).slice(4).map((l) => ({ ...l, auction: true }))]);
  assert.equal(q.size(), 0);
});

test("preços guardados: atualiza o repetido, esquece os velhos e só grava quando muda", () => {
  let saved: Seen[] = [], writes = 0;
  const keep = (r: Seen[]) => { saved = r; writes++; }, p = makePrices(null, keep, () => 0);
  p.add([item("a", 10)]); p.add([item("a", 10)]);
  assert.equal(writes, 1);
  p.add([item("a", 9)]);
  assert.deepEqual([writes, saved.length, saved[0][4]], [2, 1, 9]);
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
