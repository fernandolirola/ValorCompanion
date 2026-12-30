import { quality, roleScores, type Item } from "./item";
import { RARITIES, ROLES, SLOTS, STATS, type Role, type Slot, type Stat } from "./rules";

export type Rule = { id: string; name: string; on: boolean; minR: number; slot: Slot | ""; stats: Stat[]; minQ: number; role: Role | ""; minRole: number };

const uid = () => Math.random().toString(36).slice(2, 10);
export const newRule = (name: string): Rule => ({ id: uid(), name, on: true, minR: 0, slot: "", stats: [], minQ: 0, role: "", minRole: 0 });

export function matches(it: Item, rule: Rule): boolean {
  if (!rule.on || it.r < rule.minR || (rule.slot && it.s !== rule.slot)) return false;
  if (!rule.stats.every((k) => (it.st?.[k] ?? 0) > 0)) return false;
  if (rule.minQ > 0 && (quality(it) ?? -1) < rule.minQ) return false;
  if (rule.role && rule.minRole > 0 && (roleScores(it)?.[rule.role] ?? -1) < rule.minRole) return false;
  return true;
}

export const matchRule = (it: Item, rules: Rule[]) => rules.find((r) => matches(it, r)) ?? null;

const int = (v: unknown, max: number) => Math.max(0, Math.min(max, Math.round(Number(v)) || 0));
const oneOf = <T extends string>(v: unknown, list: readonly T[]): T | "" => (list.includes(v as T) ? (v as T) : "");

export function cleanRules(v: unknown): Rule[] {
  if (!Array.isArray(v)) return [];
  return v.filter((r) => r && typeof r === "object").slice(0, 30).map((r) => ({
    id: typeof r.id === "string" && r.id ? r.id : uid(),
    name: String(r.name ?? "Filtro").slice(0, 40),
    on: r.on !== false,
    minR: int(r.minR, RARITIES.length - 1),
    slot: oneOf(r.slot, SLOTS),
    stats: STATS.filter((k) => Array.isArray(r.stats) && r.stats.includes(k)),
    minQ: int(r.minQ, 100),
    role: oneOf(r.role, ROLES),
    minRole: int(r.minRole, 100),
  }));
}
