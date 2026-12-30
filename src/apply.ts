import { advise, type Kept, type Save } from "./advice";
import { missing, wear, wearAdvice, type Tested } from "./gear";
import { equipStep, lookKey, petStep, skillSteps, swapStep } from "./goto";
import type { Item } from "./item";
import { itemsIn, type Hero } from "./power";

/** Os cliques de um conselho, na ordem. Cada seletor só aparece depois do clique anterior. */
export type Step = { label: string; clicks: string[] };
export type Plan = { steps: Step[]; end: Save };

const CYCLES = 5, ROUNDS = 12;
const pause = () => new Promise<void>((r) => setTimeout(r));

/**
 * Refaz os conselhos numa cópia depois de cada mudança, porque o save do jogo demora a chegar ao disco.
 * Com test, só entram os itens que venceram em batalha. Sem ele, os que a conta do Poder escolhe.
 */
export async function planAdvice(save: Save, kept: Kept = {}, test?: (s: Save) => Promise<Tested | null>): Promise<Plan> {
  const s = structuredClone(save);
  const steps: Step[] = [];
  // O conselho pode vir do cache de teamOf, com os objetos do save lido. Só os da cópia podem mudar.
  const next = async () => { await pause(); return advise(structuredClone(s), kept); };
  const mine = (h: Hero) => s.heroes.find((x) => x.id === h.id)!, own = (it: Item) => s.items.find((x) => x.id === it.id)!;
  const dressUp = (h: Hero, it: Item) => { const hero = mine(h), item = own(it); steps.push(equipStep(hero, item)); wear(s, hero, item); };

  // Item novo pode abrir outra troca de herói, então repete até um ciclo não mudar nada.
  for (let cycle = 0, had = -1; cycle < CYCLES && had !== steps.length; cycle++) {
    had = steps.length;
    for (let round = 0; round < ROUNDS; round++) {
      const swap = (await next())?.swaps[0];
      if (!swap) break;
      const hero = mine(swap.in), out = mine(swap.out), { gear } = swap, slot = s.party.indexOf(out.id);
      const given = itemsIn(new Map(s.items.map((x) => [x.id!, x])), out.eq);
      const asks = s.set?.eqAsk !== false && given.length > 0;
      steps.push(swapStep(hero, out, slot, asks ? gear : null));
      s.party = s.party.map((id, i) => (i === slot ? hero.id : id));
      if (!gear) continue;
      for (const item of given) {
        if (!asks) { dressUp(hero, item); continue; }
        const back = s.items.find((x) => x.id === hero.eq[item.s]);
        wear(s, hero, item);
        if (back) wear(s, out, back);
      }
    }
    // Uma peça pode mudar de lugar várias vezes na conta. No jogo, só o resultado final é clicado.
    const before = new Map(s.heroes.map((h) => [h.id, { ...h.eq }]));
    if (test && !cycle) for (const e of missing(s, await test(structuredClone(s)))) wear(s, mine(e.hero), own(e.item));
    for (let round = 0; !test && round < ROUNDS && wearAdvice(s, await next()); round++);
    for (const hero of s.heroes) for (const [slot, id] of Object.entries(hero.eq)) {
      if (id && before.get(hero.id)![slot] !== id) steps.push(equipStep(hero, s.items.find((x) => x.id === id)!));
    }
    for (let round = 0; round < ROUNDS; round++) {
      const a = await next();
      if (!a?.pets.length) break;
      for (const { hero: { id: who }, pet, id } of a.pets) {
        const hero = s.heroes.find((h) => h.id === who)!;
        steps.push(petStep(hero, id, pet));
        for (const h of s.heroes) if (h.pt === id) delete h.pt;
        hero.pt = id;
      }
    }
    for (const { hero, ab } of (await next())?.skills ?? []) steps.push(...skillSteps(mine(hero), ab));
  }
  return { steps, end: s };
}

export function confirmed(want: Save, now: Save): boolean {
  const team = (s: Save) => JSON.stringify(s.party.map((id) => { const h = s.heroes.find((x) => x.id === id); return h ? lookKey(h) : null; }));
  return team(want) === team(now);
}
