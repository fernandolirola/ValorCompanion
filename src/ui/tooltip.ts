import { matchRule, type Rule } from "../filter";
import { lineInfo, quality, refineOf, roleScores, type Item, type Line } from "../item";
import { RARITIES, ROLES, ROLE_NAME, SLOT_NAME, lineColor, tierOf } from "../rules";
import { h } from "./dom";

function row(l: Line) {
  const range = !l.known ? "faixa desconhecida" : l.pos == null ? "" : `${l.lo} a ${l.hi}`;
  return h("li", { className: `${l.max ? "max" : ""}${l.extra ? " extra" : ""}` },
    h("b", {}, `${l.sign}${l.value}`),
    h("span", {}, l.extra ? `★ ${l.name}` : l.name),
    h("em", {}, range),
    l.known && l.pos != null && h("i", { className: "bar" }, h("u", { style: `width:${Math.max(3, Math.round(l.pos * 100))}%;background:${lineColor(l.pos)}` })),
    l.known && l.pos != null && h("small", {}, l.max ? "máx" : `${Math.round(l.pos * 100)}%`));
}

export function tooltipBody(it: Item, rules: Rule[], money: [string, string][] = []): HTMLElement {
  const r = RARITIES[it.r], q = quality(it), t = q == null ? null : tierOf(q), rf = refineOf(it), lines = lineInfo(it), hit = matchRule(it, rules), scores = roleScores(it);
  const best = scores ? Math.max(...Object.values(scores)) : 0;
  return h("div", { className: "tip", style: `--rc:${r.color}` },
    h("header", {},
      h("small", { className: "rar" }, `${r.name} · ${SLOT_NAME[it.s]}${rf ? ` +${rf}` : ""}`),
      t ? h("strong", { style: `color:${t.color}` }, `${q} ${t.name}`) : h("strong", { className: "off" }, "sem nota")),
    h("ul", {}, ...lines.map(row)),
    scores && h("div", { className: "roles" }, ...ROLES.map((k) => h("span", { className: scores[k] === best ? "top" : "" }, ROLE_NAME[k], h("b", {}, String(scores[k]))))),
    ...money.map(([a, b]) => h("p", { className: "money" }, a, h("b", {}, b))),
    hit && h("p", { className: "hit" }, `Filtro: ${hit.name}`));
}

const hits = (a: DOMRect, x: number, y: number, w: number, hgt: number) => x < a.right && x + w > a.left && y < a.bottom && y + hgt > a.top;

export function place(box: HTMLElement, el: Element, mouseX: number) {
  const a = el.getBoundingClientRect(), w = box.offsetWidth, hgt = box.offsetHeight, gap = 8;
  const wide = a.width > 420, left = wide ? mouseX - 24 : a.left, right = wide ? mouseX + 24 : a.right;
  let x = right + gap + w <= innerWidth ? right + gap : left - gap - w;
  x = Math.max(6, Math.min(innerWidth - w - 6, x));
  let y = Math.max(6, Math.min(innerHeight - hgt - 6, a.top));
  const game = document.querySelector(".stip.on")?.getBoundingClientRect();
  if (game && hits(game, x, y, w, hgt)) {
    if (game.bottom + gap + hgt <= innerHeight - 6) y = game.bottom + gap;
    else if (game.right + gap + w <= innerWidth - 6) x = game.right + gap;
    else if (game.left - gap - w >= 6) x = game.left - gap - w;
  }
  box.style.left = `${Math.round(x)}px`;
  box.style.top = `${Math.round(y)}px`;
}
