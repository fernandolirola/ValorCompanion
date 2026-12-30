import { matchRule, type Rule } from "../filter";
import { bestRole, lineInfo, pct, quality, type Item } from "../item";
import { hitTarget, type Listing, type Target } from "../market";
import { nameOf } from "../power";
import type { Prices } from "../prices";
import { ROLE_SHORT, lineColor, tierOf } from "../rules";
import { savedGame, savedItems } from "../save";
import { CARDS, FILTERED, HEROES, LISTINGS, itemOf, lineEls, listingOf, potentialOf } from "../scan";
import { bestGain, gainFor, spareItems, teamOf, type Team, type Use } from "../team";
import { h } from "./dom";

export type Options = { marks: boolean; tips: boolean; dim: boolean; sound: boolean; alerts: boolean; bag: boolean; boost: boolean };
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
  const b = h("i", { className: "vc-q vc-p", style: `--vc:${t.color}` }, label), chip = el.querySelector(".rchip");
  if (chip) chip.after(b);
  else { b.classList.add("at"); el.append(b); }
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

function noteOf(el: HTMLElement, it: Item, t: Team, saved: boolean): Note | null | undefined {
  if (el.matches(".pick")) {
    const id = Number(el.querySelector<HTMLElement>("[data-act=equipTo]")?.dataset.h ?? NaN), hero = t.party.find((x) => x.id === id);
    const gain = hero && gainFor(t, it, hero);
    return hero && gain != null && Math.abs(gain) >= 0.001 ? { who: nameOf(hero), gain } : null;
  }
  if ((it as { eq?: number }).eq) return null;
  const best = bestGain(t, it);
  if (best) return { who: nameOf(best.hero), gain: best.gain };
  if (saved && !t.settled()) return undefined;
  const use = saved && spareItems(t, savedGame()!, quality).get(it.id!);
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

const NOTED = ".icard, .drop, .cxi, .mkc, .pick", CHEAP = 0.15;

export function paint(rules: Rule[], targets: Target[], opt: Options, prices: Prices, cards: Iterable<HTMLElement> = document.querySelectorAll<HTMLElement>(CARDS)): Found[] {
  const found: Found[] = [];
  const active = rules.some((r) => r.on), save = savedItems(), game = savedGame(), team = game && opt.marks ? teamOf(game) : null, listed: Listing[] = [];
  for (const el of cards) {
    const it = itemOf(el, save);
    badge(el, it, opt.marks);
    ranges(el, it, opt.marks);
    if (el.matches(NOTED)) note(el, it && team ? noteOf(el, it, team, save.get(it.id!) === it) : null);
    const filtered = active && it && el.matches(FILTERED);
    const listing = el.matches(LISTINGS) ? listingOf(el, it) : null;
    if (listing) {
      listed.push(listing);
      const normal = listing.auction ? null : prices.normal(listing), off = normal ? 1 - listing.price / normal : null;
      if (off != null) listing.under = off;
      const box = el.querySelector<HTMLElement>(".mkc-p"), text = opt.marks && !listing.mine && off != null && off >= CHEAP ? `${pct(Math.floor(off * 100) / 100)} abaixo` : "";
      if (box && (box.dataset.vcu ?? "") !== text) text ? (box.dataset.vcu = text) : delete box.dataset.vcu;
    }
    const target = listing && hitTarget(listing, targets);
    if (target) found.push({ el, listing: listing!, target });
    setAttr(el, target ? "snipe" : !filtered ? "" : matchRule(it, rules) ? "hit" : opt.dim ? "dim" : "");
  }
  prices.add(listed);
  return found;
}
