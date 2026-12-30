import { itemLines, refineOf, type Item } from "./item";
import { parsePrice, type Listing } from "./market";
import { parseItem } from "./parse";
import { potential, type Hero } from "./power";
import { ROLES, ROLE_NAME } from "./rules";

export const CARDS = ".icard:not(.vmc), .drop, .cxi, .mkc, .mkm-top, .im-top, .pick, .fg-ic, .eqs, .eqr, .eqp-it";
export const FILTERED = ".icard, .drop, .cxi, .mkc, .pick, .fg-ic";

const text = (el: Element | null) => (el?.textContent ?? "").trim().replace(/\s+/g, " ");
const byBreak = (el: Element | null) => {
  if (!el) return [];
  const own = [...el.querySelectorAll(".vc-l")];
  if (own.length) return own.map(text);
  const out = [""];
  for (const n of el.childNodes) n.nodeName === "BR" ? out.push("") : (out[out.length - 1] += n.textContent ?? "");
  return out.map((s) => s.trim().replace(/\s+/g, " ")).filter(Boolean);
};
// "Único · Passo Sincronizado" usa o mesmo separador das linhas.
const DOT = /(?<!Único) · /;
const byDot = (el: Element) => { const own = [...el.querySelectorAll(".vc-l")]; return own.length ? own.map(text) : text(el).split(DOT); };

const smallLines = (el: Element) => [...el.querySelectorAll("small")].find((s) => /^(★ )?[+-]\d|%/.test(text(s)));

type Shown = { title: string; lines: string[]; plus: boolean };

function shown(el: Element): Shown | null {
  const c = el.classList;
  if (c.contains("icard")) return { title: text(el.querySelector(".in")), lines: [...el.querySelectorAll(".iln")].map(text), plus: true };
  if (c.contains("im-top")) return { title: text(el.querySelector("h2")), lines: [...el.querySelectorAll(".lines > li")].map(text), plus: true };
  if (c.contains("mkc") || c.contains("mkm-top")) return { title: text(el.querySelector("b")), lines: byBreak(el.querySelector(".mkc-l")), plus: true };
  if (c.contains("cxi")) return { title: text(el.querySelector("b")), lines: byBreak(el.querySelector(".cxi-l")), plus: true };
  if (c.contains("drop") || c.contains("pick")) {
    const small = smallLines(el);
    return { title: text(el.querySelector("b")), lines: small ? byDot(small) : [], plus: false };
  }
  return null;
}

const line = (nodes: (Node | string)[]) => { const s = document.createElement("span"); s.className = "vc-l"; s.append(...nodes); return s; };

function wrap(box: Element, dot: boolean): HTMLElement[] {
  const done = [...box.querySelectorAll<HTMLElement>(".vc-l")];
  if (done.length) return done;
  const groups: (Node | string)[][] = [[]];
  for (const n of box.childNodes) {
    if (n.nodeName === "BR") groups.push([]);
    else if (dot && n.nodeType === Node.TEXT_NODE) n.textContent!.split(DOT).forEach((t, i) => { if (i) groups.push([]); if (t) groups[groups.length - 1].push(t); });
    else groups[groups.length - 1].push(n);
  }
  const spans = groups.filter((g) => g.length).map(line);
  box.replaceChildren(...spans);
  return spans;
}

/** Um elemento por linha de atributo mostrada no cartão. */
export function lineEls(el: HTMLElement): HTMLElement[] {
  const c = el.classList;
  if (c.contains("icard")) return [...el.querySelectorAll<HTMLElement>(".iln")];
  if (c.contains("im-top")) return [...el.querySelectorAll<HTMLElement>(".lines > li")];
  const box = c.contains("drop") || c.contains("pick") ? smallLines(el) : el.querySelector(".mkc-l, .cxi-l");
  return box ? wrap(box, box.tagName === "SMALL" && !box.className) : [];
}

function idOf(el: HTMLElement): number {
  const d = el.dataset, tagged = /^item:(\d+)$/.exec(d.tip ?? "") ?? /^item:(\d+)$/.exec(d.drag ?? "");
  return Number(tagged?.[1] ?? d.pid ?? (d.act === "item" || d.act === "mselTog" ? d.id : NaN));
}

export function itemOf(el: HTMLElement, save: Map<number, Item>): Item | null {
  const r = Number(/(?:^|\s)r(\d)(?:\s|$)/.exec(el.className)?.[1] ?? NaN);
  if (Number.isNaN(r)) return null;
  const s = shown(el), saved = save.get(idOf(el));
  if (saved && saved.r === r && saved.s) {
    if (s?.lines.length) {
      if (itemLines(saved).join("|") === s.lines.join("|")) return saved;
    } else if (refineOf(saved) === Number(/\+(\d)/.exec(text(el.querySelector(".rft")))?.[1] ?? 0)) return saved;
  }
  if (!s?.lines.length) return null;
  // Sem o refino no nome não dá para desfazer a conta, a não ser que o item nunca tenha passado pela Forja.
  if (!s.plus && !el.matches(".drop")) return null;
  return parseItem(s.title, r, s.lines);
}

export const HEROES = '.agc, .tmc, .pcard, .fg-ic[data-tip^="pot:"], .im-top';

/** O Potencial que o jogo mostra ou, na Forja e na equipe, o calculado do save. */
export function potentialOf(el: HTMLElement, heroes: Hero[]): number | null {
  const chip = el.querySelector(".agc-pot, .pc-pot"), id = Number(/^pot:(\d+)$/.exec(el.dataset.tip ?? "")?.[1] ?? (el.matches(".tmc") ? el.dataset.id : NaN));
  const line = el.matches(".im-top") ? /^Potencial (\d+)$/.exec([...el.querySelectorAll(".lines > li")].map(text).find((t) => t.startsWith("Potencial")) ?? "")?.[1] : null;
  const shown = chip ? text(chip) : line;
  if (shown) return Number(shown);
  const hero = heroes.find((h) => h.id === id);
  return hero ? potential(hero) : null;
}

export const LISTINGS = '.mkc[data-act="mkOpen"]:not(.mkc-fr)';

export function listingOf(el: HTMLElement, it: Item | null): Listing | null {
  const cur = el.querySelector(".mkc-p .mk-cur"), r = Number(/(?:^|\s)r(\d)(?:\s|$)/.exec(el.className)?.[1] ?? NaN);
  const pot = el.querySelector(".mkc-pot b"), price = parsePrice(text(cur));
  if (!el.dataset.id || !price || Number.isNaN(r) || (!it && !pot)) return null;
  const role = text(el.querySelector(".mkc-n small")).split(" · ")[0];
  return {
    id: el.dataset.id, kind: pot ? "hero" : "item", name: text(el.querySelector(".mkc-n b")), r, price, cur: cur!.classList.contains("dia") ? "dia" : "gold",
    auction: !!el.querySelector(".mkc-auc"), mine: el.classList.contains("mine"),
    ...(pot ? { pot: Number(text(pot)), role: ROLES.find((k) => ROLE_NAME[k] === role) } : { item: it! }),
  };
}
