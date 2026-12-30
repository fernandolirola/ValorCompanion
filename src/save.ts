import type { Save } from "./advice";
import { store } from "./alive";
import type { Item } from "./item";

const KEY = /^valor-idle-save-v1(:[^:]+)?$/;
let raw = "", account = "", items = new Map<number, Item>(), game: Save | null = null;

function refresh() {
  let best = "", at = -1, from = "";
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (!KEY.test(k)) continue;
      const v = localStorage.getItem(k) ?? "";
      const t = savedAt(v);
      if (t > at) { at = t; best = v; from = k; }
    }
    if (best === raw) return;
    const s = JSON.parse(best || "{}") as Partial<Save>;
    const list = (Array.isArray(s.items) ? s.items : []).filter((x) => x && typeof x.id === "number");
    items = new Map(list.map((x) => [x.id!, x]));
    game = Array.isArray(s.heroes) && Array.isArray(s.party) ? { ...s, items: list, heroes: s.heroes, party: s.party } : null;
    raw = best; account = from;
  } catch { /* save ausente ou pela metade: fica com o anterior */ }
}

export const savedItems = () => { refresh(); return items; };
/** O mesmo objeto enquanto o save não mudar. */
export const savedGame = () => { refresh(); return game; };

export const savedAccount = () => account;

/** Um valor guardado por conta do jogo. */
export type PerAccount<T> = { get: () => T | null; set: (v: T | null) => void };
export const perAccount = <T>(key: string, all: Record<string, T>): PerAccount<T> => ({
  get: () => all[account] ?? null,
  set: (v) => { if (v == null) delete all[account]; else all[account] = v; store({ [key]: all }); },
});

const savedAt = (v: string) => Number(/"savedAt":(\d+)/.exec(v)?.[1] ?? 0);
