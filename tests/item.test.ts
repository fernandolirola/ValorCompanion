import assert from "node:assert/strict";
import { test } from "node:test";
import { itemLines, lineInfo, quality, roleScores, type Item } from "../src/item";
import { tierOf } from "../src/rules";

const staff: Item = { s: "arma", r: 4, nm: "Cajado Arcano", rf: 4, st: { atk: 24, crit: 21, def: 25 } };

test("lendário +4: faixa com refino, posição e máximo", () => {
  const l = lineInfo(staff);
  assert.deepEqual(l.map((x) => [x.key, x.value, x.lo, x.hi, x.pos, x.max]), [
    ["atk", "27", "24", "28", 0.75, false],
    ["def", "28", "24", "28", 1, true],
    ["crit", "24", "24", "28", 0, false],
  ]);
});

test("qualidade usa a média das posições", () => assert.equal(quality(staff), 58));

test("mítico com 3 de 4 atributos perde os 30% da quantidade de linhas", () => {
  assert.equal(quality({ s: "arma", r: 5, nm: "x", st: { atk: 30, def: 30, as: 30 } }), 70);
  assert.equal(quality({ s: "arma", r: 5, nm: "x", st: { atk: 30, def: 30, as: 30, crit: 30 } }), 100);
});

test("Hidra, Infinito e Travessia usam faixas 20% maiores, menos na linha extra", () => {
  // Garras da Hidra +5 vistas no jogo: 36, 42, 37 e 40.
  const claws: Item = { s: "teclado", r: 5, nm: "Garras da Hidra", rf: 5, st: { def: 31, ms: 36, crit: 32, sup: 34 } };
  assert.deepEqual(lineInfo(claws).map((l) => [l.key, l.value, l.lo, l.hi, l.pos, l.known]).sort(), [["crit", "37", "36", "42", 0.25, true], ["def", "36", "36", "42", 0, true], ["ms", "42", "36", "42", 1, true], ["sup", "40", "36", "42", 0.5, true]]);
  assert.equal(quality(claws), 61);
  assert.ok(roleScores(claws)!.tank > 0);
  assert.equal(quality({ ...claws, nm: "Botas Aladas" }), null);
  const extra = lineInfo({ ...claws, rf: 6, x: { t: "st", k: "atk", v: 30 } }).at(-1)!;
  assert.deepEqual([extra.lo, extra.hi, extra.pos], ["26", "30", 1]);
});

test("golpes extras são fixos e ficam fora da conta", () => {
  const helm: Item = { s: "habilidade", r: 4, nm: "x", md: { extraHits: 2, abilPow: 0.345 } };
  assert.equal(quality(helm), 100);
  assert.equal(lineInfo(helm)[0].pos, null);
});

test("valor fora da faixa conhecida não ganha nota", () => {
  assert.equal(quality({ s: "arma", r: 4, nm: "x", st: { atk: 40, def: 21, as: 21 } }), null);
  assert.equal(quality({ s: "arma", r: 99, nm: "x", st: { atk: 40 } }), null);
  assert.equal(quality({ s: "arma", r: 4, nm: "x", st: { novo: 22 } }), null);
});

test("nota por função: ataque vale para DPS e não para curandeiro", () => {
  const s = roleScores({ s: "arma", r: 4, nm: "x", st: { atk: 25, as: 25, crit: 25 } })!;
  assert.equal(s.dps, 100);
  assert.ok(s.healer < 45);
});

test("capacete não tem nota por função, igual ao jogo", () => assert.equal(roleScores({ s: "habilidade", r: 4, nm: "x", md: { abilPow: 0.3 } }), null));

test("nomes dos níveis são os da Forja", () => {
  assert.deepEqual([100, 98, 90, 75, 60, 40, 39].map((n) => tierOf(n).name), ["Perfeito", "Perfeito", "Fenomenal", "Excelente", "Ótimo", "Bom", "Fraco"]);
});

test("linha extra do +6 aparece com faixa, mas não muda a qualidade", () => {
  const it: Item = { ...staff, rf: 6, x: { t: "st", k: "sup", v: 23 } };
  const l = lineInfo(it);
  assert.equal(l.at(-1)!.extra, true);
  assert.deepEqual([l.at(-1)!.lo, l.at(-1)!.hi, l.at(-1)!.pos], ["21", "25", 0.5]);
  assert.equal(quality(it), 58);
  assert.equal(itemLines({ ...it, rf: 5 }).length, 3);
});

test("arredonda como o jogo nos casos de meio ponto", () => assert.equal(quality({ s: "habilidade", r: 3, nm: "x", md: { buffDur: 0.207, cdr: 0.101 } }), 57));
