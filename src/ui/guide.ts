const LIMIT = 60000;
const shown = (el: HTMLElement) => el.getClientRects().length > 0;

/** Do último passo para o primeiro. O destaque fica no passo mais avançado que estiver na tela. */
export type Goal = string[];

// No celular as abas ficam dentro do grupo Heróis.
const tab = (name: string) => [`.nv[data-tab="${name}"]:not(.on)`, `.vn-g > [data-tab="agentes"]:not(.on)`];
export const equipGoal = (item: number, hero: number): Goal => [`[data-act="equipTo"][data-id="${item}"][data-h="${hero}"]:not([disabled])`, `#panel .icard[data-id="${item}"]`, ...tab("itens")];
export const refineGoal = (item: number): Goal => [`#panel .fg-ic[data-id="${item}"]`, ...tab("forja")];
export const heroGoal = (hero: number): Goal => [`#panel :is(.tmc, .agc, .hcard)[data-id="${hero}"]`, ...tab("agentes")];
export const petGoal = (): Goal => tab("pets");

export function makeGuide() {
  let goals: Goal[] = [], on: HTMLElement | null = null, last = false, timer = 0;
  const clear = () => { on?.removeAttribute("data-vc-see"); on = null; };
  const stop = () => { goals = []; clearTimeout(timer); clear(); };

  function mark() {
    if (!goals.length) return;
    let next: HTMLElement | null = null, at = 0;
    for (; at < goals[0].length && !next; at++) next = [...document.querySelectorAll<HTMLElement>(goals[0][at])].find(shown) ?? null;
    if (next === on) return;
    clear();
    if (!next) return;
    on = next; last = at === 1;
    on.setAttribute("data-vc-see", "");
    clearTimeout(timer); timer = window.setTimeout(stop, LIMIT);
    const r = on.getBoundingClientRect();
    if (r.top < 90 || r.bottom > innerHeight - 20) on.scrollIntoView({ block: "center" });
  }

  document.addEventListener("click", (e) => {
    if (!on?.contains(e.target as Node) || !last) return;
    goals.shift(); clear();
    goals.length ? mark() : stop();
  }, true);
  return { stop, mark, start(list: Goal[]) { stop(); goals = [...list]; mark(); } };
}
