import { heroPower, levelXp, type Hero } from "./power";

const bare = (h: Hero, lv: number) => heroPower({ ...h, lv }, []);

/** O Poder dá números maiores a certas funções com os mesmos atributos, então divide pelo de um herói neutro da mesma função. */
const worth = (h: Hero, lv: number, r: number, stat: number) => bare(h, lv) / bare({ ...h, r, b: h.b.map(() => stat) }, lv);

/** Quanto a é mais forte que b no mesmo nível, sem itens nem pet: item troca de dono, e raridade, função e atributos ficam. */
export function outlook(a: Hero, b: Hero): number {
  const lv = Math.max(a.lv, b.lv), r = Math.max(a.r, b.r), all = [...a.b, ...b.b], stat = all.reduce((x, y) => x + y, 0) / all.length;
  return worth(a, lv, r, stat) / worth(b, lv, r, stat) - 1;
}

/** O nível em que a passa b como ele está hoje, os dois sem itens, e a EXP que falta até lá. */
export function catchUp(a: Hero, b: Hero): { level: number; xp: number } | null {
  const goal = bare(b, b.lv);
  let xp = -(a.xp ?? 0);
  for (let lv = a.lv; lv <= Math.max(a.lv, b.lv); xp += levelXp(lv, a.r), lv++) if (bare(a, lv) >= goal) return { level: lv, xp: lv === a.lv ? 0 : Math.max(0, xp) };
  return null;
}
