import {
  AGENTS, HERO_MULT, HERO_XP, PET_BASE, PET_LINE, PET_MOD, PET_ROLE_K, PET_ROLE_SPECIES, PET_SCALE, PET_SHINY_K, PET_TEAM, POWER_WEIGHTS, ROLE_BASE, SETS, SET_FLAT, SET_SCALE, TIER_HOURS,
  DIFFS, DUNGEON_STAGE,
} from "./gamedata";
import { clamp01, refineOf, type Item } from "./item";
import { EXTRA_AT, REFINE, ROLE_STATS, STATS, type Role } from "./rules";

export type Pet = { sp: string; r: number; ln: string[]; br?: number };
export type Hero = { id: number; a: number; r: number; b: number[]; lv: number; eq: Record<string, number>; pt?: string; ab?: number[]; xp?: number; br?: number; ex?: unknown; c?: { o?: string } };
type Bag = Record<string, number>;

const GROWTH = 1.025, LIN = 0.01;
const SUPPORT: Role[] = ["healer", "buffer", "debuffer"];
/** Teto suave do jogo: cresce como a, sem passar de b. */
const soft = (a: number, b: number) => (a ** -4 + b ** -4) ** -0.25;

function parts(role: Role, mult: number, raw: Bag, lv: number, m: Bag): Bag {
  const base = ROLE_BASE[role], support = SUPPORT.includes(role), g = GROWTH ** (lv - 1);
  const lin = ((1 + 0.001 * (lv - 1)) * (1 + LIN * 94)) / (1 + 0.001 * 94);
  const sup = raw.sup * g, atk = support ? (raw.atk * g + 0.5 * sup) / 1.5 : raw.atk * g, crit = raw.crit * lin, def = raw.def * lin;
  const plain = 80 + 2.4 * raw.def, extraHp = raw.hp ? 3 * raw.hp : 0;
  const maxHp = (plain + extraHp) * g * mult * base.hp * (1 + (m.petHp || 0));
  const hit = atk * mult * (1 + (m.petDmg || 0)) * base.dmg, titan = m.setTitan ? maxHp * m.setTitan : 0;
  const interval = base.int / soft(1 + (raw.as * lin) / 120, base.int / 0.22);
  const critC = soft(crit / (crit + 180), 1.5), critD = 1.5 + soft(crit / 400, 5) + (m.critDmg || 0);
  const dr = soft(def / (def + 250), 0.55), dodge = Math.min(0.6, m.dodge || 0);
  let dps = ((hit + titan) / interval) * (1 + critC * (critD - 1)), hp = maxHp;
  const plainDps = dps, supP = sup * mult, supF = soft(1 + (raw.sup * lin) / 170, 5);
  if (titan) dps *= (hit + 0.3 * titan) / (hit + titan);
  if (extraHp) hp *= (plain + 0.3 * extraHp) / (plain + extraHp);
  const abil = 0.6 + (0.4 * (1 + (m.abilPow || 0))) / Math.max(0.5, 1 - (m.cdr || 0));
  return {
    dps: Math.max(1e-9, dps * abil * (1 + ((m.bossDmg || 0) + 0.5 * (m.debDmg || 0)) * 0.5)),
    ehp: Math.max(1e-9, (hp / (1 - dr) / (1 - Math.min(0.75, dodge))) * (1 + Math.min(0.6, m.dmgRed || 0))),
    cura: Math.max(1e-9, supP * (1 + (m.abilPow || 0)) * (1 + (m.healPow || 0) * 0.5 + (m.shieldPow || 0) * 0.5)),
    forca: Math.max(1e-9, supF * (1 + (m.buffDur || 0) * 0.5) * (1 + ((role === "buffer" ? m.bufPow : role === "debuffer" ? m.debPow : 0) || 0))),
    scale: plainDps * 2 + maxHp * 0.2 + (support ? supP * 1.5 : 0),
  };
}

const FLAT: Bag = { atk: 100, def: 100, sup: 100, as: 100, ms: 100, crit: 100, hp: 0 };
const refs = new Map<string, Bag>();

function power(role: Role, mult: number, raw: Bag, lv: number, m: Bag): number {
  const key = `${role}|${mult}|${lv}`;
  let ref = refs.get(key);
  if (!ref) {
    if (refs.size > 20000) refs.clear();
    refs.set(key, ref = parts(role, mult, FLAT, lv, {}));
  }
  const now = parts(role, mult, raw, lv, m), w = POWER_WEIGHTS[role];
  let p = 0, c = 0;
  for (const k in w) { p += w[k] * Math.log(now[k] / ref[k]); c += w[k]; }
  return ref.scale * Math.exp(p / c);
}

const FAMILY = new Map(Object.entries(SETS).flatMap(([k, s]) => s.items.map((n) => [n, k] as const)));
/** Efeitos que entram no Poder. Ouro, EXP, golpes extras e roubo de vida, por exemplo, ficam de fora. */
const COUNTED = ["critDmg", "dodge", "bossDmg", "debDmg", "abilPow", "cdr", "dmgRed", "healPow", "shieldPow", "buffDur"];
export const hasUncounted = (it: Item) => [...Object.keys(it.md ?? {}), ...(it.idl ?? []).map((e) => e.k)].some((k) => !COUNTED.includes(k));
export const familyOf = (it: Item) => FAMILY.get(it.nm) ?? null;

function addSets(gear: Item[], raw: Bag, m: Bag) {
  const got: Record<string, number[]> = {};
  for (const it of gear) { const k = FAMILY.get(it.nm); if (k) (got[k] ??= []).push(it.r); }
  for (const k in got) {
    const rar = got[k].sort((a, b) => b - a), n = [6, 4, 2].find((t) => rar.length >= t && SETS[k].t[t]);
    if (!n) continue;
    const avg = rar.slice(0, n).reduce((a, b) => a + b, 0) / n, lo = Math.floor(avg), top = SET_SCALE.length - 1;
    const scale = lo >= top ? SET_SCALE[top] : Math.round((SET_SCALE[lo] + (SET_SCALE[lo + 1] - SET_SCALE[lo]) * (avg - lo)) * 1000) / 1000;
    const t = SETS[k].t[n];
    for (const [s, v] of Object.entries(t.st ?? {})) raw[s] += Math.round(v * scale);
    for (const [e, v] of Object.entries({ ...t.md, ...t.fx })) m[e] = (m[e] || 0) + (SET_FLAT.includes(e) ? v : Math.round(v * scale * 1000) / 1000);
  }
}

const petValue = (pet: Pet, k: string) => Math.round((PET_BASE[k] || 0) * PET_SCALE[pet.r] * (PET_ROLE_SPECIES.includes(pet.sp) ? PET_ROLE_K : 1) * (pet.br && !PET_TEAM.includes(k) ? PET_SHINY_K : 1) * 1e4) / 1e4;
/** As linhas como o jogo escreve. */
export const petLines = (pet: Pet) => pet.ln.map((k) => `${PET_LINE[k] ?? k} +${String(Math.round(petValue(pet, k) * 1e4) / 100).replace(".", ",")}%`);

function addPet(pet: Pet, m: Bag) {
  for (const k of pet.ln) {
    if (PET_TEAM.includes(k)) continue;
    const v = petValue(pet, k);
    m[PET_MOD[k] ?? k] = (m[PET_MOD[k] ?? k] || 0) + v;
  }
}

export const known = (h: Hero) => !!AGENTS[h.a] && !!HERO_MULT[h.r] && Array.isArray(h.b) && h.b.length === STATS.length;
export const roleOf = (h: Hero): Role => AGENTS[h.a][1];
export const nameOf = (h: Hero) => AGENTS[h.a][0];

export const itemsIn = (byId: Map<number, Item>, eq: Record<string, number> = {}) => Object.values(eq).map((id) => byId.get(id)).filter((it): it is Item => !!it);
export const petIn = (s: { pets?: Record<string, Pet> }, h: Hero) => (h.pt ? s.pets?.[h.pt] ?? null : null);

/** O Poder que o jogo mostra na ficha do herói. */
export function heroPower(h: Hero, gear: Item[], pet?: Pet | null): number {
  const raw: Bag = { hp: 0 }, m: Bag = {};
  STATS.forEach((k, i) => { raw[k] = h.b[i]; });
  for (const it of gear) {
    const bon = REFINE[refineOf(it)];
    for (const k in it.st ?? {}) raw[k] = (raw[k] || 0) + Math.round(it.st![k] * (1 + bon));
    for (const k in it.md ?? {}) m[k] = (m[k] || 0) + it.md![k] * (k === "extraHits" ? 1 : 1 + bon / 2);
    for (const e of it.idl ?? []) m[e.k] = (m[e.k] || 0) + e.v * (1 + bon / 2);
    if (it.x && refineOf(it) >= EXTRA_AT) it.x.t === "st" ? (raw[it.x.k] += it.x.v) : (m[it.x.k] = (m[it.x.k] || 0) + it.x.v);
  }
  addSets(gear, raw, m);
  if (pet) addPet(pet, m);
  m.cdr = Math.min(0.5, m.cdr || 0);
  return power(roleOf(h), HERO_MULT[h.r], raw, h.lv, m);
}

type Curve = [number, number][];
const at = (c: Curve, x: number) => {
  for (let i = 0; i < c.length - 1; i++) if (x <= c[i + 1][0]) return c[i][1] + (c[i + 1][1] - c[i][1]) * clamp01((x - c[i][0]) / (c[i + 1][0] - c[i][0]));
  return c[c.length - 1][1];
};
const BASE: Curve = [[0, 30], [30, 34], [100, 42], [199, 50], [399, 56], [599, 62], [799, 68], [999, 74]];
const GEAR: Curve = [[0, 0], [30, 3], [100, 10], [199, 18], [399, 28], [599, 38], [799, 48], [999, 58]];
const RARITY: Curve = [[0, 1], [30, 1.1], [100, 1.3], [199, 1.55], [399, 1.75], [599, 1.95], [799, 2.25], [999, 2.6]];
const ABILITY: Curve = [[1, 0.55], [1.2, 0.6], [1.4, 0.65], [1.6, 0.7], [1.8, 0.76], [2, 0.83], [3, 1]];
const GENERAL: Curve = [[169, 1.41], [269, 1.41], [369, 1.25], [489, 1.12], [609, 1.02], [689, 0.88], [769, 0.87], [889, 0.84], [999, 0.84]];
const WALL = [2, 1.4, 1.4, 1.3], ENDLESS = 1000, ENDLESS_G = 1.0295;

/** Minutos de jogo que o ritmo previsto pelo jogo leva até a fase. */
const stageTime = (s: number) => {
  const tier = Math.floor(s / 200), n = (s % 200) / 200, from = tier ? TIER_HOURS[tier - 1] : 0;
  return (from + (TIER_HOURS[tier] - from) * (0.3 * n + 0.7 * n ** 1.5)) * 60;
};
const PACE = Math.log(449 / 69) / Math.log((TIER_HOURS[4] * 60) / (TIER_HOURS[0] * 60));
const levelAt = (time: number) => 1 + (69 / (TIER_HOURS[0] * 60) ** PACE) * time ** PACE + 6 * (1 - Math.exp(-time / 8));

const XP = { perMin: 25, base: 2, slope: 0.06, extra: 1.35, growth: 1.04 };
let levels: number[] = [];
/** EXP total de cada nível, montada como o jogo monta a dele. */
function levelTable(): number[] {
  if (levels.length) return levels;
  const time = Array.from({ length: ENDLESS + 1 }, (_, s) => stageTime(s)), got = [0];
  for (let s = 0; s < ENDLESS; s++) got.push(got[s] + XP.perMin * XP.base * (1 + s * XP.slope) * XP.extra * (time[s + 1] - time[s]));
  const table = [0, 0], top = Math.floor(levelAt(time[ENDLESS]));
  for (let lv = 2, i = 0; lv <= top; lv++) {
    let lo = 0, hi = time[ENDLESS] * 1.0001;
    for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; levelAt(mid) < lv ? lo = mid : hi = mid; }
    while (i < ENDLESS - 1 && time[i + 1] <= hi) i++;
    table[lv] = got[i] + clamp01((hi - time[i]) / (time[i + 1] - time[i])) * (got[i + 1] - got[i]);
  }
  return levels = table;
}

/** EXP que o herói precisa para sair deste nível. */
export function levelXp(lv: number, r: number): number {
  const t = levelTable(), top = t.length - 1;
  return Math.ceil((lv + 1 <= top ? Math.max(10, t[lv + 1] - t[lv]) : (t[top] - t[top - 1]) * XP.growth ** (lv + 1 - top)) * HERO_XP[r]);
}

const paces = new Map<number, number>();
function refPower(s: number): number {
  const done = paces.get(s);
  if (done != null) return done;
  const lv = levelAt(stageTime(s));
  const v = at(BASE, s) + at(GEAR, s), mult = at(RARITY, s), raw: Bag = { atk: v, def: v, as: v, ms: v, crit: v, sup: v, hp: 0 };
  const sum = (["tank", "dps", "dps", "healer", "buffer"] as Role[]).reduce((a, r) => a + power(r, mult, raw, lv, {}), 0);
  const p = sum * (0.5 + 0.5 * Math.min(1, s / 30)) * 2.4 * 0.65 * (0.5 + 0.5 * at(ABILITY, mult));
  paces.set(s, p);
  return p;
}

const refAny = (s: number) => (s >= ENDLESS ? refPower(ENDLESS - 1) * 3 * ENDLESS_G ** (s - ENDLESS) : refPower(s));

/** O poder recomendado que o jogo mostra no mapa. */
export function stagePower(s: number): number {
  const base = refAny(s);
  const c = Math.min(ENDLESS - 1, s), tier = Math.floor(c / 200);
  let wall = 1;
  for (let i = 0; i < Math.min(tier, WALL.length); i++) wall *= WALL[i];
  if (tier < WALL.length && c % 200 >= 180) wall *= WALL[tier] ** (((c % 200) - 179) / 20);
  return base * at(GENERAL, c) * wall;
}

const TOWER = { start: 120, step: 10, hp: 1.25, guard: 1.4 };
export const LAST_STAGE = 1999;

/** O poder recomendado do andar da Torre. */
export function towerPower(floor: number): number {
  const a = TOWER.start + TOWER.step * (floor - 1), s = Math.min(LAST_STAGE, a);
  const hp = Math.round(TOWER.hp * (floor % 10 === 0 ? TOWER.guard : 1) * ENDLESS_G ** (a - s) * 1e4) / 1e4;
  return Math.round((refAny(s) * hp) / TOWER.hp);
}

/** O poder recomendado do nível de masmorra, de 1 a 10. */
export const dungeonPower = (level: number) => refPower(DUNGEON_STAGE[level - 1]) * at(GENERAL, DUNGEON_STAGE[level - 1]);

export const stageName = (s: number) => `${DIFFS[Math.floor(s / 200)] ?? "?"} · M${Math.floor((s % 200) / 10) + 1}-F${(s % 10) + 1}`;

const HERO_CAP = [60, 70, 80, 90, 100, 100, 100, 120, 150], BRIGHT = 1.25;
/** Potencial do jogo: atributos sobre o máximo da raridade, com o peso da função. Herói brilhante passa de 100. */
export function potential(hero: Hero): number {
  const w = ROLE_STATS[roleOf(hero)], top = hero.br === 1 ? BRIGHT : 1;
  const all = STATS.reduce((n, k) => n + w[k], 0);
  return Math.round((100 * STATS.reduce((n, k, i) => n + w[k] * Math.min(top, hero.b[i] / HERO_CAP[hero.r]), 0)) / all);
}
