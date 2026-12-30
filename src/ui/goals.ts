import type { Save } from "../advice";
import { DIFFS } from "../gamedata";
import { GOALS, newAim, progress, showTime, type Aim, type GoalKind } from "../goals";
import type { Day } from "../history";
import { parsePrice } from "../market";
import { known, nameOf } from "../power";
import { teamOf } from "../team";
import { h, icon } from "./dom";

type Deps = { game: () => Save | null; days: () => Day[]; aims: () => Aim[]; save: (a: Aim[]) => void };
const TIP = "Conta com o jogo aberto na fase atual. Poder e fase seguem o crescimento da última semana.";

export function makeGoals({ game, days, aims, save }: Deps) {
  const list = h("div", {}), foot = h("div", {}), box = h("section", { className: "goals" }, h("h3", { title: TIP }, "Metas"), list, foot);
  const option = (value: string | number, label: string) => h("option", { value: String(value) }, label);
  const field = (label: string, el: HTMLElement) => h("label", {}, h("span", {}, label), el);

  function refresh() {
    const s = game(), power = (s && teamOf(s)?.power) ?? 0;
    list.replaceChildren(...(s ? aims() : []).map((aim) => {
      const p = progress(aim, s!, power, days());
      return h("div", { className: "goal" }, h("span", {}, p.title), h("b", { title: TIP }, p.done ? "Feita" : p.hours != null ? showTime(p.hours) : ""),
        h("button", { className: "btn x sq", type: "button", "aria-label": `Excluir meta: ${p.title}`, onclick: () => { save(aims().filter((x) => x.id !== aim.id)); refresh(); } }, icon("close")),
        h("progress", { max: 1, value: p.part, "aria-label": p.title }), p.note && h("small", {}, p.note));
    }));
  }

  const rest = () => foot.replaceChildren(h("button", { className: "btn", type: "button", onclick: () => form("level") }, "Nova meta"));
  function form(kind: GoalKind) {
    const s = game(), party = (s?.party ?? []).map((id) => s!.heroes.find((x) => x.id === id)).filter((x) => !!x && known(x)).map((x) => x!);
    const pick = h("select", { onchange: () => { form(pick.value as GoalKind); foot.querySelector("select")!.focus(); } }, ...Object.entries(GOALS).map(([k, n]) => option(k, n)));
    pick.value = kind;
    const amount = h("input", { type: "text", inputMode: kind === "level" ? "numeric" : "text", placeholder: kind === "level" ? "ex.: 120" : "ex.: 50K" });
    const hero = h("select", {}, ...party.map((x) => option(x.id, `${nameOf(x)}, nível ${x.lv}`)));
    const next = (s?.prog?.max ?? 0) + 10, tier = h("select", {}, ...DIFFS.map((n, i) => option(i, n)));
    const world = h("select", {}, ...Array.from({ length: 20 }, (_, i) => option(i, `Mundo ${i + 1}`))), stage = h("select", {}, ...Array.from({ length: 10 }, (_, i) => option(i, `Fase ${i + 1}`)));
    tier.value = String(Math.min(DIFFS.length - 1, Math.floor(next / 200))); world.value = String(Math.floor((next % 200) / 10)); stage.value = String(next % 10);
    const error = h("small", { role: "alert" });
    const create = () => {
      const value = kind === "stage" ? +tier.value * 200 + +world.value * 10 + +stage.value : parsePrice(amount.value);
      if (!value || (kind === "level" && !hero.value)) { error.textContent = "Digite um valor, como 120 ou 50K."; amount.focus(); return; }
      save([...aims(), newAim(kind, value, +hero.value)]); rest(); refresh(); foot.querySelector("button")!.focus();
    };
    foot.replaceChildren(h("form", { className: "form", onsubmit: (e: Event) => { e.preventDefault(); create(); } }, field("Meta", pick),
      ...(kind === "stage" ? [field("Dificuldade", tier), h("div", { className: "two" }, field("Mundo", world), field("Fase", stage))] : kind === "level" ? [h("div", { className: "two" }, field("Herói", hero), field("Nível", amount))] : [field("Quanto", amount)]),
      error, h("div", { className: "row" }, h("button", { className: "btn go", type: "submit" }, "Criar"), h("button", { className: "btn", type: "button", onclick: () => { rest(); foot.querySelector("button")!.focus(); } }, "Cancelar"))));
  }
  rest();
  return { box, refresh };
}
