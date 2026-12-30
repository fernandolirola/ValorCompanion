import assert from "node:assert/strict";
import { test } from "node:test";
import type { Save } from "../src/advice";
import { confirmed, planAdvice } from "../src/apply";
import { cleanBefore, goalOf, planTo, snapshot } from "../src/goto";
import type { Item } from "../src/item";
import type { Hero } from "../src/power";

const hero = (id: number, a: number, over: Partial<Hero> = {}): Hero => ({ id, a, r: 4, b: [60, 60, 60, 60, 60, 60], lv: 50, eq: {}, ab: [0, 1], ...over });
const sword = (id: number, atk: number, over: object = {}): Item => ({ id, s: "arma", r: 4, nm: "Adagas Sombrias", st: { atk, as: 22, crit: 22 }, eq: 0, ...over }) as Item;
const team = () => [hero(1, 5), hero(2, 2), hero(3, 3), hero(4, 0), hero(5, 8)];
const save = (over: Partial<Save> = {}): Save => ({ items: [], heroes: team(), party: [1, 2, 3, 4, 5], prog: { max: 30, cur: 10 }, rend: {}, ...over });
const strong = { r: 6, b: [100, 100, 100, 100, 100, 100], lv: 80 };
const clicks = (p: { steps: { clicks: string[] }[] }) => p.steps.map((x) => x.clicks.at(-1)!);

test("desfazer: volta heróis, itens e pets, mesmo com herói novo que já usava item", async () => {
  const heroes = [...team().map((h) => ({ ...h, eq: { arma: 10 + h.id } })), hero(9, 4, { ...strong, eq: { arma: 19 } })];
  const items = [...heroes.map((h) => sword(h.eq.arma, 20 + (h.id % 4), { eq: h.id })), sword(1, 25), sword(2, 24)];
  const s = save({ heroes, items, pets: { p1: { sp: "foice", r: 6, ln: ["dano", "critDmg", "bossDmg"] } } });
  const plan = await planAdvice(s);
  assert.ok(plan.end.party.includes(9));
  const back = planTo(plan.end, snapshot(s, plan.end));
  assert.ok(confirmed(s, back.end));
  assert.equal(back.end.heroes.find((h) => h.id === 9)!.eq.arma, 19);
  assert.equal(back.lost, 0);
  // Cada item continua com um dono só.
  for (const h of back.end.heroes) assert.equal((back.end.items.find((i) => i.id === h.eq.arma) as { eq?: number }).eq, h.id);
});

test("desfazer: esvazia o espaço que estava vazio e tira o pet que entrou", () => {
  const was = save({ items: [sword(1, 25)], pets: { p1: { sp: "foice", r: 6, ln: [] } } }), now = structuredClone(was);
  now.heroes[0].eq = { arma: 1 }; now.heroes[0].pt = "p1"; (now.items[0] as { eq?: number }).eq = 1;
  const back = planTo(now, snapshot(was, now));
  assert.deepEqual(clicks(back), [`#modal [data-act="unequip"][data-h="1"][data-slot="arma"]`, `#modal [data-act="ptHeroOff"][data-h="1"]`]);
  assert.ok(confirmed(was, back.end));
});

test("desfazer: devolve o item fixado e fixa de novo", () => {
  const was = save({ items: [sword(1, 25, { eq: 1, pn: 1 }), sword(2, 20)] }); was.heroes[0].eq = { arma: 1 };
  const now = structuredClone(was); now.heroes[0].eq = { arma: 2 }; Object.assign(now.items[0], { eq: 0, pn: 0 }); Object.assign(now.items[1], { eq: 1 });
  assert.match(clicks(planTo(now, snapshot(was, now)))[1], /pinItem.*data-id="1"/);
});

test("desfazer: pula item vendido e avisa quantos faltam", () => {
  const was = save({ items: [sword(1, 25, { eq: 1 })] }); was.heroes[0].eq = { arma: 1 };
  const now = save();
  const back = planTo(now, snapshot(was, now));
  assert.deepEqual([back.steps, back.lost], [[], 1]);
});

test("habilidades: troca os espaços com o menor número de cliques", () => {
  const was = save(), goal = structuredClone(was);
  goal.heroes[0].ab = [1, 0]; goal.heroes[1].ab = [0, 4];
  const p = planTo(was, snapshot(goal, was));
  assert.deepEqual(clicks(p), [`#modal [data-act="abSlot"][data-id="1"][data-s="0"]`, `#modal [data-act="abSlot"][data-id="2"][data-s="1"]`]);
  assert.deepEqual(p.end.heroes.slice(0, 2).map((h) => h.ab), [[1, 0], [0, 4]]);
});

test("equipe guardada: herói de fora entra só o tempo de trocar os itens", () => {
  const was = save({ heroes: [...team(), hero(9, 5, { eq: { arma: 1 } })], items: [sword(1, 25, { eq: 9 })] }), now = structuredClone(was);
  now.heroes[5].eq = {}; now.heroes[1].eq = { arma: 1 }; (now.items[0] as { eq?: number }).eq = 2;
  const p = planTo(now, snapshot(was, now));
  assert.deepEqual(p.end.party, was.party);
  assert.deepEqual([p.end.heroes[5].eq, p.end.heroes[1].eq], [{ arma: 1 }, {}]);
  // O 9 é igual ao 1, então só pode entrar no lugar dele.
  assert.match(clicks(p)[0], /data-id="9"\]\[data-slot="0"/);
});

test("equipe guardada: descarta dado estragado", () => {
  const b = snapshot(save(), save());
  assert.deepEqual(cleanBefore({ a: b, b: { at: 1 }, c: null }), { a: b });
  assert.deepEqual(cleanBefore("x"), {});
});

test("equipe da simulação: passa os itens de uma vez, troca habilidades e desfaz pelo mesmo caminho", () => {
  const heroes = [...team().map((h) => ({ ...h, eq: { arma: 10 + h.id } })), hero(9, 4, { eq: { arma: 19 } })], was = save({ heroes, items: heroes.map((h) => sword(h.eq.arma, 20, { eq: h.id, pn: +(h.id === 1) })) });
  const base = team().map((h) => ({ id: h.id, eq: { arma: 10 + h.id }, ab: [0, 1] })), squad = structuredClone(base);
  squad[1] = { id: 9, eq: { arma: 12 }, ab: [0, 1] }; squad[3].ab = [0, 4];
  const p = planTo(was, goalOf(was, base, squad));
  assert.deepEqual(clicks(p), [`#modal [data-act="eqPass"][data-in="9"][data-out="2"]`, `#modal [data-act="abSlot"][data-id="4"][data-s="1"]`]);
  assert.deepEqual([p.end.party, p.end.heroes[5].eq, p.end.heroes[1].eq], [[1, 9, 3, 4, 5], { arma: 12 }, { arma: 19 }]);
  const back = planTo(p.end, snapshot(was, p.end));
  assert.deepEqual(clicks(back), [`#modal [data-act="eqPass"][data-in="2"][data-out="9"]`, `#modal [data-act="abSlot"][data-id="4"][data-s="1"]`]);
  assert.ok(confirmed(was, back.end));
});
