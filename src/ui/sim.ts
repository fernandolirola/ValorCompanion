import type { Kept, Save } from "../advice";
import type { Tested } from "../gear";
import { goalOf, type Before } from "../goto";
import { pct } from "../item";
import { nameOf, stageName } from "../power";
import { RARITIES } from "../rules";
import { makeSim } from "../sim/client";
import type { Op, Told } from "../sim/types";
import { h } from "./dom";

type Deps = { game: () => Save | null; home: () => ParentNode; change: (goal: Before, done: string) => void; tested: (k: Kept) => void; geared: (t: Tested) => void };
const OPS: [Op, string, string][] = [
  ["stages", "Fases", "Até onde a equipe vence e quais fases liberadas rendem mais, sem perder."],
  ["items", "Itens", "Testa no mapa a escolha do botão do jogo, a nossa e trocas avulsas do inventário. O que vencer aparece em Equipar."],
  ["team", "Equipe", "Testa a reserva no lugar de cada titular no mapa."],
  ["skills", "Habilidades", "Testa todos os pares de habilidades de cada herói no mapa."],
  ["tower", "Torre", "Testa heróis e habilidades na equipe da Torre."],
  ["dungeon", "Masmorras", "Testa heróis e habilidades nas seis masmorras. O jogo usa a mesma equipe em todas."],
  ["cross", "Travessia", "Testa os trios da Travessia atual, com kits e habilidades."],
];
const TOWER_OPENS = 100;
const num = (v: number) => (Math.round(v * 10) / 10).toString().replace(".", ",");
const row = (main: string | (string | HTMLElement)[], value = "", note = "") => h("div", { className: "adv" }, h("span", {}, ...[main].flat()), h("b", {}, value), note && h("small", {}, note));
const tint = (r: number, text: string) => h("i", { style: `color:${RARITIES[r].color}` }, text);

/** Lutas simuladas com o motor do próprio jogo, em uma página isolada da extensão. */
export function makeSimBox({ game, home, change, tested, geared }: Deps) {
  const sim = makeSim(home), out = h("div", {}), text = h("p", { role: "status" }), bar = h("progress", { max: 1, value: 0, "aria-label": "Simulação" });
  const stop = h("button", { className: "btn", type: "button", onclick: () => sim.stop() }, "Parar"), live = h("div", { className: "simrun", hidden: true }, bar, stop);
  const picks = OPS.map(([op, label, title]) => h("button", { className: "chip", type: "button", title, "aria-pressed": "false", onclick: () => void run(op) }, label));
  const box = h("section", { className: "sim" }, h("h3", {}, "Simular batalhas"), h("div", { className: "three" }, ...picks), live, text, out);
  const say = (s: string) => { text.textContent = s; };

  function show(t: Told, s: Save) {
    const hero = (id: number) => { const x = s.heroes.find((o) => o.id === id)!; return tint(x.r, nameOf(x)); };
    if (t.kind === "stages") {
      const best = (label: string, k: "gold" | "xp") => {
        const b = t[k], now = t.now?.[k] ?? 0;
        return b ? [row(label, stageName(b.stage), b.stage === t.now?.stage ? "Você já está nela" : now > 0 && b[k] > now * 1.01 ? `+${pct(b[k] / now - 1)} sobre a fase atual` : "")] : [];
      };
      return [row("Vence até", t.limit < 0 ? "Nenhuma" : stageName(t.limit)), ...best("Mais ouro", "gold"), ...best("Mais EXP", "xp")];
    }
    if (t.kind === "items") return [t.better ? row("Força em batalha", `+${pct(t.tested.gain)}`, "As trocas estão em Equipar") : h("p", {}, "Nenhuma troca venceu os itens de agora.")];
    if (t.kind === "cross") return [row("Lutas vencidas no teste", pct(t.wins)), ...t.team.map((r) => row([tint(r.r, r.name)], `Kit ${r.kit}`, r.skills.join(" e ")))];
    const score = t.kind === "tower" ? ["Andar", num(Math.max(0, t.from)), num(t.to)] : t.kind === "dungeon" ? ["Nível médio", num(Math.max(0, t.from)), num(t.to)] : null;
    if (!t.better) return [score && row(score[0], score[1]), h("p", {}, "Não achei mudança que ajude.")].filter((x) => !!x);
    const rows = t.squad.flatMap((u, i) => {
      const old = t.base[i], ab = t.skills[u.id].join(" e ");
      if (u.id !== old.id) return [row([hero(u.id), " no lugar de ", hero(old.id)], "", t.kind === "team" ? "" : ab)];
      return JSON.stringify(u.ab) === JSON.stringify(old.ab) ? [] : [row([hero(u.id)], "", ab)];
    });
    const go = (label: string, done: string) => h("button", { className: "btn go", type: "button", onclick: () => { clear(); if (t.kind === "skills") tested(Object.fromEntries(t.squad.map((u) => [u.id, u.ab]))); change(goalOf(s, t.base, t.squad), done); } }, label);
    return [score ? row(score[0], `${score[1]} para ${score[2]}`) : row("Força em batalha", `+${pct(Math.exp(t.to - t.from) - 1)}`), ...rows,
      t.kind === "team" && go("Aplicar equipe", "Equipe trocada."), t.kind === "skills" && go("Aplicar habilidades", "Habilidades trocadas.")].filter((x) => !!x);
  }
  const clear = () => { say(""); out.replaceChildren(); picks.forEach((p) => p.setAttribute("aria-pressed", "false")); };

  async function run(op: Op) {
    const s = game();
    if (sim.busy()) return;
    clear();
    if (!s || s.party.every((id) => id == null)) return say("Não consegui ler sua equipe.");
    if (op === "tower" && (s.prog?.max ?? 0) < TOWER_OPENS) return say(`A Torre abre em ${stageName(TOWER_OPENS)}.`);
    picks[OPS.findIndex((o) => o[0] === op)].setAttribute("aria-pressed", "true");
    for (const p of picks) p.disabled = true;
    bar.removeAttribute("value"); live.hidden = false; say("");
    const copy = structuredClone(s);
    try {
      const t = await sim.run(op, copy, (p) => { bar.value = p; });
      if (t) out.replaceChildren(...show(t, copy)); else clear();
      if (t?.kind === "items") geared(t.tested);
    } catch (e) {
      console.error("ValorCompanion", e);
      say(e instanceof Error && e.message.endsWith(".") ? e.message : "A simulação falhou.");
    } finally { live.hidden = true; for (const p of picks) p.disabled = false; }
  }
  /** O teste de itens pedido pelo Aplicar conselhos. */
  async function gear(s: Save, part: (p: number) => void): Promise<Tested | null> {
    const t = await sim.run("items", s, part);
    if (t?.kind !== "items") return null;
    geared(t.tested);
    return t.tested;
  }
  return { box, gear, stop: () => sim.stop(), start: (op: Op) => void run(op), owns: (el: Element | null) => !!el && box.contains(el) };
}
