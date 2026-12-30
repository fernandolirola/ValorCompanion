import { itemName, type Save } from "./advice";
import type { Plan, Step } from "./apply";
import { PET_NAME } from "./gamedata";
import { wear } from "./gear";
import type { Item } from "./item";
import { nameOf, type Hero, type Pet } from "./power";
import type { Squad } from "./sim/search";

type Look = { id: number; eq: Record<string, number>; pt?: string; ab?: number[] };
/** Como a equipe estava antes de uma mudança: só ids, para caber no armazenamento. */
export type Before = { at: number; party: (number | null)[]; heroes: Look[]; pins: number[] };

const worn = (eq: Record<string, number> = {}) => Object.entries(eq).filter(([, id]) => id);
const look = (h: Hero): Look => ({ id: h.id, eq: Object.fromEntries(worn(h.eq)), ...(h.pt && { pt: h.pt }), ...(h.ab && { ab: [...h.ab] }) });
const flat = (l: Look) => JSON.stringify([l.id, worn(l.eq).sort(([x], [y]) => (x < y ? -1 : 1)), l.pt ?? "", l.ab ?? ""]);
const same = (a: Look, b: Look) => flat(a) === flat(b);
/** Itens, pet e habilidades de um herói em um texto, para comparar. */
export const lookKey = (h: Hero) => flat(look(h));

const bar = (h: Hero, act: string, key: string) => `#partyBar [data-act="${act}"][${key}="${h.id}"]`;
const slotOf = (h: Hero, k: string) => [bar(h, "hero", "data-id"), `#modal [data-act="slot"][data-id="${h.id}"][data-slot="${k}"]`];
export const equipStep = (h: Hero, it: Item): Step => ({ label: `${itemName(it)} em ${nameOf(h)}`, clicks: [...slotOf(h, it.s), `#modal [data-act="equipTo"][data-id="${it.id}"][data-h="${h.id}"]:not([disabled])`] });
export const petStep = (h: Hero, id: string, pet: Pet): Step => ({ label: `Pet ${PET_NAME[pet.sp] ?? ""} em ${nameOf(h)}`.replace("  ", " "), clicks: [bar(h, "ptHero", "data-h"), `#modal [data-act="ptEq"][data-id="${id}"][data-h="${h.id}"]`] });
/** pass diz se os itens do titular vão junto. null quando o jogo não pergunta. */
export const swapStep = (h: Hero, out: Hero, slot: number, pass: boolean | null): Step => ({ label: `${nameOf(h)} no lugar de ${nameOf(out)}`, clicks: [
  `#partyBar [data-act="pcSwap"][data-slot="${slot}"]`, `#modal [data-act="pcSwapDo"][data-id="${h.id}"][data-slot="${slot}"]`,
  ...(pass == null ? [] : [pass ? `#modal [data-act="eqPass"][data-in="${h.id}"][data-out="${out.id}"]` : `#modal [data-act="eqPassNo"][data-in="${h.id}"]`]),
] });

/** Guarda a equipe e todo herói que o plano muda. */
export function snapshot(from: Save, to: Save, now = Date.now()): Before {
  const after = new Map(to.heroes.map((h) => [h.id, look(h)]));
  const heroes = from.heroes.map(look).filter((l) => from.party.includes(l.id) || to.party.includes(l.id) || (after.has(l.id) && !same(l, after.get(l.id)!)));
  const ids = new Set(heroes.flatMap((l) => Object.values(l.eq)));
  return { at: now, party: [...from.party], heroes, pins: from.items.filter((it) => it.pn && ids.has(it.id!)).map((it) => it.id!) };
}

/** A equipe que a simulação escolheu, no mesmo formato da equipe guardada. */
export function goalOf(s: Save, base: Squad, squad: Squad, now = Date.now()): Before {
  const hero = (id: number) => s.heroes.find((h) => h.id === id)!, heroes: Look[] = [];
  squad.forEach((u, i) => {
    const old = base[i], h = hero(u.id), mine = Object.fromEntries(worn(h.eq));
    if (u.id === old.id) { if (JSON.stringify(u) !== JSON.stringify(old)) heroes.push({ ...look(h), eq: { ...u.eq }, ab: [...u.ab] }); return; }
    const lent = worn(u.eq).some(([k, id]) => mine[k] !== id), out = hero(old.id);
    // O jogo devolve ao titular o que o novato usava nos mesmos espaços.
    heroes.push({ ...look(h), eq: lent ? { ...mine, ...u.eq } : mine, ab: [...u.ab] }, { ...look(out), eq: lent ? Object.fromEntries(Object.entries(mine).filter(([k]) => old.eq[k])) : look(out).eq });
  });
  const next = new Map(base.map((u, i) => [u.id, squad[i].id])), ids = new Set(heroes.flatMap((l) => Object.values(l.eq)));
  return { at: now, party: s.party.map((id) => (id == null ? null : next.get(id) ?? id)), heroes, pins: s.items.filter((it) => it.pn && ids.has(it.id!)).map((it) => it.id!) };
}

export function cleanBefore(v: unknown): Record<string, Before> {
  if (!v || typeof v !== "object") return {};
  return Object.fromEntries(Object.entries(v).filter(([, b]) => b && typeof b.at === "number" && Array.isArray(b.party) && Array.isArray(b.heroes) && Array.isArray(b.pins)));
}

/** Os cliques que trocam as habilidades. Muda o herói recebido. */
export function skillSteps(h: Hero, ab: number[]): Step[] {
  if (h.ab?.length !== 2) return [];
  return ab.flatMap((a, i) => {
    if (h.ab![i] === a) return [];
    if (h.ab![1 - i] === a) h.ab![1 - i] = h.ab![i];
    h.ab![i] = a;
    return [{ label: `Habilidades de ${nameOf(h)}`, clicks: [`#partyBar [data-act="hero"][data-id="${h.id}"]`, `#modal [data-act="abPick"][data-id="${h.id}"][data-i="${a}"]:not(.abp)`, `#modal [data-act="abSlot"][data-id="${h.id}"][data-s="${i}"]`] }];
  });
}

/** Os cliques que levam o save de agora até a equipe guardada. Pula o que foi vendido ou combinado nesse meio tempo. */
export function planTo(save: Save, before: Before): Plan & { lost: number } {
  const s = structuredClone(save), goal = structuredClone(before), steps: Step[] = [];
  const hero = (id: number | null) => s.heroes.find((h) => h.id === id), item = (id?: number) => s.items.find((x) => x.id === id);
  let lost = 0;
  const wants = goal.heroes.filter((l) => hero(l.id));
  lost += goal.heroes.length - wants.length;
  for (const l of wants) {
    l.eq = { ...l.eq };
    for (const [k, id] of worn(l.eq)) if (!item(id)) { delete l.eq[k]; lost++; }
    if (l.pt && !s.pets?.[l.pt]) { delete l.pt; lost++; }
  }
  const claimed = new Set(wants.flatMap((l) => Object.values(l.eq)));

  function dress(l: Look) {
    const h = hero(l.id)!, name = nameOf(h);
    for (const [k, id] of worn(l.eq)) {
      const it = item(id)!, old = item(h.eq[k]);
      if (h.eq[k] === id) continue;
      steps.push(equipStep(h, it));
      wear(s, h, it);
      if (old) old.pn = 0;
      it.pn = 0;
      if (goal.pins.includes(id)) { steps.push({ label: `Fixar ${itemName(it)} em ${name}`, clicks: [...slotOf(h, k), `#modal [data-act="pinItem"][data-id="${id}"][data-h="${h.id}"]`] }); it.pn = 1; }
    }
    // Item que outro herói vai receber sai daqui sozinho.
    for (const [k, id] of worn(h.eq)) if (!l.eq[k] && !claimed.has(id)) {
      steps.push({ label: `Tirar ${itemName(item(id)!)} de ${name}`, clicks: [...slotOf(h, k), `#modal [data-act="unequip"][data-h="${h.id}"][data-slot="${k}"]`] });
      item(id)!.eq = 0; delete h.eq[k];
    }
    if ((l.pt ?? "") !== (h.pt ?? "")) {
      if (l.pt) {
        steps.push(petStep(h, l.pt, s.pets![l.pt]));
        for (const x of s.heroes) if (x.pt === l.pt) delete x.pt;
        h.pt = l.pt;
      } else if (!wants.some((x) => x.pt === h.pt)) { steps.push({ label: `Tirar o pet de ${name}`, clicks: [bar(h, "ptHero", "data-h"), `#modal [data-act="ptHeroOff"][data-h="${h.id}"]`] }); delete h.pt; }
    }
    if (l.ab?.length === 2) steps.push(...skillSteps(h, l.ab));
  }

  const asks = (out: Hero) => s.set?.eqAsk !== false && worn(out.eq).some(([, x]) => item(x));
  /** O jogo passa todos os itens do titular de uma vez. Serve quando o novato quer todos eles. */
  const passes = (id: number, out: Hero) => { const l = wants.find((x) => x.id === id); return !!l && asks(out) && worn(out.eq).every(([key, x]) => l.eq[key] === x); };
  const pass = (h: Hero, out: Hero) => {
    for (const [key, id] of worn(out.eq)) {
      const old = item(h.eq[key]);
      item(id)!.eq = h.id; h.eq[key] = id;
      if (old) { old.eq = out.id; out.eq[key] = old.id!; } else delete out.eq[key];
    }
  };

  function put(id: number, k: number) {
    const h = hero(id)!, out = hero(s.party[k])!, all = passes(id, out);
    steps.push(swapStep(h, out, k, asks(out) ? all : null));
    s.party[k] = id;
    if (all) pass(h, out);
  }
  // O jogo não aceita dois heróis iguais na equipe, então o lugar do igual tem preferência.
  const twin = (id: number) => s.party.findIndex((x) => hero(x)?.a === hero(id)!.a);

  // Os itens só mudam pela barra da equipe: quem não fica na equipe se troca enquanto está nela.
  for (const l of wants.filter((x) => !goal.party.includes(x.id))) {
    if (same(look(hero(l.id)!), l)) continue;
    const at = s.party.indexOf(l.id), heir = hero(goal.party[at] ?? null);
    if (heir && !s.party.includes(heir.id) && passes(heir.id, hero(l.id)!)) {
      const a = structuredClone(heir), b = structuredClone(hero(l.id)!);
      for (const [key, id] of worn(b.eq)) { const old = a.eq[key]; a.eq[key] = id; if (old) b.eq[key] = old; else delete b.eq[key]; }
      if (same(look(b), l)) continue;
    }
    if (!s.party.includes(l.id)) {
      const open = s.party.findIndex((x, i) => x !== goal.party[i]), k = twin(l.id) >= 0 ? twin(l.id) : Math.max(0, open);
      put(l.id, k);
    }
    dress(l);
  }
  for (let left = goal.party.length; left > 0; left--) {
    const todo = goal.party.flatMap((id, k) => (id != null && hero(id) && s.party[k] != null && !s.party.includes(id) ? [{ id, k }] : []));
    const next = todo.find(({ id, k }) => twin(id) < 0 || twin(id) === k);
    if (!next) break;
    put(next.id, next.k);
  }
  for (const l of wants) if (s.party.includes(l.id)) dress(l);
  return { steps, end: s, lost };
}
