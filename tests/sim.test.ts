import assert from "node:assert/strict";
import { test } from "node:test";
import type { Save } from "../src/advice";
import type { Item } from "../src/item";
import type { Hero } from "../src/power";
import { campMode, climb, cross, edge, farm, skills, swaps, walled, type Engine, type Squad } from "../src/sim/search";

const hero = (id: number, a: number, over: Partial<Hero> = {}): Hero => ({ id, a, r: 4, b: [60, 60, 60, 60, 60, 60], lv: 50, eq: {}, ab: [0, 1], ...over });
const save = (over: Partial<Save> = {}): Save => ({ items: [], heroes: [hero(1, 5), hero(2, 2), hero(3, 3), hero(4, 0), hero(5, 8)], party: [1, 2, 3, 4, 5], prog: { max: 60, cur: 40 }, rend: {}, ...over });
const squad = (s: Save): Squad => s.party.map((id) => { const h = s.heroes.find((x) => x.id === id)!; return { id: h.id, eq: h.eq, ab: h.ab! }; });
const noise = (seed: number) => ((seed * 7919) % 11) - 5;
/** Jogo de mentira: a força decide a fase, com sorte de até 5 fases por semente. */
const fake = (force: (q: Squad) => number): Engine => ({
  camp: (q, seed, stage, m = 1) => ({ win: +(stage <= force(q) * m + noise(seed)), sec: 60, gold: stage, xp: stage }),
  tower: () => ({ win: 0, hp: 1 }), dungeon: () => ({ win: 0, hp: 1 }), abilities: () => 5,
  cross: (t) => [{ win: 0, hp: 1 - t.reduce((a, r) => a + (r.kit === "bom" ? 0.2 : 0) + (r.ab.includes(3) ? 0.1 : 0) + (r.id === "x" ? 0.05 : 0), 0) }],
});
const quiet = async () => {};

test("simulação: acha o limite de qualquer ponto de partida e conta a vida que sobrou", () => {
  for (const near of [0, 5, 36, 37, 38, 500, 1999]) assert.equal(edge((s) => ({ win: +(s <= 37) }), near, 1999), 37);
  assert.equal(edge(() => ({ win: 1 }), 3, 10), 10);
  assert.equal(edge(() => ({ win: 0 }), 3, 10), -1);
  assert.equal(edge((f) => ({ win: +(f <= 4), hp: 0.25 }), 1, 10, 1), 4.75);
  assert.equal(edge(() => ({ win: 0, hp: 1 }), 1, 10, 1), 0);
});

test("simulação: escolhe as habilidades que ajudam em dois heróis e confere com lutas novas", async () => {
  const s = save(), q = squad(s), e = fake((x) => 40 + (x[0].ab.includes(4) ? 6 : 0) + (x[2].ab.includes(3) ? 4 : 0));
  const b = await climb(campMode(e, 40), q, skills(e, q), quiet);
  assert.ok(b.better && b.squad[0].ab.includes(4) && b.squad[2].ab.includes(3), JSON.stringify(b));
  assert.ok(Math.abs(b.to - b.from - Math.log(50 / 40)) < 0.03, `${b.to - b.from}`);
  assert.deepEqual(b.squad[1], q[1]);
});

test("simulação: não recomenda nada quando nenhuma mudança ajuda", async () => {
  const s = save(), q = squad(s), e = fake(() => 40), b = await climb(campMode(e, 40), q, skills(e, q), quiet);
  assert.deepEqual([b.better, b.squad], [false, q]);
});

test("simulação: troca de herói não repete herói igual e leva os itens do titular", async () => {
  const sword = { id: 7, s: "arma", r: 4, nm: "Adagas Sombrias", st: { atk: 25, as: 22, crit: 22 }, eq: 2 } as unknown as Item;
  const s = save({ items: [sword] }); s.heroes[1].eq = { arma: 7 }; s.heroes.push(hero(9, 4), hero(10, 5));
  const q = squad(s), e = fake((x) => 40 + (x.some((u) => u.id === 9 && u.eq.arma === 7) ? 8 : 0));
  for (const c of swaps(s, q)) { const ids = c.make(q)!.map((u) => s.heroes.find((h) => h.id === u.id)!.a); assert.equal(new Set(ids).size, 5); }
  const b = await climb(campMode(e, 40), q, swaps(s, q), quiet);
  assert.ok(b.better); assert.deepEqual(b.squad[1], { id: 9, eq: { arma: 7 }, ab: [0, 1] });
});

test("simulação: farm só sugere fase liberada que a equipe vence sempre", async () => {
  const s = save(), f = await farm(fake(() => 50), squad(s), s, (x) => (x > 43 ? 0.1 : 1), quiet);
  assert.ok(Math.abs(f.limit - 50) <= 1); assert.ok([45, 46].includes(f.gold!.stage)); assert.equal(f.xp!.stage, 43); assert.equal(f.now!.stage, 40);
});

test("simulação: travessia escolhe trio, kit e habilidades", async () => {
  const pool = ["x", "y", "z", "w"].map((id) => ({ id, r: 2, kit: "", ab: [0, 1], role: "dps", skills: 5 }));
  const c = await cross(fake(() => 0), pool, ["bom", "lamina"], quiet);
  assert.equal(c.team.length, 3); assert.ok(c.team.some((r) => r.id === "x"));
  assert.ok(c.team.every((r) => r.kit === "bom" && r.ab.includes(3)));
});

test("simulação: para na barreira do fim do bloco, mesmo vencendo depois dela", () => {
  const wall = (s: number) => ({ win: +(s < 390 && s !== 199) });
  for (const near of [0, 60, 150, 199]) assert.equal(walled(wall, near, 200, 1999), 198);
  assert.equal(walled((s) => ({ win: +(s < 390) }), 60, 200, 1999), 389);
  assert.equal(walled((f) => ({ win: +(f % 10 !== 0 || f < 30) }), 1, 10, 500, 1), 29);
  assert.equal(walled(() => ({ win: 1 }), 1, 10, 500, 1), 500);
});
