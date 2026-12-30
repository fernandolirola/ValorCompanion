import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanTargets, hits, newTarget, parsePrice, type Listing } from "../src/market";

const item = (over: Partial<Listing> = {}): Listing => ({ id: "a1", kind: "item", name: "Cajado Rúnico +4", r: 4, cur: "gold", price: 40000, auction: false, mine: false, item: { s: "arma", r: 4, nm: "Cajado Rúnico", st: { atk: 25, as: 25, crit: 25 } }, ...over });
const hero = (over: Partial<Listing> = {}): Listing => ({ id: "h1", kind: "hero", name: "Raga", r: 4, cur: "dia", price: 30, auction: false, mine: false, pot: 86, role: "dps", ...over });

test("preço lido como o jogo escreve e como a pessoa digita", () => {
  for (const [s, n] of [["950", 950], ["1,25K", 1250], ["12,5K", 12500], ["1,5M", 1.5e6], ["50k", 50000], ["1.500", 1500], ["1.5M", 1.5e6], ["1.250.000", 1250000], ["2 mi", 2e6], ["", 0], ["abc", 0], ["-5", 0]] as const) assert.equal(parsePrice(s), n, s);
});

test("só avisa com preço até o limite da mesma moeda", () => {
  const t = { ...newTarget("x"), maxGold: 50000 };
  assert.equal(hits(item(), t), true);
  assert.equal(hits(item({ price: 50000 }), t), true);
  assert.equal(hits(item({ price: 50100 }), t), false);
  assert.equal(hits(item({ cur: "dia", price: 1 }), t), false);
  assert.equal(hits(item({ cur: "dia", price: 1 }), { ...t, maxDia: 2 }), true);
});

test("moeda escolhida deixa a outra de fora, com preço ou só com porcentagem", () => {
  const both = { ...newTarget("x"), maxGold: 50000, maxDia: 5 }, dia = item({ cur: "dia", price: 1, under: 0.5 }), gold = item({ under: 0.5 });
  assert.deepEqual([hits(gold, both), hits(dia, both)], [true, true]);
  assert.deepEqual([hits(gold, { ...both, cur: "gold" }), hits(dia, { ...both, cur: "gold" })], [true, false]);
  assert.deepEqual([hits(gold, { ...both, cur: "dia" }), hits(dia, { ...both, cur: "dia" })], [false, true]);
  const off = { ...newTarget("x"), under: 30, cur: "dia" as const };
  assert.deepEqual([hits(gold, off), hits(dia, off)], [false, true]);
  assert.equal(hits(dia, { ...newTarget("x"), maxGold: 50000, cur: "dia" }), false);
  assert.deepEqual(cleanTargets([{ cur: "dia" }, { cur: "euro" }, {}]).map((t) => t.cur), ["dia", "", ""]);
});

test("alvo sem preço, desligado ou anúncio próprio não avisa", () => {
  const t = { ...newTarget("x"), maxGold: 50000 };
  assert.equal(hits(item(), newTarget("x")), false);
  assert.equal(hits(item(), { ...t, on: false }), false);
  assert.equal(hits(item({ mine: true }), t), false);
});

test("leilão só entra quando a pessoa pede", () => {
  const t = { ...newTarget("x"), maxGold: 50000 };
  assert.equal(hits(item({ auction: true }), t), false);
  assert.equal(hits(item({ auction: true }), { ...t, auction: true }), true);
});

test("item usa os mesmos critérios do filtro, mais o nome", () => {
  const t = { ...newTarget("x"), maxGold: 50000 };
  assert.equal(hits(item(), { ...t, minQ: 95, stats: ["atk"] }), true);
  assert.equal(hits(item(), { ...t, stats: ["def"] }), false);
  assert.equal(hits(item(), { ...t, q: "runico" }), true);
  assert.equal(hits(item(), { ...t, q: "sombrio" }), false);
  assert.equal(hits(item({ item: undefined }), t), false);
});

test("herói usa nome, raridade, potencial e função", () => {
  const t = { ...newTarget("x"), kind: "hero" as const, maxDia: 50 };
  assert.equal(hits(hero(), t), true);
  assert.equal(hits(item({ cur: "dia", price: 1 }), t), false);
  assert.equal(hits(hero(), { ...t, minQ: 90 }), false);
  assert.equal(hits(hero(), { ...t, role: "tank" }), false);
  assert.equal(hits(hero(), { ...t, role: "dps", minRole: 90 }), true);
  assert.equal(hits(hero(), { ...t, q: "raga", minR: 4 }), true);
  assert.equal(hits(hero(), { ...t, minR: 5 }), false);
});

test("alvos salvos com lixo são limpos", () => {
  const [t] = cleanTargets([null, { name: "A", kind: "pet", maxGold: -3, maxDia: "7", q: 5, auction: "sim" }]);
  assert.deepEqual({ kind: t.kind, g: t.maxGold, d: t.maxDia, q: t.q, a: t.auction }, { kind: "item", g: 0, d: 7, q: "5", a: false });
  assert.deepEqual(cleanTargets("x"), []);
});
