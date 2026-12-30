import { boostOf } from "./gamedata";
import type { Effect, Extra, Item } from "./item";
import { EFFECTS, MODS, RARITIES, REFINE, STATS, STAT_NAME, type Slot } from "./rules";

const FIRST_WORD: Record<Slot, string[]> = {
  arma: ["Cajado", "Escudo", "Arco", "Espada", "Martelo", "Adagas", "Presa", "Lâmina", "Foice", "Maça", "Estandarte"],
  habilidade: ["Diadema", "Elmo", "Capuz", "Coroa", "Máscara", "Tiara"],
  mouse: ["Manto", "Couraça", "Gibão", "Cota", "Colete", "Túnica"],
  mousepad: ["Calça", "Perneiras", "Grevas"],
  teclado: ["Botas", "Garras", "Passos"],
  idolo: ["Anel", "Olho", "Elo", "Lanterna"],
};
const SLOT_OF = new Map(Object.entries(FIRST_WORD).flatMap(([s, w]) => w.map((x) => [x, s as Slot])));

export const slotOfName = (name: string): Slot | null => SLOT_OF.get(name.trim().split(/\s+/)[0]) ?? null;

const num = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const NUM = "([\\d.,]+)%";
const STAT_RE = STATS.map((k) => [k, new RegExp(`^\\+(\\d+) ${esc(STAT_NAME[k])}$`)] as const);
const MOD_RE = Object.entries(MODS).map(([k, m]) => [k, !!m.fixed, new RegExp(`^[+-]${m.fixed ? "(\\d+)" : NUM} ${esc(m.name)}$`)] as const);
const EFFECT_RE = Object.entries(EFFECTS).map(([k, e]) => [k, new RegExp(`^${esc(e.text).replace("\\{v\\}", NUM)}$`)] as const);

/** Desfaz o refino e o arredondamento. Com fator de pelo menos 1, só um valor de origem gera cada texto. */
const undo = (shown: string, bon: number) => Math.round((num(shown) / 100 / (1 + bon / 2)) * 1000) / 1000;

function effectOf(line: string, bon: number): Effect | null {
  for (const [k, re] of EFFECT_RE) {
    const m = re.exec(line);
    if (m) return { k, v: undo(m[1], bon) };
  }
  return null;
}

function statOf(line: string, r: number, bon: number, boost: number): [string, number] | null {
  for (const [k, re] of STAT_RE) {
    const m = re.exec(line);
    if (!m) continue;
    const { min, max } = RARITIES[r];
    for (let n = min; n <= max; n++) { const v = Math.round(n * boost); if (Math.round(v * (1 + bon)) === +m[1]) return [k, v]; }
    return [k, +m[1] / (1 + bon)];
  }
  return null;
}

export function parseItem(title: string, r: number, lines: string[]): Item | null {
  const [, name, plus] = /^(.*?)(?:\s\+(\d))?$/.exec(title.trim().replace(/\s+/g, " "))!;
  const s = slotOfName(name);
  if (!s || !RARITIES[r] || !lines.length) return null;
  const rf = plus ? +plus : 0, bon = REFINE[rf];
  const st: Record<string, number> = {}, md: Record<string, number> = {}, idl: Effect[] = [];
  let x: Extra | undefined, uq: string | undefined;
  for (const raw of lines) {
    const line = raw.trim().replace(/\s+/g, " ");
    if (line.startsWith("\u2605 ")) {
      const t = line.slice(2), a = statOf(t, r, 0, 1), e = effectOf(t, 0);
      if (a) x = { t: "st", k: a[0], v: a[1] };
      else if (e) x = { t: "idl", ...e };
      else return null;
      continue;
    }
    if (line.startsWith("Único · ")) { uq = "sync"; continue; }
    const a = statOf(line, r, bon, boostOf(name));
    if (a) { st[a[0]] = a[1]; continue; }
    const mod = MOD_RE.find(([, , re]) => re.test(line));
    if (mod) { const v = mod[2].exec(line)![1]; md[mod[0]] = mod[1] ? +v : undo(v, bon); continue; }
    const e = effectOf(line, bon);
    if (!e) return null;
    idl.push(e);
  }
  const it: Item = { s, r, nm: name };
  if (rf) it.rf = rf;
  if (Object.keys(st).length) it.st = st;
  if (Object.keys(md).length) it.md = md;
  if (idl.length) it.idl = idl;
  if (x) it.x = x;
  if (uq) it.uq = uq;
  return it;
}
