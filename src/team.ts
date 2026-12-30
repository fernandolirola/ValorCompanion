import type { Save } from "./advice";
import { refineOf, type Item } from "./item";
import { familyOf, hasUncounted, heroPower, known, type Hero, type Pet } from "./power";
import { SLOTS } from "./rules";

export type Outfit = { hero: Hero; family: string; gear: Item[]; swaps: Item[]; gain: number };
export type Team = {
  power: number; party: Hero[]; busy: Hero[]; byId: Map<number, Item>; loose: Item[]; own: Map<number, number>;
  gearOf: (h: Hero) => Item[]; petOf: (h: Hero) => Pet | null;
  /** Termina a conta na hora, se ainda não acabou. */
  outfits: Outfit[]; settled: () => boolean; work: () => void;
};
const MIN_OUTFIT = 0.005, PAIRS = 5;
const pinned = (it?: Item | null) => !!(it as { pn?: number } | null | undefined)?.pn;

function busyIds(s: Save): Set<number> {
  const x = s as Save & { pvp?: { atk?: number[]; def?: number[] }; gbt?: number[]; presets?: ({ ids?: number[] } | null)[] };
  const lists = [s.party, x.pvp?.atk, x.pvp?.def, x.gbt, s.twt, ...(Array.isArray(x.presets) ? x.presets.map((p) => p?.ids) : [])];
  return new Set(lists.flatMap((l) => (Array.isArray(l) ? l.filter((id): id is number => id != null) : [])));
}

/** Melhor equipamento do herói com as peças dadas, testando também conjuntos inteiros. */
export function dress(hero: Hero, now: Item[], loose: Item[], pet: Pet | null): { plain: number; best: Item[]; p: number; used: Item[] } {
  type Gear = Map<string, Item>;
  const start: Gear = new Map(now.map((it) => [it.s, it])), value = (g: Gear) => heroPower(hero, [...g.values()], pet);
  const picks = new Map<string, Item[]>(), family = new Map<string, Map<string, Item>>();
  for (const s of SLOTS) {
    const mine = start.get(s);
    if (pinned(mine)) { picks.set(s, [mine!]); continue; }
    const ranked = [...(mine ? [mine] : []), ...loose.filter((it) => it.s === s)].map((it) => ({ it, p: value(new Map(start).set(s, it)) })).sort((a, b) => b.p - a.p);
    const keep = new Set(ranked.slice(0, 3).map((x) => x.it));
    for (const { it } of ranked) {
      const k = familyOf(it);
      if (!k || family.get(k)?.has(s)) continue;
      if (!family.has(k)) family.set(k, new Map());
      family.get(k)!.set(s, it); keep.add(it);
    }
    picks.set(s, [...keep]);
  }
  const climb = (from: Gear): { g: Gear; p: number } => {
    let g = from, p = value(g);
    for (let round = 0, moved = true; moved && round < 4; round++) {
      moved = false;
      for (const s of SLOTS) for (const it of picks.get(s)!) {
        if (g.get(s) === it) continue;
        const next = new Map(g).set(s, it), v = value(next);
        if (v > p) { g = next; p = v; moved = true; }
      }
    }
    return { g, p };
  };
  const plain = climb(start);
  let top = plain;
  for (const parts of family.values()) if (parts.size > 1) { const t = climb(new Map([...start, ...parts])); if (t.p > top.p) top = t; }
  // Duas peças de uma vez, para achar o bônus de 2 que nenhuma peça sozinha dá.
  for (let round = 0, moved = true; moved && round < 2; round++) {
    moved = false;
    const pairs = (a: Item, b: Item) => {
      if (top.g.get(a.s) === a || top.g.get(b.s) === b) return;
      const g = new Map(top.g).set(a.s, a).set(b.s, b), v = value(g);
      if (v > top.p * (1 + 1e-9)) { top = { g, p: v }; moved = true; }
    };
    for (let i = 0; i < SLOTS.length; i++) for (let j = i + 1; j < SLOTS.length; j++) {
      const x = picks.get(SLOTS[i])!, y = picks.get(SLOTS[j])!;
      for (const a of x.slice(0, PAIRS)) for (const b of y.slice(0, PAIRS)) pairs(a, b);
      for (const parts of family.values()) { const a = parts.get(SLOTS[i]), b = parts.get(SLOTS[j]); if (a && b) pairs(a, b); }
    }
  }
  return { plain: plain.p, best: [...top.g.values()], p: top.p, used: [...plain.g.values(), ...top.g.values()] };
}

type Base = Omit<Team, "outfits" | "settled" | "work">;

/** Para depois de cada herói, para o navegador poder desenhar no meio da conta. */
function* findOutfits(t: Base): Generator<void, Outfit[]> {
  const out: Outfit[] = [], tried = new Map<Hero, ReturnType<typeof dress>>();
  let loose = t.loose;
  while (out.length < 2) {
    let top: (Outfit & { edge: number }) | null = null;
    for (const hero of t.party) {
      if (out.some((o) => o.hero === hero)) continue;
      const now = t.gearOf(hero);
      let d = tried.get(hero);
      if (!d) { tried.set(hero, d = dress(hero, now, loose, t.petOf(hero))); yield; }
      const edge = (d.p - d.plain) / t.power;
      if (edge < MIN_OUTFIT || edge <= (top?.edge ?? 0)) continue;
      const count: Record<string, number> = {};
      for (const it of d.best) { const k = familyOf(it); if (k) count[k] = (count[k] ?? 0) + 1; }
      const family = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
      if (!family || count[family] < 2) continue;
      const gear = d.best;
      top = { hero, family, gear, swaps: gear.filter((it) => !now.includes(it)), gain: (d.p - t.own.get(hero.id)!) / t.power, edge };
    }
    if (!top) break;
    const { edge: _, ...o } = top;
    out.push(o);
    loose = loose.filter((it) => !o.gear.includes(it));
    for (const [h, d] of tried) if (d.used.some((it) => o.gear.includes(it))) tried.delete(h);
  }
  return out;
}

let key = "", last: Team | null = null, of: Save | null = null;

/** A equipe do mapa e os itens livres. Só refaz a conta quando heróis, itens ou pets mudam. */
export function teamOf(s: Save): Team | null {
  if (s === of) return last;
  const heroes = new Map(s.heroes.map((h) => [h.id, h])), ids = busyIds(s);
  const busy = [...ids].map((id) => heroes.get(id)).filter((h): h is Hero => !!h && known(h));
  const k = JSON.stringify([s.party, busy.map((h) => [h.id, h.a, h.r, h.b, h.lv, h.eq, h.pt]), s.items, s.pets, s.twEq]);
  of = s;
  if (k === key) return last;
  key = k; last = null;
  const party = s.party.map((id) => heroes.get(id!)).filter((h): h is Hero => !!h);
  if (!party.length || !party.every(known)) return null;
  const byId = new Map(s.items.map((it) => [it.id!, it]));
  const gearOf = (h: Hero) => Object.values(h.eq ?? {}).map((id) => byId.get(id)).filter((it): it is Item => !!it);
  const petOf = (h: Hero) => (h.pt ? s.pets?.[h.pt] ?? null : null);
  const own = new Map(party.map((h) => [h.id, heroPower(h, gearOf(h), petOf(h))]));
  const base = { power: [...own.values()].reduce((a, b) => a + b, 0), party, busy, byId, loose: s.items.filter((it) => !(it as { eq?: number }).eq), own, gearOf, petOf };
  const steps = findOutfits(base);
  let outfits: Outfit[] | null = null;
  const work = () => { if (!outfits) { const r = steps.next(); if (r.done) outfits = r.value; } };
  return last = { ...base, work, settled: () => !!outfits, get outfits() { while (!outfits) work(); return outfits; } };
}

export type Gain = { hero: Hero; gain: number };

/** Quanto o Poder da equipe sobe (ou desce) com o item neste herói. */
export function gainFor(t: Team, it: Item, hero: Hero): number | null {
  const now = t.gearOf(hero), old = now.find((x) => x.s === it.s);
  if (pinned(old) || !t.own.has(hero.id)) return null;
  return (heroPower(hero, [...now.filter((x) => x !== old), it], t.petOf(hero)) - t.own.get(hero.id)!) / t.power;
}

export function bestGain(t: Team, it: Item): Gain | null {
  let top: Gain | null = null;
  for (const hero of t.party) {
    const gain = gainFor(t, it, hero);
    if (gain != null && gain >= 0.001 && gain > (top?.gain ?? 0)) top = { hero, gain };
  }
  return top;
}

export type Use = "sell" | "fuse" | "list";
export const EXCLUSIVE = ["hidra", "infinito", "travessia"], FUSE_TOP = 5, FUSE_SIZE = 4;
const uses = new WeakMap<Team, Map<number, Use>>();

/** Itens soltos que não melhoram nenhum herói das suas equipes, nem com o mesmo refino do item atual. Quem tem efeito fora do Poder não entra. */
export function spareItems(t: Team, s: Save, quality: (it: Item) => number | null): Map<number, Use> {
  const done = uses.get(t);
  if (done) return done;
  const kept = new Set<number>([...Object.values(s.twEq ?? {}).flatMap((e) => Object.values(e ?? {})), ...t.outfits.flatMap((o) => o.gear.map((it) => it.id!))]);
  const free = t.loose.filter((it) => {
    const x = it as Item & { lk?: number; vs?: string };
    return !x.lk && !x.vs && !refineOf(it) && !hasUncounted(it) && !kept.has(it.id!) && !EXCLUSIVE.includes(familyOf(it) ?? "");
  });
  const spare = new Set(free);
  for (const hero of t.busy) {
    const now = t.gearOf(hero), pet = t.petOf(hero);
    for (const slot of SLOTS) {
      const old = now.find((x) => x.s === slot), rest = now.filter((x) => x !== old), rf = old ? refineOf(old) : 0;
      let top = old ? heroPower(hero, now, pet) : -1, best: Item | null = null;
      for (const it of t.loose) if (it.s === slot) {
        const p = heroPower(hero, [...rest, { ...it, rf: Math.max(rf, refineOf(it)) }], pet);
        if (old) { if (p > top) spare.delete(it); } else if (p > top) { top = p; best = it; }
      }
      if (best) spare.delete(best);
    }
  }
  const out = new Map<number, Use>(), left: Item[][] = [];
  for (const it of spare) it.r > FUSE_TOP || (it.r >= 4 && (quality(it) ?? 0) >= 80) ? out.set(it.id!, "list") : (left[it.r] ??= []).push(it);
  left.forEach((l, r) => { const use = l.length >= FUSE_SIZE ? "fuse" : r < 4 ? "sell" : null; if (use) for (const it of l) out.set(it.id!, use); });
  uses.set(t, out);
  return out;
}
