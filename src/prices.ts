import { quality, refineOf } from "./item";
import { boostOf } from "./gamedata";
import type { Listing } from "./market";

/** [anúncio, grupo, nome ou tipo, qualidade, preço, dia] */
export type Seen = [string, string, string, number, number, number];
const DAY = 864e5, KEEP_DAYS = 14, KEEP = 3000, NEED = 8, BAND = 10;

export function priceKey(l: Listing): { group: string; sub: string; q: number } | null {
  const q = l.kind === "hero" ? l.pot : l.item && quality(l.item);
  if (q == null) return null;
  // Refino alto muda o preço, então +0 a +3, +4 a +6 e +7 a +9 não se misturam.
  const rf = l.item ? Math.floor(Math.max(0, refineOf(l.item) - 1) / 3) : 0;
  // Hidra, Infinito e Travessia são mais fortes que as peças comuns da mesma raridade.
  return { group: `${l.kind}|${l.r}|${rf}|${l.cur}${l.item && boostOf(l.item.nm) > 1 ? "|x" : ""}`, sub: l.item?.s ?? l.name, q };
}

const median = (n: number[]) => { const s = n.sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export function makePrices(saved: unknown, save: (rows: Seen[]) => void, now = Date.now) {
  const rows = new Map<string, Seen>(), cut = Math.floor(now() / DAY) - KEEP_DAYS;
  for (const r of Array.isArray(saved) ? saved as Seen[] : []) if (Array.isArray(r) && r.length === 6 && r[4] > 0 && r[5] >= cut) rows.set(r[0], r);

  /** Preço do meio dos anúncios parecidos que você já viu, ou null se ainda são poucos. */
  function normal(l: Listing): number | null {
    const k = priceKey(l);
    if (!k) return null;
    const near = [...rows.values()].filter((r) => r[0] !== l.id && r[1] === k.group && Math.abs(r[3] - k.q) <= BAND);
    const same = near.filter((r) => r[2] === k.sub), use = same.length >= NEED ? same : near;
    return use.length >= NEED ? median(use.map((r) => r[4])) : null;
  }

  function add(list: Listing[]) {
    let fresh = false;
    for (const l of list) {
      const k = !l.auction && !l.mine && priceKey(l);
      if (!k) continue;
      const old = rows.get(l.id), day = Math.floor(now() / DAY);
      if (old && old[4] === l.price && old[5] === day) continue;
      rows.delete(l.id);
      rows.set(l.id, [l.id, k.group, k.sub, k.q, l.price, day]);
      fresh = true;
    }
    if (!fresh) return;
    for (const id of rows.keys()) { if (rows.size <= KEEP) break; rows.delete(id); }
    save([...rows.values()]);
  }
  return { normal, add, size: () => rows.size };
}
export type Prices = ReturnType<typeof makePrices>;
