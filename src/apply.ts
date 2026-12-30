import { advise, itemName, type Kept, type Save } from "./advice";
import { PET_NAME } from "./gamedata";
import { skillSteps } from "./goto";
import type { Item } from "./item";
import { nameOf, type Hero } from "./power";

/** Os cliques de um conselho, na ordem. Cada seletor só aparece depois do clique anterior. */
export type Step = { label: string; clicks: string[] };
export type Plan = { steps: Step[]; end: Save };

const CYCLES = 5, ROUNDS = 12;
const pause = () => new Promise<void>((r) => setTimeout(r));

function wear(s: Save, hero: Hero, item: Item) {
  const it = item as Item & { eq?: number }, from = s.heroes.find((h) => h.id === it.eq), old = s.items.find((x) => x.id === hero.eq[it.s]) as typeof it | undefined;
  if (from) delete from.eq[it.s];
  if (old) old.eq = 0;
  it.eq = hero.id; hero.eq[it.s] = it.id!;
}

const equip = (hero: Hero, item: Item): Step => ({ label: `${itemName(item)} em ${nameOf(hero)}`, clicks: [
  `#partyBar [data-act="hero"][data-id="${hero.id}"]`,
  `#modal [data-act="slot"][data-id="${hero.id}"][data-slot="${item.s}"]`,
  `#modal [data-act="equipTo"][data-id="${item.id}"][data-h="${hero.id}"]:not([disabled])`,
] });

/** Refaz os conselhos numa cópia depois de cada mudança, porque o save do jogo demora a chegar ao disco. */
export async function planAdvice(save: Save, kept: Kept = {}): Promise<Plan> {
  const s = structuredClone(save);
  const steps: Step[] = [];
  // O conselho pode vir do cache de teamOf, com os objetos do save lido. Só os da cópia podem mudar.
  const next = async () => { await pause(); return advise(structuredClone(s), kept); };
  const mine = (h: Hero) => s.heroes.find((x) => x.id === h.id)!, own = (it: Item) => s.items.find((x) => x.id === it.id)!;
  const dressUp = (h: Hero, it: Item) => { const hero = mine(h), item = own(it); steps.push(equip(hero, item)); wear(s, hero, item); };

  // Item novo pode abrir outra troca de herói, então repete até um ciclo não mudar nada.
  for (let cycle = 0, had = -1; cycle < CYCLES && had !== steps.length; cycle++) {
    had = steps.length;
    for (let round = 0; round < ROUNDS; round++) {
      const swap = (await next())?.swaps[0];
      if (!swap) break;
      const hero = mine(swap.in), out = mine(swap.out), { gear } = swap, slot = s.party.indexOf(out.id);
      const given = Object.values(out.eq).map((id) => s.items.find((x) => x.id === id)).filter((x): x is Item => !!x);
      const asks = s.set?.eqAsk !== false && given.length > 0;
      const step: Step = { label: `${nameOf(hero)} no lugar de ${nameOf(out)}`, clicks: [`#partyBar [data-act="pcSwap"][data-slot="${slot}"]`, `#modal [data-act="pcSwapDo"][data-id="${hero.id}"][data-slot="${slot}"]`] };
      if (asks) step.clicks.push(gear ? `#modal [data-act="eqPass"][data-in="${hero.id}"][data-out="${out.id}"]` : `#modal [data-act="eqPassNo"][data-in="${hero.id}"]`);
      steps.push(step);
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
    const before = new Map(s.heroes.map((h) => [h.id, { ...h.eq }])), put = (h: Hero, it: Item) => wear(s, mine(h), own(it));
    for (let round = 0; round < ROUNDS; round++) {
      const a = await next();
      if (!a || !(a.outfits.length + a.equips.length)) break;
      for (const o of a.outfits) for (const item of o.swaps) put(o.hero, item);
      for (const e of a.equips) put(e.hero, e.item);
    }
    for (const hero of s.heroes) for (const [slot, id] of Object.entries(hero.eq)) {
      if (id && before.get(hero.id)![slot] !== id) steps.push(equip(hero, s.items.find((x) => x.id === id)!));
    }
    for (let round = 0; round < ROUNDS; round++) {
      const a = await next();
      if (!a?.pets.length) break;
      for (const { hero: { id: who }, pet, id } of a.pets) {
        const hero = s.heroes.find((h) => h.id === who)!;
        steps.push({ label: `Pet ${PET_NAME[pet.sp] ?? ""} em ${nameOf(hero)}`.replace("  ", " "), clicks: [`#partyBar [data-act="ptHero"][data-h="${hero.id}"]`, `#modal [data-act="ptEq"][data-id="${id}"][data-h="${hero.id}"]`] });
        for (const h of s.heroes) if (h.pt === id) delete h.pt;
        hero.pt = id;
      }
    }
    for (const { hero, ab } of (await next())?.skills ?? []) steps.push(...skillSteps(mine(hero), ab));
  }
  return { steps, end: s };
}

export function confirmed(want: Save, now: Save): boolean {
  const look = (s: Save) => JSON.stringify(s.party.map((id) => {
    const h = s.heroes.find((x) => x.id === id);
    return h ? [h.id, h.pt ?? "", h.ab ?? "", Object.entries(h.eq ?? {}).filter(([, v]) => v).sort(([a], [b]) => (a < b ? -1 : 1))] : null;
  }));
  return look(want) === look(now);
}
