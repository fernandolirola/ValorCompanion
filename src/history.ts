import { farmAdvice, type Save } from "./advice";
import { teamOf } from "./team";

/** Último valor de cada dia. ouro e EXP são por minuto na fase atual. */
export type Day = { d: string; power: number; gold: number | null; xp: number | null };
const KEEP = 120;
const today = (t: Date) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;

export function cleanHistory(v: unknown): Record<string, Day[]> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  return Object.fromEntries(Object.entries(v).map(([k, l]) => [k, (Array.isArray(l) ? l as Day[] : []).filter((x) => x && /^\d{4}-\d\d-\d\d$/.test(x.d) && x.power > 0)]));
}

/** Devolve a lista nova, ou null se o dia já tem os mesmos valores. */
export function record(days: Day[], s: Save, now = new Date()): Day[] | null {
  const team = teamOf(s);
  if (!team) return null;
  const f = farmAdvice(s, team.power).now, d = today(now), old = days.find((x) => x.d === d);
  const next: Day = { d, power: Math.round(team.power), gold: f ? Math.round(f.gold) : old?.gold ?? null, xp: f ? Math.round(f.xp) : old?.xp ?? null };
  if (old && old.power === next.power && old.gold === next.gold && old.xp === next.xp) return null;
  return [...days.filter((x) => x.d !== d), next].sort((a, b) => (a.d < b.d ? -1 : 1)).slice(-KEEP);
}
