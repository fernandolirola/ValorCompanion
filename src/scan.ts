import { itemLines, refineOf, type Item } from "./item";
import { parsePrice, type Currency, type Listing } from "./market";
import { parseItem } from "./parse";
import { heroKey, itemKey, whenOf, type Paid } from "./paid";
import type { Same } from "./prices";
import { potential, type Hero } from "./power";
import { AGENTS, PET_LINE } from "./gamedata";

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
  const r = rarityOf(el);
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

/** Onde o jogo não mostra o Potencial: na equipe da aba Heróis e na Forja. Na barra da equipe, ele aparece ao passar o mouse. */
export const HEROES = '.tmc, .fg-ic[data-tip^="pot:"]';

export function potentialOf(el: HTMLElement, heroes: Hero[]): number | null {
  const id = Number(el.matches(".tmc") ? el.dataset.id : el.dataset.tip!.slice(4)), hero = heroes.find((h) => h.id === id);
  return hero ? potential(hero) : null;
}

export const LISTINGS = '.mkc[data-act="mkOpen"]:not(.mkc-fr)';

export function listingOf(el: HTMLElement, it: Item | null): Listing | null {
  const cur = el.querySelector(".mkc-p .mk-cur"), r = rarityOf(el);
  const price = parsePrice(text(cur)), what = goods(el, it);
  if (!el.dataset.id || !price || Number.isNaN(r) || !what) return null;
  return {
    id: el.dataset.id, name: text(el.querySelector(".mkc-n b")), r, price, cur: currencyOf(cur!),
    auction: !!el.querySelector(".mkc-auc"), mine: el.classList.contains("mine"),
    ...what,
  };
}

const rarityOf = (el: Element) => Number(/(?:^|\s)r(\d)(?:\s|$)/.exec(el.className)?.[1] ?? NaN);
const currencyOf = (el: Element): Currency => (el.classList.contains("dia") ? "dia" : "gold");
const heroStats = (el: Element | null) => [...(el?.querySelectorAll("i") ?? [])].map((i) => Number(/\d+/.exec(text(i))?.[0]));

function heroTraits(el: Element) {
  const name = text(el.querySelector("b")), all = [...el.querySelectorAll("small")].map(text).join(" "), agent = AGENTS.find((a) => a[0] === name.replace(/ Brilhante$/, ""));
  return { pot: Number(text(el.querySelector(".mkc-pot b"))), role: agent?.[1], lv: Number(/(?:Nv|[Nn]ível) (\d+)/.exec(all)?.[1] ?? 1), bright: / Brilhante$/.test(name) };
}

const PET_LINES = new Set(Object.values(PET_LINE));
function petTraits(el: HTMLElement) {
  const lines = shown(el)?.lines.map((l) => /^(.+) \+[\d,]+%$/.exec(l)?.[1] ?? ""), name = text(el.querySelector("b"));
  return lines?.length && lines.every((l) => PET_LINES.has(l)) ? { lines, name: name.replace(/^\u2726 | Brilhante$/g, ""), bright: /^\u2726 | Brilhante$/.test(name) } : null;
}

/** O que está à venda. O nome do pet vem sem a marca de brilhante, então passa por cima do nome lido do cartão. */
function goods(el: HTMLElement, it: Item | null) {
  if (el.querySelector(".mkc-pot b")) return { kind: "hero" as const, ...heroTraits(el) };
  if (it) return { kind: "item" as const, item: it };
  const pet = petTraits(el);
  return pet && { kind: "pet" as const, ...pet };
}

/** Os atributos do que está no cartão ou na janela, para achar a compra. */
export function boughtKey(el: HTMLElement): string | null {
  const r = rarityOf(el), b = heroStats(el.querySelector(".mkc-b"));
  if (Number.isNaN(r)) return null;
  if (b.length) return heroKey(r, b);
  const lines = shown(el)?.lines;
  return lines?.length ? itemKey(r, lines) : null;
}

export const BUY = '#modal [data-act="mkBuy"]';

/** A compra que o botão Comprar vai fazer. */
export function buying(button: Element): Omit<Paid, "at"> | null {
  const top = button.closest(".mkm")?.querySelector<HTMLElement>(".mkm-top"), cur = button.closest(".mkm-buy")?.querySelector(".mk-cur");
  const key = top && boughtKey(top), price = parsePrice(text(cur ?? null));
  return key && price ? { key, price, cur: currencyOf(cur!) } : null;
}

export const HISTORY = "#panel .mkh:has(.mkh-k.buy)";

export function historyOf(el: Element, now = Date.now()): Paid | null {
  const cur = el.querySelector(".mkh-v .mk-cur"), price = parsePrice(text(cur)), small = el.querySelector(".mkh-st"), r = rarityOf(el);
  if (!cur || !price || !small || small.classList.contains("muted") || Number.isNaN(r)) return null;
  const hero = /^Nível \d+ · Potencial \d+ · (.+)$/.exec(text(small));
  const key = hero ? heroKey(r, hero[1].split(" · ").map((s) => Number(/\d+/.exec(s)?.[0]))) : itemKey(r, byDot(small));
  return { key, price, cur: currencyOf(cur), at: whenOf([...el.querySelectorAll("small")].map(text).join(" "), now) };
}

/** O anúncio que a janela de compra ou de venda mostra. Na venda, a moeda é a escolhida e ainda não há preço. */
export function offerOf(top: HTMLElement, it: Item | null): { listing: Listing; selling: boolean } | null {
  const box = top.closest(".mkm"), selling = !!box?.querySelector('[data-act="mkSellGo"], [data-act="ptSellGo"]'), r = rarityOf(top);
  const ask = box?.querySelector(".mkm-buy .mk-cur"), cur = selling ? box!.querySelector<HTMLElement>('[data-k="cur"].on')?.dataset.v : ask && currencyOf(ask), what = goods(top, it);
  if (!cur || Number.isNaN(r) || !what) return null;
  const id = box!.querySelector<HTMLElement>('[data-act="mkBuy"]')?.dataset.id ?? "";
  return { selling, listing: { id, name: text(top.querySelector("b")), r, cur: cur === "dia" ? "dia" : "gold", price: 0, auction: false, mine: selling, ...what } };
}

/** O preço do meio das vendas, que o jogo mostra ao anunciar um item ou herói. */
export function soldOf(save: Map<number, Item>): { listing: Listing; price: number; same: Same } | null {
  const box = document.querySelector("#modal .mk-sug"), head = box?.querySelector(".mk-sug-h"), top = box?.closest(".mkm")?.querySelector<HTMLElement>(".mkm-top");
  if (!box || !head || !top || text(head.querySelector("b")) !== "Preço sugerido") return null;
  const offer = offerOf(top, itemOf(top, save)), key = boughtKey(top), about = text(box.querySelector("small"));
  const price = Number(box.querySelector<HTMLElement>('[data-act="mkSugUse"]')?.dataset.v) || parsePrice(text(head.querySelector(".mk-cur")));
  // As vendas de brilhantes usam outros grupos, com o mesmo texto na tela.
  if (!offer || !key || !price || offer.listing.bright) return null;
  return { listing: { ...offer.listing, id: `${offer.listing.cur} ${key}` }, price, same: { q: /potencial/.test(about), step: /nível|refino/.test(about), name: /mesmo herói|mesma peça/.test(about) } };
}
