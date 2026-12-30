import { matchRule, type Rule } from "../filter";
import { bestRole, lineInfo, pct, quality, type Item } from "../item";
import { CURRENCY, hitTarget, showPrice, type Listing, type Target } from "../market";
import type { Paid, PaidBook } from "../paid";
import { nameOf } from "../power";
import type { Prices } from "../prices";
import { ROLE_SHORT, lineColor, tierOf } from "../rules";
import type { Save } from "../advice";
import { savedGame, savedItems } from "../save";
import { CARDS, FILTERED, HEROES, LISTINGS, boughtKey, itemOf, lineEls, listingOf, offerOf, potentialOf } from "../scan";
import { bestGain, gainFor, spareItems, teamOf, type Team, type Use } from "../team";
import { h } from "./dom";

export type Options = { marks: boolean; tips: boolean; dim: boolean; sound: boolean; alerts: boolean; bag: boolean; boost: boolean };
export type State = { opt: Options; rules: Rule[]; targets: Target[] };
export type Found = { el: HTMLElement; listing: Listing; target: Target };

const setAttr = (el: Element, v: string) => { if ((el.getAttribute("data-vc") ?? "") !== v) v ? el.setAttribute("data-vc", v) : el.removeAttribute("data-vc"); };

function badge(el: HTMLElement, it: Item | null, show: boolean) {
  const old = el.querySelector<HTMLElement>(".vc-q:not(.vc-p)"), q = it && show ? quality(it) : null;
  if (q == null) return old?.remove();
  const t = tierOf(q), small = el.matches(".fg-ic, .eqs, .eqp-it"), label = small ? String(q) : `${q} ${t.name}`;
  const best = small ? null : bestRole(it!), role = best ? `${ROLE_SHORT[best.role]} ${best.score}` : "";
  if (old?.textContent === label && (old.dataset.role ?? "") === role) return;
  old?.remove();
  const b = h("i", { className: "vc-q", style: `--vc:${t.color}` }, label), chip = el.querySelector(".rchip");
  if (role) b.dataset.role = role;
  if (chip) chip.after(b);
  else { b.classList.add("at"); el.append(b); }
}

/** O selo dos itens com o Potencial do herói, que já pesa os atributos pela função. */
function heroBadge(el: HTMLElement, pot: number | null) {
  const old = el.querySelector<HTMLElement>(".vc-p");
  if (pot == null) return old?.remove();
  const t = tierOf(pot), label = el.matches(".fg-ic") ? String(pot) : `${pot} ${t.name}`;
  if (old?.textContent === label) return;
  old?.remove();
  el.append(h("i", { className: "vc-q vc-p at", style: `--vc:${t.color}` }, label));
}

export function paintHeroes(show: boolean, cards: Iterable<HTMLElement> = document.querySelectorAll<HTMLElement>(HEROES)) {
  const heroes = savedGame()?.heroes ?? [];
  for (const el of cards) heroBadge(el, show ? potentialOf(el, heroes) : null);
}

function ranges(el: HTMLElement, it: Item | null, show: boolean) {
  if (!it || !show) return el.querySelectorAll<HTMLElement>("[data-vcr]").forEach((l) => delete l.dataset.vcr);
  const els = lineEls(el), lines = lineInfo(it), extra = it.uq === "sync" ? 1 : 0;
  if (els.length !== lines.length + extra) return;
  lines.forEach((l, i) => {
    const e = els[i], v = l.known && l.pos != null ? `${l.lo} a ${l.hi}` : "";
    if ((e.dataset.vcr ?? "") === v) return;
    if (!v) return void delete e.dataset.vcr;
    e.dataset.vcr = v;
    e.style.setProperty("--vcw", `${Math.ceil(v.length * 5.4) + 8}px`);
    e.style.setProperty("--vcp", `${Math.max(3, Math.round(l.pos! * 100))}%`);
    e.style.setProperty("--vcc", l.max ? "#ffe066" : lineColor(l.pos!));
  });
}

const USE_NAME: Record<Use, string> = { sell: "Vender", fuse: "Combinar", list: "Anunciar" };
type Note = { who: string; gain?: number };

function noteOf(el: HTMLElement, it: Item, t: Team, game: Save, saved: boolean): Note | null | undefined {
  if (el.matches(".pick")) {
    const id = Number(el.querySelector<HTMLElement>("[data-act=equipTo]")?.dataset.h ?? NaN), hero = t.party.find((x) => x.id === id);
    const gain = hero && gainFor(t, it, hero);
    return hero && gain != null && Math.abs(gain) >= 0.001 ? { who: nameOf(hero), gain } : null;
  }
  if (it.eq) return null;
  const best = bestGain(t, it);
  if (best) return { who: nameOf(best.hero), gain: best.gain };
  if (saved && !t.settled()) return undefined;
  const use = saved && spareItems(t, game).get(it.id!);
  return use ? { who: USE_NAME[use] } : null;
}

function note(el: HTMLElement, n: Note | null | undefined) {
  if (n === undefined) return;
  const old = el.querySelector<HTMLElement>(".vc-g"), value = n?.gain == null ? "" : `${n.gain > 0 ? "+" : ""}${pct(n.gain)}`;
  if (!n) return old?.remove();
  if (old?.dataset.k === n.who + value) return;
  const g = h("i", { className: `vc-g${n.gain == null ? "" : n.gain > 0 ? " up" : " down"}` }, h("span", {}, n.who), value && h("span", {}, value));
  g.dataset.k = n.who + value;
  if (n.gain != null) g.title = "Mudança no poder da equipe";
  if (old) return old.replaceWith(g);
  const lines = el.querySelector(".mkc-l"), side = el.querySelector(":scope > div");
  lines ? lines.after(g) : (el.matches(".pick") && side ? side : el).append(g);
}

export const paidText = (p: Paid) => `${showPrice(p.price)} ${p.cur === "dia" && p.price === 1 ? "diamante" : CURRENCY[p.cur]}`;
/** O preço estimado de um item em cada moeda que tem anúncios suficientes. */
export const worthText = (it: Item, prices: Prices) => (["gold", "dia"] as const).flatMap((cur) => {
  const e = prices.estimate({ id: "", kind: "item", name: it.nm, r: it.r, cur, price: 0, auction: false, mine: true, item: it });
  return e ? [paidText({ key: "", at: 0, cur, price: e.price })] : [];
}).join(" ou ");
const MINE = '.mkc.mine, .mkc[data-act="mkSell"], .mkc.off';

/** Quanto pagou e o preço estimado: uma linha nos cartões do jogador, um quadro nas janelas de compra e venda. */
function money(el: HTMLElement, it: Item | null, show: boolean, prices: Prices, book: PaidBook) {
  const seen = el.matches(".im-top"), top = seen || el.matches(".mkm-top"), place = top ? el.parentElement! : el, old = place.querySelector<HTMLElement>(":scope > .vc-m");
  const offer = top && !seen && show ? offerOf(el, it) : null, key = show && (seen || offer?.selling || el.matches(MINE)) ? boughtKey(el) : null;
  const paid = key ? book.of(key) : null, worth = offer && prices.estimate(offer.listing), any = seen && show && it ? worthText(it, prices) : "";
  const rows = [paid && ["Você pagou", paidText(paid)], any ? ["Preço estimado", any] : worth && ["Preço estimado", `${showPrice(worth.price)} (${showPrice(worth.lo)} a ${showPrice(worth.hi)})`]].filter((x): x is string[] => !!x), k = rows.flat().join("|");
  if ((old?.dataset.k ?? "") === k) return;
  old?.remove();
  if (!k) return;
  const box = h("div", { className: "vc-m" }, ...rows.map(([a, b]) => h("span", { title: a === "Preço estimado" ? "Pelos anúncios que você viu nos últimos 14 dias, conforme raridade, nota, força e refino. Em herói contam Potencial e nível, e em pet, as linhas. As vendas que o jogo mostra ao anunciar corrigem o valor. Entre parênteses, a margem." : null }, a, h("b", {}, b))));
  box.dataset.k = k;
  const lines = !top && el.querySelector(".mkc-l, .mkc-b");
  top ? el.after(box) : lines ? lines.after(box) : el.append(box);
}

const NOTED = ".icard, .drop, .cxi, .mkc, .pick", CHEAP = 0.15;

export function paint({ rules, targets, opt }: State, prices: Prices, book: PaidBook, cards: Iterable<HTMLElement> = document.querySelectorAll<HTMLElement>(CARDS)): Found[] {
  const found: Found[] = [];
  const active = rules.some((r) => r.on), save = savedItems(), game = savedGame(), team = game && opt.marks ? teamOf(game) : null, listed: Listing[] = [];
  for (const el of cards) {
    const it = itemOf(el, save);
    badge(el, it, opt.marks);
    ranges(el, it, opt.marks);
    if (el.matches(NOTED)) note(el, it && team ? noteOf(el, it, team, game!, save.get(it.id!) === it) : null);
    if (el.matches(".mkm-top, .im-top, .mkc")) money(el, it, opt.marks, prices, book);
    const filtered = active && it && el.matches(FILTERED);
    const listing = el.matches(LISTINGS) ? listingOf(el, it) : null;
    if (listing) {
      listed.push(listing);
      const worth = listing.auction ? null : prices.estimate(listing), off = worth ? 1 - listing.price / worth.price : null;
      if (off != null) listing.under = off;
      const box = el.querySelector<HTMLElement>(".mkc-p"), cheap = off != null && off >= CHEAP, text = opt.marks && !listing.mine && worth ? cheap ? `${pct(Math.floor(off! * 100) / 100)} abaixo de ${showPrice(worth.price)}` : `Estimado ${showPrice(worth.price)}` : "";
      if (box && (box.dataset.vcu ?? "") !== text) text ? (box.dataset.vcu = text) : delete box.dataset.vcu;
      box?.classList.toggle("vc-cheap", !!text && cheap);
    }
    const target = listing && hitTarget(listing, targets);
    if (target) found.push({ el, listing: listing!, target });
    setAttr(el, target ? "snipe" : !filtered ? "" : matchRule(it, rules) ? "hit" : opt.dim ? "dim" : "");
  }
  prices.add(listed);
  return found;
}
