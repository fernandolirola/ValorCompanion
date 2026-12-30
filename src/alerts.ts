import type { Save } from "./advice";

export const CHEST_ALERTS: Record<string, string> = { dourado: "Baú Dourado", vermelho: "Baú Vermelho" };
export const BOOST_ALERTS: Record<string, string> = { xp: "EXP", gold: "ouro", frag: "fragmentos" };
export const BAG_FREE = 5, BOOST_LEFT = 10;
export type AlertKind = "chest" | "bag" | "boost";
export type Alert = { kind: AlertKind; text: string };

/** Diz o que mudou desde a última leitura: baú pronto, mochila enchendo e boost acabando. A primeira leitura só anota o estado. */
export function makeAlerts(now = () => Date.now()) {
  let was: Map<string, number> | null = null;
  return (s: Save): Alert[] => {
    const on: (Alert & { key: string; level: number })[] = [], add = (kind: AlertKind, key: string, level: number, text: string) => on.push({ kind, key, level, text });
    if (typeof s.play === "number" && s.cd) for (const k in CHEST_ALERTS) if (s.play >= (s.cd[k] ?? 0)) add("chest", k, 1, `${CHEST_ALERTS[k]} pronto`);
    const room = (key: string, have: number, cap: number | undefined, many: string) => {
      if (!cap) return;
      const free = cap - have;
      // Sem espaço, o jogo vende sozinho o que chega.
      if (free <= 0) add("bag", key, 2, `${many}: sem espaço`);
      else if (free <= BAG_FREE) add("bag", key, 1, `${many}: ${free === 1 ? "só cabe mais 1" : `só cabem mais ${free}`}`);
    };
    room("items", s.items.length, s.invCap, "Mochila"); room("heroes", s.heroes.length, s.heroCap, "Heróis");
    // O boost de 30% e o de 25% correm um depois do outro, então conta o que termina por último.
    for (const k in BOOST_ALERTS) {
      const left = Math.max(+(s.bst?.[k] ?? 0) || 0, +(s.bst?.[`${k}3`] ?? 0) || 0) - now();
      if (left > 0 && left <= BOOST_LEFT * 6e4) add("boost", `boost ${k}`, 1, `Boost de ${BOOST_ALERTS[k]} acaba em ${Math.ceil(left / 6e4)} min`);
    }
    const news = was ? on.filter((x) => x.level > (was!.get(x.key) ?? 0)) : [];
    was = new Map(on.map((x) => [x.key, x.level]));
    return news.map(({ kind, text }) => ({ kind, text }));
  };
}
