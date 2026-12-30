const SVG = "http://www.w3.org/2000/svg";
export function svg(tag: string, at: Record<string, string | number>) {
  const e = document.createElementNS(SVG, tag);
  for (const k in at) e.setAttribute(k, String(at[k]));
  return e;
}
const SHAPE = {
  star: { d: "M8 1.6l1.95 4.1 4.45.6-3.25 3.1.8 4.4L8 11.65 4.05 13.8l.8-4.4L1.6 6.3l4.45-.6z", fill: "currentColor" },
  close: { d: "M4 4l8 8M12 4l-8 8", stroke: "currentColor", "stroke-width": 1.8, "stroke-linecap": "round" },
};
export function icon(name: keyof typeof SHAPE) {
  const e = svg("svg", { class: "ico", viewBox: "0 0 16 16", "aria-hidden": "true" });
  e.append(svg("path", SHAPE[name]));
  return e;
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

type Kid = Node | string | null | undefined | false;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v as EventListener);
    else if (k === "style") e.style.cssText = String(v);
    else if (k in e && k !== "list") (e as unknown as Record<string, unknown>)[k] = v;
    else e.setAttribute(k, String(v));
  }
  e.append(...kids.filter((x): x is Node | string => x != null && x !== false));
  return e;
}
export const closeButton = (label: string, onclick: () => void) => h("button", { className: "btn x sq", type: "button", "aria-label": label, onclick }, icon("close"));
