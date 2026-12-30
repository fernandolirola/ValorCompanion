import { itemLines, type Item } from "./item";
import type { Currency } from "./market";
import { petLines, type Hero, type Pet } from "./power";

/** Uma compra. key são os atributos, porque o nome na tela é outro no save; obj é o número do objeto, que não muda quando ele é refinado. */
export type Paid = { key: string; price: number; cur: Currency; at: number; obj?: string };
type Owned = { c?: { o?: string } };
const KEEP = 400, ARRIVES = 30 * 6e4;

export const itemKey = (r: number, lines: string[]) => `${r}|${lines.join("|")}`;
export const heroKey = (r: number, b: number[]) => `h${r}|${b.join("|")}`;
export const keyOfItem = (it: Item) => itemKey(it.r, itemLines(it));
export const keyOfPet = (p: Pet) => itemKey(p.r, petLines(p));
export const keyOfHero = (h: Pick<Hero, "r" | "b">) => heroKey(h.r, h.b);

/** "30/12 às 01:23" não traz o ano: vale o mais recente que já passou. */
export function whenOf(text: string, now: number): number {
  const m = /(\d\d)\/(\d\d) às (\d\d):(\d\d)/.exec(text);
  if (!m) return now;
  const year = new Date(now).getFullYear(), day = (y: number) => new Date(y, +m[2] - 1, +m[1], +m[3], +m[4]).getTime();
  return day(year) > now + 864e5 ? day(year - 1) : day(year);
}

export function cleanPaid(v: unknown): Record<string, Paid[]> {
  const ok = (p: Paid) => !!p && typeof p.key === "string" && p.price > 0 && (p.cur === "gold" || p.cur === "dia") && Number.isFinite(p.at);
  return Object.fromEntries(Object.entries((v && typeof v === "object" ? v : {}) as Record<string, Paid[]>).filter(([, l]) => Array.isArray(l)).map(([k, l]) => [k, l.filter(ok)]));
}

type Stock = { items: Iterable<Item>; heroes: Hero[]; pets?: Record<string, Pet> };
const objOf = (x: unknown) => (x as Owned).c?.o;

export function makePaid(list: Paid[], save: () => void, now = Date.now) {
  let wait: (Paid & { had: Set<string> })[] = [];
  const owned = (s: Stock) => [...[...s.items].map((it) => ({ obj: objOf(it), key: () => keyOfItem(it) })), ...s.heroes.map((h) => ({ obj: objOf(h), key: () => keyOfHero(h) })), ...Object.entries(s.pets ?? {}).filter(([, p]) => Array.isArray(p?.ln)).map(([id, p]) => ({ obj: `pet:${id}`, key: () => keyOfPet(p) }))];

  function put(p: Paid) {
    list.push(p);
    list.sort((a, b) => a.at - b.at);
    list.splice(0, list.length - KEEP);
  }

  /** O clique em Comprar. Só vira compra quando o objeto chega. */
  function click(p: Omit<Paid, "at">, s: Stock) {
    wait = wait.filter((w) => w.key !== p.key);
    wait.push({ ...p, at: now(), had: new Set(owned(s).map((o) => o.obj ?? "")) });
  }

  /** Liga compras aos objetos que chegaram e acompanha os atributos de quem foi refinado. */
  function follow(s: Stock) {
    wait = wait.filter((w) => now() - w.at < ARRIVES);
    if (!wait.length && !list.length) return;
    let changed = false;
    const mine = owned(s), bound = new Map(list.filter((p) => p.obj).map((p) => [p.obj!, p])), loose = new Map(list.filter((p) => !p.obj).map((p) => [p.key, p]));
    if (!wait.length && !loose.size && !mine.some((o) => o.obj && bound.has(o.obj))) return;
    for (const o of mine) {
      if (!o.obj) continue;
      const p = bound.get(o.obj), key = p || wait.length || loose.size ? o.key() : "";
      const w = wait.find((x) => x.key === key && !x.had.has(o.obj!));
      if (w) { wait = wait.filter((x) => x !== w); const { had: _, ...rest } = w; put({ ...rest, obj: o.obj }); changed = true; continue; }
      if (p) { if (p.key !== key) { p.key = key; changed = true; } continue; }
      const free = loose.get(key);
      if (free) { free.obj = o.obj; loose.delete(key); changed = true; }
    }
    if (changed) save();
  }

  /** As compras lidas no Histórico do jogo. */
  function learn(found: Paid[], s: Stock) {
    let changed = false;
    const mine = new Map(owned(s).filter((o) => o.obj).map((o) => [o.key(), o.obj!]));
    for (const p of found) {
      const obj = mine.get(p.key), same = list.some((x) => x.price === p.price && x.cur === p.cur && Math.abs(x.at - p.at) < 36e5 && (x.key === p.key || (!!obj && x.obj === obj)));
      if (same) continue;
      put(obj ? { ...p, obj } : p);
      changed = true;
    }
    if (changed) save();
  }

  const last = (test: (p: Paid) => boolean) => { for (let i = list.length - 1; i >= 0; i--) if (test(list[i])) return list[i]; return null; };
  const of = (key: string, obj?: string) => (obj && last((p) => p.obj === obj)) || last((p) => p.key === key);
  return { click, follow, learn, of };
}
export type PaidBook = ReturnType<typeof makePaid>;
