import assert from "node:assert/strict";
import { test } from "node:test";
import type { Save } from "../src/advice";
import { cleanAims, growth, newAim, progress, showTime } from "../src/goals";
import type { Day } from "../src/history";
import { levelXp, stagePower } from "../src/power";

const save = (over: Partial<Save> = {}): Save => ({ items: [], heroes: [{ id: 1, a: 2, r: 4, b: [60, 60, 60, 60, 60, 60], lv: 50, eq: {}, xp: 100 }, { id: 2, a: 3, r: 0, b: [60, 60, 60, 60, 60, 60], lv: 5, eq: {} }], party: [1], gold: 1000, frag: 10,
  prog: { max: 30, cur: 10 }, rend: { 10: { t: 120, g: 200, x: 50, f: 4, c: [], p: 1 } }, ...over });
const day = (d: string, power: number): Day => ({ d, power, gold: null, xp: null });
const near = (a: number | null, b: number) => assert.ok(a != null && Math.abs(a / b - 1) < 1e-9, `${a} no lugar de ${b}`);

test("metas de ouro e fragmentos: o que falta pelo ritmo da fase atual", () => {
  near(progress(newAim("gold", 7000), save(), 1, []).hours, 1);
  near(progress(newAim("frag", 130), save(), 1, []).hours, 1);
  assert.equal(progress(newAim("gold", 900), save(), 1, []).done, true);
  const off = progress(newAim("gold", 7000), save({ rend: {} }), 1, []);
  assert.deepEqual([off.hours, off.note], [null, "Medindo esta fase"]);
});

test("meta de nível: soma a EXP que falta e exige o herói na equipe", () => {
  near(progress(newAim("level", 52, 1), save(), 1, []).hours, (levelXp(50, 4) + levelXp(51, 4) - 100) / 25 / 60);
  assert.equal(progress(newAim("level", 50, 1), save(), 1, []).done, true);
  assert.equal(progress(newAim("level", 6, 2), save(), 1, []).note, "Fora da equipe não ganha EXP");
  assert.equal(progress(newAim("level", 6, 7), save(), 1, []).hours, null);
});

test("metas de Poder e fase: pelo crescimento da última semana", () => {
  const days = [day("2026-01-01", 10), day("2026-01-10", 100), day("2026-01-12", 400)];
  near(growth(days), Math.log(4) / 2);
  near(progress(newAim("power", 1600), save(), 400, days).hours, 48);
  assert.equal(progress(newAim("power", 1600), save(), 400, days.slice(2)).note, "Precisa de dois dias de evolução");
  assert.equal(progress(newAim("power", 1600), save(), 400, [day("2026-01-01", 10), day("2026-01-02", 9)]).hours, null);
  near(progress(newAim("stage", 40), save(), stagePower(40) / 2, days).hours, 24);
  assert.equal(progress(newAim("stage", 30), save(), 1, days).done, true);
  assert.equal(progress(newAim("stage", 40), save(), stagePower(40), days).note, "Já tem o Poder recomendado");
});

test("metas: texto do tempo e dados guardados", () => {
  assert.deepEqual([0.001, 0.5, 1, 1.5, 25, 48, 400, 9e4].map(showTime), ["1 min", "30 min", "1 h", "1 h 30 min", "1 d 1 h", "2 d", "16 dias", "mais de 1 ano"]);
  const a = newAim("gold", 5);
  assert.deepEqual(cleanAims({ x: [a, { kind: "nada", value: 1, id: "z" }, null], y: 3 }), { x: [a], y: [] });
});
