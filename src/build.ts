import type { Save } from "./advice";
import { BUILDS, type Build } from "./gamedata";
import { nameOf, type Hero } from "./power";

/** A build de mapa do herói. Quem usa a de chefes ou de PvP no jogo fica de fora. */
export function buildOf(s: Pick<Save, "set">, h: Hero): Build | null {
  const mode = s.set?.bld?.[h.id];
  return mode && mode !== "map" ? null : BUILDS[nameOf(h)] ?? null;
}

const flat = (ab: number[]) => [...ab].sort().join();
export const sameSkills = (a: number[] | undefined, b: number[]) => !!a && flat(a) === flat(b);

/** O par escolhido, com a habilidade que continua no mesmo espaço. */
export const inPlace = (now: number[], [a, b]: number[]) => (now[0] === b || now[1] === a ? [b, a] : [a, b]);

/** O par da build, com a habilidade que já está certa no mesmo espaço. null quando não há o que trocar. */
export function buildSkills(b: Build | null, h: Hero): number[] | null {
  if (!b || h.ab?.length !== 2 || sameSkills(h.ab, b.ab)) return null;
  return inPlace(h.ab, b.ab);
}
