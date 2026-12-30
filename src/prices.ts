import { boostOf } from "./gamedata";
import { bestRole, quality, refineOf } from "./item";
import type { Currency, Listing } from "./market";
import { familyOf } from "./power";

type Kind = "i" | "h" | "p";
/** [anúncio, tipo, moeda, preço, dia, raridade, peça, função ou linhas do pet, conjunto, herói ou pet, nota, força, refino ou nível, especial] */
export type Ask = [string, Kind, Currency, number, number, number, string, string, number, number, number, number];
export type Estimate = { price: number; lo: number; hi: number };
const DAY = 864e5, KEEP_DAYS = 14, KEEP = 3000, HALF_LIFE = 5, FOLDS = 5, WAIT = 2e4, TRAIN = 1000;
/** Mínimos para estimar: anúncios da moeda, e anúncios da mesma raridade na moeda. */
const NEED = 30, NEED_RARITY = 5, MAX_ERROR = Math.log(2);

const traits = (l: Listing): Ask | null => {
  if (l.lines) return [l.id, "p", l.cur, l.price, 0, l.r, l.lines.join(","), l.name, 50, 60, 0, l.bright ? 1 : 0];
  const it = l.item, q = it ? quality(it) : l.pot;
  if (q == null) return null;
  return it
    ? [l.id, "i", l.cur, l.price, 0, l.r, it.s, familyOf(it) ?? "", q, bestRole(it)?.score ?? q, refineOf(it), boostOf(it.nm) > 1 ? 1 : 0]
    : [l.id, "h", l.cur, l.price, 0, l.r, l.role ?? "", l.name.replace(/ Brilhante$/, ""), q, q, l.lv ?? 1, l.bright ? 1 : 0];
};

/** Pares [coluna, valor, freio]. Quanto maior o freio, mais anúncios a coluna precisa para pesar. */
function columns(a: Ask): [string, number, number][] {
  const [, kind, cur, , , r, part, name, q, force, step, special] = a, dia = cur === "dia" ? 1 : 0, rar = r / 8, k = force / 100 - 0.6;
  const s = kind === "p" ? 0 : kind === "i" ? step / 9 : Math.log(Math.max(1, step)) / 6;
  return [
    ["1", 1, 0.001], ["dia", dia, 0.01], ["r", rar, 0.05], ["r dia", rar * dia, 0.2], [`r${r}`, 1, 1], [`r${r} ${cur}`, 1, 2],
    ["q", q / 100 - 0.5, 0.3], ["f", k, 0.3], ["f2", k * Math.abs(k), 0.5], ["f r", k * rar, 0.5],
    ["s", s, 0.3], ["s2", s * s, 0.5], ["s r", s * rar, 0.5], ["x", special, 0.5],
    ...part.split(",").map((p): [string, number, number] => [`p ${p}`, 1, 1]), [`n ${name}`, 1, 3],
  ];
}

/** Mínimos quadrados com freio (ridge), resolvidos por Cholesky. */
function solve(rows: { x: [number, number][]; y: number; w: number }[], brake: number[]): number[] {
  const n = brake.length, A = Array.from({ length: n }, (_, i) => { const r = new Float64Array(n); r[i] = brake[i]; return r; }), b = new Float64Array(n);
  for (const { x, y, w } of rows) for (const [i, v] of x) { b[i] += w * v * y; for (const [j, u] of x) if (j <= i) A[i][j] += w * v * u; }
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let s = A[i][j];
      for (let k = 0; k < j; k++) s -= A[i][k] * A[j][k];
      A[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-9)) : s / A[j][j];
    }
  }
  for (let i = 0; i < n; i++) { for (let k = 0; k < i; k++) b[i] -= A[i][k] * b[k]; b[i] /= A[i][i]; }
  for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) b[i] -= A[k][i] * b[k]; b[i] /= A[i][i]; }
  return [...b];
}

const at = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
const sort = (n: number[]) => n.sort((a, b) => a - b);

/** Regressão do logaritmo do preço. Anúncio com preço absurdo pesa menos a cada passada. */
function fit(asks: Ask[], today: number): (a: Ask) => number {
  const index = new Map<string, number>(), brake: number[] = [];
  const mean = asks.reduce((n, a) => n + Math.log(a[3]), 0) / asks.length;
  const rows = asks.map((a) => ({
    x: columns(a).map(([k, v, b]): [number, number] => { let i = index.get(k); if (i == null) { index.set(k, i = brake.length); brake.push(b); } return [i, v]; }),
    y: Math.log(a[3]) - mean, age: 0.5 ** (Math.max(0, today - a[4]) / HALF_LIFE), w: 1,
  }));
  let beta: number[] = [];
  const guess = (x: [number, number][]) => x.reduce((n, [i, v]) => n + v * beta[i], 0);
  for (let pass = 0; pass < 4; pass++) {
    beta = solve(rows.map((r) => ({ ...r, w: r.w * r.age })), brake);
    const off = rows.map((r) => Math.abs(r.y - guess(r.x))), scale = Math.max(0.1, 1.5 * at(sort([...off]), 0.5));
    rows.forEach((r, i) => { r.w = off[i] <= scale ? 1 : scale / off[i]; });
  }
  return (a) => mean + guess(columns(a).flatMap(([k, v]): [number, number][] => { const i = index.get(k); return i == null ? [] : [[i, v]]; }));
}

const foldOf = (id: string) => { let n = 7; for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0; return n % FOLDS; };
type Model = { of: (a: Ask) => number; blind: Map<string, number>; error: Record<Currency, { mid: number; lo: number; hi: number } | null>; seen: Map<string, number> };

function train(asks: Ask[], today: number): Model | null {
  if (asks.length < NEED) return null;
  // Cada anúncio é previsto por uma conta que não o viu: serve para medir o erro e para o preço dele não puxar a própria estimativa.
  const blind = new Map<string, number>(), seen = new Map<string, number>();
  for (let f = 0; f < FOLDS; f++) {
    const rest = asks.filter((a) => foldOf(a[0]) !== f), of = rest.length && fit(rest, today);
    if (of) for (const a of asks) if (foldOf(a[0]) === f) blind.set(a[0], of(a));
  }
  for (const a of asks) seen.set(`${a[2]}${a[5]}`, (seen.get(`${a[2]}${a[5]}`) ?? 0) + 1);
  const errorOf = (cur: Currency) => {
    const off = sort(asks.filter((a) => a[2] === cur && blind.has(a[0])).map((a) => Math.log(a[3]) - blind.get(a[0])!));
    return off.length < NEED ? null : { mid: at(sort(off.map(Math.abs)), 0.5), lo: at(off, 0.25), hi: at(off, 0.75) };
  };
  return { of: fit(asks, today), blind, error: { gold: errorOf("gold"), dia: errorOf("dia") }, seen };
}

const valid = (a: unknown): a is Ask => Array.isArray(a) && a.length === 12 && typeof a[0] === "string" && ["i", "h", "p"].includes(a[1]) && [3, 4, 5, 8, 9, 10, 11].every((i) => Number.isFinite(a[i])) && a[3] > 0;

export function makePrices(saved: unknown, save: (rows: Ask[]) => void, now = Date.now) {
  const today = () => Math.floor(now() / DAY), rows = new Map<string, Ask>(), cut = today() - KEEP_DAYS;
  for (const r of Array.isArray(saved) ? saved : []) if (valid(r) && r[4] >= cut) rows.set(r[0], r);
  const models: Partial<Record<Kind, { model: Model | null; at: number; old: boolean }>> = {};

  function modelOf(kind: Kind): Model | null {
    const m = models[kind];
    if (m && (!m.old || (m.model && now() - m.at < WAIT))) return m.model;
    const model = train([...rows.values()].filter((r) => r[1] === kind).slice(-TRAIN), today());
    models[kind] = { model, at: now(), old: false };
    return model;
  }

  /** Quanto pedem hoje por algo com estas características, com a faixa em que fica metade dos anúncios. null: poucos anúncios ou erro alto. */
  function estimate(l: Listing): Estimate | null {
    const a = traits(l), m = a && modelOf(a[1]), e = m && m.error[l.cur];
    if (!a || !m || !e || e.mid > MAX_ERROR || (m.seen.get(`${l.cur}${l.r}`) ?? 0) < NEED_RARITY) return null;
    const y = m.blind.get(l.id) ?? m.of(a), money = (n: number) => Math.max(1, Math.round(Math.exp(n)));
    return { price: money(y), lo: money(y + Math.min(0, e.lo)), hi: money(y + Math.max(0, e.hi)) };
  }

  function add(list: Listing[]) {
    let fresh = false;
    for (const l of list) {
      const a = l.auction || l.mine ? null : traits(l);
      if (!a) continue;
      const old = rows.get(l.id);
      a[4] = today();
      if (old && old[3] === a[3] && old[4] === a[4]) continue;
      rows.delete(l.id);
      rows.set(l.id, a);
      const m = models[a[1]];
      if (m) m.old = true;
      fresh = true;
    }
    if (!fresh) return;
    for (const id of rows.keys()) { if (rows.size <= KEEP) break; rows.delete(id); }
    save([...rows.values()]);
  }
  return { estimate, add, size: () => rows.size };
}
export type Prices = ReturnType<typeof makePrices>;
