import type { Kept, Save } from "../advice";
import { alive } from "../alive";
import { confirmed, planAdvice, type Plan, type Step } from "../apply";
import type { Tested } from "../gear";
import { planTo, snapshot, type Before } from "../goto";
import { h } from "./dom";

const FIND = 8000, GAP = 250, SAVE = 45000, KEEP = 24 * 36e5;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const wait = async <T>(get: () => T | null | false | undefined, ms: number, stop: () => boolean): Promise<T | null> => {
  for (const end = Date.now() + ms; ;) {
    const v = get();
    if (v) return v;
    if (stop() || Date.now() > end) return null;
    await sleep(60);
  }
};

type Deps = { game: () => Save | null; redraw: () => void; before: () => Before | null; keep: (b: Before | null) => void; kept: () => Kept; test: (s: Save, part: (p: number) => void) => Promise<Tested | null>; halt: () => void };
type Job = { plan: (s: Save) => Promise<Plan & { lost?: number }>; none: string; done: (n: number) => string; undo?: boolean };
const ADVICE: Omit<Job, "plan"> = { none: "Nada para aplicar.", done: (n) => `${n} de ${n} aplicados.` };

/** Os botões que mudam a equipe clicando nos botões do próprio jogo. */
export function makeApply({ game, redraw, before, keep, kept, test, halt }: Deps) {
  let phase: "idle" | "run" | "check" = "idle", stopped = false, any = false, seen: Save | null = null, undoable = false;
  const text = h("p", { role: "status" }), button = h("button", { className: "btn go", type: "button", onclick: () => { if (phase === "run") { stopped = true; halt(); return; }
    void run({ ...ADVICE, plan: (s) => planAdvice(s, kept(), (x) => test(x, (p) => say(`Testando itens em batalha: ${Math.round(p * 100)}%`))) }); } });
  const back = h("button", { className: "btn", type: "button", title: "Volta a equipe para como estava antes da última mudança feita por aqui.", onclick: () => {
    const was = before();
    if (was) void run({ plan: async (s) => planTo(s, was), none: "Nada para desfazer.", done: () => "Desfeito.", undo: true });
  } }, "Desfazer");
  const box = h("div", { className: "apply" }, button, back, text);
  const say = (s: string) => { text.textContent = s; };
  const set = (p: typeof phase) => {
    phase = p;
    button.textContent = p === "run" ? "Parar" : "Aplicar conselhos";
    button.classList.toggle("go", p !== "run");
    button.disabled = p === "check";
    paint();
    redraw();
  };
  const halted = () => stopped ||= !alive();
  /** Só oferece desfazer enquanto a equipe ainda está diferente da guardada. */
  const canUndo = () => {
    const s = game(), was = before();
    if (s === seen) return undoable && !!was;
    seen = s;
    return undoable = !!s && !!was && Date.now() - was.at < KEEP && planTo(s, was).steps.length > 0;
  };
  const paint = () => { button.hidden = !any && phase === "idle"; back.hidden = phase !== "idle" || !canUndo(); };

  async function click(step: Step): Promise<boolean> {
    for (const [i, at] of step.clicks.entries()) {
      const el = await wait(() => document.querySelector<HTMLElement>(at), FIND, halted);
      if (!el || halted()) return false;
      el.click();
      // O jogo refaz a janela quando aceita o último clique.
      if (i === step.clicks.length - 1 && !(await wait(() => !el.isConnected, FIND, () => false))) return false;
      await sleep(GAP);
    }
    return true;
  }

  async function run(job: Job) {
    const save = game();
    if (!save || phase !== "idle") return;
    if (document.querySelector("#modal:not(.hidden)")) return say("Feche a janela aberta no jogo e tente de novo.");
    stopped = false; say("Preparando..."); set("run");
    let done = 0, end = "", want: Save | null = null;
    try {
      const plan = await job.plan(save), total = plan.steps.length, lost = plan.lost ? ` ${plan.lost === 1 ? "1 item, pet ou herói não existe" : `${plan.lost} itens, pets ou heróis não existem`} mais.` : "";
      if (halted()) { say("Parado."); return; }
      if (!total) { say(job.none + lost); return; }
      if (!job.undo) keep(snapshot(save, plan.end));
      for (const step of plan.steps) {
        if (halted()) break;
        say(`${done + 1} de ${total}: ${step.label}`);
        if (!(await click(step))) { if (!stopped) end = `Parei em "${step.label}": o jogo não aceitou o clique. ${done} de ${total} feitos.`; break; }
        done++;
      }
      document.querySelector<HTMLElement>('#modal:not(.hidden) [data-act="closeModal"]')?.click();
      if (done === total) want = plan.end;
      else end ||= `Parado. ${done} de ${total} feitos.`;
      say(want ? "Conferindo no save do jogo..." : end); set("check");
      // Até o jogo salvar, a lista ainda mostra o que já foi aplicado.
      const old = game(), now = await wait(() => { const g = game(); return g !== old && g; }, SAVE, () => false);
      const sure = !!want && !!now && confirmed(want, now);
      if (want) say(sure ? job.done(total) + lost : "Terminei os cliques, mas o save não confirmou tudo. Confira a equipe.");
      if (sure && job.undo) keep(null);
    } catch (e) {
      console.error("ValorCompanion", e);
      say("Não consegui terminar.");
    } finally { seen = null; set("idle"); }
  }

  button.textContent = "Aplicar conselhos";
  button.title = "Troca heróis, itens, pets e habilidades. Não refina, vende nem combina.";
  const change = (goal: Before, done: string) => run({ plan: async (s) => planTo(s, goal), none: "Sua equipe já está assim.", done: () => done });
  return { box, button, change, busy: () => phase !== "idle", clear: () => { if (phase === "idle") say(""); }, show(has: boolean) { any = has; paint(); } };
}
