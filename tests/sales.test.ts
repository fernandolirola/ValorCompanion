import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "../src/item";
import type { Listing } from "../src/market";
import { makePrices, type Sale } from "../src/prices";

const DAY = 864e5, NOW = 20000 * DAY;
let n = 11;
const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
const ad = (i: number, r: number, atk: number, price: number, cur: "gold" | "dia" = "gold"): Listing => ({ id: `a${i}`, kind: "item", name: "Adagas Sombrias", r, cur, price, auction: false, mine: false, item: { s: "arma", r, nm: "Adagas Sombrias", st: { atk, as: r === 4 ? 22 : 27, crit: r === 4 ? 23 : 28 } } as Item });
/** Pedem o dobro do que vale. */
const worth = (r: number, atk: number) => 1000 * 3 ** (r - 3) * (1 + (atk - 21) / 10);
const market = () => Array.from({ length: 200 }, (_, i) => { const r = 4 + (i % 2), atk = (r === 4 ? 21 : 26) + Math.floor(rnd() * 5); return ad(i, r, atk, Math.round(2 * worth(r, atk) * (0.8 + rnd() * 0.4))); });
const all = { q: true, step: true, name: true }, loose = { q: false, step: true, name: true };
const make = (sales: unknown = [], save: (l: Sale[]) => void = () => {}) => { n = 11; const p = makePrices([], () => {}, () => NOW, sales, save); p.add(market()); return p; };
const probe = ad(900, 4, 23, 1), off = (p: ReturnType<typeof make>, l = probe) => p.estimate(l)!.price / worth(l.r, l.item!.st!.atk);

test("vendas vistas aproximam a estimativa do preço real, aos poucos", () => {
  const p = make(), seen = [off(p)];
  assert.ok(seen[0] > 1.8);
  for (let i = 0; i < 6; i++) { p.sold({ ...ad(500 + i, 4, 21 + (i % 5), 0), id: `s${i}` }, worth(4, 21 + (i % 5)), all); seen.push(off(p)); }
  assert.ok(seen[1] < seen[0] * 0.8 && seen[1] > 1.2, "uma venda corrige só uma parte");
  assert.ok(seen[6] < 1.25 && seen[6] > 0.9, String(seen));
});

test("a mesma raridade aprende mais que a outra, e a outra moeda não muda", () => {
  const p = make(), far = ad(901, 5, 28, 1), was = [off(p), off(p, far)];
  p.sold(ad(500, 4, 22, 0), worth(4, 22), all);
  const near = off(p) / was[0], other = off(p, far) / was[1];
  assert.ok(near < other && other < 1);
  const q = make(), before = off(q);
  q.sold(ad(500, 4, 22, 0, "dia"), 10, all);
  assert.equal(off(q), before);
});

test("quando a venda é do grupo todo, a nota do item não entra na conta", () => {
  const good = make(), group = make();
  // O item é o melhor da raridade, mas o preço do meio é o de um item comum.
  good.sold(ad(500, 4, 25, 0), worth(4, 23), all); group.sold(ad(500, 4, 25, 0), worth(4, 23), loose);
  assert.ok(off(group) > off(good) && off(group) > 1.2);
});

test("vendas são guardadas uma vez por dia, e as antigas ou estragadas saem", () => {
  let kept: Sale[] = [], saves = 0;
  const p = make([], (l) => { kept = l; saves++; });
  p.sold(ad(500, 4, 22, 0), 900, all); p.sold(ad(500, 4, 22, 0), 900, all); p.sold(ad(500, 4, 22, 0), 800, all);
  assert.deepEqual([kept.length, saves, kept[0].a[3]], [1, 2, 800]);
  const old = structuredClone(kept); old[0].a[4] -= 15;
  assert.equal(off(make(old)), off(make())); assert.equal(off(make([null, 3, { a: [] }])), off(make()));
  assert.notEqual(off(make(kept)), off(make()));
});
