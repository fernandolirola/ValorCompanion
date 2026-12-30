import assert from "node:assert/strict";
import { test } from "node:test";
import { advise, type Save } from "../src/advice";
import { confirmed, planAdvice, type Plan } from "../src/apply";
import type { Item } from "../src/item";
import type { Hero } from "../src/power";

const hero = (id: number, a: number, over: Partial<Hero> = {}): Hero => ({ id, a, r: 4, b: [60, 60, 60, 60, 60, 60], lv: 50, eq: {}, ...over });
const sword = (id: number, atk: number, over: object = {}): Item => ({ id, s: "arma", r: 4, nm: "Adagas Sombrias", st: { atk, as: 22, crit: 22 }, eq: 0, ...over }) as Item;
const team = () => [hero(1, 5), hero(2, 2), hero(3, 3), hero(4, 0), hero(5, 8)];
const save = (over: Partial<Save> = {}): Save => ({ items: [], heroes: team(), party: [1, 2, 3, 4, 5], prog: { max: 30, cur: 10 }, rend: {}, ...over });
const strong = { r: 6, b: [100, 100, 100, 100, 100, 100], lv: 80 };
const last = (p: Plan) => p.steps.flatMap((s) => s.clicks.slice(-1));

test("aplicar: equipa pelo herói da equipe, sem mudar o save lido", async () => {
  const s = save({ items: [sword(1, 25)] }), before = JSON.stringify(s), e = advise(s)!.equips[0];
  const p = await planAdvice(s);
  assert.equal(JSON.stringify(s), before);
  assert.deepEqual(p.steps.map((x) => x.clicks), [[
    `#partyBar [data-act="hero"][data-id="${e.hero.id}"]`,
    `#modal [data-act="slot"][data-id="${e.hero.id}"][data-slot="arma"]`,
    `#modal [data-act="equipTo"][data-id="1"][data-h="${e.hero.id}"]:not([disabled])`,
  ]]);
  assert.equal(p.end.heroes.find((h) => h.id === e.hero.id)!.eq.arma, 1);
});

test("aplicar: no fim não sobra troca, item nem pet para aplicar", async () => {
  const pets = { p1: { sp: "foice", r: 6, ln: ["dano", "critDmg", "bossDmg"] } };
  const p = await planAdvice(save({ heroes: [...team(), hero(9, 4, strong)], items: [sword(1, 25), sword(2, 23), sword(3, 21)], pets }));
  const a = advise(p.end)!;
  assert.ok(p.steps.length >= 4);
  assert.deepEqual([a.swaps, a.outfits, a.equips, a.pets], [[], [], [], []]);
  assert.ok(p.end.party.includes(9));
});

test("aplicar: troca de herói responde à pergunta do jogo sobre os itens", async () => {
  const dressed = team().map((h) => ({ ...h, eq: { arma: 10 + h.id } })), items = dressed.map((h) => sword(10 + h.id, 25, { eq: h.id }));
  const all = { heroes: [...dressed, hero(9, 4, strong)], items };
  const asked = await planAdvice(save(all)), out = [1, 2, 3, 4, 5].find((id) => !asked.end.party.includes(id))!;
  assert.equal(last(asked)[0], `#modal [data-act="eqPass"][data-in="9"][data-out="${out}"]`);
  assert.equal(asked.end.heroes.find((h) => h.id === 9)!.eq.arma, 10 + out);
  const quiet = await planAdvice({ ...save(all), set: { eqAsk: false } });
  assert.match(last(quiet)[0], /pcSwapDo/);
  assert.match(last(quiet)[1], new RegExp(`equipTo.*data-id="${10 + out}".*data-h="9"`));
  const bare = await planAdvice(save({ heroes: [...team(), hero(9, 4, strong)] }));
  assert.match(last(bare)[0], /pcSwapDo/);
});

test("aplicar: não toca em item fixado nem refina, vende ou combina", async () => {
  const pin = team().map((h) => ({ ...h, eq: { arma: 10 + h.id } })), fixed = pin.map((h) => sword(10 + h.id, 21, { eq: h.id, pn: 1 }));
  const p = await planAdvice(save({ heroes: pin, items: [...fixed, sword(1, 25, { r: 6 }), ...[20, 21, 22, 23].map((id) => sword(id, 1, { r: 0 }))], frag: 1e6 }));
  assert.deepEqual(p.steps, []);
});

test("aplicar: cada espaço de cada herói é clicado no máximo uma vez", async () => {
  const p = await planAdvice(save({ items: Array.from({ length: 24 }, (_, i) => sword(100 + i, 10 + (i % 16), { r: i % 6 })) }));
  const slots = p.steps.map((x) => x.clicks[1]);
  assert.ok(slots.length > 1);
  assert.equal(new Set(slots).size, slots.length);
});

test("aplicar: põe as habilidades da build de mapa, sem mexer no que o jogador ou a simulação escolheu", async () => {
  // Rey usa [2, 3]. A 2 já está certa, no segundo espaço.
  const with_ = (over: Partial<Save> = {}) => save({ heroes: team().map((h) => (h.id === 3 ? { ...h, ab: [0, 2] } : h)), ...over });
  const s = with_(), p = await planAdvice(s);
  assert.deepEqual(advise(s)!.skills.map((x) => [x.hero.id, x.ab]), [[3, [3, 2]]]);
  assert.deepEqual(p.steps.map((x) => x.clicks), [[
    '#partyBar [data-act="hero"][data-id="3"]', '#modal [data-act="abPick"][data-id="3"][data-i="3"]:not(.abp)', '#modal [data-act="abSlot"][data-id="3"][data-s="0"]',
  ]]);
  assert.deepEqual(p.end.heroes.find((h) => h.id === 3)!.ab, [3, 2]);
  assert.deepEqual(advise(p.end)!.skills, []);
  assert.deepEqual((await planAdvice(s, { 3: [2, 0] })).steps, []);
  assert.equal((await planAdvice(s, { 3: [0, 1] })).steps.length, 1);
  assert.deepEqual((await planAdvice(with_({ set: { bld: { 3: "boss" } } }))).steps, []);
  assert.equal((await planAdvice(with_({ set: { bld: { 3: "map" } } }))).steps.length, 1);
});

test("aplicar: só confirma quando o save tem a equipe esperada", async () => {
  const s = save({ items: [sword(1, 25)] }), p = await planAdvice(s);
  assert.equal(confirmed(p.end, s), false);
  assert.equal(confirmed(p.end, structuredClone(p.end)), true);
});
