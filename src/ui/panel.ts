import { matches, newRule, type Rule } from "../filter";
import type { Item } from "../item";
import { caps, newTarget, parsePrice, showPrice, type Target } from "../market";
import { RARITIES, ROLES, ROLE_NAME, SLOTS, SLOT_NAME, STATS, STAT_NAME, type Role, type Slot } from "../rules";
import { advise, type Kept, type Save } from "../advice";
import { adviceBody, canApply, type See } from "./advice";
import { makeApply } from "./apply";
import type { Before } from "../goto";
import type { Day } from "../history";
import type { Aim } from "../goals";
import { h, icon } from "./dom";
import { makeGoals } from "./goals";
import { makeSimBox } from "./sim";
import { fought, type Tested } from "../gear";
import { historyBody } from "./history";
import type { Options } from "./marks";

export type State = { opt: Options; rules: Rule[]; targets: Target[] };
type Deps = { state: State; items: () => Iterable<Item>; game: () => Save | null; days: () => Day[]; pricesReady: () => boolean; onScreen: (target: string) => number; changed: () => void; aims: () => Aim[]; saveAims: (a: Aim[]) => void; before: () => Before | null; keep: (b: Before | null) => void; kept: () => Kept; saveKept: (k: Kept) => void; tested: () => Tested | null; saveTested: (t: Tested) => void; see: See; stopSee: () => void };
type Tab = "rules" | "targets" | "advice" | "history";
const isTarget = (r: Rule): r is Target => "maxGold" in r;

const READY: [string, Partial<Rule>][] = [
  ["Quase perfeitos", { minQ: 90 }],
  ["Bons para DPS", { role: "dps", minRole: 80, minR: 4 }],
  ["Bons para Tanque", { role: "tank", minRole: 80, minR: 4 }],
];

function summary(r: Rule): string {
  const hero = isTarget(r) && r.kind === "hero";
  const p = [
    isTarget(r) && r.q ? `"${r.q}"` : "",
    r.minR ? `${RARITIES[r.minR].name} ou melhor` : "",
    r.slot && !hero ? SLOT_NAME[r.slot] : "",
    hero ? "" : r.stats.map((k) => STAT_NAME[k]).join(" e "),
    r.minQ ? `${hero ? "potencial" : "qualidade"} ${r.minQ}+` : "",
    hero && r.role ? ROLE_NAME[r.role] : "",
    !hero && r.role && r.minRole ? `${ROLE_NAME[r.role]} ${r.minRole}+` : "",
  ].filter(Boolean);
  return p.join(", ") || (hero ? "Qualquer herói" : "Qualquer item");
}

function priceText(t: Target): string {
  const max = caps(t), p = [max.gold ? `${showPrice(max.gold)} de ouro` : "", max.dia ? `${showPrice(max.dia)} diamantes` : ""].filter(Boolean);
  return (p.length ? `Até ${p.join(" ou ")}. ` : t.cur ? `Só ${t.cur === "dia" ? "diamante" : "ouro"}. ` : "") + (t.under ? `${t.under}% abaixo do estimado. ` : "");
}

export function makePanel({ state, items, game, days, pricesReady, onScreen, changed, aims, saveAims, before, keep, kept, saveKept, tested, saveTested, see, stopSee }: Deps) {
  let tab: Tab = "rules", editing = "", removed: { rule: Rule; at: number } | null = null;
  let live: (() => void)[] = [], advised: Save | null = null, drawnDays: Day[] | null = null;
  const list = () => (tab === "targets" ? state.targets : state.rules) as Rule[];
  const body = h("div", { id: "vc-body", role: "tabpanel" });
  const show = (t: Tab) => { tab = t; editing = ""; removed = null; changed(); draw(); panel.scrollTop = 0; };
  const tabs = ([["rules", "Filtros"], ["targets", "Sniper"], ["advice", "Conselhos"], ["history", "Evolução"]] as [Tab, string][]).map(([t, label]) =>
    ({ t, el: h("button", { type: "button", role: "tab", "aria-controls": "vc-body", onclick: () => show(t) }, label) }));
  const step = (e: KeyboardEvent) => {
    const at = tabs.findIndex((x) => x.t === tab), to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to == null) return;
    e.preventDefault();
    const next = tabs[(to + tabs.length) % tabs.length];
    show(next.t); next.el.focus();
  };
  const button = h("button", { className: "open", type: "button", title: "ValorCompanion (Alt+Q)", "aria-label": "ValorCompanion", "aria-expanded": "false", onclick: () => toggle() }, icon("star"));
  const head = h("header", {}, h("div", { className: "tabs", role: "tablist", "aria-label": "ValorCompanion", onkeydown: step }, ...tabs.map((x) => x.el)),
    h("button", { className: "btn x sq", type: "button", "aria-label": "Fechar", onclick: () => toggle(false) }, icon("close")));
  const panel = h("section", { className: "panel", hidden: true, "aria-label": "ValorCompanion" }, head, body, h("p", { className: "made" }, "made by zezaovlr"));

  const sum = (r: Rule) => {
    if (isTarget(r)) {
      if (!caps(r).gold && !caps(r).dia && !r.under) return [`${summary(r)}. `, h("b", {}, "Falta o preço")];
      if (r.under && !pricesReady()) return [`${summary(r)}. ${priceText(r)}`, h("b", {}, "Juntando preços do Mercado")];
      const n = onScreen(r.id);
      return [`${summary(r)}. ${priceText(r)}`, h("b", {}, `${n} na tela`)];
    }
    let n = 0;
    for (const it of items()) if (matches(it, { ...r, on: true })) n++;
    return [`${summary(r)}. `, h("b", {}, n === 1 ? "1 item seu" : `${n} itens seus`)];
  };

  const add = (r: Rule, edit: boolean) => { list().push(r); editing = edit ? r.id : ""; removed = null; changed(); draw(); };
  const option = (value: string | number, label: string, on: boolean) => h("option", { value: String(value), selected: on }, label);
  const check = (label: string, on: boolean, set: (v: boolean) => void) =>
    h("label", { className: "check" }, h("input", { type: "checkbox", checked: on, onchange: (e: Event) => { set((e.target as HTMLInputElement).checked); changed(); } }), h("span", {}, label));

  function form(r: Rule, refresh: () => void) {
    const upd = () => { changed(); refresh(); };
    const select = (label: string, opts: HTMLOptionElement[], set: (v: string) => void) =>
      h("label", {}, h("span", {}, label), h("select", { onchange: (e: Event) => { set((e.target as HTMLSelectElement).value); upd(); } }, ...opts));
    const range = (label: string, value: number, set: (v: number) => void, max = 100, unit = "+") => {
      const out = h("b", {}, value ? `${value}${unit}` : "qualquer");
      return h("label", {}, h("span", {}, label, out), h("input", { type: "range", min: "0", max: String(max), step: "5", value: String(value), oninput: (e: Event) => {
        const v = +(e.target as HTMLInputElement).value;
        out.textContent = v ? `${v}${unit}` : "qualquer"; set(v); upd();
      } }));
    };
    const roleRange = range("Nota na função", r.minRole, (v) => { r.minRole = v; });
    roleRange.hidden = !r.role;
    const money = (label: string, value: number, set: (v: number) => void) => {
      const note = h("b", {}, value ? showPrice(value) : "");
      return h("label", {}, h("span", {}, label, note), h("input", { type: "text", inputMode: "text", placeholder: "ex.: 50K", value: value ? showPrice(value) : "", oninput: (e: Event) => {
        const raw = (e.target as HTMLInputElement).value, v = parsePrice(raw);
        note.textContent = v ? showPrice(v) : raw.trim() ? "valor inválido" : ""; set(v); upd();
      } }));
    };
    const target = isTarget(r) ? r : null, hero = target?.kind === "hero";
    return h("div", { className: "form", tabIndex: -1 },
      h("label", {}, h("span", {}, "Nome"), h("input", { type: "text", maxLength: 40, value: r.name, oninput: (e: Event) => { r.name = (e.target as HTMLInputElement).value; upd(); } })),
      target && h("div", { className: "two" },
        select("Procurar", [option("item", "Itens", !hero), option("hero", "Heróis", hero)], (v) => { target.kind = v as Target["kind"]; draw(); }),
        h("label", {}, h("span", {}, "Nome contém"), h("input", { type: "text", maxLength: 40, value: target.q, placeholder: "qualquer", oninput: (e: Event) => { target.q = (e.target as HTMLInputElement).value; upd(); } }))),
      target && select("Moeda", [option("", "Ouro ou diamante", !target.cur), option("gold", "Ouro", target.cur === "gold"), option("dia", "Diamante", target.cur === "dia")], (v) => { target.cur = v as Target["cur"]; draw(); }),
      target && h("div", { className: target.cur ? "" : "two" },
        target.cur !== "dia" && money("Ouro até", target.maxGold, (v) => { target.maxGold = v; }),
        target.cur !== "gold" && money("Diamante até", target.maxDia, (v) => { target.maxDia = v; })),
      target && range("Abaixo do preço estimado", target.under, (v) => { target.under = v; }, 60, "% ou mais"),
      h("div", { className: hero ? "" : "two" },
        select("Raridade mínima", RARITIES.slice(0, 7).map((x, i) => option(i, i ? x.name : "Qualquer", i === r.minR)), (v) => { r.minR = +v; }),
        !hero && select("Tipo", [option("", "Qualquer", !r.slot), ...SLOTS.map((s) => option(s, SLOT_NAME[s], s === r.slot))], (v) => { r.slot = v as Slot | ""; })),
      !hero && h("fieldset", {}, h("legend", {}, "Atributos obrigatórios"), h("div", { className: "two chips" }, ...STATS.map((k) =>
        h("button", { className: "chip", type: "button", "aria-pressed": String(r.stats.includes(k)), onclick: (e: Event) => {
          r.stats = r.stats.includes(k) ? r.stats.filter((x) => x !== k) : [...r.stats, k];
          (e.currentTarget as HTMLElement).setAttribute("aria-pressed", String(r.stats.includes(k))); upd();
        } }, STAT_NAME[k])))),
      range(hero ? "Potencial mínimo" : "Qualidade mínima", r.minQ, (v) => { r.minQ = v; }),
      select("Função", [option("", "Qualquer", !r.role), ...ROLES.map((k) => option(k, ROLE_NAME[k], k === r.role))], (v) => { r.role = v as Role | ""; roleRange.hidden = !v; }),
      !hero && roleRange,
      target && h("label", { className: "check" }, h("input", { type: "checkbox", checked: target.auction, onchange: (e: Event) => { target.auction = (e.target as HTMLInputElement).checked; upd(); } }), h("span", {}, "Incluir leilões")),
      h("div", { className: "row" },
        h("button", { className: "btn go", type: "button", onclick: () => { editing = ""; changed(); draw(); } }, "Pronto"),
        h("button", { className: "btn", type: "button", onclick: () => { const at = list().indexOf(r); list().splice(at, 1); removed = { rule: r, at }; editing = ""; changed(); draw(); } }, target ? "Excluir alvo" : "Excluir filtro")));
  }

  function ruleCard(r: Rule) {
    const name = h("span", {}, r.name || "Sem nome"), info = h("p", { className: "sum" }, ...sum(r));
    const refresh = () => { name.textContent = r.name || "Sem nome"; info.replaceChildren(...sum(r)); };
    live.push(refresh);
    const toggleOn = h("input", { type: "checkbox", checked: r.on, onchange: () => { r.on = toggleOn.checked; changed(); refresh(); } });
    return h("div", { className: "rule" },
      h("div", { className: "top" }, h("label", { className: "check" }, toggleOn, name),
        editing !== r.id && h("button", { className: "btn x", type: "button", "aria-label": `Editar ${r.name}`, onclick: () => { editing = r.id; draw(); } }, "Editar")),
      info, editing === r.id && form(r, refresh));
  }

  const undo = () => removed ? [h("div", { className: "undo" }, tab === "rules" ? "Filtro excluído." : "Alvo excluído.",
    h("button", { className: "btn x", type: "button", onclick: () => { list().splice(removed!.at, 0, removed!.rule); removed = null; changed(); draw(); } }, "Desfazer"))] : [];

  function filters() {
    const { opt, rules } = state;
    return [
      check("Notas e faixas nos itens", opt.marks, (v) => { opt.marks = v; }),
      check("Dica ao passar o mouse", opt.tips, (v) => { opt.tips = v; }),
      check("Escurecer itens fora do filtro", opt.dim, (v) => { opt.dim = v; }),
      check("Avisar baú Dourado e Vermelho", opt.alerts, (v) => { opt.alerts = v; }),
      check("Avisar mochila cheia", opt.bag, (v) => { opt.bag = v; }),
      check("Avisar boost acabando", opt.boost, (v) => { opt.boost = v; }),
      ...undo(), ...rules.map(ruleCard),
      h("div", { className: rules.length ? "row" : "two chips" },
        h("button", { className: "btn go", type: "button", onclick: () => add(newRule("Novo filtro"), true) }, "Novo filtro"),
        ...(rules.length ? [] : READY.map(([n, p]) => h("button", { className: "btn", type: "button", onclick: () => add({ ...newRule(n), ...p }, false) }, n)))),
    ];
  }

  function sniper() {
    const { opt, targets } = state;
    return [
      check("Som ao achar", opt.sound, (v) => { opt.sound = v; }),
      targets.length ? "" : h("p", { className: "help" }, "Crie um alvo e clique em Atualizar no Mercado do jogo para conferir os anúncios."),
      ...undo(), ...targets.map(ruleCard),
      h("div", { className: "row" }, h("button", { className: "btn go", type: "button", onclick: () => add(newTarget("Novo alvo"), true) }, "Novo alvo")),
    ];
  }

  const testGear = async (s: Save, part: (p: number) => void) => {
    const a = advise(s, kept());
    if (!a || !fought(a, s, tested()).waiting) return tested();
    // Sem o simulador, o resto dos conselhos ainda pode ser aplicado.
    return sim.gear(s, part).catch((e) => { console.error("ValorCompanion", e); return null; });
  };
  const apply = makeApply({ game, before, keep, kept, test: testGear, halt: () => sim.stop(), redraw: () => { if (tab === "advice" && !panel.hidden) draw(); } });
  const sim = makeSimBox({ game, home: () => panel.getRootNode() as ShadowRoot, change: (goal, done) => void apply.change(goal, done), tested: saveKept, geared: (t) => { saveTested(t); if (tab === "advice" && !panel.hidden && !apply.busy()) draw(); } });
  function advice() {
    if (apply.busy()) return [apply.box];
    advised = game();
    const a = advised && advise(advised, kept()), f = a && fought(a, advised!, tested());
    apply.show(canApply(f && f.advice) || !!f?.waiting);
    return [apply.box, sim.box, ...adviceBody(f, (goals) => { toggle(false); see(goals); }, () => sim.start("items"))];
  }

  const goals = makeGoals({ game, days, aims, save: saveAims });
  let aimed: Save | null = null;
  function evolution() {
    drawnDays = days(); aimed = game();
    goals.refresh();
    return [goals.box, ...historyBody(drawnDays)];
  }

  function draw() {
    live = [];
    const active = (panel.getRootNode() as ShadowRoot).activeElement as HTMLButtonElement | null, inside = body.contains(active);
    for (const { t, el } of tabs) { el.setAttribute("aria-selected", String(t === tab)); el.tabIndex = t === tab ? 0 : -1; }
    body.replaceChildren(...(tab === "rules" ? filters() : tab === "targets" ? sniper() : tab === "advice" ? advice() : evolution()));
    const form = body.querySelector<HTMLElement>(".form");
    if (form) panel.scrollTop += form.parentElement!.getBoundingClientRect().top - head.getBoundingClientRect().bottom - 8;
    if ((apply.box.contains(active) || sim.owns(active)) && active!.isConnected && !active!.hidden && !active!.disabled) active!.focus({ preventScroll: true });
    else if (inside) (form ?? tabs.find((x) => x.t === tab)!.el).focus({ preventScroll: true });
  }

  function toggle(on = panel.hidden) {
    panel.hidden = !on;
    button.setAttribute("aria-expanded", String(on));
    if (on) { stopSee(); apply.clear(); return draw(); }
    if (editing) { editing = ""; changed(); }
    if (panel.contains((panel.getRootNode() as ShadowRoot).activeElement)) button.focus();
  }
  panel.addEventListener("keydown", (e) => { if (e.key === "Escape") toggle(false); });
  return { button, panel, toggle, editing: () => editing, tick: () => {
    if (panel.hidden) return;
    if (tab === "targets") live.forEach((f) => f());
    if (tab === "advice" && !apply.busy() && game() !== advised) draw();
    if (tab === "history") { if (days() !== drawnDays && !goals.box.querySelector("form")) draw(); else if (game() !== aimed) { aimed = game(); goals.refresh(); } }
  } };
}
