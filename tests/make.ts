import type { Save } from "../src/advice";
import type { Item } from "../src/item";
import type { Hero } from "../src/power";

export const hero = (id: number, a: number, over: Partial<Hero> = {}): Hero => ({ id, a, r: 4, b: [60, 60, 60, 60, 60, 60], lv: 50, eq: {}, ...over });
export const sword = (id: number, atk: number, over: object = {}): Item => ({ id, s: "arma", r: 4, nm: "Adagas Sombrias", st: { atk, as: 22, crit: 22 }, eq: 0, ...over }) as Item;
/** Uma equipe com as cinco funções. */
export const team = (make = hero) => [make(1, 5), make(2, 2), make(3, 3), make(4, 0), make(5, 8)];
export const save = (over: Partial<Save> = {}): Save => ({ items: [], heroes: team(), party: [1, 2, 3, 4, 5], prog: { max: 30, cur: 10 }, rend: {}, ...over });
