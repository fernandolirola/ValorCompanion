import { advise, type Advice, type Equip, type Save } from "./advice";
import type { Item } from "./item";
import type { Hero } from "./power";

/** O resultado do teste de itens em batalha. gear vazio: nada venceu os itens de agora. upTo é o maior número de item que existia. */
export type Tested = { party: number[]; upTo: number; gain: number; gear: Record<string, Record<string, number>> };
/** waiting: trocas que parecem boas pela conta do Poder e ainda não foram testadas. */
export type Fought = { advice: Advice; waiting: number; gain: number };
type Worn = Item & { eq?: number; pn?: number };

const partyOf = (s: Save) => s.party.filter((id): id is number => id != null).sort((a, b) => a - b);
export const lastItem = (s: Save) => s.items.reduce((n, it) => Math.max(n, it.id ?? 0), 0);

export function wear(s: Save, hero: Hero, item: Item) {
  const it = item as Worn, from = s.heroes.find((h) => h.id === it.eq), old = s.items.find((x) => x.id === hero.eq[it.s]) as Worn | undefined;
  if (from) delete from.eq[it.s];
  if (old) old.eq = 0;
  it.eq = hero.id; hero.eq[it.s] = it.id!;
}

/** Os itens de cada titular depois de seguir a conta do Poder até o fim. */
export function byPower(save: Save, rounds = 8): Record<string, Record<string, number>> {
  const s = structuredClone(save), put = (h: Hero, it: Item) => wear(s, s.heroes.find((x) => x.id === h.id)!, s.items.find((x) => x.id === it.id)!);
  for (let i = 0; i < rounds; i++) {
    const a = advise(structuredClone(s));
    if (!a || !(a.outfits.length + a.equips.length)) break;
    for (const o of a.outfits) for (const it of o.swaps) put(o.hero, it);
    for (const e of a.equips) put(e.hero, e.item);
  }
  return Object.fromEntries(partyOf(s).map((id) => [id, { ...s.heroes.find((h) => h.id === id)!.eq }]));
}

const covers = (t: Tested | null | undefined, s: Save): t is Tested => !!t && JSON.stringify(t.party) === JSON.stringify(partyOf(s));

/** As trocas que o teste aprovou e que ainda faltam. */
export function missing(s: Save, t: Tested | null | undefined): Equip[] {
  if (!covers(t, s)) return [];
  return Object.entries(t.gear).flatMap(([id, eq]) => {
    const hero = s.heroes.find((h) => h.id === +id);
    return !hero ? [] : Object.entries(eq).flatMap(([slot, want]) => {
      const item = s.items.find((x) => x.id === want), old = s.items.find((x) => x.id === hero.eq[slot]) ?? null;
      return !item || hero.eq[slot] === want || (old as Worn | null)?.pn ? [] : [{ hero, item, old, gain: 0 }];
    });
  });
}

/** Tira do conselho os itens que só parecem melhores e põe os que venceram em batalha. */
export function fought(a: Advice, s: Save, t: Tested | null | undefined): Fought {
  const guess = [...a.outfits.flatMap((o) => o.swaps), ...a.equips.map((e) => e.item)], known = covers(t, s), equips = missing(s, t);
  const waiting = equips.length ? 0 : guess.filter((it) => !known || (it.id ?? 0) > t.upTo).length;
  return { advice: { ...a, outfits: [], equips }, waiting, gain: equips.length ? t!.gain : 0 };
}
