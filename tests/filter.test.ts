import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanRules, matches, newRule } from "../src/filter";
import type { Item } from "../src/item";

const it: Item = { s: "arma", r: 4, nm: "", st: { atk: 25, as: 24, crit: 23 } };

test("regra vazia aceita tudo e cada campo restringe", () => {
  const r = newRule("teste");
  assert.equal(matches(it, r), true);
  assert.equal(matches(it, { ...r, minR: 5 }), false);
  assert.equal(matches(it, { ...r, slot: "idolo" }), false);
  assert.equal(matches(it, { ...r, stats: ["atk", "crit"] }), true);
  assert.equal(matches(it, { ...r, stats: ["atk", "sup"] }), false);
  assert.equal(matches(it, { ...r, minQ: 75 }), true);
  assert.equal(matches(it, { ...r, minQ: 76 }), false);
  assert.equal(matches(it, { ...r, role: "dps", minRole: 90 }), true);
  assert.equal(matches(it, { ...r, role: "healer", minRole: 90 }), false);
  assert.equal(matches(it, { ...r, on: false }), false);
});

test("item sem nota não passa em regra que pede nota", () => {
  const odd: Item = { s: "arma", r: 4, nm: "", st: { atk: 99 } };
  assert.equal(matches(odd, { ...newRule("a"), minQ: 1 }), false);
});

test("regras salvas com lixo são limpas", () => {
  assert.deepEqual(cleanRules("x"), []);
  const [r] = cleanRules([{ name: "<b>a</b>", minR: "9999", slot: "zzz", stats: ["atk", "nada"], minQ: -5, role: "rei" }, null]);
  assert.deepEqual([r.name, r.minR, r.slot, r.stats, r.minQ, r.role], ["<b>a</b>", 8, "", ["atk"], 0, ""]);
});
