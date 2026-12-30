import type { Day } from "../history";
import { pct } from "../item";
import { showPrice } from "../market";
import { h, svg } from "./dom";

const W = 320, H = 64, PAD = 6;
const date = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
const time = (d: string) => Date.parse(`${d}T00:00:00Z`);

function trend(name: string, points: { d: string; v: number }[]) {
  const last = points[points.length - 1], first = points[0], value = h("output", {});
  const read = (p: { d: string; v: number }, note: string) => value.replaceChildren(showPrice(Math.round(p.v)), note && h("small", {}, note));
  const change = last.v / first.v - 1, rest = () => read(last, points.length > 1 && Number.isFinite(change) ? `${change >= 0 ? "+" : ""}${pct(change)}` : "");
  rest();
  const head = [h("h3", {}, name), value];
  if (points.length < 2) return h("section", { className: "trend" }, ...head);

  const lo = Math.min(...points.map((p) => p.v)), hi = Math.max(...points.map((p) => p.v)), from = time(first.d), span = time(last.d) - from;
  const at = points.map((p) => ({ x: PAD + ((time(p.d) - from) / span) * (W - 2 * PAD), y: hi === lo ? H / 2 : H - PAD - ((p.v - lo) / (hi - lo)) * (H - 2 * PAD) }));
  const hair = svg("line", { class: "hair", y1: 0, y2: H, visibility: "hidden" }), dot = svg("circle", { class: "dot", r: 5 });
  const chart = svg("svg", { viewBox: `0 0 ${W} ${H}`, tabindex: 0, role: "img", "aria-label": `${name}: ${showPrice(Math.round(first.v))} em ${date(first.d)}, ${showPrice(Math.round(last.v))} em ${date(last.d)}` });
  chart.append(svg("line", { class: "base", x1: 0, x2: W, y1: H, y2: H }), hair, svg("polyline", { class: "line", points: at.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ") }), dot);
  let on = points.length - 1;
  const show = (i: number, active: boolean) => {
    on = i;
    dot.setAttribute("cx", String(at[i].x)); dot.setAttribute("cy", String(at[i].y));
    hair.setAttribute("x1", String(at[i].x)); hair.setAttribute("x2", String(at[i].x)); hair.setAttribute("visibility", active ? "visible" : "hidden");
    active ? read(points[i], date(points[i].d)) : rest();
  };
  const leave = () => show(points.length - 1, false);
  show(on, false);
  chart.addEventListener("pointermove", (e) => {
    const box = chart.getBoundingClientRect(), x = (((e as PointerEvent).clientX - box.left) / box.width) * W;
    show(at.reduce((b, p, i) => (Math.abs(p.x - x) < Math.abs(at[b].x - x) ? i : b), 0), true);
  });
  chart.addEventListener("pointerleave", leave);
  chart.addEventListener("blur", leave);
  chart.addEventListener("keydown", (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[(e as KeyboardEvent).key];
    if (step) { e.preventDefault(); show(Math.max(0, Math.min(points.length - 1, on + step)), true); }
  });
  return h("section", { className: "trend" }, ...head, chart as unknown as HTMLElement, h("small", { className: "ends" }, h("span", {}, date(first.d)), h("span", {}, date(last.d))));
}

export function historyBody(days: Day[]): HTMLElement[] {
  const pick = (k: "power" | "gold" | "xp") => days.flatMap((x) => (x[k] ? [{ d: x.d, v: x[k]! }] : []));
  const rows = ([["Poder", "power"], ["Ouro/min", "gold"], ["EXP/min", "xp"]] as const).flatMap(([name, k]) => { const p = pick(k); return p.length ? [trend(name, p)] : []; });
  if (!rows.length) return [h("p", {}, "Não consegui ler sua equipe.")];
  return days.length < 2 ? [...rows, h("p", {}, "O gráfico aparece a partir do segundo dia.")] : rows;
}
