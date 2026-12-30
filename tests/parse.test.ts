import assert from "node:assert/strict";
import { test } from "node:test";
import { itemLines, type Item } from "../src/item";
import { parseItem, slotOfName } from "../src/parse";

const same = (it: Item, name: string) => {
  const p = parseItem(name, it.r, itemLines(it));
  assert.ok(p);
  assert.deepEqual([p.st, p.md, p.idl, p.rf ?? 0, p.s], [it.st, it.md, it.idl, it.rf ?? 0, it.s]);
};

test("texto da tela volta ao valor de origem, com e sem refino", () => {
  for (const rf of [0, 1, 4, 6, 9]) {
    const n = rf ? ` +${rf}` : "";
    same({ s: "arma", r: 5, nm: "", rf, st: { atk: 27, def: 30, crit: 26 } }, "Cajado Rúnico" + n);
    same({ s: "habilidade", r: 4, nm: "", rf, md: { cdr: 0.127, abilPow: 0.313, extraHits: 2 } }, "Capuz Sombrio" + n);
    same({ s: "idolo", r: 6, nm: "", rf, idl: [{ k: "lifesteal", v: 0.153 }, { k: "moveSpd", v: 0.23 }] }, "Anel Alado" + n);
  }
});

test("linha extra é lida à parte", () => {
  const p = parseItem("Botas do Guia +6", 4, itemLines({ s: "teclado", r: 4, nm: "", rf: 6, st: { ms: 22, as: 25, atk: 21 }, x: { t: "idl", k: "xpGain", v: 0.08 } }));
  assert.deepEqual(p!.x, { t: "idl", k: "xpGain", v: 0.08 });
});

test("o que não é item devolve null", () => {
  assert.equal(parseItem("Axo", 0, ["+0,72% de Vida"]), null);
  assert.equal(parseItem("Cajado Rúnico", 4, ["Texto novo que não conheço"]), null);
  assert.equal(parseItem("Cajado Rúnico", 4, []), null);
});

test("tipo pelo nome", () => assert.deepEqual(["Olho da Hidra", "Passos do Infinito", "Escudo do Bastião", "Raga"].map(slotOfName), ["idolo", "teclado", "arma", null]));
