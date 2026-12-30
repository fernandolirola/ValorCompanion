import {
  EFFECTS, EFFECT_DEFAULT, EFFECT_SCALE, EXTRA_AT, EXTRA_EFFECT, MODS, RARITIES, REFINE, ROLES, ROLE_EFFECTS, ROLE_STATS, ROLL, ROLL_SPAN, STATS, STAT_NAME,
  effectCount, type Role, type Slot,
} from "./rules";
import { boostOf } from "./gamedata";

export type Effect = { k: string; v: number };
export type Extra = { t: "st" | "idl"; k: string; v: number };
export type Item = {
  id?: number;
  s: Slot;
  r: number;
  nm: string;
  rf?: number;
  st?: Record<string, number>;
  md?: Record<string, number>;
  idl?: Effect[];
  x?: Extra | null;
  uq?: string;
  /** Só no item do save: herói que usa, fixado, falhas no refino, trancado, visual e número do objeto. */
  eq?: number; pn?: number; rpf?: Record<string, number>; lk?: number; vs?: string; c?: { o?: string };
};

export type Line = {
  key: string;
  name: string;
  sign: string;
  value: string;
  lo: string;
  hi: string;
  /** 0 a 1 dentro da faixa. null: valor fixo, sem sorteio. */
  pos: number | null;
  max: boolean;
  known: boolean;
  extra?: true;
};

const pctFmt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
export const pct = (v: number) => `${pctFmt.format(v * 100)}%`;
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const refineOf = (it: Item) => (Number.isInteger(it.rf) && it.rf! > 0 ? Math.min(REFINE.length - 1, it.rf!) : 0);
export const pinned = (it?: Item | null) => !!it?.pn;
const bonus = (it: Item) => REFINE[refineOf(it)];

function statLine(it: Item, k: string, v: number, bon: number, boost: number): Line {
  const r = RARITIES[it.r], name = STAT_NAME[k as keyof typeof STAT_NAME];
  const show = (n: number) => String(Math.round(n * (1 + bon))), min = Math.round(r.min * boost), max = Math.round(r.max * boost);
  return {
    key: k, name: name ?? k, sign: "+", value: show(v), lo: show(min), hi: show(max),
    pos: clamp01((Math.round(v / boost) - r.min) / Math.max(1, r.max - r.min)), max: v >= max, known: !!name && v >= min && v <= max,
  };
}

function rollLine(key: string, name: string, sign: string, v: number, base: number, bon: number, boost: number): Line {
  const f = 1 + bon / 2, raw = v / (base * boost);
  // O jogo guarda três casas decimais, então o valor pode passar da faixa por até meio milésimo. Com o aumento, arredonda duas vezes.
  const slack = (boost > 1 ? 0.0012 : 0.0006) / base, edge = (n: number) => Math.round(Math.round(base * n * 1000) * boost) / 1000;
  const lo = edge(ROLL[0]), hi = edge(ROLL[1]);
  return {
    key, name, sign, value: pct(v * f), lo: pct(lo * f), hi: pct(hi * f),
    pos: clamp01((raw - ROLL[0]) / ROLL_SPAN), max: v >= hi, known: raw >= ROLL[0] - slack && raw <= ROLL[1] + slack,
  };
}

const unknown = (key: string, v: number): Line => ({ key, name: key, sign: "", value: String(v), lo: "", hi: "", pos: null, max: false, known: false });

export function lineInfo(it: Item): Line[] {
  if (!RARITIES[it.r]) return [];
  const out: Line[] = [], bon = bonus(it), boost = boostOf(it.nm);
  if (it.st) {
    for (const k of STATS) if (it.st[k]) out.push(statLine(it, k, it.st[k], bon, boost));
    for (const k in it.st) if (!(STATS as readonly string[]).includes(k)) out.push(unknown(k, it.st[k]));
  }
  for (const k in it.md ?? {}) {
    const m = MODS[k], v = it.md![k];
    if (!m) out.push(unknown(k, v));
    else if (m.fixed) out.push({ key: k, name: m.name, sign: "+", value: String(v), lo: "", hi: "", pos: null, max: false, known: true });
    else out.push(rollLine(k, m.name, m.neg ? "-" : "+", v, m.vals[it.r], bon, boost));
  }
  for (const e of it.idl ?? []) {
    const d = EFFECTS[e.k];
    out.push(d ? rollLine(e.k, d.short, "+", e.v, d.base * EFFECT_SCALE[it.r], bon, boost) : unknown(e.k, e.v));
  }
  if (it.x && refineOf(it) >= EXTRA_AT) {
    const x = it.x, d = EFFECTS[x.k];
    const l = x.t === "st" ? statLine(it, x.k, x.v, 0, 1) : d ? rollLine(x.k, d.short, "+", x.v, d.base * EFFECT_SCALE[it.r] * EXTRA_EFFECT, 0, 1) : unknown(x.k, x.v);
    out.push({ ...l, extra: true });
  }
  return out;
}

export function quality(it: Item): number | null {
  const r = RARITIES[it.r], lines = lineInfo(it).filter((l) => !l.extra);
  if (!r || !lines.length || lines.some((l) => !l.known)) return null;
  const pos = lines.flatMap((l) => (l.pos == null ? [] : [l.pos]));
  let q = pos.length ? pos.reduce((a, b) => a + b, 0) / pos.length : 0.5;
  if (it.st && r.lines[1] > r.lines[0]) q = q * 0.7 + ((lines.length - r.lines[0]) / (r.lines[1] - r.lines[0])) * 0.3;
  return Math.round(q * 100);
}

const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);
const top = (n: number[], count: number) => sum(n.sort((a, b) => b - a).slice(0, count));

export function roleScores(it: Item): Record<Role, number> | null {
  const r = RARITIES[it.r], boost = boostOf(it.nm);
  if (!r || (!it.st && !it.idl) || quality(it) == null) return null;
  return Object.fromEntries(ROLES.map((role) => {
    let got: number, best: number;
    if (it.st) {
      const w = ROLE_STATS[role];
      got = sum(STATS.map((k) => (it.st![k] ?? 0) * w[k]));
      best = top(STATS.map((k) => w[k]), r.lines[1]) * Math.round(r.max * boost);
    } else {
      const w = (k: string) => ROLE_EFFECTS[role][k] ?? EFFECT_DEFAULT;
      got = sum(it.idl!.map((e) => e.v * w(e.k)));
      best = top(Object.keys(EFFECTS).map((k) => EFFECTS[k].base * EFFECT_SCALE[it.r] * ROLL[1] * boost * w(k)), effectCount(it.r));
    }
    return [role, Math.min(100, Math.round((got / best) * 100))];
  })) as Record<Role, number>;
}

export function bestRole(it: Item): { role: Role; score: number } | null {
  const s = roleScores(it);
  if (!s) return null;
  const role = ROLES.reduce((a, b) => (s[b] > s[a] ? b : a));
  return { role, score: s[role] };
}

export function itemLines(it: Item): string[] {
  const effect = (k: string, v: string) => EFFECTS[k]?.text.replace("{v}", v) ?? k;
  const out = lineInfo(it).map((l) => {
    const isEffect = l.extra ? it.x!.t === "idl" : !!it.idl;
    return (l.extra ? "\u2605 " : "") + (isEffect ? effect(l.key, l.value) : `${l.sign}${l.value} ${l.name}`);
  });
  if (it.uq === "sync") out.push("Único · Passo Sincronizado: anda na velocidade do herói mais rápido da equipe");
  return out;
}
