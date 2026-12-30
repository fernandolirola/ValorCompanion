import type { Save } from "../advice";
import { outlook } from "../future";
import type { Item } from "../item";
import { heroPower, known, type Hero } from "../power";
import { SLOTS } from "../rules";

export type Unit = { id: number; eq: Record<string, number>; ab: number[] };
export type Squad = Unit[];
/** hp é a vida que sobra no chefe, de 0 a 1. */
export type Fight = { win: number; hp?: number };
export type CampFight = Fight & { sec: number; gold: number; xp: number };
export type Engine = {
  /** force multiplica o ataque, a vida e o suporte da equipe. */
  camp(q: Squad, seed: number, stage: number, force?: number): CampFight;
  tower(q: Squad, seed: number, floor: number): Fight;
  dungeon(q: Squad, seed: number, di: number, level: number): Fight;
  cross(q: Runner[], seed: number): Fight[];
  abilities(id: number): number;
};
/** Herói da Travessia: o jogo usa o nome dele, a melhor raridade sua, um kit e duas habilidades. */
export type Runner = { id: string; r: number; kit: string; ab: number[] };
export type Tick = (part: number) => Promise<void>;
export type Rate = { stage: number; gold: number; xp: number };
export type Farmed = { limit: number; now: Rate | null; gold: Rate | null; xp: Rate | null };
export type Best = { squad: Squad; from: number; to: number; better: boolean };

const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / (l.length || 1);
/** Sementes de escolha e de conferência nunca se misturam: quem escolhe pelo maior valor sempre superestima. */
const PICK = 1000, CHECK = 900000;
const seeds = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i * 101);

/** O ponto em que a equipe para de vencer. Sobe dobrando o passo e fecha pela metade. */
export function edge(fight: (at: number) => Fight, near: number, top: number, first = 0): number {
  const seen = new Map<number, Fight>(), go = (at: number) => { let f = seen.get(at); if (!f) seen.set(at, f = fight(at)); return f; };
  let lo = first - 1, hi = top + 1, step = 1, at = Math.max(first, Math.min(top, near));
  if (go(at).win) { lo = at; while (hi > top && lo < top) { at = Math.min(top, lo + step); step *= 2; if (go(at).win) lo = at; else hi = at; } }
  else { hi = at; while (lo < first && hi > first) { at = Math.max(first, hi - step); step *= 2; if (go(at).win) lo = at; else hi = at; } }
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (go(mid).win) lo = mid; else hi = mid; }
  const last = hi <= top ? seen.get(hi)?.hp : undefined;
  return lo + (last == null ? 0 : 1 - last);
}

/** No mapa e na Torre, o fim de cada bloco é mais difícil que o começo do seguinte. A equipe para no primeiro fim que não vence. */
export function walled(fight: (at: number) => Fight, near: number, size: number, top: number, first = 0): number {
  const seen = new Map<number, Fight>(), go = (at: number) => { let f = seen.get(at); if (!f) seen.set(at, f = fight(at)); return f; };
  let lo = first + Math.floor((Math.max(first, near) - first) / size) * size;
  while (lo + size - 1 < top && go(lo + size - 1).win) lo += size;
  return edge(go, Math.max(lo, near), Math.min(top, lo + size - 1), first);
}
const campEdge = (e: Engine, q: Squad, seed: number, near: number) => walled((s) => e.camp(q, seed, s), Math.min(1999, near), 200, 1999);

export type Mode = { value(q: Squad, seed: number, near: number): number; start: number; least: number };

const NOTCH = 0.02, REACH = 200;
/** Quanto a equipe pode perder de força e ainda vencer a fase, em logaritmo. Contar fases empataria todas as versões que param na mesma barreira. */
export const campMode = (e: Engine, stage: number): Mode => ({ start: 0, least: 0.02, value: (q, seed, from) => -NOTCH * (REACH - edge((n) => e.camp(q, seed, stage, Math.exp((REACH - n) * NOTCH)), Math.round(REACH + from / NOTCH), 2 * REACH)) });
export const nextStage = (e: Engine, q: Squad, near: number) => Math.min(1999, campEdge(e, q, PICK, near) + 1);
export const towerMode = (e: Engine): Mode => ({ start: 1, least: 0.1, value: (q, seed, from) => walled((f) => e.tower(q, seed, f), Math.floor(from), 10, 500, 1) });
/** A mesma equipe vale para as seis masmorras no jogo, então a nota é a média das seis. */
export const dungeonMode = (e: Engine): Mode => ({ start: 1, least: 0.05, value: (q, seed, from) => mean(Array.from({ length: 6 }, (_, di) => edge((lv) => e.dungeon(q, seed, di, lv), Math.floor(from), 10, 1))) });

type Change = { on: string[]; make: (q: Squad) => Squad | null };

/** Troca um titular por alguém da reserva, com os itens próprios ou com os do titular. */
/** Com lasting, deixa de fora quem só vence por estar em nível mais alto. */
export function swaps(s: Save, q: Squad, bench = 8, lasting = false): Change[] {
  const hero = (id: number) => s.heroes.find((h) => h.id === id)!, byId = new Map(s.items.map((it) => [it.id!, it]));
  const gear = (eq: Record<string, number>) => Object.values(eq).map((id) => byId.get(id)).filter((it): it is Item => !!it), pet = (h: Hero) => (h.pt ? s.pets?.[h.pt] ?? null : null);
  const pinned = (u: Unit) => gear(u.eq).some((it) => (it as { pn?: number }).pn), dressed = [...q].sort((a, b) => gear(b.eq).length - gear(a.eq).length)[0];
  const rest = s.heroes.filter((h) => !h.ex && known(h) && !q.some((u) => u.id === h.id));
  const ranked = rest.map((h) => ({ h, p: heroPower(h, gear(dressed?.eq ?? {}), pet(h)) })).sort((a, b) => b.p - a.p).slice(0, bench);
  return ranked.flatMap(({ h }) => q.flatMap((out) => {
    if (lasting && outlook(h, hero(out.id)) < 0) return [];
    if (q.some((u) => u !== out && hero(u.id).a === h.a)) return [];
    const own = heroPower(h, gear(h.eq ?? {}), pet(h)), lent = pinned(out) ? 0 : heroPower(h, gear(out.eq), pet(h)), eq = lent > own ? out.eq : h.eq ?? {};
    return [{ on: [`in${h.id}`, `a${h.a}`, `out${out.id}`], make: (now: Squad) => now.some((u) => u.id === out.id) ? now.map((u) => (u.id === out.id ? { id: h.id, eq, ab: h.ab ?? [0, 1] } : u)) : null }];
  }));
}

/** Equipes inteiras já vestidas e, em cada espaço, os itens livres que mais prometem. */
export function gears(s: Save, q: Squad, whole: Record<string, Record<string, number>>[], each = 2): Change[] {
  const hero = (id: number) => s.heroes.find((h) => h.id === id)!, byId = new Map(s.items.map((it) => [it.id!, it])), pin = (id?: number) => !!(byId.get(id!) as { pn?: number } | undefined)?.pn;
  const all = whole.map((w): Change => ({ on: ["whole"], make: (now) => now.map((u) => ({ ...u, eq: { ...(w[u.id] ?? u.eq) } })) }));
  const loose = s.items.filter((it) => !(it as { eq?: number }).eq);
  return [...all, ...q.flatMap((u) => {
    const h = hero(u.id), pet = h.pt ? s.pets?.[h.pt] ?? null : null, power = (eq: Record<string, number>) => heroPower(h, Object.values(eq).map((id) => byId.get(id)).filter((it): it is Item => !!it), pet);
    return SLOTS.flatMap((slot) => pin(u.eq[slot]) ? [] : loose.filter((it) => it.s === slot).map((it) => ({ it, p: power({ ...u.eq, [slot]: it.id! }) })).sort((a, b) => b.p - a.p).slice(0, each).map(({ it }): Change => ({
      on: [`${u.id}${slot}`, `it${it.id}`],
      make: (now) => now.some((x) => Object.values(x.eq).includes(it.id!)) ? null : now.map((x) => (x.id === u.id ? { ...x, eq: { ...x.eq, [slot]: it.id! } } : x)),
    })));
  })];
}

/** Todos os outros pares de habilidades de cada herói. A que continua fica no mesmo espaço. */
export function skills(e: Engine, q: Squad): Change[] {
  return q.flatMap((u) => {
    const n = e.abilities(u.id), out: Change[] = [];
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
      if (u.ab.includes(a) && u.ab.includes(b)) continue;
      const ab = u.ab[0] === b || u.ab[1] === a ? [b, a] : [a, b];
      out.push({ on: [`ab${u.id}`], make: (now) => now.map((x) => (x.id === u.id ? { ...x, ab } : x)) });
    }
    return out;
  });
}

/** Testa todas as mudanças com poucas lutas, corta as piores, junta as que somam e confere o resultado com lutas novas. */
export async function climb(mode: Mode, base: Squad, changes: Change[], tick: Tick): Promise<Best> {
  const at = new Map<number, number>();
  const run = (q: Squad, seed: number) => mode.value(q, seed, at.get(seed) ?? start);
  let start = mode.start;
  start = mode.value(base, PICK, start);
  const CUT = [{ keep: 12, n: 1 }, { keep: 5, n: 2 }, { keep: 5, n: 3 }], FINAL = 14;
  const total = changes.length + 12 * 2 + 5 * 3 + 5 * 6 + FINAL * 2;
  let done = 0, used = 0;
  const step = async () => { done++; await tick(Math.min(0.99, done / total)); };
  let pool = changes.map((c) => ({ c, q: c.make(base), v: [] as number[] })).filter((x): x is { c: Change; q: Squad; v: number[] } => !!x.q);
  for (const { keep, n } of CUT) {
    for (const seed of seeds(PICK + used * 101, n)) for (const x of pool) { x.v.push(run(x.q, seed)); await step(); }
    used += n;
    pool = pool.sort((a, b) => mean(b.v) - mean(a.v));
    // Só a melhor de cada grupo, para não gastar as vagas com variações do mesmo herói.
    const groups = new Map<string, number>();
    pool = pool.filter((x) => { const k = x.c.on[0], c = groups.get(k) ?? 0; groups.set(k, c + 1); return c < 3; }).slice(0, keep);
  }
  const trial = seeds(PICK + 50000, 6), score = (q: Squad) => mean(trial.map((s) => run(q, s)));
  let best = base, top = score(base);
  const taken = new Set<string>();
  for (const x of pool) {
    if (x.c.on.some((k) => taken.has(k))) continue;
    const q = x.c.make(best), v = q ? score(q) : -1;
    for (let i = 0; i < 6; i++) await step();
    if (q && v > top) { best = q; top = v; x.c.on.forEach((k) => taken.add(k)); }
  }
  const from: number[] = [], to: number[] = [];
  for (const s of seeds(CHECK, FINAL)) { from.push(run(base, s)); await step(); to.push(best === base ? from[from.length - 1] : run(best, s)); await step(); }
  const diff = to.map((v, i) => v - from[i]), m = mean(diff), se = Math.sqrt(mean(diff.map((d) => (d - m) ** 2)) / Math.max(1, FINAL - 1));
  return { squad: best, from: mean(from), to: mean(to), better: best !== base && m >= mode.least && m > 2 * se };
}

/** Maior fase vencida na maioria das lutas e as fases liberadas que mais rendem sem perder. */
export async function farm(e: Engine, q: Squad, s: Save, xpAt: (stage: number) => number, tick: Tick): Promise<Farmed> {
  const open = s.prog?.max ?? 0, near = campEdge(e, q, PICK, open);
  const edges: number[] = [];
  for (const seed of seeds(CHECK, 9)) { edges.push(campEdge(e, q, seed, near)); await tick(edges.length / 60); }
  const limit = edges.sort((a, b) => a - b)[4];
  const rate = (stage: number, from: number, n: number) => {
    const l = seeds(from, n).map((seed) => e.camp(q, seed, stage)), sec = l.reduce((a, f) => a + f.sec, 0) / 60, sum = (k: "gold" | "xp") => l.reduce((a, f) => a + f[k], 0) / sec;
    return { stage, gold: sum("gold"), xp: sum("xp") * xpAt(stage), wins: mean(l.map((f) => f.win)) };
  };
  const last = Math.min(limit, open), cur = s.prog?.cur ?? 0;
  const first = Math.max(0, last - 95), list: number[] = [];
  for (let x = last; x >= first && list.length < 40; x -= x > last - 25 ? 1 : 5) list.push(x);
  const rough: ReturnType<typeof rate>[] = [];
  for (const x of list) { rough.push(rate(x, PICK, 3)); await tick((9 + rough.length) / 60); }
  const pick = (k: "gold" | "xp") => {
    const good = rough.filter((r) => r.wins === 1).sort((a, b) => b[k] - a[k]).slice(0, 4).map((r) => rate(r.stage, CHECK, 12)).filter((r) => r.wins > 0.9).sort((a, b) => b[k] - a[k]);
    return good[0] ?? null;
  };
  const gold = pick("gold"), xp = pick("xp");
  await tick(0.95);
  return { limit, gold, xp, now: cur <= open ? rate(cur, CHECK, 12) : null };
}

export type Crossing = { team: Runner[]; wins: number; hp: number };

/** Testa os trios com kits comuns da função e depois ajusta kit e habilidades dos quatro melhores. */
export async function cross(e: Engine, pool: (Runner & { role: string; skills: number })[], kits: string[], tick: Tick): Promise<Crossing> {
  const START: Record<string, string> = { tank: "muralha", dps: "lamina", healer: "coracao", buffer: "arcano", debuffer: "arcano" };
  const value = (t: Runner[], l: number[]) => mean(l.flatMap((s) => e.cross(t, s).map((f) => f.win + 1 - (f.hp ?? 0))));
  const trios: Runner[][] = [];
  for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) for (let k = j + 1; k < pool.length; k++) trios.push([pool[i], pool[j], pool[k]].map((p) => ({ id: p.id, r: p.r, ab: p.ab, kit: START[p.role] ?? "equilibrio" })));
  const total = trios.length + 2 * 3 * 21; let done = 0;
  const step = async () => { done++; await tick(Math.min(0.97, done / total)); };
  const ranked = [];
  for (const t of trios) { ranked.push({ t, v: value(t, seeds(PICK, 2)) }); await step(); }
  ranked.sort((a, b) => b.v - a.v);
  let best = { t: ranked[0].t, v: -1 };
  for (const start of ranked.slice(0, 2)) {
    const l = seeds(PICK + 5000, 2);
    let t = start.t, v = value(t, l);
    for (let i = 0; i < 3; i++) {
      const tries: Partial<Runner>[] = kits.filter((k) => k !== t[i].kit).map((kit) => ({ kit }));
      const n = pool.find((p) => p.id === t[i].id)!.skills;
      const sweep = async (options: Partial<Runner>[]) => { for (const o of options) { const next = t.map((r, k) => (k === i ? { ...r, ...o } : r)), w = value(next, l); if (w > v) { t = next; v = w; } await step(); } };
      await sweep(tries);
      const pairs: Partial<Runner>[] = [];
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) pairs.push({ ab: [a, b] });
      await sweep(pairs);
    }
    const fresh = value(t, seeds(CHECK, 6));
    if (fresh > best.v) best = { t, v: fresh };
  }
  const end = seeds(CHECK + 70000, 10).flatMap((s) => e.cross(best.t, s));
  return { team: best.t, wins: mean(end.map((f) => f.win)), hp: mean(end.map((f) => f.hp ?? 0)) };
}
