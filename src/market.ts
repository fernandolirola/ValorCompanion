import { cleanRules, matches, newRule, type Rule } from "./filter";
import type { Item } from "./item";
import type { Role } from "./rules";

export type Currency = "gold" | "dia";
export type Listing = {
  id: string; kind: "item" | "hero" | "pet"; name: string; r: number; cur: Currency; price: number; auction: boolean; mine: boolean;
  item?: Item; pot?: number; role?: Role; lv?: number; bright?: boolean; lines?: string[];
  /** Quanto está abaixo do preço estimado, de 0 a 1. Ausente enquanto não há estimativa. */
  under?: number;
};

/** Alvo do sniper: os critérios de um filtro mais nome e preço. Em herói, minQ é o potencial. under é a porcentagem abaixo do estimado. cur vazio aceita as duas moedas. */
export type Target = Rule & { kind: "item" | "hero"; q: string; cur: Currency | ""; maxGold: number; maxDia: number; under: number; auction: boolean };
export const newTarget = (name: string): Target => ({ ...newRule(name), kind: "item", q: "", cur: "", maxGold: 0, maxDia: 0, under: 0, auction: false });

const UNITS: Record<string, number> = { "": 1, k: 1e3, mil: 1e3, m: 1e6, mi: 1e6, b: 1e9, bi: 1e9, t: 1e12 };

export function parsePrice(s: string): number {
  const m = /^([\d.,]+)\s*([a-z]*)$/i.exec(s.trim()), unit = m && UNITS[m[2].toLowerCase()];
  if (!m || !unit) return 0;
  // Ponto seguido de três dígitos separa milhar; qualquer outro ponto é decimal.
  const n = Number(m[1].replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * unit) : 0;
}

const priceFmt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
export function showPrice(n: number): string {
  const [div, unit] = n >= 1e9 ? [1e9, "B"] : n >= 1e6 ? [1e6, "M"] : n >= 1e3 ? [1e3, "K"] : [1, ""];
  return priceFmt.format(n / div) + unit;
}

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const CURRENCY: Record<Currency, string> = { gold: "ouro", dia: "diamantes" };
/** Os preços que valem para o alvo. O da moeda não escolhida fica guardado, mas não conta. */
export const caps = (t: Target): Record<Currency, number> => ({ gold: t.cur === "dia" ? 0 : t.maxGold, dia: t.cur === "gold" ? 0 : t.maxDia });
const priced = (t: Target) => caps(t).gold > 0 || caps(t).dia > 0;
const limit = (l: Listing, t: Target) => caps(t)[l.cur];

export function hits(l: Listing, t: Target): boolean {
  if (!t.on || l.mine || l.kind !== t.kind || (l.auction && !t.auction)) return false;
  if (t.cur && l.cur !== t.cur) return false;
  if (!(l.price > 0) || !(priced(t) || t.under)) return false;
  if (priced(t) && l.price > limit(l, t)) return false;
  if (t.under && (l.auction || l.under == null || l.under * 100 < t.under)) return false;
  if (t.q && !fold(l.name).includes(fold(t.q.trim()))) return false;
  if (l.kind === "item") return !!l.item && matches(l.item, t);
  return l.r >= t.minR && (!t.minQ || (l.pot ?? -1) >= t.minQ) && (!t.role || l.role === t.role);
}

export const hitTarget = (l: Listing, targets: Target[]) => targets.find((t) => hits(l, t)) ?? null;
export const below = (l: Listing, t: Target) => (priced(t) ? 1 - l.price / limit(l, t) : l.under ?? 0);

export function cleanTargets(v: unknown): Target[] {
  if (!Array.isArray(v)) return [];
  const raw = v.filter((x) => x && typeof x === "object"), money = (x: unknown) => Math.max(0, Math.round(Number(x)) || 0);
  return cleanRules(raw).map((r, i) => {
    const x = raw[i];
    return { ...r, kind: x.kind === "hero" ? "hero" : "item", q: String(x.q ?? "").slice(0, 40), cur: x.cur === "gold" || x.cur === "dia" ? x.cur : "", maxGold: money(x.maxGold), maxDia: money(x.maxDia), under: Math.min(60, money(x.under)), auction: x.auction === true };
  });
}
