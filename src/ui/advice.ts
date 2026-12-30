import { itemName, type Advice } from "../advice";
import { PET_NAME, SET_NAME } from "../gamedata";
import { pct, type Item } from "../item";
import type { Fought } from "../gear";
import { showTime } from "../goals";
import { showPrice } from "../market";
import { nameOf, potential, stageName, type Hero, type Pet } from "../power";
import { RARITIES, SLOT_NAME } from "../rules";
import { h } from "./dom";
import { equipGoal, heroGoal, petGoal, refineGoal, type Goal } from "./guide";

export type See = (goals: Goal[]) => void;

const row = (main: string | (string | HTMLElement)[], value = "", note = "", go?: () => void) => {
  const name = h("span", {}, ...[main].flat());
  return h("div", { className: go ? "adv see" : "adv" }, name, h("b", {}, value), go && h("button", { className: "btn x", type: "button", "aria-label": `Ver no jogo: ${name.textContent}`, onclick: go }, "Ver"), note && h("small", {}, note));
};
const group = (title: string, rows: HTMLElement[], unit = "") => (rows.length ? [h("section", {}, h("h3", {}, title, unit && h("span", {}, unit)), ...rows)] : []);
const gain = (v: number) => `+${pct(v)}`;
const tint = (r: number, text: string) => h("i", { style: `color:${RARITIES[r].color}` }, text);
const item = (x: Item) => tint(x.r, itemName(x));
const pet = (x: Pet) => tint(x.r, PET_NAME[x.sp] ?? "Pet");
const hero = (x: Hero) => tint(x.r, nameOf(x));

const count = (n: number) => (n === 1 ? "1 item" : `${n} itens`);

function spare({ spare: s }: Advice) {
  const fuse = new Map<number, Item[]>();
  for (const it of s.fuse) fuse.set(it.r, [...(fuse.get(it.r) ?? []), it]);
  return [
    s.list.length && row("Anunciar", count(s.list.length), s.list.slice(0, 3).map(itemName).join(", ") + (s.list.length > 3 ? "..." : "")),
    ...[...fuse].sort((a, b) => b[0] - a[0]).map(([r, l]) => row(["Combinar ", tint(r, RARITIES[r].name)], count(l.length))),
    s.sell.length && row("Vender", count(s.sell.length)),
  ].filter((x) => !!x);
}

function farm({ farm: f, modes: m }: Advice) {
  const levels = [...new Set(m.dungeons.map((d) => d.level))].sort((a, b) => a - b);
  const rate = (v: number, unit: string, now?: number) => `${showPrice(Math.round(v))} ${unit}${now && v > now * 1.01 ? ` (+${pct(v / now - 1)})` : ""}`;
  return [
    f.gold && row(stageName(f.gold.stage), rate(f.gold.perMin, "ouro/min", f.now?.gold)),
    f.xp && row(stageName(f.xp.stage), rate(f.xp.perMin, "EXP/min", f.now?.xp)),
    f.tryStage != null && row(stageName(f.tryStage), "Vale testar"),
    m.tower > 0 && row("Torre", `Até o andar ${m.tower}`),
    m.dungeons.length > 0 && row("Masmorras", "Vale testar", levels.map((n) => `Nível ${n}: ${m.dungeons.filter((d) => d.level === n).map((d) => SLOT_NAME[d.slot]).join(", ")}`).join(". ")),
  ].filter((x) => !!x);
}

/** Só os conselhos que o botão Aplicar resolve. */
export const canApply = (a: Advice | null) => !!a && a.swaps.length + a.outfits.length + a.equips.length + a.pets.length + a.skills.length > 0;
const swapsText = (n: number) => (n === 1 ? "1 troca para testar" : `${n} trocas para testar`);

export function adviceBody(f: Fought | null, see: See, test: () => void): HTMLElement[] {
  const a = f?.advice;
  if (!f || !a) return [h("p", {}, "Não consegui ler sua equipe.")];
  const groups = [
    ...group("Farmar", farm(a)),
    ...group("Treinar para o futuro", a.trains.map((t) => {
      const el = row([hero(t.hero), " no lugar de ", hero(t.over)], gain(t.gain), `Potencial ${potential(t.hero)} contra ${potential(t.over)}. ${t.level <= t.hero.lv ? "Já é mais forte" : `Passa no nível ${t.level}${t.hours == null ? "" : `, em ${showTime(t.hours)}`}`}`, () => see([heroGoal(t.hero.id)]));
      el.title = `Compara só os heróis, no mesmo nível, sem itens nem pet. Só ganha EXP quem está na equipe.`;
      return el;
    }), "mesmo nível, sem itens"),
    ...group("Equipe", [
      ...a.swaps.map((s) => row([hero(s.in), " no lugar de ", hero(s.out)], gain(s.gain), s.gear ? `Com os itens de ${nameOf(s.out)}` : "", () => see([heroGoal(s.in.id)]))),
    ], "poder"),
    ...group("Habilidades", a.skills.map(({ hero: x, build }) => {
      const el = row([build.names.join(" e "), " em ", hero(x)], "", "", () => see([heroGoal(x.id)]));
      el.title = build.note ? `Build de mapa que o jogo recomenda. O jogo mediu: ${build.note}.` : "Build de mapa que o jogo recomenda.";
      return el;
    }), "build do jogo"),
    ...group("Equipar", [
      f.waiting > 0 && h("div", { className: "adv see" }, h("span", {}, swapsText(f.waiting)), h("b", {}, ""), h("button", { className: "btn x", type: "button", title: "Simula lutas com o motor do jogo e só mostra os itens que vencerem.", onclick: test }, "Testar")),
      f.gain > 0 && row("Força em batalha", gain(f.gain)),
      ...a.outfits.map((o) => row([`Conjunto ${SET_NAME[o.family]} em `, hero(o.hero)], gain(o.gain), o.swaps.map(itemName).join(", "), () => see(o.swaps.map((x) => equipGoal(x.id!, o.hero.id))))), ...a.equips.map((e) => row([item(e.item), ` em ${nameOf(e.hero)}`], e.gain ? gain(e.gain) : "", e.old ? `Sai ${itemName(e.old)}` : "", () => see([equipGoal(e.item.id!, e.hero.id)])))].filter((x) => !!x)),
    ...group("Pets", a.pets.map((p) => row([pet(p.pet), ` em ${nameOf(p.hero)}`], gain(p.gain), p.old ? `Sai ${PET_NAME[p.old.sp] ?? "Pet"}` : "", () => see([petGoal()]))), "poder"),
    ...group("Refinar", a.refines.map((r) => row([item(r.item), ` de ${nameOf(r.hero)}`], gain(r.gain),
      `${pct(r.chance)} de chance, ${r.frag} fragmentos em média${r.missing ? `, faltam ${r.missing}` : ""}`, () => see([refineGoal(r.item.id!)]))), "poder"),
    ...group("Itens sobrando", spare(a)),
  ];
  return groups.length ? groups : [h("p", {}, "Nada para melhorar agora.")];
}
