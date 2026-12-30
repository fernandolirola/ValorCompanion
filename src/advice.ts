import { buildOf, buildSkills, sameSkills } from "./build";
import { FORGE, SHOWN_NAME, type Build } from "./gamedata";
import { catchUp, outlook } from "./future";
import { pinned, refineOf, type Item } from "./item";
import { dungeonPower, heroPower, itemsIn, known, roleOf, stagePower, towerPower, type Hero, type Pet } from "./power";
import { REFINE, SLOT_NAME, type Role, type Slot } from "./rules";
import { spareItems, teamOf, towerGear, type Outfit, type Use } from "./team";

export type StageLog = { t: number; g: number; x: number; f?: number; c: number[]; p: number };
export type Save = {
  items: Item[]; heroes: Hero[]; party: (number | null)[]; pets?: Record<string, Pet>; gold?: number; frag?: number;
  prog?: { max: number; cur: number }; rend?: Record<string, StageLog>;
  play?: number; cd?: Record<string, number>; dung?: { lv?: Record<string, number> }; twt?: number[]; twEq?: Record<string, Record<string, number>>; set?: { eqAsk?: boolean; bld?: Record<string, string> };
  pvp?: { atk?: number[]; def?: number[] }; gbt?: number[]; presets?: ({ ids?: number[] } | null)[];
  invCap?: number; heroCap?: number; bst?: Record<string, number>;
};

export const itemName = (it: Item) => `${SHOWN_NAME[it.nm] ?? it.nm}${refineOf(it) ? ` +${refineOf(it)}` : ""}`;

export type Rate = { stage: number; perMin: number };
export type Farm = { gold: Rate | null; xp: Rate | null; now: { stage: number; gold: number; xp: number } | null; tryStage: number | null };
export type Swap = { in: Hero; out: Hero; gear: boolean; gain: number };
/** gain compara só os dois heróis, no mesmo nível e sem itens. */
export type Train = { hero: Hero; over: Hero; gain: number; level: number; hours: number | null };
export type Equip = { hero: Hero; item: Item; old: Item | null; gain: number };
export type Refine = { hero: Hero; item: Item; gain: number; frag: number; chance: number; missing: number };
export type Skills = { hero: Hero; ab: number[]; build: Build };
/** Pares de habilidades que a simulação escolheu, por herói. A build do jogo não passa por cima deles. */
export type Kept = Record<string, number[]>;
export type PetPick = { id: string; hero: Hero; pet: Pet; old: Pet | null; gain: number };
export type Modes = { tower: number; dungeons: { slot: Slot; level: number }[] };
export type Advice = {
  power: number; farm: Farm; modes: Modes; swaps: Swap[]; trains: Train[]; skills: Skills[]; outfits: Outfit[]; equips: Equip[]; pets: PetPick[]; refines: Refine[]; spare: Record<Use, Item[]>;
};

/** O jogo também só mostra o rendimento depois de 30 s de luta na fase. */
export const MIN_SECONDS = 30;
const MIN_GAIN = 0.005, STALE = 0.8, TRAINS = 3, MIN_FUTURE = 0.05, TRAIN_HOURS = 24 * 30;

const perMin = (stage: number, r: StageLog) => ({ stage, gold: r.g / (r.t / 60), xp: r.x / (r.t / 60), p: r.p });
/** O rendimento medido na fase de agora. */
export function farmNow(s: Save): Farm["now"] {
  const cur = s.prog?.cur ?? 0, r = s.rend?.[cur];
  if (cur < 0 || cur > (s.prog?.max ?? 0) || !r || !(r.t >= MIN_SECONDS)) return null;
  const { gold, xp } = perMin(cur, r);
  return { stage: cur, gold, xp };
}

export function farmAdvice(s: Save, power: number): Farm {
  const max = s.prog?.max ?? 0;
  const rows = Object.entries(s.rend ?? {}).map(([k, r]) => ({ stage: +k, r })).filter(({ stage, r }) => stage >= 0 && stage <= max && r?.t >= MIN_SECONDS)
    .map(({ stage, r }) => perMin(stage, r));
  const best = (k: "gold" | "xp"): Rate | null => {
    const top = rows.reduce<(typeof rows)[number] | null>((a, b) => (b[k] > (a?.[k] ?? 0) ? b : a), null);
    return top && { stage: top.stage, perMin: top[k] };
  };
  let tryStage: number | null = null;
  for (let i = max; i >= 0; i--) if (stagePower(i) <= power) { tryStage = i; break; }
  const seen = rows.find((r) => r.stage === tryStage), gold = best("gold"), xp = best("xp");
  if (tryStage != null && ((seen && seen.p >= power * STALE) || tryStage <= Math.max(gold?.stage ?? -1, xp?.stage ?? -1))) tryStage = null;
  return { gold, xp, now: farmNow(s), tryStage };
}

const failsOf = (it: Item, lv: number) => Math.max(0, Math.floor(it.rpf?.[lv] ?? 0));
const chanceOf = (lv: number, fails: number) => Math.min(1, FORGE.chance[lv] + FORGE.pity * fails);

/** Fragmentos em média até o próximo nível, contando as falhas e o nível que cada uma tira. */
export function refineCost(it: Item): number {
  const need: number[] = [];
  const go = (lv: number, fails: number): number => {
    const p = chanceOf(lv, fails);
    return FORGE.frag[lv] + (p < 1 ? (1 - p) * ((need[lv - 1] ?? 0) + go(lv, fails + 1)) : 0);
  };
  const to = refineOf(it);
  for (let lv = 0; lv < to; lv++) need[lv] = go(lv, 0);
  return go(to, failsOf(it, to));
}

export const TOWER_OPENS = 100;
const TOWER_LIMIT = 500;

export function modesAdvice(s: Save, power: number): Modes {
  const t = teamOf(s);
  const climbers = (s.twt?.length ? s.twt : s.party).map((id) => s.heroes.find((h) => h.id === id)).filter((h): h is Hero => !!h && known(h) && !h.ex).slice(0, 5);
  const gear = towerGear(s, climbers), climb = t ? climbers.reduce((sum, h, i) => sum + heroPower(h, itemsIn(t.byId, gear[i]), t.petOf(h)), 0) : 0;
  let tower = 0;
  if ((s.prog?.max ?? 0) >= TOWER_OPENS) while (tower < TOWER_LIMIT && towerPower(tower + 1) <= climb) tower++;
  const dungeons = (Object.keys(SLOT_NAME) as Slot[]).flatMap((slot) => {
    const level = (s.dung?.lv?.[slot] ?? 10) + 1;
    return level <= 10 && dungeonPower(level) <= power ? [{ slot, level }] : [];
  });
  return { tower, dungeons };
}

export function advise(s: Save, kept: Kept = {}): Advice | null {
  const t = teamOf(s);
  if (!t) return null;
  const { party, own, power, gearOf, petOf, outfits } = t;

  const must = (["tank", "dps", "healer"] as Role[]).filter((r) => party.some((h) => roleOf(h) === r));
  const fits = (c: Hero, out: Hero) => {
    const rest = party.filter((h) => h !== out);
    return rest.every((h) => h.a !== c.a) && must.every((r) => roleOf(c) === r || rest.some((h) => roleOf(h) === r));
  };
  const fixed = (h: Hero) => gearOf(h).some(pinned);
  const farm = farmAdvice(s, power), swaps: (Swap & { later: number })[] = [], ready: Train[] = [];
  for (const c of s.heroes) {
    if (party.includes(c) || c.ex || !known(c)) continue;
    const alone = heroPower(c, gearOf(c), petOf(c));
    for (const out of party) {
      if (!fits(c, out)) continue;
      const old = own.get(out.id)!, dressed = fixed(out) ? 0 : heroPower(c, gearOf(out), petOf(c));
      const gain = (Math.max(alone, dressed) - old) / power, later = outlook(c, out), same = roleOf(c) === roleOf(out);
      // Um herói pior no mesmo nível só ganha hoje por estar mais treinado. Trocar por ele gasta a EXP no herói errado.
      if (gain >= MIN_GAIN) { if (later >= (same ? 0 : MIN_FUTURE)) swaps.push({ in: c, out, gear: dressed > alone, gain, later }); continue; }
      const reach = same && later >= MIN_FUTURE && catchUp(c, out);
      if (!reach) continue;
      const hours = farm.now && farm.now.xp > 0 ? reach.xp / farm.now.xp / 60 : null;
      if (hours == null || hours <= TRAIN_HOURS) ready.push({ hero: c, over: out, gain: later, level: reach.level, hours });
    }
  }
  const top = <T extends { gain: number }>(l: T[]) => l.sort((a, b) => b.gain - a.gain);
  const firstSwap = swaps.sort((a, b) => b.later - a.later || b.gain - a.gain)[0], trains: Train[] = [];
  for (const x of top(ready)) {
    const clash = (a: Hero, b: Hero) => a.a === b.a || a === b;
    if (trains.length < TRAINS && x.over !== firstSwap?.out && (!firstSwap || !clash(x.hero, firstSwap.in)) && !trains.some((y) => y.over === x.over || clash(y.hero, x.hero))) trains.push(x);
  }

  const worn = new Set(outfits.flatMap((o) => o.gear)), dressed = new Set(outfits.map((o) => o.hero)), loose = new Set(t.loose.filter((it) => !worn.has(it)));
  const wear = new Map(party.map((h) => [h.id, gearOf(h)])), score = new Map(own), equips: Equip[] = [], powers = new Map(party.map((h) => [h.id, new Map<Item, number>()]));
  while (equips.length < 5) {
    let best: (Equip & { p: number }) | null = null;
    for (const hero of party) {
      if (dressed.has(hero)) continue;
      const now = wear.get(hero.id)!, seen = powers.get(hero.id)!;
      for (const item of loose) {
        const old = now.find((x) => x.s === item.s) ?? null;
        if (pinned(old)) continue;
        let p = seen.get(item);
        if (p == null) seen.set(item, p = heroPower(hero, [...now.filter((x) => x !== old), item], petOf(hero)));
        const gain = (p - score.get(hero.id)!) / power;
        if (gain >= MIN_GAIN && gain > (best?.gain ?? 0)) best = { hero, item, old, gain, p };
      }
    }
    if (!best) break;
    const { p, ...equip } = best, { hero, item, old } = equip;
    equips.push(equip); loose.delete(item); wear.set(hero.id, [...wear.get(hero.id)!.filter((x) => x !== old), item]); score.set(hero.id, p); powers.get(hero.id)!.clear();
    if (old) loose.add(old);
  }

  const inUse = new Set(t.busy.map((h) => h.pt)), taken = new Set<string>(), pets: PetPick[] = [];
  while (pets.length < 3) {
    let best: PetPick | null = null;
    for (const hero of party) if (!pets.some((x) => x.hero === hero)) for (const [id, pet] of Object.entries(s.pets ?? {})) {
      if (inUse.has(id) || taken.has(id) || !Array.isArray(pet?.ln)) continue;
      const gain = (heroPower(hero, gearOf(hero), pet) - own.get(hero.id)!) / power;
      if (gain >= MIN_GAIN && gain > (best?.gain ?? 0)) best = { hero, pet, old: petOf(hero), gain, id };
    }
    if (!best) break;
    pets.push(best); taken.add(best.id);
  }

  const refines: Refine[] = [];
  for (const hero of party) for (const item of gearOf(hero)) {
    const lv = refineOf(item);
    if (lv >= REFINE.length - 1) continue;
    const next = gearOf(hero).map((x) => (x === item ? { ...x, rf: lv + 1 } : x)), gain = (heroPower(hero, next, petOf(hero)) - own.get(hero.id)!) / power;
    if (gain >= 0.001) refines.push({ hero, item, gain, frag: Math.round(refineCost(item)), chance: chanceOf(lv, failsOf(item, lv)), missing: Math.max(0, FORGE.frag[lv] - Math.floor(s.frag ?? 0)) });
  }
  refines.sort((a, b) => b.gain / b.frag - a.gain / a.frag);
  const spare: Record<Use, Item[]> = { sell: [], fuse: [], list: [] };
  for (const [id, use] of spareItems(t, s)) spare[use].push(t.byId.get(id)!);
  // O cache de teamOf não olha as habilidades, então elas vêm do save.
  const skills = party.flatMap(({ id }) => {
    const hero = s.heroes.find((h) => h.id === id)!;
    const build = buildOf(s, hero), ab = buildSkills(build, hero);
    return build && ab && !sameSkills(kept[hero.id], hero.ab!) ? [{ hero, ab, build }] : [];
  });
  return { power, farm, modes: modesAdvice(s, power), outfits, pets, spare, swaps: firstSwap ? [firstSwap] : [], trains, skills, equips, refines: refines.slice(0, 3) };
}
