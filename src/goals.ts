import type { Save } from "./advice";
import type { Day } from "./history";
import { levelXp, nameOf, known, stageName, stagePower } from "./power";
import { showPrice } from "./market";

export const GOALS = { level: "Nível de um herói", stage: "Fase", power: "Poder", gold: "Ouro", frag: "Fragmentos" } as const;
export type GoalKind = keyof typeof GOALS;
export type Aim = { id: string; kind: GoalKind; value: number; hero?: number };
/** hours fica null quando não dá para estimar, e note diz o motivo. */
export type Progress = { title: string; done: boolean; part: number; hours: number | null; note: string };

const MIN_SECONDS = 30, WEEK = 7, MAX_LEVEL = 9999, LAST = 1999;
const clip = (v: number) => Math.max(0, Math.min(1, v));

export function cleanAims(v: unknown): Record<string, Aim[]> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  return Object.fromEntries(Object.entries(v).map(([k, l]) => [k, (Array.isArray(l) ? l as Aim[] : []).filter((x) => x && x.kind in GOALS && x.value > 0 && typeof x.id === "string")]));
}

export const newAim = (kind: GoalKind, value: number, hero?: number): Aim => ({ id: Math.random().toString(36).slice(2), kind, value: kind === "level" ? Math.min(MAX_LEVEL, Math.round(value)) : kind === "stage" ? Math.min(LAST, Math.round(value)) : value, ...(kind === "level" && { hero }) });

/** Crescimento do Poder por dia na última semana guardada, ou null com menos de dois dias. */
export function growth(days: Day[]): number | null {
  const day = (d: string) => Date.parse(`${d}T00:00:00Z`) / 864e5, last = days[days.length - 1];
  const first = last && days.find((x) => day(last.d) - day(x.d) <= WEEK);
  if (!last || !first || first === last) return null;
  return Math.log(last.power / first.power) / (day(last.d) - day(first.d));
}

export function progress(aim: Aim, s: Save, power: number, days: Day[]): Progress {
  const log = s.rend?.[s.prog?.cur ?? -1], minutes = log && log.t >= MIN_SECONDS ? log.t / 60 : 0;
  const farm = (left: number, got: number | undefined, title: string, part: number): Progress => {
    if (left <= 0) return { title, done: true, part: 1, hours: 0, note: "" };
    const rate = minutes ? (got ?? 0) / minutes : 0;
    return { title, done: false, part: clip(part), hours: rate > 0 ? left / rate / 60 : null, note: rate > 0 ? "" : minutes ? "Esta fase não rende isso" : "Medindo esta fase" };
  };
  const grow = (need: number, title: string): Progress => {
    if (power >= need) return { title, done: true, part: 1, hours: 0, note: "" };
    const g = growth(days);
    return { title, done: false, part: clip(power / need), hours: g && g > 0 ? (Math.log(need / power) / g) * 24 : null, note: g == null ? "Precisa de dois dias de evolução" : g > 0 ? "" : "Seu Poder não subiu na semana" };
  };
  if (aim.kind === "gold" || aim.kind === "frag") {
    const have = s[aim.kind] ?? 0;
    return farm(aim.value - have, aim.kind === "gold" ? log?.g : log?.f, `${showPrice(aim.value)} ${aim.kind === "gold" ? "de ouro" : "fragmentos"}`, have / aim.value);
  }
  if (aim.kind === "power") return grow(aim.value, `Poder ${showPrice(aim.value)}`);
  if (aim.kind === "stage") {
    const title = `Fase ${stageName(aim.value)}`;
    if ((s.prog?.max ?? 0) >= aim.value) return { title, done: true, part: 1, hours: 0, note: "" };
    const p = grow(stagePower(aim.value), title);
    return p.done ? { ...p, done: false, hours: null, note: "Já tem o Poder recomendado" } : p;
  }
  const hero = s.heroes.find((h) => h.id === aim.hero);
  if (!hero || !known(hero)) return { title: `Nível ${aim.value}`, done: false, part: 0, hours: null, note: "Este herói saiu da conta" };
  const title = `${nameOf(hero)} no nível ${aim.value}`;
  let left = -(hero.xp ?? 0), past = hero.xp ?? 0;
  for (let lv = hero.lv; lv < aim.value; lv++) left += levelXp(lv, hero.r);
  for (let lv = 1; lv < hero.lv; lv++) past += levelXp(lv, hero.r);
  if (hero.lv >= aim.value) left = 0;
  if (left > 0 && !s.party.includes(hero.id)) return { title, done: false, part: clip(past / (past + left)), hours: null, note: "Fora da equipe não ganha EXP" };
  return farm(left, log?.x, title, past / (past + left));
}

export function showTime(hours: number): string {
  const min = Math.max(1, Math.round(hours * 60)), h = Math.floor(min / 60), d = Math.floor(h / 24);
  if (d >= 365) return "mais de 1 ano";
  if (d >= 10) return `${d} dias`;
  if (d) return `${d} d${h % 24 ? ` ${h % 24} h` : ""}`;
  return h ? `${h} h${min % 60 ? ` ${min % 60} min` : ""}` : `${min} min`;
}
